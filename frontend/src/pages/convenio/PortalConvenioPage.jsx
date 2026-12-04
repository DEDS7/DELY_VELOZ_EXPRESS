import { useEffect, useState } from 'react';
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

export default function PortalConvenioPage() {
  const { user, convenio, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();

  const [tab, setTab] = useState('envios');
  const [envios, setEnvios] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [etiquetaPedido, setEtiquetaPedido] = useState(null);
  const [modalMasiva, setModalMasiva] = useState(false);
  const [generandoPdf, setGenerandoPdf] = useState(false);

  const [nuevoEnvio, setNuevoEnvio] = useState({
    codigo_externo: '',
    destinatario_dni: '',
    destinatario_nombre: '',
    destinatario_telefono: '',
    sede_destino: 'JULIACA',
    sector_entrega: 'URBANO CENTRAL',
    direccion_entrega: '',
    descripcion_contenido: '',
    es_contraentrega: 0,
    monto_producto_cobrar: 0,
    id_producto_stock: '',
    cantidad_stock: 1,
  });

  const [nuevoLote, setNuevoLote] = useState({
    sku: '',
    nombre_producto: '',
    cantidad_apta: 0,
    cantidad_danada: 0,
  });

  const cargarTodo = () => {
    api.get('/encomiendas').then(({ data }) => data.ok && setEnvios(data.encomiendas)).catch(() => {});
    api.get('/encomiendas/inventario').then(({ data }) => data.ok && setInventario(data.productos)).catch(() => {});
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  const consultarReniec = async () => {
    if (!/^\d{8}$/.test(nuevoEnvio.destinatario_dni)) return alert('DNI debe tener 8 dígitos');
    try {
      const { data } = await api.get(`/consultas/dni/${nuevoEnvio.destinatario_dni}`);
      setNuevoEnvio((p) => ({ ...p, destinatario_nombre: data.nombre_completo || p.destinatario_nombre }));
    } catch {
      alert('No se pudo consultar RENIEC; ingresa el nombre manualmente.');
    }
  };

  const handleCrearEnvio = async (e) => {
    e.preventDefault();
    try {
      const items_stock = nuevoEnvio.id_producto_stock
        ? [{ id_producto: Number(nuevoEnvio.id_producto_stock), cantidad: Number(nuevoEnvio.cantidad_stock) || 1 }]
        : [];
      const { data } = await api.post('/encomiendas', { ...nuevoEnvio, items_stock });
      alert(`Envío registrado: ${data.codigo_interno}`);
      setNuevoEnvio({
        codigo_externo: '',
        destinatario_dni: '',
        destinatario_nombre: '',
        destinatario_telefono: '',
        sede_destino: 'JULIACA',
        sector_entrega: 'URBANO CENTRAL',
        direccion_entrega: '',
        descripcion_contenido: '',
        es_contraentrega: 0,
        monto_producto_cobrar: 0,
        id_producto_stock: '',
        cantidad_stock: 1,
      });
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al registrar envío');
    }
  };

  const handleAnular = async (id) => {
    if (!confirm('¿Anular este envío y liberar el stock reservado?')) return;
    try {
      await api.put(`/encomiendas/${id}/anular`, { estado: 'ANULADO' });
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'No se pudo anular');
    }
  };

  const handleAgregarLote = async (e) => {
    e.preventDefault();
    try {
      await api.post('/encomiendas/inventario/lote', nuevoLote);
      setNuevoLote({ sku: '', nombre_producto: '', cantidad_apta: 0, cantidad_danada: 0 });
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al registrar lote');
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
      alert('No se pudo generar el reporte súper detallado.');
    } finally {
      setGenerandoPdf(false);
    }
  };

  const totalFletes = envios.reduce((s, e) => s + Number(e.monto_flete || 0), 0);
  const totalCod = envios.reduce(
    (s, e) => s + (Number(e.es_contraentrega) === 1 ? Number(e.monto_producto_cobrar || 0) : 0),
    0
  );

  return (
    <div className="min-h-screen bg-[#F4F5F7] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      <header className="bg-[#111827] text-white border-b border-zinc-800 px-4 sm:px-6 py-3.5">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandLogo lightText />
            <div className="hidden sm:block border-l border-zinc-700 pl-4">
              <div className="text-xs font-extrabold text-[#FACC15]">
                {convenio?.nombre_comercial || user?.nombre_completo}
              </div>
              <div className="text-[11px] text-zinc-400">
                RUC: {convenio?.ruc || '-'} • Tarifa Cat. {convenio?.categoria_tarifa || 'B'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleDarkMode}
              className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 cursor-pointer"
            >
              {darkMode ? <Sun className="w-4 h-4 text-[#FACC15]" /> : <Moon className="w-4 h-4 text-zinc-300" />}
            </button>
            <button
              onClick={() => {
                logout();
                navigate('/login');
              }}
              className="bg-[#DC2626] hover:bg-red-700 text-white px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Salir
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-4 sm:p-6 space-y-6">
        {/* Resumen Rápido */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Total Envíos</p>
            <p className="text-2xl font-black tabular-nums mt-0.5">{envios.length}</p>
          </div>
          <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Entregados</p>
            <p className="text-2xl font-black text-emerald-600 tabular-nums mt-0.5">
              {envios.filter((e) => e.estado_actual === 'ENTREGADO').length}
            </p>
          </div>
          <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Total Fletes</p>
            <p className="text-2xl font-black tabular-nums mt-0.5">S/ {totalFletes.toFixed(2)}</p>
          </div>
          <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800">
            <p className="text-xs text-zinc-500">Contraentrega (COD)</p>
            <p className="text-2xl font-black text-[#DC2626] tabular-nums mt-0.5">S/ {totalCod.toFixed(2)}</p>
          </div>
        </div>

        {/* Barra de Acciones y Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              onClick={() => setTab('envios')}
              className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                tab === 'envios'
                  ? 'bg-[#111827] text-[#FACC15]'
                  : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
              }`}
            >
              Mis Envíos y Etiquetas
            </button>
            <button
              onClick={() => setTab('inventario')}
              className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
                tab === 'inventario'
                  ? 'bg-[#111827] text-[#FACC15]'
                  : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
              }`}
            >
              Inventario en Almacén ({inventario.length})
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setModalMasiva(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs font-extrabold cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Carga Masiva Excel/CSV
            </button>
            <button
              type="button"
              onClick={handlePdfEstandar}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#111827] hover:bg-zinc-800 text-white text-xs font-bold cursor-pointer"
            >
              <FileText className="w-4 h-4 text-[#FACC15]" />
              PDF Estándar
            </button>
            <button
              type="button"
              disabled={generandoPdf}
              onClick={handlePdfSuperDetallado}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#DC2626] hover:bg-red-700 text-white text-xs font-bold disabled:opacity-60 cursor-pointer"
            >
              <FileCheck2 className="w-4 h-4" />
              {generandoPdf ? 'Generando...' : 'PDF Súper Detallado'}
            </button>
          </div>
        </div>

        {tab === 'envios' ? (
          <>
            {/* Formulario Nuevo Envío */}
            <form
              onSubmit={handleCrearEnvio}
              className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs"
            >
              <h3 className="font-extrabold text-sm flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-[#DC2626]" />
                Registrar Nuevo Pedido
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <input
                  placeholder="Código Externo (ej. TEMU-123)"
                  value={nuevoEnvio.codigo_externo}
                  onChange={(e) => setNuevoEnvio({ ...nuevoEnvio, codigo_externo: e.target.value })}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent font-mono"
                />
                <div className="flex gap-1">
                  <input
                    placeholder="DNI Destinatario"
                    maxLength={8}
                    value={nuevoEnvio.destinatario_dni}
                    onChange={(e) => setNuevoEnvio({ ...nuevoEnvio, destinatario_dni: e.target.value.replace(/\D/g, '') })}
                    className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={consultarReniec}
                    className="bg-[#111827] text-[#FACC15] px-2.5 rounded-lg font-bold cursor-pointer"
                    title="Consultar RENIEC"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                </div>
                <input
                  required
                  placeholder="Nombre Destinatario *"
                  value={nuevoEnvio.destinatario_nombre}
                  onChange={(e) => setNuevoEnvio({ ...nuevoEnvio, destinatario_nombre: e.target.value })}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
                <input
                  required
                  placeholder="Teléfono Destinatario *"
                  value={nuevoEnvio.destinatario_telefono}
                  onChange={(e) => setNuevoEnvio({ ...nuevoEnvio, destinatario_telefono: e.target.value })}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent tabular-nums"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <select
                  value={nuevoEnvio.sede_destino}
                  onChange={(e) => setNuevoEnvio({ ...nuevoEnvio, sede_destino: e.target.value })}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-bold"
                >
                  <option value="JULIACA">JULIACA</option>
                  <option value="AZANGARO">AZANGARO</option>
                  <option value="LAMPA">LAMPA</option>
                </select>
                <input
                  required
                  placeholder="Dirección de Entrega *"
                  value={nuevoEnvio.direccion_entrega}
                  onChange={(e) => setNuevoEnvio({ ...nuevoEnvio, direccion_entrega: e.target.value })}
                  className="sm:col-span-2 border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
                <input
                  required
                  placeholder="Contenido del paquete *"
                  value={nuevoEnvio.descripcion_contenido}
                  onChange={(e) => setNuevoEnvio({ ...nuevoEnvio, descripcion_contenido: e.target.value })}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-center">
                <select
                  value={nuevoEnvio.id_producto_stock}
                  onChange={(e) => setNuevoEnvio({ ...nuevoEnvio, id_producto_stock: e.target.value })}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900"
                >
                  <option value="">(Opcional) Descontar de Stock...</option>
                  {inventario.map((p) => (
                    <option key={p.id_producto} value={p.id_producto}>
                      {p.sku} — {p.nombre_producto} (Disp: {p.stock_disponible})
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-2 font-bold">
                  <input
                    type="checkbox"
                    checked={Number(nuevoEnvio.es_contraentrega) === 1}
                    onChange={(e) => setNuevoEnvio({ ...nuevoEnvio, es_contraentrega: e.target.checked ? 1 : 0 })}
                  />
                  Es Contraentrega (COD)
                </label>
                <input
                  type="number"
                  step="0.50"
                  disabled={Number(nuevoEnvio.es_contraentrega) !== 1}
                  placeholder="Monto COD (S/)"
                  value={nuevoEnvio.monto_producto_cobrar}
                  onChange={(e) => setNuevoEnvio({ ...nuevoEnvio, monto_producto_cobrar: e.target.value })}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent tabular-nums disabled:opacity-40"
                />
                <button
                  type="submit"
                  className="bg-[#111827] dark:bg-[#FACC15] text-white dark:text-[#111827] font-extrabold py-2.5 rounded-lg cursor-pointer"
                >
                  Registrar Envío
                </button>
              </div>
            </form>

            {/* Tabla de Envíos */}
            <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
              <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 font-bold text-sm flex items-center gap-2">
                <Package className="w-4 h-4 text-[#EAB308]" />
                Mis Envíos Registrados ({envios.length})
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
                  <tr>
                    <th className="p-3">Código</th>
                    <th className="p-3">Destinatario</th>
                    <th className="p-3">Sede</th>
                    <th className="p-3">Flete</th>
                    <th className="p-3">COD</th>
                    <th className="p-3">Estado</th>
                    <th className="p-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {envios.map((e) => (
                    <tr key={e.id_encomienda} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                      <td className="p-3 font-mono font-bold tabular-nums">
                        {e.codigo_interno}
                        {e.codigo_externo && (
                          <div className="text-[10px] text-zinc-400 font-normal">{e.codigo_externo}</div>
                        )}
                      </td>
                      <td className="p-3 font-medium">{e.destinatario_nombre}</td>
                      <td className="p-3 font-bold">{e.sede_destino}</td>
                      <td className="p-3 tabular-nums">S/ {Number(e.monto_flete).toFixed(2)}</td>
                      <td className="p-3 tabular-nums">
                        {Number(e.es_contraentrega) === 1
                          ? `S/ ${Number(e.monto_producto_cobrar).toFixed(2)}`
                          : '-'}
                      </td>
                      <td className="p-3 font-extrabold text-zinc-800 dark:text-[#FACC15]">
                        {String(e.estado_actual).replaceAll('_', ' ')}
                      </td>
                      <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEtiquetaPedido(e)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> 10×10
                        </button>
                        {!['ENTREGADO', 'ANULADO', 'DEVUELTO_ORIGEN'].includes(e.estado_actual) && (
                          <button
                            type="button"
                            onClick={() => handleAnular(e.id_encomienda)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-50 text-[#DC2626] font-bold cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" /> Anular
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <div className="space-y-4">
            <form
              onSubmit={handleAgregarLote}
              className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs"
            >
              <div>
                <label className="block font-bold mb-1">SKU</label>
                <input
                  required
                  value={nuevoLote.sku}
                  onChange={(e) => setNuevoLote({ ...nuevoLote, sku: e.target.value })}
                  placeholder="NILS-ZAP-40"
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent font-mono uppercase"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold mb-1">Producto</label>
                <input
                  required
                  value={nuevoLote.nombre_producto}
                  onChange={(e) => setNuevoLote({ ...nuevoLote, nombre_producto: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Stock Apto</label>
                <input
                  type="number"
                  min={0}
                  value={nuevoLote.cantidad_apta}
                  onChange={(e) => setNuevoLote({ ...nuevoLote, cantidad_apta: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="bg-[#111827] dark:bg-[#FACC15] text-white dark:text-[#111827] font-extrabold py-2.5 rounded-lg cursor-pointer"
              >
                + Ingresar Lote
              </button>
            </form>

            <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
              <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 font-bold text-sm flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#EAB308]" />
                Stock en Almacén Dely Veloz
              </div>
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
                  <tr>
                    <th className="p-3">SKU</th>
                    <th className="p-3">Producto</th>
                    <th className="p-3">Disponible</th>
                    <th className="p-3">Reservado</th>
                    <th className="p-3">Dañado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {inventario.map((p) => (
                    <tr key={p.id_producto}>
                      <td className="p-3 font-mono font-bold">{p.sku}</td>
                      <td className="p-3 font-medium">{p.nombre_producto}</td>
                      <td className="p-3 font-black text-emerald-600 tabular-nums">{p.stock_disponible}</td>
                      <td className="p-3 font-bold text-amber-600 tabular-nums">{p.stock_reservado}</td>
                      <td className="p-3 font-bold text-red-600 tabular-nums">{p.stock_danado}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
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
