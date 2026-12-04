import { useEffect, useState } from 'react';
import { Truck, UserCheck, PhoneCall, MapPin, AlertTriangle, RefreshCw, Bike, Search } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';

export default function OperacionesPage() {
  const { sedeActiva } = useAuth();
  const [tab, setTab] = useState('despacho');
  const [encomiendas, setEncomiendas] = useState([]);
  const [motorizados, setMotorizados] = useState([]);
  const [rutas, setRutas] = useState([]);

  const [seleccionados, setSeleccionados] = useState([]);
  const [idMotorizado, setIdMotorizado] = useState('');
  const [fueraHorario, setFueraHorario] = useState(false);

  const [ajusteModal, setAjusteModal] = useState(null);
  const [motivoAjuste, setMotivoAjuste] = useState('');
  const [nuevoMotorizado, setNuevoMotorizado] = useState('');

  const [riderForm, setRiderForm] = useState({
    numero_documento: '',
    nombre_completo: '',
    telefono: '',
    email: '',
    password: '',
    sede_asignada: 'JULIACA',
    modalidad_flota: 'FIJO',
    sueldo_base: 1200,
  });

  const cargarTodo = () => {
    api.get('/encomiendas', { params: { sede: sedeActiva } }).then(({ data }) => data.ok && setEncomiendas(data.encomiendas)).catch(() => {});
    api.get('/operaciones/rutas', { params: { sede: sedeActiva } }).then(({ data }) => data.ok && setRutas(data.rutas)).catch(() => {});
    api
      .get('/usuarios')
      .then(({ data }) => {
        if (data.ok) setMotorizados(data.usuarios.filter((u) => u.rol === 'MOTORIZADO'));
      })
      .catch(() => {});
  };

  useEffect(() => {
    cargarTodo();
  }, [sedeActiva]);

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
        id_encomienda: ajusteModal.id_encomienda,
        id_motorizado_nuevo: nuevoMotorizado ? Number(nuevoMotorizado) : undefined,
        motivo_ajuste: motivoAjuste,
      });
      alert('Ajuste de ruta en caliente ejecutado');
      setAjusteModal(null);
      setMotivoAjuste('');
      setNuevoMotorizado('');
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error en ajuste de ruta');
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
      setRiderForm({
        numero_documento: '',
        nombre_completo: '',
        telefono: '',
        email: '',
        password: '',
        sede_asignada: 'JULIACA',
        modalidad_flota: 'FIJO',
        sueldo_base: 1200,
      });
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al crear motorizado');
    }
  };

  const disponiblesDespacho = encomiendas.filter(
    (e) => !['ENTREGADO', 'ANULADO', 'DEVUELTO_ORIGEN', 'ASIGNADO_RUTA', 'EN_CAMINO'].includes(e.estado_actual)
  );
  const rutasActivas = rutas.filter((r) => r.estado_asignacion === 'ACTIVA');

  return (
    <div className="space-y-5">
      <h2 className="text-xl font-black flex items-center gap-2">
        <Truck className="w-5 h-5 text-[#EAB308]" />
        Operaciones, Despacho Masivo y Ajuste de Ruta en Caliente
      </h2>

      {/* Pestañas */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <button
          onClick={() => setTab('despacho')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'despacho' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          1. Despacho Masivo ({disponiblesDespacho.length} disponibles)
        </button>
        <button
          onClick={() => setTab('caliente')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'caliente' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          2. Ajuste de Ruta en Caliente ({rutasActivas.length} activas)
        </button>
        <button
          onClick={() => setTab('flota')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'flota' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          3. Gestión de Motorizados ({motorizados.length})
        </button>
      </div>

      {tab === 'despacho' && (
        <div className="space-y-4">
          <form
            onSubmit={handleDespachoMasivo}
            className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 flex flex-wrap items-end gap-4 text-xs"
          >
            <div className="flex-1 min-w-[220px]">
              <label className="block font-bold mb-1">Motorizado a Despachar</label>
              <select
                required
                value={idMotorizado}
                onChange={(e) => setIdMotorizado(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2.5 bg-white dark:bg-zinc-900 font-bold"
              >
                <option value="">Selecciona repartidor...</option>
                {motorizados
                  .filter((m) => m.activo)
                  .map((m) => (
                    <option key={m.id_usuario} value={m.id_usuario}>
                      {m.nombre_completo} ({m.modalidad_flota})
                    </option>
                  ))}
              </select>
            </div>

            <label className="flex items-center gap-2 font-bold py-2.5 px-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-[#FACC15] cursor-pointer">
              <input
                type="checkbox"
                checked={fueraHorario}
                onChange={(e) => setFueraHorario(e.target.checked)}
              />
              Ruta fuera de horario (Comisión extra)
            </label>

            <button
              type="submit"
              className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] px-5 py-2.5 rounded-lg font-black flex items-center gap-2 cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              Despachar {seleccionados.length} Seleccionados
            </button>
          </form>

          <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
                <tr>
                  <th className="p-3 w-10">Sel.</th>
                  <th className="p-3">Código</th>
                  <th className="p-3">Destinatario</th>
                  <th className="p-3">Sede / Sector</th>
                  <th className="p-3">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {disponiblesDespacho.map((e) => (
                  <tr key={e.id_encomienda} className="hover:bg-zinc-50 dark:hover:bg-zinc-900/50">
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={seleccionados.includes(e.id_encomienda)}
                        onChange={() => toggleSeleccion(e.id_encomienda)}
                        className="w-4 h-4 accent-[#111827]"
                      />
                    </td>
                    <td className="p-3 font-mono font-bold tabular-nums">{e.codigo_interno}</td>
                    <td className="p-3 font-semibold">{e.destinatario_nombre}</td>
                    <td className="p-3">{e.sede_destino} — {e.sector_entrega}</td>
                    <td className="p-3 font-bold">{String(e.estado_actual).replaceAll('_', ' ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'caliente' && (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
            <span className="font-extrabold text-sm flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-[#DC2626]" />
              Rutas Activas (Reasignar o Quitar con Confirmación)
            </span>
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
              <tr>
                <th className="p-3">Código</th>
                <th className="p-3">Motorizado</th>
                <th className="p-3">Destinatario / Sede</th>
                <th className="p-3">Llamada</th>
                <th className="p-3">GPS</th>
                <th className="p-3 text-right">Ajuste en Caliente</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {rutasActivas.map((r) => (
                <tr key={r.id_ruta}>
                  <td className="p-3 font-mono font-bold tabular-nums">{r.codigo_interno}</td>
                  <td className="p-3 font-bold">{r.motorizado_nombre}</td>
                  <td className="p-3">{r.destinatario_nombre} ({r.sede_destino})</td>
                  <td className="p-3">
                    {r.llamada_previa_realizada ? (
                      <span className="text-emerald-600 font-bold inline-flex items-center gap-1">
                        <PhoneCall className="w-3.5 h-3.5" /> Sí
                      </span>
                    ) : (
                      <span className="text-zinc-400">No</span>
                    )}
                  </td>
                  <td className="p-3">
                    {r.ultima_latitud ? (
                      <a
                        href={`https://www.google.com/maps?q=${r.ultima_latitud},${r.ultima_longitud}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-blue-600 dark:text-[#FACC15] font-bold inline-flex items-center gap-1"
                      >
                        <MapPin className="w-3 h-3" /> Ver
                      </a>
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      onClick={() => setAjusteModal({ accion: 'REASIGNAR', ruta: r })}
                      className="px-2.5 py-1 rounded bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                    >
                      Reasignar
                    </button>
                    <button
                      onClick={() => setAjusteModal({ accion: 'QUITAR', ruta: r })}
                      className="px-2.5 py-1 rounded bg-red-50 text-[#DC2626] font-bold cursor-pointer"
                    >
                      Quitar de Ruta
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'flota' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCrearMotorizado}
            className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs"
          >
            <h3 className="font-extrabold text-sm flex items-center gap-2">
              <Bike className="w-4 h-4 text-[#EAB308]" />
              Registrar / Configurar Motorizado
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="flex gap-1">
                <input
                  required
                  maxLength={8}
                  placeholder="DNI (8 dígitos)"
                  value={riderForm.numero_documento}
                  onChange={(e) => setRiderForm({ ...riderForm, numero_documento: e.target.value.replace(/\D/g, '') })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent font-mono tabular-nums"
                />
                <button
                  type="button"
                  onClick={consultarReniecRider}
                  className="bg-[#111827] text-[#FACC15] px-2.5 rounded-lg font-bold cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              </div>
              <input
                required
                placeholder="Nombre Completo"
                value={riderForm.nombre_completo}
                onChange={(e) => setRiderForm({ ...riderForm, nombre_completo: e.target.value })}
                className="sm:col-span-2 border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent"
              />
              <input
                required
                placeholder="Teléfono"
                value={riderForm.telefono}
                onChange={(e) => setRiderForm({ ...riderForm, telefono: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent tabular-nums"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3">
              <input
                type="email"
                placeholder="Correo acceso móvil"
                value={riderForm.email}
                onChange={(e) => setRiderForm({ ...riderForm, email: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent"
              />
              <input
                type="password"
                required
                placeholder="Contraseña"
                value={riderForm.password}
                onChange={(e) => setRiderForm({ ...riderForm, password: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent"
              />
              <select
                value={riderForm.sede_asignada}
                onChange={(e) => setRiderForm({ ...riderForm, sede_asignada: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-white dark:bg-zinc-900 font-bold"
              >
                <option value="JULIACA">JULIACA</option>
                <option value="AZANGARO">AZÁNGARO</option>
                <option value="LAMPA">LAMPA</option>
              </select>
              <select
                value={riderForm.modalidad_flota}
                onChange={(e) => setRiderForm({ ...riderForm, modalidad_flota: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-white dark:bg-zinc-900 font-bold"
              >
                <option value="FIJO">Contratado (Sueldo Fijo)</option>
                <option value="COMISION_70_30">Comisionista (70/30)</option>
              </select>
              <button
                type="submit"
                className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold rounded-lg py-2 cursor-pointer"
              >
                + Crear Motorizado
              </button>
            </div>
          </form>

          <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
                <tr>
                  <th className="p-3">DNI</th>
                  <th className="p-3">Nombre</th>
                  <th className="p-3">Sede Base</th>
                  <th className="p-3">Modalidad</th>
                  <th className="p-3">Puntos</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {motorizados.map((m) => (
                  <tr key={m.id_usuario}>
                    <td className="p-3 font-mono font-bold tabular-nums">{m.numero_documento}</td>
                    <td className="p-3 font-bold">{m.nombre_completo}</td>
                    <td className="p-3">{m.sede_asignada || 'JULIACA'}</td>
                    <td className="p-3 font-bold">{m.modalidad_flota}</td>
                    <td className="p-3 font-black text-[#EAB308] tabular-nums">{m.puntos_acumulados || 0} pts</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Advertencia de Ajuste en Caliente */}
      {ajusteModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <form
            onSubmit={confirmarAjusteCaliente}
            className="bg-white dark:bg-[#111827] max-w-md w-full rounded-2xl p-5 space-y-3 text-xs border border-zinc-200 dark:border-zinc-800"
          >
            <div className="flex items-start gap-2.5 bg-amber-50 dark:bg-amber-950/50 border border-[#FACC15] p-3 rounded-xl text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-5 h-5 shrink-0 text-[#DC2626]" />
              <div>
                <p className="font-black">Confirmación de Ajuste de Ruta en Caliente</p>
                <p className="mt-0.5">
                  Vas a <strong>{ajusteModal.accion}</strong> el pedido{' '}
                  <span className="font-mono font-bold">{ajusteModal.ruta?.codigo_interno}</span>. Esta acción quedará auditada.
                </p>
              </div>
            </div>

            {ajusteModal.accion === 'REASIGNAR' && (
              <div>
                <label className="block font-bold mb-1">Nuevo Motorizado</label>
                <select
                  required
                  value={nuevoMotorizado}
                  onChange={(e) => setNuevoMotorizado(e.target.value)}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900"
                >
                  <option value="">Selecciona motorizado...</option>
                  {motorizados.map((m) => (
                    <option key={m.id_usuario} value={m.id_usuario}>{m.nombre_completo}</option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block font-bold mb-1">Motivo Obligatorio del Cambio *</label>
              <input
                required
                placeholder="Ej. Falla mecánica de moto / Cambio de zona"
                value={motivoAjuste}
                onChange={(e) => setMotivoAjuste(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAjusteModal(null)}
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#DC2626] text-white font-extrabold cursor-pointer"
              >
                Confirmar Ajuste
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
