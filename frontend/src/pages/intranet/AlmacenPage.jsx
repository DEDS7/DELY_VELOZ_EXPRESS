import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  PackageCheck,
  ScanBarcode,
  Layers,
  Printer,
  FileSpreadsheet,
  Ban,
  Volume2,
  Box,
  CheckCircle2,
  Search,
  Plus,
  X,
  Camera,
  Clock,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import EtiquetaTermicaModal from '../../components/EtiquetaTermicaModal';
import CargaMasivaModal from '../../components/CargaMasivaModal';
import CamaraScannerModal from '../../components/CamaraScannerModal';
import { PageHeader, TabBar, SectionCard, inputCls, labelCls } from '../../components/intranet/IntranetUI';
import { ESTADO_META, getEstadoMeta } from '../../utils/estadosPedido';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import api from '../../api/axios';

function reproducirBeep(exito) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (exito) {
      osc.frequency.value = 1046;
      osc.type = 'sine';
      gain.gain.value = 0.15;
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } else {
      osc.frequency.value = 210;
      osc.type = 'sawtooth';
      gain.gain.value = 0.22;
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    }
  } catch {
    // Ignorar
  }
}

const fmtFechaHora = (v) => {
  if (!v) return '-';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
};

export default function AlmacenPage() {
  const { sedeActiva } = useAuth();
  const scanInputRef = useRef(null);
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = ['escaner', 'stock', 'valijas'].includes(tabParam) ? tabParam : 'escaner';
  const setTab = (t) => setSearchParams({ tab: t });

  const [encomiendas, setEncomiendas] = useState([]);
  const [convenios, setConvenios] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [valijas, setValijas] = useState([]);
  const [etiquetaPedido, setEtiquetaPedido] = useState(null);
  const [modalMasiva, setModalMasiva] = useState(false);
  const [camaraModo, setCamaraModo] = useState(null); // null | 'escaner' | { valijaId }

  const [busquedaPaq, setBusquedaPaq] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('TODOS');
  const [busquedaSku, setBusquedaSku] = useState('');
  const [mostrarFormLote, setMostrarFormLote] = useState(false);
  const [mostrarFormValija, setMostrarFormValija] = useState(false);

  const [historialModal, setHistorialModal] = useState(null);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [fotoAmpliada, setFotoAmpliada] = useState(null);
  const apiRoot = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/api$/, '');

  const [escaneo, setEscaneo] = useState({
    codigo: '',
    etapa: 'ADMISION_ALMACEN',
    sede_operacion: sedeActiva !== 'TODAS' ? sedeActiva : 'JULIACA',
    observacion: '',
  });
  const [msgEscaneo, setMsgEscaneo] = useState(null);

  const [lote, setLote] = useState({
    id_convenio: '',
    sku: '',
    nombre_producto: '',
    cantidad_apta: 0,
    cantidad_danada: 0,
    bolsas_marca: 0,
  });

  const [valijaForm, setValijaForm] = useState({
    codigo_valija: '',
    guia_remision: '',
    sede_origen: 'JULIACA',
    sede_destino: 'AZANGARO',
    ids_encomiendas: [],
  });
  const [verifCodigo, setVerifCodigo] = useState({});

  const cargarTodo = useCallback(() => {
    api.get('/encomiendas', { params: { sede: sedeActiva } }).then(({ data }) => data.ok && setEncomiendas(data.encomiendas)).catch(() => {});
    api.get('/comercial/convenios').then(({ data }) => data.ok && setConvenios(data.convenios)).catch(() => {});
    api.get('/encomiendas/inventario').then(({ data }) => data.ok && setInventario(data.productos)).catch(() => {});
    api.get('/encomiendas/valijas').then(({ data }) => data.ok && setValijas(data.valijas)).catch(() => {});
  }, [sedeActiva]);

  useEffect(() => {
    cargarTodo();
    if (sedeActiva !== 'TODAS') {
      setEscaneo((p) => ({ ...p, sede_operacion: sedeActiva }));
    }
  }, [sedeActiva, cargarTodo]);

  useRealtimeSync(cargarTodo, 8000);

  const encomiendasFiltradas = useMemo(() => {
    const q = busquedaPaq.trim().toLowerCase();
    return encomiendas.filter((e) => {
      if (filtroEstado !== 'TODOS' && e.estado_actual !== filtroEstado) return false;
      if (!q) return true;
      return (
        String(e.codigo_interno || '').toLowerCase().includes(q) ||
        String(e.codigo_externo || '').toLowerCase().includes(q) ||
        String(e.destinatario_nombre || '').toLowerCase().includes(q)
      );
    });
  }, [encomiendas, busquedaPaq, filtroEstado]);

  const inventarioFiltrado = useMemo(() => {
    const q = busquedaSku.trim().toLowerCase();
    if (!q) return inventario;
    return inventario.filter(
      (p) =>
        String(p.sku || '').toLowerCase().includes(q) ||
        String(p.nombre_producto || '').toLowerCase().includes(q) ||
        String(p.nombre_comercial || '').toLowerCase().includes(q)
    );
  }, [inventario, busquedaSku]);

  const procesarEscaneo = async (codigoRaw) => {
    const limpio = String(codigoRaw || '').trim();
    if (!limpio) return;
    setMsgEscaneo(null);
    try {
      const { data } = await api.post('/encomiendas/escanear', {
        ...escaneo,
        codigo: limpio,
      });
      reproducirBeep(true);
      setMsgEscaneo({
        ok: true,
        texto: `${data.codigo_interno}: ${data.message} → ${getEstadoMeta(data.nuevo_estado).label}`,
      });
      setEscaneo((p) => ({ ...p, codigo: '' }));
      scanInputRef.current?.focus();
      cargarTodo();
    } catch (err) {
      reproducirBeep(false);
      setMsgEscaneo({
        ok: false,
        texto: err.response?.data?.message || 'Error al escanear código',
      });
      setEscaneo((p) => ({ ...p, codigo: '' }));
      scanInputRef.current?.focus();
    }
  };

  const handleEscanear = async (e) => {
    e.preventDefault();
    await procesarEscaneo(escaneo.codigo);
  };

  const abrirHistorial = async (enc) => {
    setCargandoHistorial(true);
    setHistorialModal({ enc, data: null });
    try {
      const { data } = await api.get(`/operaciones/pedido-historial/${enc.id_encomienda}`);
      setHistorialModal({ enc, data });
    } catch {
      alert('No se pudo cargar la trazabilidad del pedido');
      setHistorialModal(null);
    } finally {
      setCargandoHistorial(false);
    }
  };

  const handleAgregarLote = async (e) => {
    e.preventDefault();
    try {
      await api.post('/encomiendas/inventario/lote', lote);
      setLote({ id_convenio: lote.id_convenio, sku: '', nombre_producto: '', cantidad_apta: 0, cantidad_danada: 0, bolsas_marca: 0 });
      setMostrarFormLote(false);
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al agregar lote');
    }
  };

  const toggleValijaItem = (idEnc) => {
    setValijaForm((prev) => {
      const exists = prev.ids_encomiendas.includes(idEnc);
      return {
        ...prev,
        ids_encomiendas: exists
          ? prev.ids_encomiendas.filter((x) => x !== idEnc)
          : [...prev.ids_encomiendas, idEnc],
      };
    });
  };

  const handleCrearValija = async (e) => {
    e.preventDefault();
    try {
      await api.post('/encomiendas/valijas', valijaForm);
      setValijaForm({ codigo_valija: '', guia_remision: '', sede_origen: 'JULIACA', sede_destino: 'AZANGARO', ids_encomiendas: [] });
      setMostrarFormValija(false);
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al crear valija');
    }
  };

  const handleVerificarValija = async (idValija) => {
    const cod = verifCodigo[idValija];
    if (!cod) return;
    try {
      const { data } = await api.post(`/encomiendas/valijas/${idValija}/verificar`, { codigo: cod });
      reproducirBeep(true);
      alert(data.message);
      setVerifCodigo((p) => ({ ...p, [idValija]: '' }));
      cargarTodo();
    } catch (err) {
      reproducirBeep(false);
      alert(err.response?.data?.message || 'Paquete no pertenece a la valija');
    }
  };

  const handleAnular = async (id) => {
    if (!confirm('¿Anular pedido y liberar stock reservado?')) return;
    await api.put(`/encomiendas/${id}/anular`, { estado: 'ANULADO' }).catch(() => {});
    cargarTodo();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={PackageCheck}
        title="Almacén, Stock por SKU, Valijas y Escáner"
        subtitle="Control de escaneo antiduplicados (pistola USB y cámara), inventario por convenio y armado de valijas"
        actions={
          <button
            type="button"
            onClick={() => setModalMasiva(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs sm:text-sm font-extrabold cursor-pointer transition"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Carga Masiva Excel / CSV
          </button>
        }
      />

      <TabBar
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'escaner', label: 'Escáner Continuo', count: encomiendas.length },
          { id: 'stock', label: 'Stock por SKU', count: inventario.length },
          { id: 'valijas', label: 'Valijas / Shippers', count: valijas.length },
        ]}
      />

      {tab === 'escaner' && (
        <div className="space-y-6">
          <SectionCard
            title="Estación de Escaneo Continuo (Pistola USB / Cámara)"
            icon={ScanBarcode}
            actions={
              <span className="inline-flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-bold">
                <Volume2 className="w-4 h-4" /> Alerta Sonora Activa
              </span>
            }
          >
            <form onSubmit={handleEscanear} className="p-5 sm:p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Etapa de Escaneo</label>
                  <select
                    value={escaneo.etapa}
                    onChange={(e) => setEscaneo({ ...escaneo, etapa: e.target.value })}
                    className={`${inputCls} font-bold`}
                  >
                    <option value="ADMISION_ALMACEN">1. Admisión en Hub / Origen</option>
                    <option value="DESPACHO_INTERPROVINCIAL">2. Despacho a Destino</option>
                    <option value="ARRIBO_SEDE">3. Arribo a Agencia Destino</option>
                    <option value="SALIDA_RUTA">4. Salida a Ruta de Reparto</option>
                    <option value="RETORNO_ALMACEN">5. Retorno a Almacén</option>
                  </select>
                </div>

                <div>
                  <label className={labelCls}>Sede de Operación</label>
                  <select
                    value={escaneo.sede_operacion}
                    onChange={(e) => setEscaneo({ ...escaneo, sede_operacion: e.target.value })}
                    className={`${inputCls} font-bold`}
                  >
                    <option value="JULIACA">JULIACA</option>
                    <option value="AZANGARO">AZÁNGARO</option>
                    <option value="LAMPA">LAMPA</option>
                  </select>
                </div>

                <div className="flex items-end">
                  <button
                    type="submit"
                    className="w-full bg-[#DC2626] hover:bg-red-700 text-white font-extrabold py-2.5 px-4 rounded-lg text-sm cursor-pointer transition"
                  >
                    Registrar Escaneo
                  </button>
                </div>
              </div>

              {/* Barra de escaneo USB/manual + botón visible de Escanear con Cámara */}
              <div className="flex flex-col sm:flex-row gap-3">
                <input
                  ref={scanInputRef}
                  autoFocus
                  value={escaneo.codigo}
                  onChange={(e) => setEscaneo({ ...escaneo, codigo: e.target.value })}
                  placeholder="Escanea con pistola USB o digita código + Enter..."
                  className="flex-1 border-2 border-[#FACC15] rounded-xl px-4 py-3 text-sm sm:text-base font-mono font-bold bg-zinc-50 dark:bg-zinc-900 focus:outline-none tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => {
                    setMsgEscaneo(null);
                    setCamaraModo('escaner');
                  }}
                  className="shrink-0 bg-[#111827] hover:bg-zinc-800 text-[#FACC15] font-extrabold py-3 px-5 rounded-xl text-sm cursor-pointer transition inline-flex items-center justify-center gap-2 shadow-xs"
                >
                  <Camera className="w-4 h-4" />
                  Escanear con Cámara
                </button>
              </div>

              {msgEscaneo ? (
                <div
                  className={`p-4 rounded-xl font-bold text-xs sm:text-sm border ${
                    msgEscaneo.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 text-emerald-800 dark:text-emerald-200'
                      : 'bg-red-50 dark:bg-red-950/60 border-red-300 text-[#DC2626] dark:text-red-300'
                  }`}
                >
                  {msgEscaneo.texto}
                </div>
              ) : null}
            </form>
          </SectionCard>

          <SectionCard>
            <div className="px-5 sm:px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busquedaPaq}
                  onChange={(e) => setBusquedaPaq(e.target.value)}
                  placeholder="Filtrar por código interno, externo o destinatario..."
                  className={`${inputCls} pl-10`}
                />
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  aria-label="Filtrar por estado logístico"
                  value={filtroEstado}
                  onChange={(e) => setFiltroEstado(e.target.value)}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 text-xs font-bold bg-white dark:bg-zinc-900"
                >
                  <option value="TODOS">Todos los estados</option>
                  {Object.entries(ESTADO_META).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v.label}
                    </option>
                  ))}
                </select>
                <span className="text-xs text-zinc-500 font-semibold tabular-nums">
                  {encomiendasFiltradas.length} paquetes
                </span>
              </div>
            </div>

            {/* Vista Móvil (< md): Tarjetas compactas y legibles sin recorte */}
            <div className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
              {encomiendasFiltradas.length === 0 ? (
                <p className="p-8 text-center text-xs text-zinc-400">No hay paquetes que coincidan con el filtro.</p>
              ) : (
                encomiendasFiltradas.map((e) => {
                  const meta = getEstadoMeta(e.estado_actual);
                  const esFinal = ['ENTREGADO', 'DEVUELTO_ORIGEN', 'ANULADO'].includes(e.estado_actual);
                  return (
                    <div key={e.id_encomienda} className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-mono font-black text-sm tabular-nums text-zinc-900 dark:text-[#FACC15]">
                            {e.codigo_interno}
                          </p>
                          {e.codigo_externo ? (
                            <p className="font-mono text-[11px] text-zinc-400 tabular-nums truncate">
                              {e.codigo_externo}
                            </p>
                          ) : null}
                        </div>
                        <span className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-bold truncate text-zinc-900 dark:text-white">{e.destinatario_nombre}</p>
                          <p className="text-[11px] text-zinc-500">
                            {e.convenio_nombre || 'Regular'} · <strong>{e.sede_destino}</strong>
                          </p>
                        </div>
                        <span className="shrink-0 font-black tabular-nums text-sm">
                          S/ {Number(e.monto_flete).toFixed(2)}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setEtiquetaPedido(e)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#111827] text-[#FACC15] text-xs font-bold cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" /> 10×10
                        </button>
                        <button
                          type="button"
                          onClick={() => abrirHistorial(e)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-bold cursor-pointer"
                        >
                          <Clock className="w-3.5 h-3.5" /> Trazabilidad
                        </button>
                        {!esFinal ? (
                          <button
                            type="button"
                            onClick={() => handleAnular(e.id_encomienda)}
                            className="inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/60 text-[#DC2626] text-xs font-bold cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" /> Anular
                          </button>
                        ) : null}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Vista Escritorio (>= md): Tabla espaciosa */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                  <tr>
                    <th className="px-5 py-3.5">Código</th>
                    <th className="px-5 py-3.5">Destinatario / Convenio</th>
                    <th className="px-5 py-3.5">Sede</th>
                    <th className="px-5 py-3.5">Flete</th>
                    <th className="px-5 py-3.5">Estado</th>
                    <th className="px-5 py-3.5 text-right">Etiqueta / Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {encomiendasFiltradas.map((e) => {
                    const meta = getEstadoMeta(e.estado_actual);
                    const esFinal = ['ENTREGADO', 'DEVUELTO_ORIGEN', 'ANULADO'].includes(e.estado_actual);
                    return (
                      <tr key={e.id_encomienda} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                        <td className="px-5 py-3.5 font-mono font-bold tabular-nums whitespace-nowrap">
                          {e.codigo_interno}
                          {e.codigo_externo ? (
                            <div className="text-[11px] font-normal text-zinc-400">{e.codigo_externo}</div>
                          ) : null}
                        </td>
                        <td className="px-5 py-3.5 font-medium">
                          {e.destinatario_nombre}
                          <div className="text-[11px] text-zinc-400">{e.convenio_nombre || 'Regular'}</div>
                        </td>
                        <td className="px-5 py-3.5 font-bold">{e.sede_destino}</td>
                        <td className="px-5 py-3.5 tabular-nums font-semibold whitespace-nowrap">
                          S/ {Number(e.monto_flete).toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-extrabold ${meta.cls}`}>
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => abrirHistorial(e)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-[#EAB308] text-xs font-bold cursor-pointer transition"
                          >
                            <Clock className="w-3.5 h-3.5" /> Historial
                          </button>
                          <button
                            type="button"
                            onClick={() => setEtiquetaPedido(e)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] text-[#FACC15] text-xs font-bold cursor-pointer hover:bg-zinc-800 transition"
                          >
                            <Printer className="w-3.5 h-3.5" /> 10×10
                          </button>
                          {!esFinal ? (
                            <button
                              type="button"
                              onClick={() => handleAnular(e.id_encomienda)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/60 text-[#DC2626] text-xs font-bold cursor-pointer"
                            >
                              <Ban className="w-3.5 h-3.5" /> Anular
                            </button>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      {tab === 'stock' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-zinc-500">
              Control de stock disponible, reservado, dañado y bolsas de marca por convenio.
            </p>
            <button
              type="button"
              onClick={() => setMostrarFormLote((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111827] dark:bg-[#FACC15] text-[#FACC15] dark:text-[#111827] text-xs font-extrabold cursor-pointer"
            >
              {mostrarFormLote ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {mostrarFormLote ? 'Cerrar Ingreso' : 'Ingresar Lote SKU'}
            </button>
          </div>

          {mostrarFormLote ? (
            <SectionCard title="Ingreso de Lotes por Marca / Convenio" icon={Layers}>
              <form onSubmit={handleAgregarLote} className="p-6 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>Convenio / Marca *</label>
                    <select
                      required
                      value={lote.id_convenio}
                      onChange={(e) => setLote({ ...lote, id_convenio: e.target.value })}
                      className={inputCls}
                    >
                      <option value="">Selecciona convenio...</option>
                      {convenios.map((c) => (
                        <option key={c.id_convenio} value={c.id_convenio}>
                          {c.nombre_comercial}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Código SKU *</label>
                    <input
                      required
                      placeholder="Ej. POL-NEG-M"
                      value={lote.sku}
                      onChange={(e) => setLote({ ...lote, sku: e.target.value })}
                      className={`${inputCls} font-mono uppercase`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Nombre del Producto *</label>
                    <input
                      required
                      placeholder="Descripción del artículo"
                      value={lote.nombre_producto}
                      onChange={(e) => setLote({ ...lote, nombre_producto: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div>
                    <label className={labelCls}>Unidades Aptas</label>
                    <input
                      type="number"
                      min={0}
                      value={lote.cantidad_apta}
                      onChange={(e) => setLote({ ...lote, cantidad_apta: e.target.value })}
                      className={`${inputCls} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Unidades Dañadas</label>
                    <input
                      type="number"
                      min={0}
                      value={lote.cantidad_danada}
                      onChange={(e) => setLote({ ...lote, cantidad_danada: e.target.value })}
                      className={`${inputCls} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Bolsas de Marca</label>
                    <input
                      type="number"
                      min={0}
                      value={lote.bolsas_marca}
                      onChange={(e) => setLote({ ...lote, bolsas_marca: e.target.value })}
                      className={`${inputCls} tabular-nums`}
                    />
                  </div>
                  <button
                    type="submit"
                    className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold rounded-lg py-2.5 px-4 text-sm cursor-pointer transition"
                  >
                    + Ingresar Lote
                  </button>
                </div>
              </form>
            </SectionCard>
          ) : null}

          <SectionCard>
            <div className="px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[220px] max-w-md">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busquedaSku}
                  onChange={(e) => setBusquedaSku(e.target.value)}
                  placeholder="Buscar por SKU, producto o convenio..."
                  className={`${inputCls} pl-10`}
                />
              </div>
              <span className="text-xs text-zinc-500 font-semibold tabular-nums">
                {inventarioFiltrado.length} SKUs registrados
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                  <tr>
                    <th className="px-5 py-3.5">Convenio</th>
                    <th className="px-5 py-3.5">SKU</th>
                    <th className="px-5 py-3.5">Producto</th>
                    <th className="px-5 py-3.5">Disponible</th>
                    <th className="px-5 py-3.5">Reservado</th>
                    <th className="px-5 py-3.5">Dañado</th>
                    <th className="px-5 py-3.5">Bolsas Marca</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {inventarioFiltrado.map((p) => (
                    <tr key={p.id_producto} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="px-5 py-3.5 font-bold">{p.nombre_comercial}</td>
                      <td className="px-5 py-3.5 font-mono font-bold">{p.sku}</td>
                      <td className="px-5 py-3.5">{p.nombre_producto}</td>
                      <td className="px-5 py-3.5 font-black text-emerald-600 tabular-nums">{p.stock_disponible}</td>
                      <td className="px-5 py-3.5 font-bold text-amber-600 tabular-nums">{p.stock_reservado}</td>
                      <td className="px-5 py-3.5 font-bold text-red-600 tabular-nums">{p.stock_danado}</td>
                      <td className="px-5 py-3.5 tabular-nums">{p.bolsas_marca || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      {tab === 'valijas' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs sm:text-sm text-zinc-500">
              Agrupa encomiendas en shippers/valijas interprovinciales y verifica su contenido al arribo.
            </p>
            <button
              type="button"
              onClick={() => setMostrarFormValija((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#111827] dark:bg-[#FACC15] text-[#FACC15] dark:text-[#111827] text-xs font-extrabold cursor-pointer"
            >
              {mostrarFormValija ? <X className="w-4 h-4" /> : <Box className="w-4 h-4" />}
              {mostrarFormValija ? 'Cerrar' : 'Armar Nueva Valija'}
            </button>
          </div>

          {mostrarFormValija ? (
            <SectionCard title="Armar Nueva Valija / Shipper Interprovincial" icon={Box}>
              <form onSubmit={handleCrearValija} className="p-6 space-y-5 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end">
                  <div>
                    <label className={labelCls}>Código Valija *</label>
                    <input
                      required
                      placeholder="VAL-JUL-001"
                      value={valijaForm.codigo_valija}
                      onChange={(e) => setValijaForm({ ...valijaForm, codigo_valija: e.target.value })}
                      className={`${inputCls} font-mono uppercase`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Guía de Remisión (opcional)</label>
                    <input
                      placeholder="N° Guía"
                      value={valijaForm.guia_remision}
                      onChange={(e) => setValijaForm({ ...valijaForm, guia_remision: e.target.value })}
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Sede Destino</label>
                    <select
                      value={valijaForm.sede_destino}
                      onChange={(e) => setValijaForm({ ...valijaForm, sede_destino: e.target.value })}
                      className={`${inputCls} font-bold`}
                    >
                      <option value="JULIACA">Destino: JULIACA</option>
                      <option value="AZANGARO">Destino: AZÁNGARO</option>
                      <option value="LAMPA">Destino: LAMPA</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold rounded-lg py-2.5 px-4 text-sm cursor-pointer transition"
                  >
                    Crear Valija ({valijaForm.ids_encomiendas.length})
                  </button>
                </div>

                <div className="max-h-48 overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded-xl p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {encomiendas
                    .filter((e) => !['ENTREGADO', 'ANULADO'].includes(e.estado_actual))
                    .slice(0, 30)
                    .map((e) => (
                      <label
                        key={e.id_encomienda}
                        className="flex items-center gap-2.5 p-2 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={valijaForm.ids_encomiendas.includes(e.id_encomienda)}
                          onChange={() => toggleValijaItem(e.id_encomienda)}
                          className="w-4 h-4 accent-[#111827]"
                        />
                        <span className="font-mono font-bold tabular-nums">{e.codigo_interno}</span>
                        <span className="text-zinc-400 truncate">({e.sede_destino})</span>
                      </label>
                    ))}
                </div>
              </form>
            </SectionCard>
          ) : null}

          <div className="space-y-4">
            {valijas.map((v) => (
              <SectionCard key={v.id_valija}>
                <div className="p-6 space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-mono font-black text-base tabular-nums">{v.codigo_valija}</span>
                      <span className="ml-3 text-zinc-500">
                        {v.sede_origen} → {v.sede_destino} {v.guia_remision ? `· Guía: ${v.guia_remision}` : ''}
                      </span>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full font-extrabold tabular-nums ${
                        v.estado === 'VERIFICADA'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-[#FACC15] text-[#111827]'
                      }`}
                    >
                      {v.estado} ({v.items?.filter((i) => i.verificado).length || 0}/{v.items?.length || 0})
                    </span>
                  </div>

                  <div className="flex gap-2.5">
                    <input
                      placeholder="Escanea código para verificar contenido de la valija..."
                      value={verifCodigo[v.id_valija] || ''}
                      onChange={(e) => setVerifCodigo((p) => ({ ...p, [v.id_valija]: e.target.value }))}
                      className={`${inputCls} flex-1 font-mono`}
                    />
                    <button
                      type="button"
                      onClick={() => setCamaraModo({ valijaId: v.id_valija })}
                      title="Escanear con cámara"
                      className="px-3.5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 hover:border-[#EAB308] text-zinc-700 dark:text-[#FACC15] font-bold cursor-pointer inline-flex items-center gap-1"
                    >
                      <Camera className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVerificarValija(v.id_valija)}
                      className="px-5 py-2.5 rounded-lg bg-[#111827] text-[#FACC15] font-bold cursor-pointer hover:bg-zinc-800 transition"
                    >
                      Verificar
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {v.items?.map((it) => (
                      <span
                        key={it.id_item}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono text-xs tabular-nums ${
                          it.verificado
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {it.verificado ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
                        {it.codigo_interno}
                      </span>
                    ))}
                  </div>
                </div>
              </SectionCard>
            ))}
          </div>
        </div>
      )}

      {/* Modal Trazabilidad / Historial del Pedido */}
      {historialModal ? (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111827] max-w-lg w-full rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#111827] text-white flex items-center justify-between">
              <div>
                <h3 className="font-black text-sm text-[#FACC15] flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Trazabilidad · <span className="font-mono tabular-nums">{historialModal.enc.codigo_interno}</span>
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {historialModal.enc.destinatario_nombre} ({historialModal.enc.sede_destino})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistorialModal(null)}
                className="text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[70vh] overflow-y-auto space-y-4 text-xs">
              {cargandoHistorial || !historialModal.data ? (
                <p className="text-center text-zinc-400 py-6">Cargando trazabilidad...</p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
                    <div>
                      <span className="text-zinc-500">Estado actual</span>
                      <p className="font-extrabold mt-0.5">{getEstadoMeta(historialModal.data.pedido.estado_actual).label}</p>
                    </div>
                    <div>
                      <span className="text-zinc-500">Intentos de visita</span>
                      <p className="font-extrabold tabular-nums mt-0.5">
                        {historialModal.data.pedido.intentos_visita} / 2
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    <p className="font-extrabold uppercase tracking-wider text-zinc-500">Escaneos y Eventos en Campo</p>
                    {[
                      ...(historialModal.data.historial || []).map((h) => ({
                        fecha: h.fecha_hora,
                        titulo: h.etapa.replaceAll('_', ' '),
                        detalle: `${h.sede_operacion}${h.observacion ? ` · ${h.observacion}` : ''}`,
                      })),
                      ...(historialModal.data.visitas || []).map((v, idx) => ({
                        fecha: v.fecha_hora,
                        titulo: v.tipo_cierre === 'ENTREGA_EXITOSA' ? 'Entrega Exitosa en Campo' : `Visita Fallida #${idx + 1}`,
                        detalle: v.motivo_incidencia || 'Evidencia geolocalizada registrada',
                      })),
                    ]
                      .sort((a, b) => new Date(a.fecha) - new Date(b.fecha))
                      .map((ev, i) => (
                        <div key={`${ev.fecha}-${i}`} className="border-l-2 border-[#FACC15] pl-3.5 py-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-extrabold">{ev.titulo}</span>
                            <span className="text-[11px] text-zinc-400 tabular-nums">{fmtFechaHora(ev.fecha)}</span>
                          </div>
                          <p className="text-zinc-600 dark:text-zinc-400 mt-0.5">{ev.detalle}</p>
                        </div>
                      ))}
                  </div>

                  {historialModal.data.visitas?.length > 0 ? (
                    <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                      <p className="font-extrabold uppercase tracking-wider text-zinc-500">
                        Evidencias Fotográficas Geolocalizadas ({historialModal.data.visitas.length})
                      </p>
                      {historialModal.data.visitas.map((v, idx) => (
                        <div
                          key={v.id_evidencia || idx}
                          className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`font-extrabold ${
                                v.tipo_cierre === 'ENTREGA_EXITOSA' ? 'text-emerald-600' : 'text-[#DC2626]'
                              }`}
                            >
                              {v.tipo_cierre === 'ENTREGA_EXITOSA' ? 'Entrega Exitosa' : 'Visita Fallida / Incidencia'}
                            </span>
                            <span className="text-[11px] text-zinc-400 tabular-nums">{fmtFechaHora(v.fecha_hora)}</span>
                          </div>
                          {v.motivo_incidencia ? <p className="text-zinc-700 dark:text-zinc-300">{v.motivo_incidencia}</p> : null}
                          <div className="grid grid-cols-2 gap-2.5 pt-1">
                            {[v.foto_1_url, v.foto_2_url].filter(Boolean).map((url, fIdx) => (
                              <button
                                key={url}
                                type="button"
                                onClick={() => setFotoAmpliada(`${apiRoot}${url}`)}
                                className="group relative rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700 cursor-pointer"
                              >
                                <img
                                  src={`${apiRoot}${url}`}
                                  alt={`Evidencia ${fIdx + 1}`}
                                  className="w-full h-24 object-cover group-hover:scale-105 transition-transform"
                                />
                                <span className="absolute bottom-1 right-1 bg-black/75 text-white text-[10px] font-bold px-1.5 py-0.5 rounded">
                                  Ampliar
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {fotoAmpliada ? (
        <div
          onClick={() => setFotoAmpliada(null)}
          className="fixed inset-0 z-[60] bg-black/90 flex items-center justify-center p-4 cursor-pointer"
        >
          <img src={fotoAmpliada} alt="Evidencia ampliada" className="max-w-full max-h-[90vh] rounded-xl shadow-2xl" />
        </div>
      ) : null}

      <EtiquetaTermicaModal pedido={etiquetaPedido} onClose={() => setEtiquetaPedido(null)} />
      <CargaMasivaModal open={modalMasiva} onClose={() => setModalMasiva(false)} onSuccess={cargarTodo} />
      <CamaraScannerModal
        open={Boolean(camaraModo)}
        onClose={() => setCamaraModo(null)}
        continuo={camaraModo === 'escaner'}
        ultimoResultado={camaraModo === 'escaner' ? msgEscaneo : null}
        titulo={camaraModo === 'escaner' ? 'Escáner Continuo con Cámara' : 'Verificar Contenido de Valija'}
        onScan={(cod) => {
          if (camaraModo === 'escaner') {
            procesarEscaneo(cod);
          } else if (camaraModo?.valijaId) {
            const vid = camaraModo.valijaId;
            api
              .post(`/encomiendas/valijas/${vid}/verificar`, { codigo: cod })
              .then(({ data }) => {
                reproducirBeep(true);
                alert(data.message);
                cargarTodo();
              })
              .catch((err) => {
                reproducirBeep(false);
                alert(err.response?.data?.message || 'Paquete no pertenece a la valija');
              });
          }
        }}
      />
    </div>
  );
}
