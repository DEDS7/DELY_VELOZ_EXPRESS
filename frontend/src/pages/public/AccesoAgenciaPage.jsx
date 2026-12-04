import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, User, ShieldCheck, Sun, Moon } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import BrandLogo from '../../components/BrandLogo';

export default function AccesoAgenciaPage() {
  const { login, loading } = useAuth();
  const { darkMode, toggleDarkMode } = useTheme();
  const navigate = useNavigate();

  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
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

  return (
    <div className="min-h-screen bg-[#111827] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md mb-4 flex items-center justify-between">
        <BrandLogo lightText />
        <button
          type="button"
          onClick={toggleDarkMode}
          className="p-2 rounded-lg bg-zinc-800 text-zinc-200 cursor-pointer"
        >
          {darkMode ? <Sun className="w-4 h-4 text-[#FACC15]" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-2xl shadow-2xl border border-zinc-800 p-7">
        <div className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider bg-zinc-100 dark:bg-zinc-800 text-[#DC2626] px-3 py-1 rounded-full mb-3">
          <ShieldCheck className="w-3.5 h-3.5" />
          Acceso Privado de Agencia y Flota
        </div>
        <h1 className="text-2xl font-black text-zinc-900 dark:text-white">Intranet Operativa</h1>
        <p className="text-xs text-zinc-500 mt-1">
          Personal autorizado: Gerencia, Central, Recepción, Almacén, Caja y Motorizados.
        </p>

        {error && (
          <div className="mt-4 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs px-3 py-2.5 rounded-lg font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-bold mb-1 text-zinc-700 dark:text-zinc-300">
              Correo Corporativo o DNI
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-zinc-400 absolute left-3 top-3" />
              <input
                type="text"
                required
                value={identificador}
                onChange={(e) => setIdentificador(e.target.value)}
                placeholder="gerencia@delyveloz.pe o 40000001"
                className="w-full pl-9 pr-3 py-2.5 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm bg-transparent focus:ring-2 focus:ring-[#FACC15] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1 text-zinc-700 dark:text-zinc-300">
              Contraseña
            </label>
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
            className="w-full bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-black py-2.5 rounded-lg transition disabled:opacity-60 cursor-pointer"
          >
            {loading ? 'Validando...' : 'Ingresar a Intranet'}
          </button>
        </form>
      </div>
    </div>
  );
}
