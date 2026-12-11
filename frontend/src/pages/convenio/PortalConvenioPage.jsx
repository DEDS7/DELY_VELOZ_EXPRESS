import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Package,
  LogOut,
  FileSpreadsheet,
  FileText,
  FileCheck2,
  Printer,
  Layers,
  PlusCircle,
  Ban,
  Sun,
  Moon,
  Search,
  Truck,
  CheckCircle2,
  AlertTriangle,
  Wallet,
  Clock,
  MessageCircle,
  Radar,
  Copy,
  X,
  Loader2,
  Boxes,
  ListChecks,
  PackagePlus,
  BarChart3,
  RefreshCw,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import BrandLogo from '../../components/BrandLogo';
import EtiquetaTermicaModal from '../../components/EtiquetaTermicaModal';
import CargaMasivaModal from '../../components/CargaMasivaModal';
import {
  generarPdfEstandarConvenio,
  generarPdfSuperDetalladoConvenio,
} from '../../utils/pdfReports';
import api from '../../api/axios';

const FLETE_REF = { JULIACA: 10, AZANGARO: 15, LAMPA: 14 };
const SECTORES = {
  JULIACA: [
    'URBANO CENTRAL',
    'SALIDA PUNO / TAPARACHI',
    'SALIDA CUSCO / TAMBOPATA',
    'SALIDA AREQUIPA / CHILLA',
  ],
  AZANGARO: ['URBANO CENTRAL'],
  LAMPA: ['URBANO CENTRAL'],
};
const CIUDADES_ORIGEN = ['Lima', 'Arequipa', 'Cusco', 'Tacna', 'Otra ciudad'];

const EN_RUTA = ['EN_CAMINO', 'ASIGNADO_RUTA'];
const INCIDENCIAS = ['INCIDENCIA_REPROGRAMADO', 'DEVUELTO_ORIGEN'];
const CERRADOS = ['ENTREGADO', 'ANULADO', 'DEVUELTO_ORIGEN'];

const FILTROS = [
  { key: 'TODOS', label: 'Todos', match: () => true },
  {
    key: 'PENDIENTE',
    label: 'Pendientes',
    match: (e) =>
      !EN_RUTA.includes(e.estado_actual) &&
      !INCIDENCIAS.includes(e.estado_actual) &&
      !['ENTREGADO', 'ANULADO'].includes(e.estado_actual),
  },
  { key: 'RUTA', label: 'En ruta', match: (e) => EN_RUTA.includes(e.estado_actual) },
  { key: 'ENTREGADO', label: 'Entregados', match: (e) => e.estado_actual === 'ENTREGADO' },
  { key: 'INCIDENCIA', label: 'Motivados', match: (e) => INCIDENCIAS.includes(e.estado_actual) },
  { key: 'ANULADO', label: 'Anulados', match: (e) => e.estado_actual === 'ANULADO' },
];

const BADGE_ESTADO = (estado) => {
  if (estado === 'ENTREGADO') return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300';
  if (INCIDENCIAS.includes(estado)) return 'bg-red-100 text-[#DC2626] dark:bg-red-950 dark:text-red-300';
  if (estado === 'ANULADO') return 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400';
  if (EN_RUTA.includes(estado)) return 'bg-[#FACC15] text-[#111827]';
  return 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200';
};

const money = (n) => `S/ ${Number(n || 0).toFixed(2)}`;
const fmtFecha = (v) =>
  v ? new Date(v).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' }) : '—';

const fieldCls =
  'w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 text-xs bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:ring-2 focus:ring-[#FACC15] focus:border-[#EAB308] focus:outline-none';
const labelCls = 'block text-[11px] font-bold mb-1 text-zinc-700 dark:text-zinc-300';

const NUEVO_VACIO = {
  codigo_externo: '',
  destinatario_dni: '',
  destinatario_nombre: '',
  destinatario_telefono: '',
  sede_destino: 'JULIACA',
  sector_entrega: 'URBANO CENTRAL',
  direccion_entrega: '',
  referencia_direccion: '',
  descripcion_contenido: '',
  tamano_paquete: 'MEDIANO',
  peso_kg: 1,
  quien_paga_flete: 'DESTINATARIO',
  es_contraentrega: 0,
  monto_producto_cobrar: 0,
  id_producto_stock: '',
  cantidad_stock: 1,
};

function Kpi({ icon: Icon, label, value, sub, tone = 'text-zinc-900 dark:text-white', accent = 'border-t-zinc-200 dark:border-t-zinc-800' }) {
  return (
    <div className={`bg-white dark:bg-[#111827] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 border-t-4 ${accent}`}>
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wide text-zinc-500">{label}</p>
        <Icon className="w-4 h-4 text-zinc-400" />
      </div>
      <p className={`text-2xl font-black tabular-nums mt-1 ${tone}`}>{value}</p>
      {sub && <p className="text-[11px] text-zinc-500 mt-0.5 tabular-nums">{sub}</p>}
    </div>
  );
}

export default function PortalConvenioPage() {
  const { user, convenio, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();

  const [tab, setTab] = useState('pedidos');
  const [envios, setEnvios] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [etiquetaPedido, setEtiquetaPedido] = useState(null);
  const [modalMasiva, setModalMasiva] = useState(false);
  const [generandoPdf, setGenerandoPdf] = useState(false);
  const [toast, setToast] = useState(null);

  const [filtro, setFiltro] = useState('TODOS');
  const [sedeFiltro, setSedeFiltro] = useState('TODAS');
  const [busqueda, setBusqueda] = useState('');
  const [busquedaInv, setBusquedaInv] = useState('');

  const [modalidad, setModalidad] = useState('LOCAL');
  const [origen, setOrigen] = useState('Lima');
  const [nuevoEnvio, setNuevoEnvio] = useState(NUEVO_VACIO);
  const [guardandoEnvio, setGuardandoEnvio] = useState(false);
  const [consultandoDni, setConsultandoDni] = useState(false);

  const [nuevoLote, setNuevoLote] = useState({ sku: '', nombre_producto: '', cantidad_apta: 0, cantidad_danada: 0 });

  const avisar = useCallback((mensaje, tipo = 'ok') => {
    setToast({ mensaje, tipo });
    setTimeout(() => setToast(null), 5000);
  }, []);

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    await Promise.all([
      api
        .get('/encomiendas')
        .then(({ data }) => data.ok && setEnvios(data.encomiendas))
        .catch(() => avisar('No se pudieron cargar tus pedidos.', 'error')),
      api
        .get('/encomiendas/inventario')
        .then(({ data }) => data.ok && setInventario(data.productos))
        .catch(() => {}),
    ]);
    setCargando(false);
  }, [avisar]);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  /* ----------------------- KPIs ----------------------- */
  const kpis = useMemo(() => {
    const pend = FILTROS.find((f) => f.key === 'PENDIENTE').match;
    const entregados = envios.filter((e) => e.estado_actual === 'ENTREGADO');
    const codCobrado = entregados.reduce(
      (s, e) => s + (Number(e.es_contraentrega) === 1 ? Number(e.monto_producto_cobrar || 0) : 0),
      0
    );
    const fletesDescontados = entregados.reduce(
      (s, e) => s + (e.quien_paga_flete === 'REMITENTE' ? Number(e.monto_flete || 0) : 0),
      0
    );
    return {
      pendientes: envios.filter(pend).length,
      enRuta: envios.filter((e) => EN_RUTA.includes(e.estado_actual)).length,
      entregados: entregados.length,
      incidencias: envios.filter((e) => INCIDENCIAS.includes(e.estado_actual)).length,
      codCobrado,
      fletesDescontados,
      saldo: codCobrado - fletesDescontados,
      totalFletes: envios.reduce((s, e) => s + Number(e.monto_flete || 0), 0),
    };
  }, [envios]);

  const conteos = useMemo(() => {
    const out = {};
    FILTROS.forEach((f) => {
      out[f.key] = envios.filter(f.match).length;
    });
    return out;
  }, [envios]);

  const enviosFiltrados = useMemo(() => {
    const f = FILTROS.find((x) => x.key === filtro) || FILTROS[0];
    const q = busqueda.trim().toLowerCase();
    return envios.filter((e) => {
      if (!f.match(e)) return false;
      if (sedeFiltro !== 'TODAS' && e.sede_destino !== sedeFiltro) return false;
      if (!q) return true;
      return [e.codigo_interno, e.codigo_externo, e.destinatario_nombre, e.destinatario_dni, e.destinatario_telefono, e.direccion_entrega]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q));
    });
  }, [envios, filtro, sedeFiltro, busqueda]);

  const stockTotales = useMemo(
    () => ({
      disponible: inventario.reduce((s, p) => s + Number(p.stock_disponible || 0), 0),
      reservado: inventario.reduce((s, p) => s + Number(p.stock_reservado || 0), 0),
      danado: inventario.reduce((s, p) => s + Number(p.stock_danado || 0), 0),
    }),
    [inventario]
  );

  const inventarioFiltrado = useMemo(() => {
    const q = busquedaInv.trim().toLowerCase();
    if (!q) return inventario;
    return inventario.filter((p) => `${p.sku} ${p.nombre_producto}`.toLowerCase().includes(q));
  }, [inventario, busquedaInv]);

  /* ----------------------- Acciones ----------------------- */
  const setCampo = (campo, valor) => setNuevoEnvio((p) => ({ ...p, [campo]: valor }));

  const cambiarSede = (sede) =>
    setNuevoEnvio((p) => ({ ...p, sede_destino: sede, sector_entrega: SECTORES[sede][0] }));

  const consultarReniec = async () => {
    if (!/^\d{8}$/.test(nuevoEnvio.destinatario_dni)) {
      avisar('El DNI debe tener 8 dígitos para consultar RENIEC.', 'error');
      return;
    }
    setConsultandoDni(true);
    try {
      const { data } = await api.get(`/consultas/dni/${nuevoEnvio.destinatario_dni}`);
      setCampo('destinatario_nombre', data.nombre_completo || nuevoEnvio.destinatario_nombre);
      avisar('Datos RENIEC cargados.');
    } catch {
      avisar('No se pudo consultar RENIEC; ingresa el nombre manualmente.', 'error');
    } finally {
      setConsultandoDni(false);
    }
  };

  const productoSel = inventario.find((p) => String(p.id_producto) === String(nuevoEnvio.id_producto_stock));
  const excedeStock =
    productoSel && Number(nuevoEnvio.cantidad_stock) > Number(productoSel.stock_disponible || 0);

  const handleCrearEnvio = async (e) => {
    e.preventDefault();
    if (excedeStock) {
      avisar('La cantidad supera el stock disponible.', 'error');
      return;
    }
    setGuardandoEnvio(true);
    try {
      const items_stock = nuevoEnvio.id_producto_stock
        ? [{ id_producto: Number(nuevoEnvio.id_producto_stock), cantidad: Number(nuevoEnvio.cantidad_stock) || 1 }]
        : [];
      const referencia = [
        modalidad === 'INTERPROVINCIAL' ? `Envío interprovincial desde ${origen}` : null,
        nuevoEnvio.referencia_direccion || null,
      ]
        .filter(Boolean)
        .join(' · ');
      const { data } = await api.post('/encomiendas', {
        ...nuevoEnvio,
        referencia_direccion: referencia || undefined,
        items_stock,
      });
      avisar(`Pedido registrado: ${data.codigo_interno} (flete ${money(data.monto_flete)}).`);
      setNuevoEnvio(NUEVO_VACIO);
      await cargarTodo();
      setTab('pedidos');
    } catch (err) {
      avisar(err.response?.data?.message || 'Error al registrar el pedido.', 'error');
    } finally {
      setGuardandoEnvio(false);
    }
  };

  const handleAnular = async (id) => {
    if (!window.confirm('¿Anular este pedido y liberar el stock reservado?')) return;
    try {
      await api.put(`/encomiendas/${id}/anular`, { estado: 'ANULADO' });
      avisar('Pedido anulado. El stock reservado fue liberado.');
      cargarTodo();
    } catch (err) {
      avisar(err.response?.data?.message || 'No se pudo anular el pedido.', 'error');
    }
  };

  const copiarCodigo = async (codigo) => {
    try {
      await navigator.clipboard.writeText(codigo);
      avisar(`Código ${codigo} copiado.`);
    } catch {
      avisar('No se pudo copiar el código.', 'error');
    }
  };

  const handleAgregarLote = async (e) => {
    e.preventDefault();
    try {
      await api.post('/encomiendas/inventario/lote', nuevoLote);
      setNuevoLote({ sku: '', nombre_producto: '', cantidad_apta: 0, cantidad_danada: 0 });
      avisar('Lote ingresado al inventario.');
      cargarTodo();
    } catch (err) {
      avisar(err.response?.data?.message || 'Error al registrar el lote.', 'error');
    }
  };

  const handlePdfEstandar = () => {
    generarPdfEstandarConvenio({ convenio, pedidos: envios });
  };

  const handlePdfSuperDetallado = async () => {
    setGenerandoPdf(true);
    try {
      const { data } = await api.get('/encomiendas/reporte-convenio');
      await generarPdfSuperDetalladoConvenio({
        convenio: data.convenio || convenio,
        pedidos: data.pedidos || [],
      });
    } catch {
      avisar('No se pudo generar el reporte súper detallado.', 'error');
    } finally {
      setGenerandoPdf(false);
    }
  };

  const nombreMarca = convenio?.nombre_comercial || user?.nombre_completo || 'Mi marca';
  const fleteEstimado = FLETE_REF[nuevoEnvio.sede_destino];

  const TABS = [
    { key: 'pedidos', label: 'Pedidos', icon: ListChecks, count: envios.length },
    { key: 'nuevo', label: 'Nuevo pedido', icon: PackagePlus },
    { key: 'inventario', label: 'Inventario en almacén', icon: Boxes, count: inventario.length },
    { key: 'reportes', label: 'Reportes y liquidación', icon: BarChart3 },
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      <header className="bg-[#111827] text-white border-b-4 border-[#FACC15] px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandLogo lightText />
            <div className="hidden sm:flex items-center gap-3 border-l border-zinc-700 pl-4">
              <span className="w-9 h-9 rounded-lg bg-white text-[#111827] font-black text-sm flex items-center justify-center">
                {nombreMarca.slice(0, 2).toUpperCase()}
              </span>
              <div>
                <div className="text-xs font-extrabold text-[#FACC15] leading-tight">{nombreMarca}</div>
                <div className="text-[11px] text-zinc-400 tabular-nums">
                  {convenio?.ruc ? `RUC ${convenio.ruc}` : 'Emprendedor sin RUC'} · Tarifa cat.{' '}
                  {convenio?.categoria_tarifa || 'B'}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={cargarTodo}
              aria-label="Actualizar datos"
              className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Activar modo claro' : 'Activar modo oscuro'}
              className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#FACC15]" /> : <Moon className="w-4 h-4 text-zinc-300" />}
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                navigate('/login?perfil=convenio');
              }}
              className="bg-[#DC2626] hover:bg-red-700 text-white px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Salir
            </button>
          </div>
        </div>
      </header>

      {toast && (
        <div
          role={toast.tipo === 'error' ? 'alert' : 'status'}
          className={`fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-md w-[92%] px-4 py-3 rounded-xl shadow-2xl text-xs font-bold flex items-start gap-2 ${
            toast.tipo === 'error' ? 'bg-[#DC2626] text-white' : 'bg-[#111827] text-[#FACC15] border border-[#FACC15]'
          }`}
        >
          <span className="flex-1">{toast.mensaje}</span>
          <button type="button" aria-label="Cerrar aviso" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <main className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
        {/* KPIs */}
        <section aria-label="Indicadores" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
          <Kpi icon={Clock} label="Pendientes" value={kpis.pendientes} sub="Por despachar" accent="border-t-zinc-400" />
          <Kpi icon={Truck} label="En ruta" value={kpis.enRuta} sub="Con motorizado" accent="border-t-[#FACC15]" tone="text-[#EAB308]" />
          <Kpi icon={CheckCircle2} label="Entregados" value={kpis.entregados} sub={`${envios.length} pedidos totales`} accent="border-t-emerald-500" tone="text-emerald-600" />
          <Kpi icon={AlertTriangle} label="Motivados / incidencias" value={kpis.incidencias} sub="Reprogramados o devueltos" accent="border-t-[#DC2626]" tone="text-[#DC2626]" />
          <div className="col-span-2 md:col-span-3 xl:col-span-1">
            <Kpi
              icon={Wallet}
              label="Saldo a liquidar"
              value={money(kpis.saldo)}
              sub={`COD ${money(kpis.codCobrado)} − fletes ${money(kpis.fletesDescontados)}`}
              accent="border-t-[#111827] dark:border-t-white"
            />
          </div>
        </section>

        {/* Pestañas + acciones globales */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="tablist" aria-label="Secciones del portal" className="flex flex-wrap gap-1.5">
            {TABS.map((t) => {
              const Icon = t.icon;
              const activo = tab === t.key;
              return (
                <button
                  key={t.key}
                  type="button"
                  role="tab"
                  aria-selected={activo}
                  onClick={() => setTab(t.key)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                    activo
                      ? 'bg-[#111827] text-[#FACC15] dark:bg-[#FACC15] dark:text-[#111827]'
                      : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:border-[#EAB308]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {t.label}
                  {t.count !== undefined && <span className="tabular-nums opacity-70">({t.count})</span>}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setModalMasiva(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs font-extrabold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Carga masiva Excel/CSV
          </button>
        </div>

        {/* ===================== PEDIDOS ===================== */}
        {tab === 'pedidos' && (
          <section className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800">
            <div className="p-3 sm:p-4 border-b border-zinc-200 dark:border-zinc-800 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                  <label htmlFor="buscar-pedido" className="sr-only">
                    Buscar pedido
                  </label>
                  <input
                    id="buscar-pedido"
                    type="search"
                    autoComplete="off"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar por código, destinatario, DNI, teléfono…"
                    className={`${fieldCls} pl-9 py-2.5`}
                  />
                </div>
                <label htmlFor="filtro-sede" className="sr-only">
                  Filtrar por sede
                </label>
                <select
                  id="filtro-sede"
                  value={sedeFiltro}
                  onChange={(e) => setSedeFiltro(e.target.value)}
                  className={`${fieldCls} !w-auto py-2.5 font-bold`}
                >
                  <option value="TODAS">Todas las sedes</option>
                  <option value="JULIACA">Juliaca</option>
                  <option value="AZANGARO">Azángaro</option>
                  <option value="LAMPA">Lampa</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filtrar por estado">
                {FILTROS.map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    aria-pressed={filtro === f.key}
                    onClick={() => setFiltro(f.key)}
                    className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold cursor-pointer transition ${
                      filtro === f.key
                        ? 'bg-[#111827] text-[#FACC15] dark:bg-[#FACC15] dark:text-[#111827]'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                    }`}
                  >
                    {f.label} <span className="tabular-nums opacity-70">{conteos[f.key]}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[10px] tracking-wide text-zinc-500">
                  <tr>
                    <th className="px-3 py-2.5">Código</th>
                    <th className="px-3 py-2.5">Destinatario</th>
                    <th className="px-3 py-2.5">Destino</th>
                    <th className="px-3 py-2.5 text-right">Flete</th>
                    <th className="px-3 py-2.5 text-right">COD</th>
                    <th className="px-3 py-2.5 text-center">Visitas</th>
                    <th className="px-3 py-2.5">Estado</th>
                    <th className="px-3 py-2.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {cargando && envios.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-zinc-500">
                        <Loader2 className="w-5 h-5 animate-spin inline mr-2" />
                        Cargando tus pedidos…
                      </td>
                    </tr>
                  )}
                  {!cargando && enviosFiltrados.length === 0 && (
                    <tr>
                      <td colSpan={8} className="p-10 text-center">
                        <Package className="w-8 h-8 mx-auto text-zinc-300 dark:text-zinc-700" />
                        <p className="font-extrabold mt-2 text-sm">
                          {envios.length === 0 ? 'Aún no tienes pedidos registrados' : 'Ningún pedido coincide con tu búsqueda'}
                        </p>
                        <p className="text-zinc-500 mt-1">
                          {envios.length === 0
                            ? 'Crea tu primer pedido o sube tu lista completa con la carga masiva.'
                            : 'Prueba con otro filtro o limpia el buscador.'}
                        </p>
                        {envios.length === 0 && (
                          <div className="flex justify-center gap-2 mt-4">
                            <button
                              type="button"
                              onClick={() => setTab('nuevo')}
                              className="px-3.5 py-2 rounded-lg bg-[#111827] text-[#FACC15] font-extrabold cursor-pointer"
                            >
                              Nuevo pedido
                            </button>
                            <button
                              type="button"
                              onClick={() => setModalMasiva(true)}
                              className="px-3.5 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
                            >
                              Carga masiva
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  )}
                  {enviosFiltrados.map((e) => {
                    const telefono = String(e.destinatario_telefono || '').replace(/\D/g, '');
                    const cerrado = CERRADOS.includes(e.estado_actual) || e.estado_actual === 'ANULADO';
                    return (
                      <tr key={e.id_encomienda} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/60">
                        <td className="px-3 py-2.5 font-mono font-bold tabular-nums whitespace-nowrap">
                          {e.codigo_interno}
                          {e.codigo_externo && (
                            <div className="text-[10px] text-zinc-500 font-normal">{e.codigo_externo}</div>
                          )}
                          <div className="text-[10px] text-zinc-400 font-sans font-normal">{fmtFecha(e.creado_en)}</div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-bold">{e.destinatario_nombre}</div>
                          <div className="text-[10px] text-zinc-500 tabular-nums">
                            {e.destinatario_dni ? `DNI ${e.destinatario_dni} · ` : ''}
                            {e.destinatario_telefono}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="font-bold">{e.sede_destino}</div>
                          <div className="text-[10px] text-zinc-500 max-w-[180px] truncate" title={e.direccion_entrega}>
                            {e.sector_entrega}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-right tabular-nums">{money(e.monto_flete)}</td>
                        <td className="px-3 py-2.5 text-right tabular-nums font-bold">
                          {Number(e.es_contraentrega) === 1 ? money(e.monto_producto_cobrar) : '—'}
                        </td>
                        <td className="px-3 py-2.5 text-center tabular-nums">
                          <span className={Number(e.intentos_visita) >= 2 ? 'text-[#DC2626] font-black' : ''}>
                            {Number(e.intentos_visita || 0)}/2
                          </span>
                        </td>
                        <td className="px-3 py-2.5">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${BADGE_ESTADO(e.estado_actual)}`}>
                            {String(e.estado_actual).replaceAll('_', ' ')}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEtiquetaPedido(e)}
                              title="Etiqueta térmica 10×10"
                              aria-label={`Etiqueta 10×10 de ${e.codigo_interno}`}
                              className="inline-flex items-center gap-1 px-2 py-1.5 rounded bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" /> 10×10
                            </button>
                            <a
                              href={`/?codigo=${encodeURIComponent(e.codigo_interno)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Ver seguimiento público"
                              aria-label={`Rastrear ${e.codigo_interno}`}
                              className="p-1.5 rounded border border-zinc-200 dark:border-zinc-700 hover:border-[#EAB308]"
                            >
                              <Radar className="w-3.5 h-3.5" />
                            </a>
                            {telefono && (
                              <a
                                href={`https://wa.me/${telefono.length === 9 ? `51${telefono}` : telefono}?text=${encodeURIComponent(
                                  `Hola, te escribimos de ${nombreMarca} sobre tu pedido ${e.codigo_interno}.`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="WhatsApp al destinatario"
                                aria-label={`WhatsApp a ${e.destinatario_nombre}`}
                                className="p-1.5 rounded border border-zinc-200 dark:border-zinc-700 hover:border-emerald-500 text-emerald-600"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() => copiarCodigo(e.codigo_interno)}
                              title="Copiar código"
                              aria-label={`Copiar código ${e.codigo_interno}`}
                              className="p-1.5 rounded border border-zinc-200 dark:border-zinc-700 hover:border-[#EAB308] cursor-pointer"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            {!cerrado && (
                              <button
                                type="button"
                                onClick={() => handleAnular(e.id_encomienda)}
                                title="Anular pedido"
                                aria-label={`Anular ${e.codigo_interno}`}
                                className="p-1.5 rounded bg-red-50 dark:bg-red-950 text-[#DC2626] cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="px-4 py-2.5 border-t border-zinc-100 dark:border-zinc-800 text-[11px] text-zinc-500 tabular-nums">
              Mostrando {enviosFiltrados.length} de {envios.length} pedidos
            </div>
          </section>
        )}

        {/* ===================== NUEVO PEDIDO ===================== */}
        {tab === 'nuevo' && (
          <form
            onSubmit={handleCrearEnvio}
            className="grid lg:grid-cols-3 gap-4"
          >
            <div className="lg:col-span-2 bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-4">
              <h2 className="font-extrabold text-sm flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-[#DC2626]" />
                Registrar pedido individual
              </h2>

              <div role="radiogroup" aria-label="Modalidad" className="grid grid-cols-2 gap-2">
                {[
                  ['LOCAL', 'Local', 'Reparto en Juliaca, Azángaro o Lampa'],
                  ['INTERPROVINCIAL', 'Interprovincial', 'Llega desde otra ciudad'],
                ].map(([key, t, d]) => (
                  <button
                    key={key}
                    type="button"
                    role="radio"
                    aria-checked={modalidad === key}
                    onClick={() => setModalidad(key)}
                    className={`text-left p-3 rounded-xl border-2 cursor-pointer transition ${
                      modalidad === key
                        ? 'border-[#111827] dark:border-[#FACC15] bg-[#FACC15]/20'
                        : 'border-zinc-200 dark:border-zinc-700 hover:border-[#EAB308]'
                    }`}
                  >
                    <span className="block text-xs font-black">{t}</span>
                    <span className="block text-[11px] text-zinc-500">{d}</span>
                  </button>
                ))}
              </div>

              {modalidad === 'INTERPROVINCIAL' && (
                <div>
                  <label htmlFor="np-origen" className={labelCls}>
                    Ciudad de origen
                  </label>
                  <select id="np-origen" value={origen} onChange={(e) => setOrigen(e.target.value)} className={fieldCls}>
                    {CIUDADES_ORIGEN.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
              )}

              <fieldset className="grid sm:grid-cols-2 gap-3">
                <legend className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500 mb-2">
                  Destinatario
                </legend>
                <div>
                  <label htmlFor="np-dni" className={labelCls}>
                    DNI (opcional)
                  </label>
                  <div className="flex gap-1">
                    <input
                      id="np-dni"
                      inputMode="numeric"
                      autoComplete="off"
                      maxLength={8}
                      value={nuevoEnvio.destinatario_dni}
                      onChange={(e) => setCampo('destinatario_dni', e.target.value.replace(/\D/g, ''))}
                      placeholder="8 dígitos"
                      className={`${fieldCls} font-mono tabular-nums`}
                    />
                    <button
                      type="button"
                      onClick={consultarReniec}
                      disabled={consultandoDni}
                      className="bg-[#111827] text-[#FACC15] px-3 rounded-lg font-bold cursor-pointer flex items-center gap-1 disabled:opacity-60"
                    >
                      {consultandoDni ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                      RENIEC
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="np-nombre" className={labelCls}>
                    Nombre completo *
                  </label>
                  <input
                    id="np-nombre"
                    required
                    value={nuevoEnvio.destinatario_nombre}
                    onChange={(e) => setCampo('destinatario_nombre', e.target.value)}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label htmlFor="np-tel" className={labelCls}>
                    Teléfono / WhatsApp *
                  </label>
                  <input
                    id="np-tel"
                    required
                    type="tel"
                    inputMode="tel"
                    autoComplete="off"
                    value={nuevoEnvio.destinatario_telefono}
                    onChange={(e) => setCampo('destinatario_telefono', e.target.value.replace(/[^\d+]/g, ''))}
                    className={`${fieldCls} tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="np-ext" className={labelCls}>
                    Código externo (TEMU, SHEIN, tu ERP…)
                  </label>
                  <input
                    id="np-ext"
                    autoComplete="off"
                    value={nuevoEnvio.codigo_externo}
                    onChange={(e) => setCampo('codigo_externo', e.target.value)}
                    placeholder="TEMU-123456"
                    className={`${fieldCls} font-mono`}
                  />
                </div>
              </fieldset>

              <fieldset className="grid sm:grid-cols-3 gap-3">
                <legend className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500 mb-2">
                  Entrega
                </legend>
                <div>
                  <label htmlFor="np-sede" className={labelCls}>
                    Sede de destino
                  </label>
                  <select
                    id="np-sede"
                    value={nuevoEnvio.sede_destino}
                    onChange={(e) => cambiarSede(e.target.value)}
                    className={`${fieldCls} font-bold`}
                  >
                    <option value="JULIACA">Juliaca</option>
                    <option value="AZANGARO">Azángaro</option>
                    <option value="LAMPA">Lampa</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="np-sector" className={labelCls}>
                    Sector
                  </label>
                  <select
                    id="np-sector"
                    value={nuevoEnvio.sector_entrega}
                    onChange={(e) => setCampo('sector_entrega', e.target.value)}
                    className={fieldCls}
                  >
                    {SECTORES[nuevoEnvio.sede_destino].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="np-dir" className={labelCls}>
                    Dirección de entrega *
                  </label>
                  <input
                    id="np-dir"
                    required
                    autoComplete="off"
                    value={nuevoEnvio.direccion_entrega}
                    onChange={(e) => setCampo('direccion_entrega', e.target.value)}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label htmlFor="np-ref" className={labelCls}>
                    Referencia
                  </label>
                  <input
                    id="np-ref"
                    autoComplete="off"
                    value={nuevoEnvio.referencia_direccion}
                    onChange={(e) => setCampo('referencia_direccion', e.target.value)}
                    placeholder="Frente al mercado…"
                    className={fieldCls}
                  />
                </div>
              </fieldset>

              <fieldset className="grid sm:grid-cols-4 gap-3">
                <legend className="text-[11px] font-extrabold uppercase tracking-wider text-zinc-500 mb-2">
                  Paquete y cobro
                </legend>
                <div className="sm:col-span-2">
                  <label htmlFor="np-cont" className={labelCls}>
                    Contenido *
                  </label>
                  <input
                    id="np-cont"
                    required
                    value={nuevoEnvio.descripcion_contenido}
                    onChange={(e) => setCampo('descripcion_contenido', e.target.value)}
                    className={fieldCls}
                  />
                </div>
                <div>
                  <label htmlFor="np-tam" className={labelCls}>
                    Tamaño
                  </label>
                  <select
                    id="np-tam"
                    value={nuevoEnvio.tamano_paquete}
                    onChange={(e) => setCampo('tamano_paquete', e.target.value)}
                    className={fieldCls}
                  >
                    <option value="SOBRE">Sobre</option>
                    <option value="PEQUENO">Pequeño</option>
                    <option value="MEDIANO">Mediano</option>
                    <option value="GRANDE">Grande</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="np-peso" className={labelCls}>
                    Peso (kg)
                  </label>
                  <input
                    id="np-peso"
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={nuevoEnvio.peso_kg}
                    onChange={(e) => setCampo('peso_kg', e.target.value)}
                    className={`${fieldCls} tabular-nums`}
                  />
                </div>
                <div>
                  <label htmlFor="np-paga" className={labelCls}>
                    Paga el flete
                  </label>
                  <select
                    id="np-paga"
                    value={nuevoEnvio.quien_paga_flete}
                    onChange={(e) => setCampo('quien_paga_flete', e.target.value)}
                    className={fieldCls}
                  >
                    <option value="DESTINATARIO">Destinatario</option>
                    <option value="REMITENTE">Mi marca (remitente)</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 font-bold self-end pb-2">
                  <input
                    type="checkbox"
                    className="w-4 h-4 accent-[#DC2626]"
                    checked={Number(nuevoEnvio.es_contraentrega) === 1}
                    onChange={(e) => setCampo('es_contraentrega', e.target.checked ? 1 : 0)}
                  />
                  Contraentrega
                </label>
                <div>
                  <label htmlFor="np-cod" className={labelCls}>
                    Monto a cobrar (S/)
                  </label>
                  <input
                    id="np-cod"
                    type="number"
                    min="0"
                    step="0.50"
                    inputMode="decimal"
                    disabled={Number(nuevoEnvio.es_contraentrega) !== 1}
                    value={nuevoEnvio.monto_producto_cobrar}
                    onChange={(e) => setCampo('monto_producto_cobrar', e.target.value)}
                    className={`${fieldCls} tabular-nums disabled:opacity-40`}
                  />
                </div>
              </fieldset>
            </div>

            <aside className="space-y-4">
              <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3">
                <h3 className="font-extrabold text-sm flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#EAB308]" />
                  Stock de mi inventario
                </h3>
                {inventario.length === 0 ? (
                  <p className="text-xs text-zinc-500">
                    No tienes productos en almacén. Ingresa un lote en la pestaña Inventario para descontarlo automáticamente
                    al crear pedidos. Este paso es opcional.
                  </p>
                ) : (
                  <>
                    <label htmlFor="np-stock" className={labelCls}>
                      Producto (opcional)
                    </label>
                    <select
                      id="np-stock"
                      value={nuevoEnvio.id_producto_stock}
                      onChange={(e) => setCampo('id_producto_stock', e.target.value)}
                      className={fieldCls}
                    >
                      <option value="">Sin descuento de stock</option>
                      {inventario.map((p) => (
                        <option key={p.id_producto} value={p.id_producto} disabled={Number(p.stock_disponible) <= 0}>
                          {p.sku} — {p.nombre_producto} (disp. {p.stock_disponible})
                        </option>
                      ))}
                    </select>
                    {productoSel && (
                      <div>
                        <label htmlFor="np-cant" className={labelCls}>
                          Cantidad (máx. {productoSel.stock_disponible})
                        </label>
                        <input
                          id="np-cant"
                          type="number"
                          min="1"
                          max={productoSel.stock_disponible}
                          value={nuevoEnvio.cantidad_stock}
                          onChange={(e) => setCampo('cantidad_stock', e.target.value)}
                          className={`${fieldCls} tabular-nums ${excedeStock ? 'border-[#DC2626] ring-1 ring-[#DC2626]' : ''}`}
                        />
                        {excedeStock && <p className="text-[11px] text-[#DC2626] font-bold mt-1">Supera el stock disponible.</p>}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="bg-[#111827] text-white p-5 rounded-xl border-t-4 border-[#FACC15] space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-[#FACC15]">Resumen</p>
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-400">Flete referencial</span>
                  <span className="font-bold tabular-nums">{money(fleteEstimado)}</span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-zinc-400">Cobro contraentrega</span>
                  <span className="font-bold tabular-nums">
                    {Number(nuevoEnvio.es_contraentrega) === 1 ? money(nuevoEnvio.monto_producto_cobrar) : '—'}
                  </span>
                </div>
                <p className="text-[10px] text-zinc-500">
                  Tu tarifa final (cat. {convenio?.categoria_tarifa || 'B'}) se aplica al registrar. Agencia confirmará el pedido.
                </p>
                <button
                  type="submit"
                  disabled={guardandoEnvio}
                  className="w-full mt-2 bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 text-[#111827] font-extrabold py-2.5 rounded-lg cursor-pointer flex items-center justify-center gap-2"
                >
                  {guardandoEnvio && <Loader2 className="w-4 h-4 animate-spin" />}
                  {guardandoEnvio ? 'Registrando…' : 'Registrar pedido'}
                </button>
              </div>
            </aside>
          </form>
        )}

        {/* ===================== INVENTARIO ===================== */}
        {tab === 'inventario' && (
          <section className="space-y-4">
            <div className="grid grid-cols-3 gap-3">
              <Kpi icon={CheckCircle2} label="Disponible" value={stockTotales.disponible} sub="Listo para pedidos" accent="border-t-emerald-500" tone="text-emerald-600" />
              <Kpi icon={Clock} label="Reservado" value={stockTotales.reservado} sub="En pedidos activos" accent="border-t-[#FACC15]" tone="text-[#EAB308]" />
              <Kpi icon={AlertTriangle} label="Dañado" value={stockTotales.danado} sub="Fuera de circulación" accent="border-t-[#DC2626]" tone="text-[#DC2626]" />
            </div>

            <form
              onSubmit={handleAgregarLote}
              className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 grid grid-cols-2 sm:grid-cols-6 gap-3 items-end"
            >
              <div>
                <label htmlFor="lt-sku" className={labelCls}>
                  SKU *
                </label>
                <input
                  id="lt-sku"
                  required
                  autoComplete="off"
                  value={nuevoLote.sku}
                  onChange={(e) => setNuevoLote({ ...nuevoLote, sku: e.target.value.toUpperCase() })}
                  placeholder="NILS-ZAP-40"
                  className={`${fieldCls} font-mono uppercase`}
                />
              </div>
              <div className="col-span-2">
                <label htmlFor="lt-nombre" className={labelCls}>
                  Producto *
                </label>
                <input
                  id="lt-nombre"
                  required
                  value={nuevoLote.nombre_producto}
                  onChange={(e) => setNuevoLote({ ...nuevoLote, nombre_producto: e.target.value })}
                  className={fieldCls}
                />
              </div>
              <div>
                <label htmlFor="lt-apta" className={labelCls}>
                  Stock apto
                </label>
                <input
                  id="lt-apta"
                  type="number"
                  min={0}
                  value={nuevoLote.cantidad_apta}
                  onChange={(e) => setNuevoLote({ ...nuevoLote, cantidad_apta: e.target.value })}
                  className={`${fieldCls} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="lt-dan" className={labelCls}>
                  Dañado
                </label>
                <input
                  id="lt-dan"
                  type="number"
                  min={0}
                  value={nuevoLote.cantidad_danada}
                  onChange={(e) => setNuevoLote({ ...nuevoLote, cantidad_danada: e.target.value })}
                  className={`${fieldCls} tabular-nums`}
                />
              </div>
              <button
                type="submit"
                className="bg-[#111827] dark:bg-[#FACC15] text-[#FACC15] dark:text-[#111827] font-extrabold py-2.5 rounded-lg cursor-pointer"
              >
                Ingresar lote
              </button>
            </form>

            <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
                <h2 className="font-bold text-sm flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#EAB308]" />
                  Inventario propio en almacén Dely Veloz
                </h2>
                <div className="relative">
                  <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-2.5" />
                  <label htmlFor="buscar-inv" className="sr-only">
                    Buscar producto
                  </label>
                  <input
                    id="buscar-inv"
                    type="search"
                    value={busquedaInv}
                    onChange={(e) => setBusquedaInv(e.target.value)}
                    placeholder="Buscar SKU o producto…"
                    className={`${fieldCls} pl-9 py-2 !w-56`}
                  />
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[10px] tracking-wide text-zinc-500">
                    <tr>
                      <th className="px-3 py-2.5">SKU</th>
                      <th className="px-3 py-2.5">Producto</th>
                      <th className="px-3 py-2.5 text-right">Disponible</th>
                      <th className="px-3 py-2.5 text-right">Reservado</th>
                      <th className="px-3 py-2.5 text-right">Dañado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                    {inventarioFiltrado.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-10 text-center">
                          <Boxes className="w-8 h-8 mx-auto text-zinc-300 dark:text-zinc-700" />
                          <p className="font-extrabold mt-2 text-sm">Sin productos en almacén</p>
                          <p className="text-zinc-500 mt-1">
                            Registra tu primer lote arriba. El stock se reserva al crear un pedido y se descuenta al entregar.
                          </p>
                        </td>
                      </tr>
                    )}
                    {inventarioFiltrado.map((p) => (
                      <tr key={p.id_producto} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/60">
                        <td className="px-3 py-2.5 font-mono font-bold">{p.sku}</td>
                        <td className="px-3 py-2.5 font-medium">{p.nombre_producto}</td>
                        <td className="px-3 py-2.5 text-right font-black text-emerald-600 tabular-nums">{p.stock_disponible}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-[#EAB308] tabular-nums">{p.stock_reservado}</td>
                        <td className="px-3 py-2.5 text-right font-bold text-[#DC2626] tabular-nums">{p.stock_danado}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ===================== REPORTES ===================== */}
        {tab === 'reportes' && (
          <section className="space-y-4">
            <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-3">
              <Kpi icon={Wallet} label="COD cobrado (entregados)" value={money(kpis.codCobrado)} accent="border-t-[#FACC15]" />
              <Kpi icon={Truck} label="Fletes del periodo" value={money(kpis.totalFletes)} sub="Todos los pedidos" accent="border-t-zinc-400" />
              <Kpi icon={Ban} label="Fletes descontados" value={money(kpis.fletesDescontados)} sub="Pagados por mi marca" accent="border-t-[#DC2626]" tone="text-[#DC2626]" />
              <Kpi icon={CheckCircle2} label="Saldo a liquidar" value={money(kpis.saldo)} sub="Estimado, sujeto a cierre" accent="border-t-emerald-500" tone="text-emerald-600" />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <article className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="h-2 bg-[#FACC15]" />
                <div className="p-5 space-y-3">
                  <FileText className="w-8 h-8 text-[#111827] dark:text-[#FACC15]" />
                  <h3 className="font-black">Reporte PDF Estándar</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Encabezado con los logos de Dely Veloz Express y de {nombreMarca}, resumen operativo y tabla de pedidos con
                    flete, contraentrega y estado final.
                  </p>
                  <button
                    type="button"
                    onClick={handlePdfEstandar}
                    disabled={envios.length === 0}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#111827] hover:bg-zinc-800 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-[#FACC15]" />
                    Descargar PDF Estándar
                  </button>
                </div>
              </article>

              <article className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden">
                <div className="h-2 bg-[#DC2626]" />
                <div className="p-5 space-y-3">
                  <FileCheck2 className="w-8 h-8 text-[#DC2626]" />
                  <h3 className="font-black">Reporte PDF Súper Detallado</h3>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Auditoría completa por pedido: escaneos por sede, llamadas previas registradas, motivos de incidencia y fotos
                    geolocalizadas de la entrega.
                  </p>
                  <button
                    type="button"
                    disabled={generandoPdf || envios.length === 0}
                    onClick={handlePdfSuperDetallado}
                    className="flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
                  >
                    {generandoPdf ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCheck2 className="w-4 h-4" />}
                    {generandoPdf ? 'Generando…' : 'Descargar PDF Súper Detallado'}
                  </button>
                </div>
              </article>
            </div>
            {envios.length === 0 && (
              <p className="text-xs text-zinc-500">Los reportes se habilitan cuando registres tu primer pedido.</p>
            )}
          </section>
        )}
      </main>

      <EtiquetaTermicaModal pedido={etiquetaPedido} onClose={() => setEtiquetaPedido(null)} />
      <CargaMasivaModal
        open={modalMasiva}
        onClose={() => setModalMasiva(false)}
        idConvenio={convenio?.id_convenio}
        onSuccess={cargarTodo}
      />
    </div>
  );
}
