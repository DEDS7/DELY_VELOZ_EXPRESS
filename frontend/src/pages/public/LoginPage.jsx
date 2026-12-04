import { useState } from 'react';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import { Lock, User, Search, ArrowLeft, Sun, Moon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import BrandLogo from '../../components/BrandLogo';
import api from '../../api/axios';

export default function LoginPage() {
  const { login, loading } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const perfil = searchParams.get('perfil') || 'persona';

  const [modoRegistroPersona, setModoRegistroPersona] = useState(perfil === 'persona');
  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [mensajeOk, setMensajeOk] = useState('');

  const [tipoDoc, setTipoDoc] = useState('DNI');
  const [numeroDoc, setNumeroDoc] = useState('');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [consultandoDni, setConsultandoDni] = useState(false);

  const buscarReniec = async () => {
    setError('');
    if (tipoDoc !== 'DNI' || !/^\d{8}$/.test(numeroDoc)) {
      setError('La consulta RENIEC aplica para DNI de 8 dígitos.');
      return;
    }
    setConsultandoDni(true);
    try {
      const { data } = await api.get(`/consultas/dni/${numeroDoc}`);
      setNombreCompleto(data.nombre_completo || '');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'No se pudo consultar RENIEC; puedes escribir los nombres manualmente.'
      );
    } finally {
      setConsultandoDni(false);
    }
  };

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

      if (user.rol === 'MOTORIZADO') {
        navigate('/ruta-movil');
      } else if (user.rol === 'CONVENIO' || user.rol === 'CORPORATIVO') {
        navigate('/portal-convenio');
      } else if (user.rol === 'PERSONA') {
        navigate('/');
      } else {
        navigate('/intranet/dashboard');
      }
    } catch (err) {
      if (!err.response) {
        setError('Sin conexión con el servidor (puerto 4000). Verifica el backend y el firewall.');
      } else {
        setError(err.response?.data?.message || 'Credenciales incorrectas.');
      }
    }
  };

  const handleRegistrarPersona = async (e) => {
    e.preventDefault();
    setError('');
    setMensajeOk('');
    try {
      await api.post('/auth/registro-persona', {
        tipo_documento: tipoDoc,
        numero_documento: numeroDoc.trim(),
        nombre_completo: nombreCompleto.trim(),
        telefono: telefono.trim(),
        email: email.trim(),
        password,
      });
      setModoRegistroPersona(false);
      setIdentificador(email.trim());
      setPassword('');
      setMensajeOk('Cuenta registrada. Ahora inicia sesión con tu correo y contraseña.');
    } catch (err) {
      setError(err.response?.data?.message || 'No se pudo completar el registro.');
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5F7] dark:bg-[#09090B] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md mb-4 flex items-center justify-between">
        <BrandLogo />
        <button
          type="button"
          onClick={toggleDarkMode}
          className="p-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4 text-[#FACC15]" /> : <Moon className="w-4 h-4 text-zinc-700" />}
        </button>
      </div>

      <div className="bg-white dark:bg-[#111827] w-full max-w-md rounded-2xl shadow-xl border border-zinc-200 dark:border-zinc-800 p-7">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white mb-4 font-semibold"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Volver al portal público
        </Link>

        <h1 className="text-2xl font-black text-zinc-900 dark:text-white">
          {modoRegistroPersona
            ? 'Registro de Persona'
            : perfil === 'convenio'
            ? 'Portal Emprendedores y Corporativo'
            : 'Acceso de Clientes'}
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
          {perfil === 'convenio'
            ? 'Ingresa con el correo o RUC de tu marca / convenio'
            : 'Regístrate con tu documento de identidad y correo o inicia sesión'}
        </p>

        {error && (
          <div className="mt-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs px-3 py-2.5 rounded-lg font-medium">
            {error}
          </div>
        )}

        {mensajeOk && (
          <div className="mt-4 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs px-3 py-2.5 rounded-lg font-medium">
            {mensajeOk}
          </div>
        )}

        {!modoRegistroPersona ? (
          <form onSubmit={handleLogin} className="mt-5 space-y-4">
            <div>
              <label className="block text-xs font-bold mb-1">
                {perfil === 'convenio' ? 'Correo Corporativo o RUC' : 'Correo Electrónico'}
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                <input
                  type={perfil === 'convenio' ? 'text' : 'email'}
                  required
                  value={identificador}
                  onChange={(e) => setIdentificador(e.target.value)}
                  placeholder={perfil === 'convenio' ? 'marca@empresa.com o 2060...' : 'tu_correo@ejemplo.com'}
                  className="w-full pl-9 pr-3 py-2.5 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm bg-transparent focus:ring-2 focus:ring-[#FACC15] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Contraseña</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2.5 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm bg-transparent focus:ring-2 focus:ring-[#FACC15] focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#111827] dark:bg-[#FACC15] hover:bg-zinc-800 dark:hover:bg-[#EAB308] text-white dark:text-[#111827] font-extrabold py-2.5 rounded-lg transition disabled:opacity-60 cursor-pointer"
            >
              {loading ? 'Ingresando...' : 'Ingresar'}
            </button>

            {perfil !== 'convenio' && (
              <div className="pt-2 text-center border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setModoRegistroPersona(true);
                    setError('');
                  }}
                  className="text-xs font-bold text-[#DC2626] hover:underline cursor-pointer"
                >
                  ¿No tienes cuenta? Regístrate aquí
                </button>
              </div>
            )}
          </form>
        ) : (
          <form onSubmit={handleRegistrarPersona} className="mt-5 space-y-3.5">
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-bold mb-1">Documento</label>
                <select
                  value={tipoDoc}
                  onChange={(e) => setTipoDoc(e.target.value)}
                  className="w-full px-2 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-xs bg-white dark:bg-zinc-900 font-bold"
                >
                  <option value="DNI">DNI</option>
                  <option value="CE">Carnet Ext.</option>
                  <option value="PASAPORTE">Pasaporte</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-bold mb-1">Número de Documento</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    maxLength={tipoDoc === 'DNI' ? 8 : 15}
                    required
                    value={numeroDoc}
                    onChange={(e) => setNumeroDoc(e.target.value)}
                    placeholder={tipoDoc === 'DNI' ? '8 dígitos' : 'Número'}
                    className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm bg-transparent font-mono tabular-nums"
                  />
                  {tipoDoc === 'DNI' && (
                    <button
                      type="button"
                      onClick={buscarReniec}
                      disabled={consultandoDni}
                      className="bg-[#111827] text-[#FACC15] hover:bg-zinc-800 px-3 rounded-lg text-xs font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Search className="w-3.5 h-3.5" />
                      {consultandoDni ? '...' : 'RENIEC'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Nombres y Apellidos</label>
              <input
                type="text"
                required
                value={nombreCompleto}
                onChange={(e) => setNombreCompleto(e.target.value)}
                className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm bg-transparent"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold mb-1">Celular</label>
                <input
                  type="text"
                  required
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  placeholder="951000000"
                  className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm bg-transparent tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Correo Electrónico</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="correo@ejemplo.com"
                  className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm bg-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Contraseña</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full px-3 py-2 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm bg-transparent"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold py-2.5 rounded-lg transition cursor-pointer"
            >
              Crear Cuenta Persona
            </button>

            <div className="pt-2 text-center border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setModoRegistroPersona(false);
                  setError('');
                }}
                className="text-xs font-bold text-zinc-600 dark:text-zinc-300 hover:underline cursor-pointer"
              >
                Ya tengo cuenta — Iniciar sesión con correo
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
