import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Phone,
  Camera,
  AlertCircle,
  LogOut,
  Award,
  Receipt,
  Navigation,
  MessageCircle,
  Sun,
  Moon,
  Truck,
  CheckCircle2,
  XCircle,
  ScanBarcode,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import CamaraScannerModal from '../../components/CamaraScannerModal';
import api from '../../api/axios';

export default function RutaMovilPage() {
  const { user, logout } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();

  const [tab, setTab] = useState('ruta');
  const [filtroRuta, setFiltroRuta] = useState('PENDIENTES'); // PENDIENTES | ENTREGADOS | MOTIVADOS
  const [pedidos, setPedidos] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [resumen, setResumen] = useState(null);
  const [gpsOk, setGpsOk] = useState(false);
  const [gpsError, setGpsError] = useState('');
  const [coords, setCoords] = useState({ lat: null, lng: null });

  const [cierreActivo, setCierreActivo] = useState(null);
  const [camaraAbierta, setCamaraAbierta] = useState(false);
  const [scanMsg, setScanMsg] = useState(null);
  const [codigoDestacado, setCodigoDestacado] = useState('');
  const [tipoCierre, setTipoCierre] = useState('ENTREGA_EXITOSA');
  const [motivo, setMotivo] = useState('');
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [codigoDigital, setCodigoDigital] = useState('');
  const [foto1, setFoto1] = useState(null);
  const [foto2, setFoto2] = useState(null);

  const foto1Preview = useMemo(() => (foto1 ? URL.createObjectURL(foto1) : null), [foto1]);
  const foto2Preview = useMemo(() => (foto2 ? URL.createObjectURL(foto2) : null), [foto2]);

  useEffect(() => () => {
    if (foto1Preview) URL.revokeObjectURL(foto1Preview);
  }, [foto1Preview]);

  useEffect(() => () => {
    if (foto2Preview) URL.revokeObjectURL(foto2Preview);
  }, [foto2Preview]);

  const [gastoForm, setGastoForm] = useState({
    concepto: 'COMBUSTIBLE',
    numero_comprobante: '',
    monto: '',
  });
  const [fotoGasto, setFotoGasto] = useState(null);

  const cargarTodo = useCallback(() => {
    api.get('/operaciones/mi-ruta').then(({ data }) => data.ok && setPedidos(data.pedidos)).catch(() => {});
    api.get('/operaciones/mi-historial').then(({ data }) => data.ok && setHistorial(data.historial)).catch(() => {});
    api.get('/operaciones/mi-resumen').then(({ data }) => data.ok && setResumen(data.resumen)).catch(() => {});
  }, []);

  useRealtimeSync(cargarTodo, 7000);

  const iniciarGps = () => {
    if (!navigator.geolocation) {
      setGpsOk(false);
      setGpsError('Tu navegador no soporta geolocalización.');
      return null;
    }
    if (!window.isSecureContext && window.location.hostname !== 'localhost') {
      setGpsOk(false);
      setGpsError(
        `Chrome bloquea el GPS en HTTP (${window.location.origin}). Usa HTTPS o habilita chrome://flags/#unsafely-treat-insecure-origin-as-secure`
      );
    }
    return navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setCoords({ lat, lng });
        setGpsOk(true);
        setGpsError('');
        api.post('/operaciones/gps', { latitud: lat, longitud: lng }).catch(() => {});
      },
      (err) => {
        setGpsOk(false);
        if (err.code === 1) {
          setGpsError(
            !window.isSecureContext && window.location.hostname !== 'localhost'
              ? `Chrome bloqueó el GPS por usar HTTP (${window.location.origin}). Habilita chrome://flags/#unsafely-treat-insecure-origin-as-secure o usa HTTPS.`
              : 'Permiso de ubicación denegado en el navegador.'
          );
        } else {
          setGpsError('Sin señal GPS momentánea. Reintentando...');
        }
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 10000 }
    );
  };

  useEffect(() => {
    cargarTodo();
    const watchId = iniciarGps();
    return () => {
      if (watchId !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchId);
      }
    };
  }, []);

  const marcarLlamada = async (id_ruta, telefono) => {
    await api.post('/operaciones/llamada', { id_ruta }).catch(() => {});
    cargarTodo();
    window.location.href = `tel:${telefono}`;
  };

  const handleCerrar = async (e) => {
    e.preventDefault();
    if (!gpsOk || coords.lat === null) {
      return alert('GPS obligatorio: activa tu ubicación para subir evidencias geolocalizadas');
    }
    if (!foto1 || !foto2) {
      return alert('Debes capturar o seleccionar mínimo 2 fotografías');
    }

    const fd = new FormData();
    fd.append('id_ruta', cierreActivo.id_ruta);
    fd.append('tipo_cierre', tipoCierre);
    fd.append('motivo_incidencia', motivo);
    fd.append('latitud', coords.lat);
    fd.append('longitud', coords.lng);
    fd.append('metodo_pago', metodoPago);
    if (codigoDigital) fd.append('codigo_operacion_digital', codigoDigital);
    fd.append('foto_1', foto1);
    fd.append('foto_2', foto2);

    try {
      await api.post('/operaciones/cerrar-pedido', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      alert('Cierre registrado con evidencias geolocalizadas');
      setCierreActivo(null);
      setFoto1(null);
      setFoto2(null);
      setMotivo('');
      setCodigoDigital('');
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'No se pudo cerrar el pedido');
    }
  };

  const handleRegistrarGasto = async (e) => {
    e.preventDefault();
    if (!fotoGasto) return alert('Adjunta la foto del comprobante/factura');
    const fd = new FormData();
    fd.append('concepto', gastoForm.concepto);
    fd.append('numero_comprobante', gastoForm.numero_comprobante);
    fd.append('monto', gastoForm.monto);
    fd.append('foto_comprobante', fotoGasto);

    try {
      await api.post('/operaciones/gasto', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      alert('Gasto enviado para aprobación de Finanzas');
      setGastoForm({ concepto: 'COMBUSTIBLE', numero_comprobante: '', monto: '' });
      setFotoGasto(null);
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al registrar gasto');
    }
  };

  const entregados = historial.filter((h) => h.estado_asignacion === 'COMPLETADA');
  const motivados = historial.filter((h) => h.estado_asignacion === 'FALLIDA');

  const handleScanMovil = async (codigo) => {
    const limpio = String(codigo || '').trim();
    if (!limpio) return;
    const match = pedidos.find(
      (p) =>
        String(p.codigo_interno || '').toUpperCase() === limpio.toUpperCase() ||
        String(p.codigo_externo || '').toUpperCase() === limpio.toUpperCase()
    );

    if (match) {
      setFiltroRuta('PENDIENTES');
      setCodigoDestacado(match.codigo_interno);
      if (match.estado_actual === 'ASIGNADO_RUTA') {
        try {
          const { data } = await api.post('/encomiendas/escanear', {
            codigo: match.codigo_interno,
            etapa: 'SALIDA_RUTA',
            sede_operacion: match.sede_destino || user?.sede_asignada || 'JULIACA',
          });
          setScanMsg({ ok: true, texto: `${data.codigo_interno}: Confirmado en ruta (${data.nuevo_estado})` });
          cargarTodo();
        } catch (err) {
          setScanMsg({ ok: false, texto: err.response?.data?.message || `${match.codigo_interno} ubicado en tu ruta.` });
        }
      } else {
        setScanMsg({ ok: true, texto: `Paquete ${match.codigo_interno} ubicado en tu ruta (${match.destinatario_nombre}).` });
      }
      return;
    }

    try {
      const { data } = await api.post('/encomiendas/escanear', {
        codigo: limpio,
        etapa: 'SALIDA_RUTA',
        sede_operacion: user?.sede_asignada && user.sede_asignada !== 'TODAS' ? user.sede_asignada : 'JULIACA',
      });
      setScanMsg({ ok: true, texto: `${data.codigo_interno}: ${data.message} → ${data.nuevo_estado}` });
      cargarTodo();
    } catch (err) {
      setScanMsg({ ok: false, texto: err.response?.data?.message || `No se encontró ${limpio} o etapa inválida.` });
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 pb-20 max-w-md mx-auto shadow-2xl border-x border-zinc-200 dark:border-zinc-800">
      <header className="bg-[#111827] text-white p-4 flex items-center justify-between sticky top-0 z-30 border-b border-zinc-800">
        <div>
          <div className="flex items-center gap-1.5">
            <span className="bg-[#FACC15] text-[#111827] font-black text-[10px] px-1.5 py-0.5 rounded">DV</span>
            <p className="text-[11px] text-[#FACC15] font-extrabold uppercase tracking-wider">Ruta Motorizado</p>
          </div>
          <h1 className="font-bold text-sm truncate max-w-[190px] mt-0.5">{user?.nombre_completo}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`text-[10px] font-extrabold px-2 py-1 rounded-full ${
              gpsOk ? 'bg-emerald-600 text-white' : 'bg-[#DC2626] text-white animate-pulse'
            }`}
          >
            {gpsOk ? 'GPS OK' : 'SIN GPS'}
          </span>
          <button
            type="button"
            onClick={toggleDarkMode}
            className="p-1.5 rounded-lg bg-zinc-800 cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 text-[#FACC15]" /> : <Moon className="w-4 h-4" />}
          </button>
          <button
            onClick={() => {
              logout();
              navigate('/acceso-agencia');
            }}
            className="bg-[#DC2626] p-1.5 rounded-lg cursor-pointer"
            title="Salir"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </header>

      {!gpsOk && (
        <div className="bg-[#DC2626] text-white text-xs font-bold px-4 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{gpsError || 'GPS apagado o sin señal: debes mantener la ubicación activa para cerrar entregas.'}</span>
          </div>
          <button
            type="button"
            onClick={iniciarGps}
            className="bg-white text-[#DC2626] px-2.5 py-1 rounded font-extrabold shrink-0 cursor-pointer"
          >
            Reintentar
          </button>
        </div>
      )}

      <main className="p-4 space-y-4">
        {tab === 'ruta' && (
          <>
            <button
              type="button"
              onClick={() => {
                setScanMsg(null);
                setCamaraAbierta(true);
              }}
              className="w-full py-3 rounded-xl bg-[#111827] hover:bg-zinc-800 text-[#FACC15] font-extrabold text-xs flex items-center justify-center gap-2 shadow-sm cursor-pointer transition"
            >
              <ScanBarcode className="w-4 h-4" />
              Escanear Paquete con Cámara (QR / Barras)
            </button>

            {scanMsg ? (
              <div
                className={`p-3 rounded-xl text-xs font-bold border ${
                  scanMsg.ok
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 text-emerald-800 dark:text-emerald-200'
                    : 'bg-red-50 dark:bg-red-950/60 border-red-300 text-[#DC2626] dark:text-red-300'
                }`}
              >
                {scanMsg.texto}
              </div>
            ) : null}

            {/* Contadores / Pestañas tocables: Pendientes, Entregados, Motivados */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs">
              <button
                onClick={() => setFiltroRuta('PENDIENTES')}
                className={`p-2.5 rounded-xl font-extrabold border cursor-pointer ${
                  filtroRuta === 'PENDIENTES'
                    ? 'bg-[#111827] text-[#FACC15] border-[#111827]'
                    : 'bg-white dark:bg-[#111827] border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="text-lg font-black tabular-nums">{pedidos.length}</div>
                Pendientes
              </button>
              <button
                onClick={() => setFiltroRuta('ENTREGADOS')}
                className={`p-2.5 rounded-xl font-extrabold border cursor-pointer ${
                  filtroRuta === 'ENTREGADOS'
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white dark:bg-[#111827] border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="text-lg font-black tabular-nums">{entregados.length}</div>
                Entregados
              </button>
              <button
                onClick={() => setFiltroRuta('MOTIVADOS')}
                className={`p-2.5 rounded-xl font-extrabold border cursor-pointer ${
                  filtroRuta === 'MOTIVADOS'
                    ? 'bg-[#DC2626] text-white border-[#DC2626]'
                    : 'bg-white dark:bg-[#111827] border-zinc-200 dark:border-zinc-800'
                }`}
              >
                <div className="text-lg font-black tabular-nums">{motivados.length}</div>
                Motivados
              </button>
            </div>

            {filtroRuta === 'PENDIENTES' && (
              <>
                {pedidos.length === 0 ? (
                  <div className="bg-white dark:bg-[#111827] rounded-2xl p-8 text-center border border-zinc-200 dark:border-zinc-800 text-sm text-zinc-500">
                    No tienes pedidos pendientes asignados en tu ruta.
                  </div>
                ) : (
                  pedidos.map((p) => {
                    const totalCobrar =
                      (Number(p.es_contraentrega) === 1 ? Number(p.monto_producto_cobrar) : 0) +
                      (p.quien_paga_flete === 'DESTINATARIO' ? Number(p.monto_flete) : 0);

                    return (
                      <div
                        key={p.id_ruta}
                        className={`bg-white dark:bg-[#111827] rounded-2xl p-4 border shadow-sm space-y-3 ${
                          codigoDestacado === p.codigo_interno
                            ? 'border-[#FACC15] ring-2 ring-[#FACC15]'
                            : 'border-zinc-200 dark:border-zinc-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="font-mono font-black text-sm text-zinc-900 dark:text-[#FACC15] tabular-nums">
                              {p.codigo_interno}
                            </span>
                            <h2 className="font-extrabold text-base leading-tight">{p.destinatario_nombre}</h2>
                            <p className="text-xs text-zinc-500">{p.sede_destino} — {p.sector_entrega}</p>
                          </div>
                          <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 tabular-nums">
                            Visita {p.intentos_visita}/2
                          </span>
                        </div>

                        <p className="text-xs bg-zinc-50 dark:bg-zinc-900 p-2.5 rounded-xl border border-zinc-100 dark:border-zinc-800">
                          <strong>Dirección:</strong> {p.direccion_entrega}
                          {p.referencia_direccion && ` (${p.referencia_direccion})`}
                        </p>

                        {totalCobrar > 0 && (
                          <div className="bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-[#DC2626] dark:text-red-300 px-3 py-2 rounded-xl text-xs font-black flex justify-between tabular-nums">
                            <span>COBRAR AL ENTREGAR:</span>
                            <span>S/ {totalCobrar.toFixed(2)}</span>
                          </div>
                        )}

                        <div className="grid grid-cols-3 gap-2 text-xs font-bold">
                          <button
                            type="button"
                            onClick={() => marcarLlamada(p.id_ruta, p.destinatario_telefono)}
                            className={`py-2.5 rounded-xl flex items-center justify-center gap-1 cursor-pointer ${
                              p.llamada_previa_realizada
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[#111827] text-[#FACC15]'
                            }`}
                          >
                            <Phone className="w-3.5 h-3.5" />
                            {p.llamada_previa_realizada ? 'Llamado' : 'Llamar'}
                          </button>

                          <a
                            href={`https://wa.me/51${String(p.destinatario_telefono || '').replace(/\D/g, '')}`}
                            target="_blank"
                            rel="noreferrer"
                            className="py-2.5 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                          </a>

                          <a
                            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                              `${p.direccion_entrega}, ${p.sede_destino}, Puno, Peru`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center gap-1"
                          >
                            <Navigation className="w-3.5 h-3.5 text-[#DC2626]" /> Maps
                          </a>
                        </div>

                        <button
                          type="button"
                          onClick={() => setCierreActivo(p)}
                          className="w-full py-2.5 rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-black text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Camera className="w-4 h-4" />
                          Cerrar Visita (2 Fotos GPS)
                        </button>
                      </div>
                    );
                  })
                )}
              </>
            )}

            {filtroRuta === 'ENTREGADOS' && (
              <div className="space-y-2.5">
                {entregados.map((h) => (
                  <div key={h.id_ruta} className="bg-white dark:bg-[#111827] p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-mono font-bold">{h.codigo_interno}</div>
                      <div className="font-semibold">{h.destinatario_nombre}</div>
                    </div>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  </div>
                ))}
              </div>
            )}

            {filtroRuta === 'MOTIVADOS' && (
              <div className="space-y-2.5">
                {motivados.map((h) => (
                  <div key={h.id_ruta} className="bg-white dark:bg-[#111827] p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-mono font-bold">{h.codigo_interno}</div>
                      <div className="font-semibold">{h.destinatario_nombre}</div>
                      <div className="text-[11px] text-[#DC2626]">{h.estado_actual}</div>
                    </div>
                    <XCircle className="w-5 h-5 text-[#DC2626]" />
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {tab === 'panel' && resumen && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-white dark:bg-[#111827] p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800">
                <p className="text-xs text-zinc-500">Entregas Hoy</p>
                <p className="text-2xl font-black tabular-nums mt-1">{resumen.entregas_hoy}</p>
              </div>
              <div className="bg-white dark:bg-[#111827] p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800">
                <p className="text-xs text-zinc-500">Puntos Acumulados</p>
                <p className="text-2xl font-black text-[#EAB308] tabular-nums mt-1">{resumen.puntos_acumulados} pts</p>
              </div>
            </div>

            <div className="bg-white dark:bg-[#111827] p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-zinc-500">Modalidad:</span>
                <strong>{resumen.modalidad_flota}</strong>
              </div>
              <div className="flex justify-between tabular-nums">
                <span className="text-zinc-500">Fletes Generados Hoy:</span>
                <strong>S/ {Number(resumen.fletes_hoy).toFixed(2)}</strong>
              </div>
              <div className="flex justify-between tabular-nums">
                <span className="text-zinc-500">Bono Clima ({resumen.bono_clima?.sede}):</span>
                <strong className={resumen.bono_clima?.activo ? 'text-emerald-600' : 'text-zinc-400'}>
                  {resumen.bono_clima?.activo
                    ? `ACTIVO (+S/ ${Number(resumen.bono_clima.monto_bono).toFixed(2)})`
                    : 'Inactivo'}
                </strong>
              </div>
            </div>
          </div>
        )}

        {tab === 'gastos' && (
          <div className="space-y-4">
            <form
              onSubmit={handleRegistrarGasto}
              className="bg-white dark:bg-[#111827] p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs"
            >
              <h3 className="font-extrabold text-sm">Registrar Gasto con Factura / Boleta</h3>
              <select
                value={gastoForm.concepto}
                onChange={(e) => setGastoForm({ ...gastoForm, concepto: e.target.value })}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 bg-white dark:bg-zinc-900"
              >
                <option value="COMBUSTIBLE">COMBUSTIBLE</option>
                <option value="MANTENIMIENTO">MANTENIMIENTO</option>
                <option value="ALMUERZO">ALMUERZO EN EMPRESA</option>
                <option value="OTRO">OTRO</option>
              </select>
              <input
                required
                placeholder="Nro. Comprobante (ej. B001-00412)"
                value={gastoForm.numero_comprobante}
                onChange={(e) => setGastoForm({ ...gastoForm, numero_comprobante: e.target.value })}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 bg-transparent font-mono"
              />
              <input
                type="number"
                step="0.10"
                required
                placeholder="Monto (S/)"
                value={gastoForm.monto}
                onChange={(e) => setGastoForm({ ...gastoForm, monto: e.target.value })}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 bg-transparent tabular-nums"
              />
              <label className="block font-bold">
                Foto de Comprobante *
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => setFotoGasto(e.target.files?.[0] || null)}
                  className="mt-1 block w-full text-xs"
                />
              </label>
              <button
                type="submit"
                className="w-full bg-[#111827] dark:bg-[#FACC15] text-white dark:text-[#111827] font-extrabold py-2.5 rounded-xl cursor-pointer"
              >
                Enviar Gasto
              </button>
            </form>

            {resumen?.gastos?.map((g) => (
              <div
                key={g.id_gasto}
                className="bg-white dark:bg-[#111827] p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 flex justify-between items-center text-xs"
              >
                <div>
                  <div className="font-bold">{g.concepto} ({g.numero_comprobante})</div>
                  <div className="text-zinc-500 tabular-nums">S/ {Number(g.monto).toFixed(2)}</div>
                </div>
                <span className="font-extrabold">{g.estado_aprobacion}</span>
              </div>
            ))}
          </div>
        )}
      </main>

      {cierreActivo && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-end sm:items-center justify-center p-3">
          <form
            onSubmit={handleCerrar}
            className="bg-white dark:bg-[#111827] w-full max-w-md rounded-2xl p-5 space-y-3 text-xs border border-zinc-200 dark:border-zinc-800"
          >
            <div className="flex justify-between items-center">
              <h3 className="font-black text-sm">Cerrar {cierreActivo.codigo_interno}</h3>
              <button type="button" onClick={() => setCierreActivo(null)} className="font-bold text-zinc-400">
                Cerrar
              </button>
            </div>

            <select
              value={tipoCierre}
              onChange={(e) => setTipoCierre(e.target.value)}
              className="w-full border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 bg-white dark:bg-zinc-900 font-bold"
            >
              <option value="ENTREGA_EXITOSA">ENTREGA EXITOSA</option>
              <option value="VISITA_FALLIDA">VISITA FALLIDA (Requiere llamada previa)</option>
            </select>

            {tipoCierre === 'VISITA_FALLIDA' ? (
              <div className="space-y-2">
                {!cierreActivo.llamada_previa_realizada && (
                  <div className="p-2.5 rounded-lg bg-red-50 text-[#DC2626] font-bold flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    Debes presionar &quot;Llamar&quot; antes de registrar visita fallida.
                  </div>
                )}
                <input
                  required
                  placeholder="Motivo de incidencia (ej. No contesta, dirección errada)"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 bg-transparent"
                />
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={metodoPago}
                  onChange={(e) => setMetodoPago(e.target.value)}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 bg-white dark:bg-zinc-900"
                >
                  <option value="EFECTIVO">EFECTIVO</option>
                  <option value="YAPE">YAPE</option>
                  <option value="PLIN">PLIN</option>
                </select>
                <input
                  placeholder="Cód. Yape/Plin"
                  value={codigoDigital}
                  onChange={(e) => setCodigoDigital(e.target.value)}
                  className="border border-zinc-300 dark:border-zinc-700 rounded-xl px-3 py-2.5 bg-transparent font-mono"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              {[
                { id: 'foto-1', label: 'Foto 1: Paquete / Entrega', file: foto1, preview: foto1Preview, onChange: setFoto1 },
                { id: 'foto-2', label: 'Foto 2: Fachada / Lugar', file: foto2, preview: foto2Preview, onChange: setFoto2 },
              ].map((item) => (
                <div
                  key={item.id}
                  className="border-2 border-dashed border-zinc-300 dark:border-zinc-700 rounded-xl p-2.5 text-center space-y-2 bg-zinc-50/70 dark:bg-zinc-900/50"
                >
                  <p className="text-[11px] font-extrabold text-zinc-700 dark:text-zinc-200 leading-tight">
                    {item.label} *
                  </p>
                  {item.preview ? (
                    <div className="space-y-1.5">
                      <img
                        src={item.preview}
                        alt={item.label}
                        className="w-full h-24 object-cover rounded-lg border border-zinc-200 dark:border-zinc-700"
                      />
                      <label className="block w-full py-1.5 rounded-lg bg-[#111827] text-[#FACC15] text-[11px] font-bold cursor-pointer">
                        Cambiar / Retomar
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          className="sr-only"
                          onChange={(e) => item.onChange(e.target.files?.[0] || null)}
                        />
                      </label>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center h-28 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 cursor-pointer hover:border-[#FACC15] transition gap-1.5 p-2">
                      <Camera className="w-6 h-6 text-[#DC2626]" />
                      <span className="text-[11px] font-extrabold text-zinc-700 dark:text-zinc-300">
                        Tomar o Subir Foto
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        capture="environment"
                        className="sr-only"
                        onChange={(e) => item.onChange(e.target.files?.[0] || null)}
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>

            {!gpsOk || !foto1 || !foto2 ? (
              <p className="text-[11px] font-bold text-[#DC2626] bg-red-50 dark:bg-red-950/40 px-3 py-2 rounded-lg">
                {!gpsOk
                  ? 'GPS requerido: activa la ubicación antes de confirmar.'
                  : 'Captura ambas fotografías (Foto 1 y Foto 2) para habilitar el cierre.'}
              </p>
            ) : null}

            <button
              type="submit"
              className="w-full bg-[#DC2626] hover:bg-red-700 text-white font-black py-3 rounded-xl cursor-pointer"
            >
              Confirmar Cierre Geolocalizado
            </button>
          </form>
        </div>
      )}

      <CamaraScannerModal
        open={camaraAbierta}
        onClose={() => setCamaraAbierta(false)}
        continuo={false}
        titulo="Escanear Paquete en Ruta"
        subtitulo="Apunta al código de barras o QR para verificar o confirmar salida a ruta"
        onScan={handleScanMovil}
      />

      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-[#111827] text-zinc-400 border-t border-zinc-800 grid grid-cols-3 text-[11px] font-bold">
        <button
          onClick={() => setTab('ruta')}
          className={`py-3 flex flex-col items-center gap-1 cursor-pointer ${tab === 'ruta' ? 'text-[#FACC15]' : ''}`}
        >
          <Truck className="w-4 h-4" /> Mi Ruta ({pedidos.length})
        </button>
        <button
          onClick={() => setTab('panel')}
          className={`py-3 flex flex-col items-center gap-1 cursor-pointer ${tab === 'panel' ? 'text-[#FACC15]' : ''}`}
        >
          <Award className="w-4 h-4" /> Puntos y Metas
        </button>
        <button
          onClick={() => setTab('gastos')}
          className={`py-3 flex flex-col items-center gap-1 cursor-pointer ${tab === 'gastos' ? 'text-[#FACC15]' : ''}`}
        >
          <Receipt className="w-4 h-4" /> Gastos Flota
        </button>
      </nav>
    </div>
  );
}
