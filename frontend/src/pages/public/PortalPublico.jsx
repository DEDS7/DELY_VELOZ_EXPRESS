import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Search,
  CheckCircle2,
  Clock,
  Building2,
  UserCheck,
  Store,
  Sun,
  Moon,
  MapPin,
  Package,
  Send,
  X,
  ArrowRight,
} from 'lucide-react';
import api from '../../api/axios';
import BrandLogo from '../../components/BrandLogo';
import { useTheme } from '../../context/ThemeContext';

const PERFILES = {
  personas: {
    badge: 'Envíos Personales y Paquetería — Puno',
    titulo: 'Envía y rastrea tus encomiendas con total seguridad',
    subtitulo:
      'Cobertura puerta a puerta en Juliaca (4 sectores), Azángaro y Lampa. Consulta con tu código Dely Veloz o código externo.',
    ctaLabel: 'Ingresar / Registrarme (Persona)',
    ctaTo: '/login?perfil=persona',
    beneficios: [
      'Registro rápido con DNI, Carnet de Extranjería o Pasaporte',
      'Seguimiento en tiempo real con código interno o externo',
      'Atención directa en Pj. Militar 720, San Miguel — Juliaca',
    ],
  },
  emprendedores: {
    badge: 'Soluciones para Emprendedores y Tiendas Online',
    titulo: 'Haz crecer tu tienda con reparto contraentrega y tarifas preferenciales',
    subtitulo:
      'Ideal para ventas por redes sociales, catálogos y emprendimientos locales o de Lima/Arequipa hacia Juliaca, Azángaro y Lampa.',
    ctaLabel: 'Ingresar al Portal Emprendedores',
    ctaTo: '/login?perfil=convenio',
    beneficios: [
      'Portal aislado para gestionar tus pedidos y etiquetas 10×10 cm',
      'Cobro contraentrega (Efectivo / Yape / Plin) y liquidación clara',
      'Carga masiva Excel/CSV y reporte PDF de entregas',
    ],
  },
  corporativo: {
    badge: 'Logística Corporativa, Almacén y Fulfillment',
    titulo: 'Custodia de inventario, carga masiva y auditoría con evidencias GPS',
    subtitulo:
      'Operación integral para marcas e importadores (ej. lotes desde Lima/Arequipa): stock disponible/reservado, etiquetas térmicas y reportes PDF súper detallados.',
    ctaLabel: 'Acceso Corporativo / Convenios',
    ctaTo: '/login?perfil=convenio',
    beneficios: [
      'Control de stock por SKU (apto, reservado y dañado) en almacén',
      'Reportes PDF Normal y Súper Detallado con llamadas y fotos GPS',
      'Integración de códigos externos (TEMU / SHEIN / ERP propio)',
    ],
  },
};

export default function PortalPublico() {
  const { darkMode, toggleDarkMode } = useTheme();
  const [searchParams] = useSearchParams();
  const [perfilActivo, setPerfilActivo] = useState('personas');
  const [codigo, setCodigo] = useState(searchParams.get('codigo') || '');
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const [buscando, setBuscando] = useState(false);

  const [modalSolicitud, setModalSolicitud] = useState(false);
  const [solForm, setSolForm] = useState({
    ruc: '',
    razon_social: '',
    nombre_comercial: '',
    contacto_nombre: '',
    telefono: '',
    email: '',
    volumen_estimado: '50 - 200 envíos/mes',
    observacion: '',
  });
  const [solOk, setSolOk] = useState('');
  const [solError, setSolError] = useState('');

  const buscarCodigo = async (cod) => {
    if (!cod.trim()) return;
    setBuscando(true);
    setError('');
    setResultado(null);
    try {
      const { data } = await api.get(`/tracking/${encodeURIComponent(cod.trim())}`);
      setResultado(data);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'No se encontró ningún envío con ese código interno o externo.'
      );
    } finally {
      setBuscando(false);
    }
  };

  useEffect(() => {
    const initial = searchParams.get('codigo');
    if (initial) buscarCodigo(initial);
  }, []);

  const handleBuscar = (e) => {
    e.preventDefault();
    buscarCodigo(codigo);
  };

  const handleEnviarSolicitud = async (e) => {
    e.preventDefault();
    setSolError('');
    setSolOk('');
    try {
      const { data } = await api.post('/comercial/solicitudes', solForm);
      setSolOk(data.message || 'Solicitud enviada correctamente.');
      setSolForm({
        ruc: '',
        razon_social: '',
        nombre_comercial: '',
        contacto_nombre: '',
        telefono: '',
        email: '',
        volumen_estimado: '50 - 200 envíos/mes',
        observacion: '',
      });
    } catch (err) {
      setSolError(err.response?.data?.message || 'No se pudo enviar la solicitud.');
    }
  };

  const perfil = PERFILES[perfilActivo];

  return (
    <div className="min-h-screen flex flex-col justify-between bg-[#F4F5F7] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100">
      <div>
        {/* Barra Superior Estilo Olva Courier (Sin botón de Intranet) */}
        <div className="bg-[#111827] text-white border-b border-zinc-800">
          <header className="max-w-6xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <BrandLogo lightText />

            <nav className="flex flex-wrap items-center gap-1.5 bg-zinc-900/90 p-1 rounded-xl border border-zinc-800">
              <button
                type="button"
                onClick={() => setPerfilActivo('personas')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                  perfilActivo === 'personas'
                    ? 'bg-[#FACC15] text-[#111827]'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" />
                Personas
              </button>
              <button
                type="button"
                onClick={() => setPerfilActivo('emprendedores')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                  perfilActivo === 'emprendedores'
                    ? 'bg-[#FACC15] text-[#111827]'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Store className="w-3.5 h-3.5" />
                Emprendedores
              </button>
              <button
                type="button"
                onClick={() => setPerfilActivo('corporativo')}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                  perfilActivo === 'corporativo'
                    ? 'bg-[#FACC15] text-[#111827]'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                <Building2 className="w-3.5 h-3.5" />
                Corporativo
              </button>
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={toggleDarkMode}
                className="p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
                title="Cambiar tema"
              >
                {darkMode ? <Sun className="w-4 h-4 text-[#FACC15]" /> : <Moon className="w-4 h-4" />}
              </button>
              <Link
                to={perfil.ctaTo}
                className="flex items-center gap-1.5 bg-[#DC2626] hover:bg-red-700 text-white px-4 py-2 rounded-lg text-xs font-extrabold transition"
              >
                {perfil.ctaLabel}
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </header>

          {/* Hero Dinámico + Buscador Dual */}
          <div className="max-w-5xl mx-auto px-4 pt-8 pb-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4 text-left">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider bg-zinc-800 border border-zinc-700 text-[#FACC15] px-3.5 py-1 rounded-full">
                <MapPin className="w-3.5 h-3.5 text-[#DC2626]" />
                {perfil.badge}
              </span>

              <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white leading-tight">
                {perfil.titulo}
              </h1>
              <p className="text-zinc-300 text-sm sm:text-base">{perfil.subtitulo}</p>

              <ul className="space-y-1.5 text-xs text-zinc-300 pt-1">
                {perfil.beneficios.map((b) => (
                  <li key={b} className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#FACC15] shrink-0" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>

              <form
                onSubmit={handleBuscar}
                className="mt-5 flex flex-col sm:flex-row gap-2 bg-white dark:bg-zinc-900 p-2 rounded-2xl shadow-2xl border border-zinc-200 dark:border-zinc-800"
              >
                <div className="flex items-center flex-1 px-3">
                  <Search className="w-5 h-5 text-zinc-400 mr-2.5 shrink-0" />
                  <input
                    type="text"
                    value={codigo}
                    onChange={(e) => setCodigo(e.target.value)}
                    placeholder="Código interno (DV-...) o externo (TEMU/SHEIN)..."
                    className="w-full py-2.5 bg-transparent text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none text-sm font-mono tabular-nums"
                  />
                </div>
                <button
                  type="submit"
                  disabled={buscando}
                  className="bg-[#DC2626] hover:bg-red-700 text-white font-extrabold px-6 py-3 rounded-xl transition disabled:opacity-60 cursor-pointer"
                >
                  {buscando ? 'Buscando...' : 'Rastrear'}
                </button>
              </form>

              {perfilActivo !== 'personas' && (
                <div className="pt-1 text-xs text-zinc-400">
                  ¿Aún no tienes cuenta de marca o emprendedor?{' '}
                  <button
                    type="button"
                    onClick={() => setModalSolicitud(true)}
                    className="text-[#FACC15] hover:underline font-bold cursor-pointer"
                  >
                    Solicitar acceso de Convenio aquí →
                  </button>
                </div>
              )}
            </div>

            <div className="lg:col-span-5 hidden lg:block">
              <img
                src="/brand/hero-flota-placeholder.svg"
                alt="Flota Dely Veloz Express"
                className="w-full rounded-2xl border border-zinc-800 shadow-2xl"
              />
            </div>
          </div>
        </div>

        {/* Resultados de Rastreo */}
        <main className="max-w-3xl mx-auto px-4 -mt-6 pb-14">
          {error && (
            <div className="bg-[#DC2626] text-white text-sm px-5 py-3.5 rounded-xl shadow-lg font-medium">
              {error}
            </div>
          )}

          {resultado && (
            <div className="bg-white dark:bg-[#111827] rounded-2xl shadow-xl p-6 border border-zinc-200 dark:border-zinc-800 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800 pb-4">
                <div>
                  <span className="text-[11px] font-bold uppercase text-zinc-400">Código Interno</span>
                  <h2 className="text-xl font-black text-zinc-900 dark:text-white font-mono tabular-nums">
                    {resultado.pedido.codigo_interno}
                  </h2>
                  {resultado.pedido.codigo_externo && (
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 font-mono tabular-nums">
                      Código Externo:{' '}
                      <strong className="text-zinc-800 dark:text-zinc-200">
                        {resultado.pedido.codigo_externo}
                      </strong>
                    </p>
                  )}
                </div>

                <span className="px-3.5 py-1.5 rounded-full text-xs font-extrabold bg-[#FACC15] text-[#111827]">
                  {String(resultado.pedido.estado_actual || '').replaceAll('_', ' ')}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm border-b border-zinc-100 dark:border-zinc-800 pb-4">
                <div>
                  <p className="text-zinc-400 text-xs">Destinatario</p>
                  <p className="font-bold">{resultado.pedido.destinatario_nombre}</p>
                </div>
                <div>
                  <p className="text-zinc-400 text-xs">Sede / Sector</p>
                  <p className="font-bold">
                    {resultado.pedido.sede_destino} — {resultado.pedido.sector_entrega}
                  </p>
                </div>
                <div>
                  <p className="text-zinc-400 text-xs">Visitas Realizadas</p>
                  <p className="font-bold tabular-nums">{resultado.pedido.intentos_visita} / 2 máx.</p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 mb-3 flex items-center gap-1.5">
                  <Package className="w-4 h-4 text-[#DC2626]" />
                  Historial Cronológico
                </h3>
                {resultado.historial.length === 0 ? (
                  <p className="text-xs text-zinc-500 bg-zinc-50 dark:bg-zinc-900 p-3 rounded-lg">
                    Pedido registrado. Pendiente de primer escaneo en almacén.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {resultado.historial.map((h, i) => (
                      <div key={i} className="flex items-start gap-3 text-xs">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        <div className="flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold">
                              {String(h.etapa || '').replaceAll('_', ' ')} ({h.sede_operacion})
                            </span>
                            <span className="text-zinc-400 tabular-nums">
                              {new Date(h.fecha_hora).toLocaleString('es-PE')}
                            </span>
                          </div>
                          {h.observacion && <p className="text-zinc-500 mt-0.5">{h.observacion}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {resultado.visitas && resultado.visitas.length > 0 && (
                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 mb-2 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-[#EAB308]" />
                    Registro de Visitas
                  </h3>
                  <div className="space-y-2">
                    {resultado.visitas.map((v, i) => (
                      <div
                        key={i}
                        className="text-xs bg-zinc-50 dark:bg-zinc-900 p-2.5 rounded-lg flex flex-wrap justify-between gap-2"
                      >
                        <span className="font-bold">
                          {v.tipo_cierre === 'ENTREGA_EXITOSA'
                            ? 'Entrega Exitosa'
                            : `Visita Fallida: ${v.motivo_incidencia || 'Ausente'}`}
                        </span>
                        <span className="text-zinc-400 tabular-nums">
                          {new Date(v.fecha_hora).toLocaleString('es-PE')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <footer className="border-t border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111827] py-4 px-4 text-center text-xs text-zinc-500">
        © {new Date().getFullYear()} Distribuidora & Servicios Delivery Dely Veloz S.A.C. • RUC 20606383291 • Pj. Militar 720, San Miguel, Juliaca — Puno, Perú.
      </footer>

      {/* Modal Solicitud Convenio */}
      {modalSolicitud && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#111827] rounded-2xl max-w-lg w-full border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#111827] text-white flex items-center justify-between border-b border-zinc-800">
              <div>
                <h3 className="font-bold text-sm text-[#FACC15]">Solicitud de Acceso — Convenios / Emprendedores</h3>
                <p className="text-[11px] text-zinc-400">El RUC es opcional para emprendedores en crecimiento</p>
              </div>
              <button onClick={() => setModalSolicitud(false)} className="text-zinc-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEnviarSolicitud} className="p-5 space-y-3 text-xs">
              {solOk && <div className="p-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold">{solOk}</div>}
              {solError && <div className="p-3 rounded-lg bg-red-50 text-red-700 border border-red-200 font-semibold">{solError}</div>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">RUC (Opcional, 11 dígitos)</label>
                  <input
                    maxLength={11}
                    value={solForm.ruc}
                    onChange={(e) => setSolForm({ ...solForm, ruc: e.target.value.replace(/\D/g, '') })}
                    className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Nombre Comercial / Marca *</label>
                  <input
                    required
                    value={solForm.nombre_comercial}
                    onChange={(e) => setSolForm({ ...solForm, nombre_comercial: e.target.value })}
                    placeholder="Ej. NILS Perú"
                    className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Razón Social o Titular *</label>
                <input
                  required
                  value={solForm.razon_social}
                  onChange={(e) => setSolForm({ ...solForm, razon_social: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Persona de Contacto *</label>
                  <input
                    required
                    value={solForm.contacto_nombre}
                    onChange={(e) => setSolForm({ ...solForm, contacto_nombre: e.target.value })}
                    className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Teléfono / WhatsApp *</label>
                  <input
                    required
                    value={solForm.telefono}
                    onChange={(e) => setSolForm({ ...solForm, telefono: e.target.value })}
                    className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold mb-1">Correo *</label>
                  <input
                    type="email"
                    required
                    value={solForm.email}
                    onChange={(e) => setSolForm({ ...solForm, email: e.target.value })}
                    className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                  />
                </div>
                <div>
                  <label className="block font-bold mb-1">Volumen Mensual</label>
                  <select
                    value={solForm.volumen_estimado}
                    onChange={(e) => setSolForm({ ...solForm, volumen_estimado: e.target.value })}
                    className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900"
                  >
                    <option>Menos de 50 envíos/mes</option>
                    <option>50 - 200 envíos/mes</option>
                    <option>200 - 1,000 envíos/mes</option>
                    <option>Más de 1,000 envíos/mes</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold py-2.5 rounded-lg flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Enviar Solicitud
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
