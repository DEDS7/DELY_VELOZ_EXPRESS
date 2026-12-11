import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Truck,
  UserCheck,
  PhoneCall,
  MapPin,
  AlertTriangle,
  RefreshCw,
  Bike,
  Search,
  Plus,
  X,
  Clock,
  ArrowUpRight,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, TabBar, SectionCard, inputCls, labelCls } from '../../components/intranet/IntranetUI';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import api from '../../api/axios';

const RIDER_INICIAL = {
  numero_documento: '',
  nombre_completo: '',
  telefono: '',
  email: '',
  password: '',
  sede_asignada: 'JULIACA',
  modalidad_flota: 'FIJO',
  sueldo_base: 1200,
};

const ESTADO_META = {
  REGISTRADO: { label: 'Pedido creado', orden: 1, cls: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300' },
  EN_ALMACEN_ORIGEN: { label: 'Admitido en Hub / Origen', orden: 2, cls: 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200' },
  EN_TRANSITO_SEDE: { label: 'Despachado a destino', orden: 3, cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
  EN_ALMACEN_DESTINO: { label: 'Arribado a agencia destino', orden: 4, cls: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200' },
  ASIGNADO_RUTA: { label: 'Agendado', orden: 5, cls: 'bg-[#FACC15]/30 text-[#111827] dark:text-[#FACC15]' },
  EN_CAMINO: { label: 'En ruta de reparto', orden: 6, cls: 'bg-[#FACC15] text-[#111827]' },
  INCIDENCIA_REPROGRAMADO: { label: 'Incidencia / Visitado (NC)', orden: 6, cls: 'bg-red-100 text-[#DC2626] dark:bg-red-950/60 dark:text-red-300' },
  ENTREGADO: { label: 'Entregado', orden: 7, cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
  DEVUELTO_ORIGEN: { label: 'Devuelto a origen / Anulado', orden: 8, cls: 'bg-[#DC2626] text-white' },
  ANULADO: { label: 'Devuelto a origen / Anulado', orden: 9, cls: 'bg-[#DC2626] text-white' },
};

const ESTADOS_AVANCE = [
  { value: 'EN_CAMINO', label: 'En ruta de reparto', orden: 6 },
  { value: 'ENTREGADO', label: 'Entregado', orden: 7 },
  { value: 'INCIDENCIA_REPROGRAMADO', label: 'Incidencia / Visitado (NC)', orden: 6 },
  { value: 'DEVUELTO_ORIGEN', label: 'Devuelto a origen / Anulado', orden: 8 },
];

const fmtFechaHora = (v) => {
  if (!v) return '-';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return String(v);
  return d.toLocaleString('es-PE', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });
};

export default function OperacionesPage() {
  const { sedeActiva } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = ['despacho', 'caliente', 'flota'].includes(tabParam) ? tabParam : 'despacho';
  const setTab = (t) => setSearchParams({ tab: t });

  const [encomiendas, setEncomiendas] = useState([]);
  const [motorizados, setMotorizados] = useState([]);
  const [rutas, setRutas] = useState([]);

  const [seleccionados, setSeleccionados] = useState([]);
  const [idMotorizado, setIdMotorizado] = useState('');
  const [fueraHorario, setFueraHorario] = useState(false);

  const [busquedaDespacho, setBusquedaDespacho] = useState('');
  const [busquedaRutas, setBusquedaRutas] = useState('');
  const [filtroEstadoCaliente, setFiltroEstadoCaliente] = useState('ACTIVAS');
  const [mostrarFormRider, setMostrarFormRider] = useState(false);

  const [ajusteModal, setAjusteModal] = useState(null);
  const [motivoAjuste, setMotivoAjuste] = useState('');
  const [nuevoMotorizado, setNuevoMotorizado] = useState('');
  const [pedidoAnadir, setPedidoAnadir] = useState('');

  const [estadoModal, setEstadoModal] = useState(null);
  const [nuevoEstado, setNuevoEstado] = useState('EN_CAMINO');
  const [motivoEstado, setMotivoEstado] = useState('');

  const [historialModal, setHistorialModal] = useState(null);
  const [cargandoHistorial, setCargandoHistorial] = useState(false);
  const [fotoAmpliada, setFotoAmpliada] = useState(null);
  const apiRoot = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/api$/, '');

  const [riderForm, setRiderForm] = useState(RIDER_INICIAL);

  const cargarTodo = useCallback(() => {
    api.get('/encomiendas', { params: { sede: sedeActiva } }).then(({ data }) => data.ok && setEncomiendas(data.encomiendas)).catch(() => {});
    api.get('/operaciones/rutas', { params: { sede: sedeActiva } }).then(({ data }) => data.ok && setRutas(data.rutas)).catch(() => {});
    api
      .get('/usuarios')
      .then(({ data }) => {
        if (data.ok) setMotorizados(data.usuarios.filter((u) => u.rol === 'MOTORIZADO'));
      })
      .catch(() => {});
  }, [sedeActiva]);

  useEffect(() => {
    cargarTodo();
  }, [cargarTodo]);

  useRealtimeSync(cargarTodo, 7000);

  const disponiblesDespacho = useMemo(() => {
    const q = busquedaDespacho.trim().toLowerCase();
    return encomiendas.filter((e) => {
      const disp = !['ENTREGADO', 'ANULADO', 'DEVUELTO_ORIGEN', 'ASIGNADO_RUTA', 'EN_CAMINO'].includes(e.estado_actual);
      if (!disp) return false;
      if (!q) return true;
      return (
        String(e.codigo_interno || '').toLowerCase().includes(q) ||
        String(e.destinatario_nombre || '').toLowerCase().includes(q) ||
        String(e.sector_entrega || '').toLowerCase().includes(q)
      );
    });
  }, [encomiendas, busquedaDespacho]);

  const rutasActivasCount = useMemo(
    () => rutas.filter((r) => r.estado_asignacion === 'ACTIVA').length,
    [rutas]
  );

  const rutasFiltradas = useMemo(() => {
    const q = busquedaRutas.trim().toLowerCase();
    return rutas.filter((r) => {
      if (filtroEstadoCaliente === 'ACTIVAS' && r.estado_asignacion !== 'ACTIVA') return false;
      if (
        filtroEstadoCaliente !== 'ACTIVAS' &&
        filtroEstadoCaliente !== 'TODOS' &&
        r.estado_actual !== filtroEstadoCaliente
      ) {
        return false;
      }
      if (!q) return true;
      return (
        String(r.codigo_interno || '').toLowerCase().includes(q) ||
        String(r.motorizado_nombre || '').toLowerCase().includes(q) ||
        String(r.destinatario_nombre || '').toLowerCase().includes(q)
      );
    });
  }, [rutas, busquedaRutas, filtroEstadoCaliente]);

  const toggleSeleccion = (id) => {
    setSeleccionados((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleDespachoMasivo = async (e) => {
    e.preventDefault();
    if (seleccionados.length === 0 || !idMotorizado) {
      return alert('Selecciona al menos un pedido y un motorizado');
    }
    try {
      const { data } = await api.post('/operaciones/asignar-masivo', {
        ids_encomiendas: seleccionados,
        id_motorizado: Number(idMotorizado),
        es_fuera_horario: fueraHorario ? 1 : 0,
      });
      alert(data.message);
      setSeleccionados([]);
      setFueraHorario(false);
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al despachar');
    }
  };

  const confirmarAjusteCaliente = async (e) => {
    e.preventDefault();
    if (!ajusteModal) return;
    try {
      await api.post('/operaciones/ajustar-ruta', {
        accion: ajusteModal.accion,
        id_ruta: ajusteModal.ruta?.id_ruta,
        id_encomienda: ajusteModal.accion === 'ANADIR' ? Number(pedidoAnadir) : ajusteModal.id_encomienda,
        id_motorizado_nuevo: nuevoMotorizado ? Number(nuevoMotorizado) : undefined,
        motivo_ajuste: motivoAjuste,
      });
      alert('Ajuste de ruta en caliente ejecutado');
      setAjusteModal(null);
      setMotivoAjuste('');
      setNuevoMotorizado('');
      setPedidoAnadir('');
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error en ajuste de ruta');
    }
  };

  const confirmarCambioEstado = async (e) => {
    e.preventDefault();
    if (!estadoModal) return;
    try {
      const { data } = await api.post('/operaciones/cambiar-estado', {
        id_encomienda: estadoModal.id_encomienda,
        id_ruta: estadoModal.id_ruta,
        nuevo_estado: nuevoEstado,
        motivo: motivoEstado,
      });
      alert(data.message);
      setEstadoModal(null);
      setMotivoEstado('');
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'No se pudo actualizar el estado');
    }
  };

  const abrirHistorial = async (ruta) => {
    setCargandoHistorial(true);
    setHistorialModal({ ruta, data: null });
    try {
      const { data } = await api.get(`/operaciones/pedido-historial/${ruta.id_encomienda}`);
      setHistorialModal({ ruta, data });
    } catch {
      alert('No se pudo cargar el historial del pedido');
      setHistorialModal(null);
    } finally {
      setCargandoHistorial(false);
    }
  };

  const consultarReniecRider = async () => {
    if (riderForm.numero_documento.length !== 8) return alert('DNI de 8 dígitos requerido');
    try {
      const { data } = await api.get(`/consultas/dni/${riderForm.numero_documento}`);
      setRiderForm((p) => ({ ...p, nombre_completo: data.nombre_completo || p.nombre_completo }));
    } catch {
      alert('No se pudo consultar RENIEC; ingresa el nombre manualmente.');
    }
  };

  const handleCrearMotorizado = async (e) => {
    e.preventDefault();
    try {
      await api.post('/usuarios', {
        ...riderForm,
        rol: 'MOTORIZADO',
        sedes_autorizadas: [riderForm.sede_asignada],
        permisos: [],
      });
      alert('Motorizado creado correctamente');
      setRiderForm(RIDER_INICIAL);
      setMostrarFormRider(false);
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al crear motorizado');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Truck}
        title="Operaciones, Despacho Masivo y Flota"
        subtitle="Sincronización en tiempo real entre agencia y motorizados en campo. Ajusta rutas y controla estados sin recargar"
        actions={
          tab === 'flota' ? (
            <button
              type="button"
              onClick={() => setMostrarFormRider((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs sm:text-sm font-extrabold cursor-pointer transition"
            >
              {mostrarFormRider ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
              {mostrarFormRider ? 'Cerrar Formulario' : 'Nuevo Motorizado'}
            </button>
          ) : null
        }
      />

      <TabBar
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'despacho', label: 'Despacho Masivo', count: disponiblesDespacho.length },
          { id: 'caliente', label: 'Ajuste de Ruta en Caliente', count: rutasActivasCount },
          { id: 'flota', label: 'Gestión de Motorizados', count: motorizados.length },
        ]}
      />

      {tab === 'despacho' && (
        <div className="space-y-6">
          <SectionCard title="Asignación de Ruta" icon={UserCheck}>
            <form onSubmit={handleDespachoMasivo} className="p-6 flex flex-wrap items-end gap-4">
              <div className="flex-1 min-w-[240px]">
                <label className={labelCls}>Motorizado a Despachar *</label>
                <select
                  required
                  value={idMotorizado}
                  onChange={(e) => setIdMotorizado(e.target.value)}
                  className={`${inputCls} font-bold`}
                >
                  <option value="">Selecciona repartidor activo...</option>
                  {motorizados
                    .filter((m) => m.activo)
                    .map((m) => (
                      <option key={m.id_usuario} value={m.id_usuario}>
                        {m.nombre_completo} ({m.modalidad_flota})
                      </option>
                    ))}
                </select>
              </div>

              <label className="flex items-center gap-2.5 text-xs font-bold py-2.5 px-4 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-[#FACC15] cursor-pointer">
                <input
                  type="checkbox"
                  checked={fueraHorario}
                  onChange={(e) => setFueraHorario(e.target.checked)}
                  className="w-4 h-4 accent-[#111827]"
                />
                Ruta fuera de horario (Comisión extra)
              </label>

              <button
                type="submit"
                className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] px-6 py-2.5 rounded-lg text-xs sm:text-sm font-black flex items-center gap-2 cursor-pointer transition tabular-nums"
              >
                <UserCheck className="w-4 h-4" />
                Despachar {seleccionados.length} Seleccionados
              </button>
            </form>
          </SectionCard>

          <SectionCard>
            <div className="px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busquedaDespacho}
                  onChange={(e) => setBusquedaDespacho(e.target.value)}
                  placeholder="Buscar por código, destinatario o sector..."
                  className={`${inputCls} pl-10`}
                />
              </div>
              <span className="text-xs text-zinc-500 font-semibold tabular-nums">
                {disponiblesDespacho.length} disponibles para despacho
              </span>
            </div>

            {/* Vista Móvil (< md) */}
          <div className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {rutasFiltradas.length === 0 ? (
              <p className="p-8 text-center text-xs text-zinc-400">No hay rutas para el filtro seleccionado.</p>
            ) : (
              rutasFiltradas.map((r) => {
                const meta = ESTADO_META[r.estado_actual] || { label: r.estado_actual, cls: 'bg-zinc-100 text-zinc-700' };
                const obs = r.ultimo_motivo_campo || r.motivo_ajuste || r.ultima_observacion;
                const esFinal = ['ENTREGADO', 'DEVUELTO_ORIGEN', 'ANULADO'].includes(r.estado_actual);
                return (
                  <div key={r.id_ruta} className="p-4 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono font-black text-sm tabular-nums text-zinc-900 dark:text-[#FACC15]">
                          {r.codigo_interno}
                        </p>
                        <p className="font-bold text-zinc-800 dark:text-zinc-200">{r.motorizado_nombre}</p>
                      </div>
                      <span className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-zinc-600 dark:text-zinc-400">
                      <p>
                        <strong>{r.destinatario_nombre}</strong> ({r.sede_destino}) ·{' '}
                        <span className="tabular-nums font-bold">{Number(r.intentos_visita || 0)}/2 visitas</span>
                      </p>
                      {obs ? <p className="text-[11px] mt-0.5 text-zinc-500">{obs}</p> : null}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => abrirHistorial(r)}
                        className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
                      >
                        Historial
                      </button>
                      {!esFinal ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEstadoModal(r);
                            setNuevoEstado(r.estado_actual === 'ASIGNADO_RUTA' ? 'EN_CAMINO' : 'ENTREGADO');
                            setMotivoEstado('');
                          }}
                          className="px-3 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
                        >
                          Estado
                        </button>
                      ) : null}
                      {r.estado_asignacion === 'ACTIVA' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setAjusteModal({ accion: 'REASIGNAR', ruta: r })}
                            className="px-3 py-2 rounded-lg bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                          >
                            Reasignar
                          </button>
                          <button
                            type="button"
                            onClick={() => setAjusteModal({ accion: 'QUITAR', ruta: r })}
                            className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/60 text-[#DC2626] font-bold cursor-pointer"
                          >
                            Quitar
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                  <tr>
                    <th className="px-5 py-3.5 w-12">Sel.</th>
                    <th className="px-5 py-3.5">Código</th>
                    <th className="px-5 py-3.5">Destinatario</th>
                    <th className="px-5 py-3.5">Sede / Sector</th>
                    <th className="px-5 py-3.5">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {disponiblesDespacho.map((e) => {
                    const meta = ESTADO_META[e.estado_actual] || { label: e.estado_actual, cls: 'bg-zinc-100 text-zinc-700' };
                    return (
                      <tr key={e.id_encomienda} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                        <td className="px-5 py-3.5">
                          <input
                            type="checkbox"
                            checked={seleccionados.includes(e.id_encomienda)}
                            onChange={() => toggleSeleccion(e.id_encomienda)}
                            className="w-4 h-4 accent-[#111827] cursor-pointer"
                          />
                        </td>
                        <td className="px-5 py-3.5 font-mono font-bold tabular-nums">{e.codigo_interno}</td>
                        <td className="px-5 py-3.5 font-semibold">{e.destinatario_nombre}</td>
                        <td className="px-5 py-3.5">
                          {e.sede_destino} — <span className="text-zinc-500">{e.sector_entrega}</span>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-extrabold ${meta.cls}`}>
                            {meta.label}
                          </span>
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

      {tab === 'caliente' && (
        <SectionCard
          title="Rutas y Estados en Tiempo Real (Añadir, Reasignar, Quitar o Avanzar Estado)"
          icon={RefreshCw}
          actions={
            <button
              type="button"
              onClick={() => setAjusteModal({ accion: 'ANADIR' })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs font-extrabold cursor-pointer transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Añadir Pedido a Ruta
            </button>
          }
        >
          <div className="px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busquedaRutas}
                onChange={(e) => setBusquedaRutas(e.target.value)}
                placeholder="Buscar por código, motorizado o destinatario..."
                className={`${inputCls} pl-10`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                aria-label="Filtrar por estado del pedido"
                value={filtroEstadoCaliente}
                onChange={(e) => setFiltroEstadoCaliente(e.target.value)}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3.5 py-2.5 text-xs font-bold bg-white dark:bg-zinc-900"
              >
                <option value="ACTIVAS">En Ruta Activa ({rutasActivasCount})</option>
                <option value="TODOS">Todos los registros ({rutas.length})</option>
                <option value="ASIGNADO_RUTA">Agendado</option>
                <option value="EN_CAMINO">En ruta de reparto</option>
                <option value="ENTREGADO">Entregado</option>
                <option value="INCIDENCIA_REPROGRAMADO">Incidencia / Visitado (NC)</option>
                <option value="DEVUELTO_ORIGEN">Devuelto a origen</option>
              </select>
              <span className="text-xs text-zinc-500 font-semibold tabular-nums">
                {rutasFiltradas.length} mostrados
              </span>
            </div>
          </div>

          {/* Vista Móvil (< md) */}
          <div className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {rutasFiltradas.length === 0 ? (
              <p className="p-8 text-center text-xs text-zinc-400">No hay rutas para el filtro seleccionado.</p>
            ) : (
              rutasFiltradas.map((r) => {
                const meta = ESTADO_META[r.estado_actual] || { label: r.estado_actual, cls: 'bg-zinc-100 text-zinc-700' };
                const obs = r.ultimo_motivo_campo || r.motivo_ajuste || r.ultima_observacion;
                const esFinal = ['ENTREGADO', 'DEVUELTO_ORIGEN', 'ANULADO'].includes(r.estado_actual);
                return (
                  <div key={r.id_ruta} className="p-4 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono font-black text-sm tabular-nums text-zinc-900 dark:text-[#FACC15]">
                          {r.codigo_interno}
                        </p>
                        <p className="font-bold text-zinc-800 dark:text-zinc-200">{r.motorizado_nombre}</p>
                      </div>
                      <span className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-zinc-600 dark:text-zinc-400">
                      <p>
                        <strong>{r.destinatario_nombre}</strong> ({r.sede_destino}) ·{' '}
                        <span className="tabular-nums font-bold">{Number(r.intentos_visita || 0)}/2 visitas</span>
                      </p>
                      {obs ? <p className="text-[11px] mt-0.5 text-zinc-500">{obs}</p> : null}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => abrirHistorial(r)}
                        className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
                      >
                        Historial
                      </button>
                      {!esFinal ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEstadoModal(r);
                            setNuevoEstado(r.estado_actual === 'ASIGNADO_RUTA' ? 'EN_CAMINO' : 'ENTREGADO');
                            setMotivoEstado('');
                          }}
                          className="px-3 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
                        >
                          Estado
                        </button>
                      ) : null}
                      {r.estado_asignacion === 'ACTIVA' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setAjusteModal({ accion: 'REASIGNAR', ruta: r })}
                            className="px-3 py-2 rounded-lg bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                          >
                            Reasignar
                          </button>
                          <button
                            type="button"
                            onClick={() => setAjusteModal({ accion: 'QUITAR', ruta: r })}
                            className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/60 text-[#DC2626] font-bold cursor-pointer"
                          >
                            Quitar
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Código</th>
                  <th className="px-5 py-3.5">Motorizado</th>
                  <th className="px-5 py-3.5">Destinatario / Sede</th>
                  <th className="px-5 py-3.5">Estado del Pedido</th>
                  <th className="px-5 py-3.5">Visitas / Motivo</th>
                  <th className="px-5 py-3.5">Llamada / GPS</th>
                  <th className="px-5 py-3.5 text-right">Acciones en Caliente</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {rutasFiltradas.map((r) => {
                  const meta = ESTADO_META[r.estado_actual] || {
                    label: r.estado_actual,
                    cls: 'bg-zinc-100 text-zinc-700',
                  };
                  const obs = r.ultimo_motivo_campo || r.motivo_ajuste || r.ultima_observacion;
                  const esFinal = ['ENTREGADO', 'DEVUELTO_ORIGEN', 'ANULADO'].includes(r.estado_actual);

                  return (
                    <tr key={r.id_ruta} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="px-5 py-3.5 font-mono font-bold tabular-nums whitespace-nowrap">
                        {r.codigo_interno}
                      </td>
                      <td className="px-5 py-3.5 font-bold">{r.motorizado_nombre}</td>
                      <td className="px-5 py-3.5">
                        {r.destinatario_nombre} <span className="text-zinc-400">({r.sede_destino})</span>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-extrabold ${meta.cls}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 max-w-[220px]">
                        <span className="font-bold tabular-nums text-xs">
                          {Number(r.intentos_visita || 0)}/2 visitas
                        </span>
                        {obs ? (
                          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5" title={obs}>
                            {obs}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2.5 text-xs">
                          {r.llamada_previa_realizada ? (
                            <span className="text-emerald-600 font-bold inline-flex items-center gap-1">
                              <PhoneCall className="w-3.5 h-3.5" /> Sí
                            </span>
                          ) : (
                            <span className="text-zinc-400">Sin llamada</span>
                          )}
                          {r.ultima_latitud ? (
                            <a
                              href={`https://www.google.com/maps?q=${r.ultima_latitud},${r.ultima_longitud}`}
                              target="_blank"
                              rel="noreferrer"
                              className="text-blue-600 dark:text-[#FACC15] font-bold inline-flex items-center gap-0.5 hover:underline"
                            >
                              <MapPin className="w-3.5 h-3.5" /> GPS
                            </a>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => abrirHistorial(r)}
                          className="px-2.5 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-bold cursor-pointer hover:border-[#EAB308] transition"
                        >
                          Historial
                        </button>
                        {!esFinal ? (
                          <button
                            type="button"
                            onClick={() => {
                              setEstadoModal(r);
                              setNuevoEstado(r.estado_actual === 'ASIGNADO_RUTA' ? 'EN_CAMINO' : 'ENTREGADO');
                              setMotivoEstado('');
                            }}
                            className="px-2.5 py-1.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs font-extrabold cursor-pointer transition inline-flex items-center gap-1"
                          >
                            Estado <ArrowUpRight className="w-3 h-3" />
                          </button>
                        ) : null}
                        {r.estado_asignacion === 'ACTIVA' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setAjusteModal({ accion: 'REASIGNAR', ruta: r })}
                              className="px-2.5 py-1.5 rounded-lg bg-[#111827] text-[#FACC15] text-xs font-bold cursor-pointer hover:bg-zinc-800 transition"
                            >
                              Reasignar
                            </button>
                            <button
                              type="button"
                              onClick={() => setAjusteModal({ accion: 'QUITAR', ruta: r })}
                              className="px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/60 text-[#DC2626] text-xs font-bold cursor-pointer"
                            >
                              Quitar
                            </button>
                          </>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {tab === 'flota' && (
        <div className="space-y-6">
          {mostrarFormRider ? (
            <SectionCard title="Registrar / Configurar Motorizado" icon={Bike}>
              <form onSubmit={handleCrearMotorizado} className="p-6 space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div>
                    <label className={labelCls}>DNI (8 dígitos) *</label>
                    <div className="flex gap-2">
                      <input
                        required
                        maxLength={8}
                        placeholder="DNI"
                        value={riderForm.numero_documento}
                        onChange={(e) => setRiderForm({ ...riderForm, numero_documento: e.target.value.replace(/\D/g, '') })}
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                      <button
                        type="button"
                        onClick={consultarReniecRider}
                        className="shrink-0 bg-[#111827] text-[#FACC15] px-3 rounded-lg text-xs font-extrabold cursor-pointer"
                      >
                        <Search className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Nombre Completo *</label>
                    <input
                      required
                      placeholder="Nombre completo del repartidor"
                      value={riderForm.nombre_completo}
                      onChange={(e) => setRiderForm({ ...riderForm, nombre_completo: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Teléfono *</label>
                    <input
                      required
                      placeholder="951 000 000"
                      value={riderForm.telefono}
                      onChange={(e) => setRiderForm({ ...riderForm, telefono: e.target.value })}
                      className={`${inputCls} tabular-nums`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 items-end">
                  <div>
                    <label className={labelCls}>Correo acceso móvil</label>
                    <input
                      type="email"
                      placeholder="motorizado@delyveloz.pe"
                      value={riderForm.email}
                      onChange={(e) => setRiderForm({ ...riderForm, email: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Contraseña *</label>
                    <input
                      type="password"
                      required
                      value={riderForm.password}
                      onChange={(e) => setRiderForm({ ...riderForm, password: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Sede Base</label>
                    <select
                      value={riderForm.sede_asignada}
                      onChange={(e) => setRiderForm({ ...riderForm, sede_asignada: e.target.value })}
                      className={`${inputCls} font-bold`}
                    >
                      <option value="JULIACA">JULIACA</option>
                      <option value="AZANGARO">AZÁNGARO</option>
                      <option value="LAMPA">LAMPA</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Modalidad Flota</label>
                    <select
                      value={riderForm.modalidad_flota}
                      onChange={(e) => setRiderForm({ ...riderForm, modalidad_flota: e.target.value })}
                      className={`${inputCls} font-bold`}
                    >
                      <option value="FIJO">Contratado (Sueldo Fijo)</option>
                      <option value="COMISION_70_30">Comisionista (70/30)</option>
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold rounded-lg py-2.5 px-4 text-sm cursor-pointer transition"
                  >
                    + Crear Motorizado
                  </button>
                </div>
              </form>
            </SectionCard>
          ) : null}

          <SectionCard title={`Flota Motorizada Registrada (${motorizados.length})`}>
            {/* Vista Móvil (< md) */}
          <div className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {rutasFiltradas.length === 0 ? (
              <p className="p-8 text-center text-xs text-zinc-400">No hay rutas para el filtro seleccionado.</p>
            ) : (
              rutasFiltradas.map((r) => {
                const meta = ESTADO_META[r.estado_actual] || { label: r.estado_actual, cls: 'bg-zinc-100 text-zinc-700' };
                const obs = r.ultimo_motivo_campo || r.motivo_ajuste || r.ultima_observacion;
                const esFinal = ['ENTREGADO', 'DEVUELTO_ORIGEN', 'ANULADO'].includes(r.estado_actual);
                return (
                  <div key={r.id_ruta} className="p-4 space-y-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono font-black text-sm tabular-nums text-zinc-900 dark:text-[#FACC15]">
                          {r.codigo_interno}
                        </p>
                        <p className="font-bold text-zinc-800 dark:text-zinc-200">{r.motorizado_nombre}</p>
                      </div>
                      <span className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold ${meta.cls}`}>
                        {meta.label}
                      </span>
                    </div>
                    <div className="text-zinc-600 dark:text-zinc-400">
                      <p>
                        <strong>{r.destinatario_nombre}</strong> ({r.sede_destino}) ·{' '}
                        <span className="tabular-nums font-bold">{Number(r.intentos_visita || 0)}/2 visitas</span>
                      </p>
                      {obs ? <p className="text-[11px] mt-0.5 text-zinc-500">{obs}</p> : null}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => abrirHistorial(r)}
                        className="px-3 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
                      >
                        Historial
                      </button>
                      {!esFinal ? (
                        <button
                          type="button"
                          onClick={() => {
                            setEstadoModal(r);
                            setNuevoEstado(r.estado_actual === 'ASIGNADO_RUTA' ? 'EN_CAMINO' : 'ENTREGADO');
                            setMotivoEstado('');
                          }}
                          className="px-3 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
                        >
                          Estado
                        </button>
                      ) : null}
                      {r.estado_asignacion === 'ACTIVA' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => setAjusteModal({ accion: 'REASIGNAR', ruta: r })}
                            className="px-3 py-2 rounded-lg bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                          >
                            Reasignar
                          </button>
                          <button
                            type="button"
                            onClick={() => setAjusteModal({ accion: 'QUITAR', ruta: r })}
                            className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/60 text-[#DC2626] font-bold cursor-pointer"
                          >
                            Quitar
                          </button>
                        </>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                  <tr>
                    <th className="px-5 py-3.5">DNI</th>
                    <th className="px-5 py-3.5">Nombre</th>
                    <th className="px-5 py-3.5">Sede Base</th>
                    <th className="px-5 py-3.5">Modalidad</th>
                    <th className="px-5 py-3.5 text-right">Puntos Acumulados</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {motorizados.map((m) => (
                    <tr key={m.id_usuario} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="px-5 py-3.5 font-mono font-bold tabular-nums">{m.numero_documento}</td>
                      <td className="px-5 py-3.5 font-bold">{m.nombre_completo}</td>
                      <td className="px-5 py-3.5">{m.sede_asignada || 'JULIACA'}</td>
                      <td className="px-5 py-3.5 font-bold">{m.modalidad_flota}</td>
                      <td className="px-5 py-3.5 text-right font-black text-[#EAB308] tabular-nums">
                        {m.puntos_acumulados || 0} pts
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      {/* Modal Advertencia de Ajuste en Caliente */}
      {ajusteModal ? (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={confirmarAjusteCaliente}
            className="bg-white dark:bg-[#111827] max-w-md w-full rounded-xl p-6 space-y-4 text-xs border border-zinc-200 dark:border-zinc-800 shadow-2xl"
          >
            <div className="flex items-start gap-3 bg-amber-50 dark:bg-amber-950/50 border border-[#FACC15] p-4 rounded-xl text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-5 h-5 shrink-0 text-[#DC2626]" />
              <div>
                <p className="font-black text-sm">Confirmación de Ajuste de Ruta en Caliente</p>
                <p className="mt-1">
                  {ajusteModal.accion === 'ANADIR' ? (
                    <>Vas a <strong>AÑADIR</strong> un pedido en caliente a una ruta activa. Esta acción quedará auditada.</>
                  ) : (
                    <>
                      Vas a <strong>{ajusteModal.accion}</strong> el pedido{' '}
                      <span className="font-mono font-bold tabular-nums">{ajusteModal.ruta?.codigo_interno}</span>. Esta
                      acción quedará auditada.
                    </>
                  )}
                </p>
              </div>
            </div>

            {ajusteModal.accion === 'ANADIR' ? (
              <div>
                <label className={labelCls}>Pedido Disponible a Añadir *</label>
                <select
                  required
                  value={pedidoAnadir}
                  onChange={(e) => setPedidoAnadir(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Selecciona pedido...</option>
                  {disponiblesDespacho.map((p) => (
                    <option key={p.id_encomienda} value={p.id_encomienda}>
                      {p.codigo_interno} — {p.destinatario_nombre} ({p.sede_destino})
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            {ajusteModal.accion === 'REASIGNAR' || ajusteModal.accion === 'ANADIR' ? (
              <div>
                <label className={labelCls}>
                  {ajusteModal.accion === 'ANADIR' ? 'Motorizado Destino *' : 'Nuevo Motorizado *'}
                </label>
                <select
                  required
                  value={nuevoMotorizado}
                  onChange={(e) => setNuevoMotorizado(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Selecciona motorizado...</option>
                  {motorizados.map((m) => (
                    <option key={m.id_usuario} value={m.id_usuario}>
                      {m.nombre_completo}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label className={labelCls}>Motivo Obligatorio del Cambio *</label>
              <input
                required
                placeholder="Ej. Falla mecánica de moto / Cambio de zona"
                value={motivoAjuste}
                onChange={(e) => setMotivoAjuste(e.target.value)}
                className={inputCls}
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setAjusteModal(null)}
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#DC2626] text-white font-extrabold cursor-pointer"
              >
                Confirmar Ajuste
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Cambio de Estado con Validación de Retroceso y Límite de Visitas */}
      {estadoModal ? (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={confirmarCambioEstado}
            className="bg-white dark:bg-[#111827] max-w-md w-full rounded-xl p-6 space-y-4 text-xs border border-zinc-200 dark:border-zinc-800 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-black text-base">
                Actualizar Estado: <span className="font-mono tabular-nums">{estadoModal.codigo_interno}</span>
              </h3>
              <button type="button" onClick={() => setEstadoModal(null)} className="text-zinc-400 hover:text-zinc-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-zinc-500">
              Estado actual: <strong>{ESTADO_META[estadoModal.estado_actual]?.label || estadoModal.estado_actual}</strong> · Visitas:{' '}
              <strong className="tabular-nums">{Number(estadoModal.intentos_visita || 0)}/2</strong>
            </p>

            <div>
              <label className={labelCls}>Nuevo Estado *</label>
              <select
                required
                value={nuevoEstado}
                onChange={(e) => setNuevoEstado(e.target.value)}
                className={`${inputCls} font-bold`}
              >
                {ESTADOS_AVANCE.map((op) => {
                  const ordenActual = ESTADO_META[estadoModal.estado_actual]?.orden || 0;
                  const invalido =
                    op.orden < ordenActual &&
                    !(estadoModal.estado_actual === 'INCIDENCIA_REPROGRAMADO' && op.value === 'EN_CAMINO');
                  return (
                    <option key={op.value} value={op.value} disabled={invalido}>
                      {op.label} {invalido ? '(Bloqueado por retroceso)' : ''}
                    </option>
                  );
                })}
              </select>
            </div>

            {nuevoEstado === 'INCIDENCIA_REPROGRAMADO' && Number(estadoModal.intentos_visita || 0) >= 1 ? (
              <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/60 border border-[#DC2626] text-[#DC2626] dark:text-red-300 font-bold">
                Advertencia: Al registrar esta segunda visita fallida (2/2), el pedido pasará automáticamente a Devuelto a origen y liberará su stock reservado.
              </div>
            ) : null}

            <div>
              <label className={labelCls}>Motivo / Observación Obligatoria *</label>
              <input
                required
                placeholder="Ej. Entregado en agencia / Cliente solicitó reprogramación"
                value={motivoEstado}
                onChange={(e) => setMotivoEstado(e.target.value)}
                className={inputCls}
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEstadoModal(null)}
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
              >
                Confirmar Estado
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {/* Modal Historial Cronológico del Pedido */}
      {historialModal ? (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111827] max-w-lg w-full rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#111827] text-white flex items-center justify-between">
              <div>
                <h3 className="font-black text-sm text-[#FACC15] flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Historial Cronológico · <span className="font-mono tabular-nums">{historialModal.ruta.codigo_interno}</span>
                </h3>
                <p className="text-[11px] text-zinc-400 mt-0.5">
                  {historialModal.ruta.destinatario_nombre} ({historialModal.ruta.sede_destino})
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
                      <p className="font-extrabold mt-0.5">
                        {ESTADO_META[historialModal.data.pedido.estado_actual]?.label ||
                          historialModal.data.pedido.estado_actual}
                      </p>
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

                    {historialModal.data.visitas?.length > 0 ? (
                      <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 space-y-3">
                        <p className="font-extrabold uppercase tracking-wider text-zinc-500">
                          Evidencias Fotográficas Geolocalizadas ({historialModal.data.visitas.length})
                        </p>
                        {historialModal.data.visitas.map((v, idx) => (
                          <div
                            key={v.id_evidencia || idx}
                            className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 space-y-2.5"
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
                            {v.motivo_incidencia ? (
                              <p className="text-zinc-700 dark:text-zinc-300">{v.motivo_incidencia}</p>
                            ) : null}
                            {v.latitud_captura && v.longitud_captura ? (
                              <a
                                href={`https://www.google.com/maps?q=${v.latitud_captura},${v.longitud_captura}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-600 dark:text-[#FACC15] hover:underline tabular-nums"
                              >
                                <MapPin className="w-3 h-3" />
                                GPS: {Number(v.latitud_captura).toFixed(5)}, {Number(v.longitud_captura).toFixed(5)}
                              </a>
                            ) : null}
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

                    {historialModal.data.rutas?.some((rt) => rt.motivo_ajuste) ? (
                      <div className="pt-2 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
                        <p className="font-extrabold uppercase tracking-wider text-zinc-500">Ajustes en Caliente</p>
                        {historialModal.data.rutas
                          .filter((rt) => rt.motivo_ajuste)
                          .map((rt) => (
                            <p key={rt.id_ruta} className="bg-amber-50 dark:bg-amber-950/40 p-2.5 rounded-lg text-amber-900 dark:text-amber-200 font-semibold">
                              {rt.motorizado_nombre}: {rt.motivo_ajuste}
                            </p>
                          ))}
                      </div>
                    ) : null}
                  </div>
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
    </div>
  );
}
