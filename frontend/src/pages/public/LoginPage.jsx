import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  Lock,
  User,
  ArrowLeft,
  Sun,
  Moon,
  UserCheck,
  Store,
  Building2,
  CheckCircle2,
  Loader2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import BrandLogo from '../../components/BrandLogo';
import RegistroPersonaForm from '../../components/RegistroPersonaForm';

const inputCls =
  'w-full pl-9 pr-3 py-2.5 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:ring-2 focus:ring-[#FACC15] focus:border-[#EAB308] focus:outline-none';

const PERFILES = {
  persona: {
    label: 'Personas',
    icon: UserCheck,
    titulo: 'Tu cuenta para enviar y rastrear',
    texto: 'Regístrate con DNI, Carnet de Extranjería o Pasaporte y sigue cada envío con su línea de tiempo.',
    puntos: [
      'Registro con DNI y autocompletado RENIEC',
      'Seguimiento con código DV-… o código externo',
      'Atención en Juliaca, Azángaro y Lampa',
    ],
  },
  convenio: {
    label: 'Emprendedores',
    sub: 'Convenios',
    icon: Store,
    titulo: 'Portal de tu marca aliada',
    texto: 'Gestiona tus pedidos, inventario en almacén, etiquetas 10×10 y liquidación. Solo ves la información de tu marca.',
    puntos: [
      'Pedidos individuales y carga masiva Excel/CSV',
      'Etiqueta térmica 10×10 con Code128 + QR',
      'Reportes PDF Estándar y Súper Detallado',
    ],
  },
  corporativo: {
    label: 'Corporativo',
    icon: Building2,
    titulo: 'Acceso para empresas y almacén',
    texto: 'Control de stock por SKU, auditoría de entregas con evidencias GPS y facturación por periodos.',
    puntos: [
      'Stock disponible, reservado y dañado por SKU',
      'Auditoría con llamadas, incidencias y fotos GPS',
      'Códigos externos de tu ERP o marketplace',
    ],
  },
};

export default function LoginPage() {
  const { login, logout, loading } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const perfilParam = searchParams.get('perfil');
  const perfil = PERFILES[perfilParam] ? perfilParam : 'persona';
  const info = PERFILES[perfil];

  const [modo, setModo] = useState(perfil === 'persona' && searchParams.get('modo') === 'registro' ? 'registro' : 'login');
  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');
  const [verPass, setVerPass] = useState(false);
  const [error, setError] = useState('');
  const [mensajeOk, setMensajeOk] = useState('');

  const cambiarPerfil = (p) => {
    setSearchParams({ perfil: p });
    setModo('login');
    setError('');
    setMensajeOk('');
  };

  const esEmpresa = perfil !== 'persona';

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setMensajeOk('');
    try {
      const esCorreo = identificador.includes('@');
      const payload = esCorreo
        ? { email: identificador.trim(), password }
        : { numero_documento: identificador.trim(), password };

      const user = await login(payload);

      if (user.rol === 'CONVENIO' || user.rol === 'CORPORATIVO') {
        navigate('/portal-convenio');
      } else if (user.rol === 'PERSONA') {
        navigate('/');
      } else {
        // Las cuentas de agencia/flota no ingresan por el acceso público de clientes.
        logout();
        setError('Esta cuenta no corresponde al acceso de clientes. Verifica tus credenciales.');
      }
    } catch (err) {
      if (!err.response) {
        setError('Sin conexión con el servidor (puerto 4000). Verifica el backend y el firewall.');
      } else {
        setError(err.response?.data?.message || 'Credenciales incorrectas.');
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#09090B] text-zinc-900 dark:text-zinc-100 grid lg:grid-cols-12">
      {/* Panel de marca */}
      <aside className="lg:col-span-5 bg-[#FACC15] dark:bg-[#111827] text-[#111827] dark:text-white relative overflow-hidden px-6 sm:px-10 py-8 flex flex-col justify-between">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-[0.12] dark:opacity-[0.07]"
          style={{
            backgroundImage:
              'repeating-linear-gradient(135deg, #111827 0, #111827 2px, transparent 2px, transparent 18px)',
          }}
        />
        <div className="relative flex items-center justify-between">
          <BrandLogo lightText={darkMode} />
        </div>

        <div className="relative my-10 lg:my-0 space-y-4 max-w-md">
          <span className="inline-block text-[11px] font-extrabold uppercase tracking-widest bg-[#111827] text-[#FACC15] px-3 py-1 rounded">
            Acceso de clientes
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-[1.05] text-balance">
            {info.titulo}
          </h1>
          <p className="text-sm font-medium opacity-80">{info.texto}</p>
          <ul className="space-y-2 pt-1">
            {info.puntos.map((p) => (
              <li key={p} className="flex items-start gap-2 text-sm font-semibold">
                <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-[#DC2626]" />
                {p}
              </li>
            ))}
          </ul>
        </div>

        <p className="relative text-[11px] font-semibold opacity-70 tabular-nums">
          Pj. Militar 720, San Miguel, Juliaca — Puno · RUC 20606383291
        </p>
      </aside>

      {/* Formulario */}
      <main className="lg:col-span-7 flex flex-col px-4 sm:px-10 py-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white font-semibold"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Volver al portal
          </Link>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Activar modo claro' : 'Activar modo oscuro'}
            className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 cursor-pointer hover:border-[#EAB308]"
          >
            {darkMode ? <Sun className="w-4 h-4 text-[#FACC15]" /> : <Moon className="w-4 h-4 text-zinc-700" />}
          </button>
        </div>

        <div className="flex-1 flex items-center justify-center py-8">
          <div className="w-full max-w-md">
            {/* Selector de acceso público */}
            <div
              role="tablist"
              aria-label="Tipo de cliente"
              className="grid grid-cols-3 gap-1 p-1 bg-zinc-200/70 dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800"
            >
              {Object.entries(PERFILES).map(([key, p]) => {
                const Icon = p.icon;
                const activo = perfil === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={activo}
                    onClick={() => cambiarPerfil(key)}
                    className={`flex flex-col items-center gap-0.5 py-2 rounded-lg text-[11px] font-extrabold cursor-pointer transition ${
                      activo
                        ? 'bg-[#111827] text-[#FACC15] shadow'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 bg-white dark:bg-[#111827] rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 p-6 sm:p-7">
              <h2 className="text-xl font-black">
                {modo === 'registro'
                  ? 'Crear cuenta de Persona'
                  : esEmpresa
                  ? perfil === 'corporativo'
                    ? 'Ingreso Corporativo'
                    : 'Ingreso de Emprendedores y Convenios'
                  : 'Ingresar a mi cuenta'}
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {modo === 'registro'
                  ? 'DNI con autocompletado RENIEC, Carnet de Extranjería o Pasaporte, más tu correo.'
                  : esEmpresa
                  ? 'Usa el correo o RUC registrado de tu marca.'
                  : 'Usa tu correo o número de documento.'}
              </p>

              {error && (
                <div
                  role="alert"
                  className="mt-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs px-3 py-2.5 rounded-lg font-medium"
                >
                  {error}
                </div>
              )}
              {mensajeOk && (
                <div
                  role="status"
                  className="mt-4 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs px-3 py-2.5 rounded-lg font-medium"
                >
                  {mensajeOk}
                </div>
              )}

              {modo === 'login' ? (
                <form onSubmit={handleLogin} className="mt-5 space-y-4">
                  <div>
                    <label htmlFor="lg-id" className="block text-xs font-bold mb-1">
                      {esEmpresa ? 'Correo corporativo, RUC o DNI' : 'Correo o documento'}
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        id="lg-id"
                        name="identificador"
                        type="text"
                        autoComplete="username"
                        spellCheck={false}
                        required
                        value={identificador}
                        onChange={(e) => setIdentificador(e.target.value)}
                        placeholder={esEmpresa ? 'marca@empresa.com o 20606383291' : 'tu_correo@ejemplo.com'}
                        className={inputCls}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="lg-pass" className="block text-xs font-bold mb-1">
                      Contraseña
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                      <input
                        id="lg-pass"
                        name="password"
                        type={verPass ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className={`${inputCls} pr-10`}
                      />
                      <button
                        type="button"
                        onClick={() => setVerPass((v) => !v)}
                        aria-label={verPass ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        className="absolute right-2.5 top-2.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 cursor-pointer"
                      >
                        {verPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-black py-3 rounded-lg transition disabled:opacity-60 cursor-pointer flex items-center justify-center gap-2"
                  >
                    {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                    {loading ? 'Ingresando…' : 'Ingresar'}
                  </button>

                  <div className="pt-3 text-center border-t border-zinc-100 dark:border-zinc-800 text-xs">
                    {esEmpresa ? (
                      <Link to="/#convenio" className="font-bold text-[#DC2626] hover:underline">
                        ¿Aún no eres aliado? Solicita tu convenio
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setModo('registro');
                          setError('');
                        }}
                        className="font-bold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        ¿No tienes cuenta? Regístrate aquí
                      </button>
                    )}
                  </div>
                </form>
              ) : (
                <div className="mt-5">
                  <RegistroPersonaForm
                    compact
                    onRegistrado={(correo) => {
                      setModo('login');
                      setIdentificador(correo);
                      setMensajeOk('Cuenta registrada. Ahora inicia sesión con tu correo y contraseña.');
                    }}
                  />
                  <div className="pt-3 mt-3 text-center border-t border-zinc-100 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => {
                        setModo('login');
                        setError('');
                      }}
                      className="text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:underline cursor-pointer"
                    >
                      Ya tengo cuenta — Iniciar sesión
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
