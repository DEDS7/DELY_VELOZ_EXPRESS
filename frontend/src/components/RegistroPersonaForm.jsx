import { useState } from 'react';
import { Search, UserPlus, Loader2 } from 'lucide-react';
import api from '../api/axios';

const inputCls =
  'w-full px-3 py-2.5 border border-zinc-300 dark:border-zinc-700 rounded-lg text-sm bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:ring-2 focus:ring-[#FACC15] focus:border-[#EAB308] focus:outline-none';
const labelCls = 'block text-xs font-bold mb-1 text-zinc-700 dark:text-zinc-300';

/**
 * Registro de Persona: DNI (autocompletado RENIEC), Carnet de Extranjería o Pasaporte + correo.
 * Reutilizado en el Portal Público y en el acceso de clientes.
 */
export default function RegistroPersonaForm({ onRegistrado, compact = false }) {
  const [tipoDoc, setTipoDoc] = useState('DNI');
  const [numeroDoc, setNumeroDoc] = useState('');
  const [nombreCompleto, setNombreCompleto] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [consultando, setConsultando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  const handleDocChange = (value) => {
    const limpio = tipoDoc === 'DNI' ? value.replace(/\D/g, '') : value.replace(/[^a-zA-Z0-9]/g, '');
    setNumeroDoc(limpio);
  };

  const buscarReniec = async () => {
    setError('');
    if (tipoDoc !== 'DNI' || !/^\d{8}$/.test(numeroDoc)) {
      setError('La consulta RENIEC aplica solo a DNI de 8 dígitos.');
      return;
    }
    setConsultando(true);
    try {
      const { data } = await api.get(`/consultas/dni/${numeroDoc}`);
      setNombreCompleto(data.nombre_completo || '');
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'No se pudo consultar RENIEC; puedes escribir tus nombres manualmente.'
      );
    } finally {
      setConsultando(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setOk('');
    if (password.length < 6) {
      setError('La contraseña debe tener mínimo 6 caracteres.');
      return;
    }
    setEnviando(true);
    try {
      await api.post('/auth/registro-persona', {
        tipo_documento: tipoDoc,
        numero_documento: numeroDoc.trim(),
        nombre_completo: nombreCompleto.trim(),
        telefono: telefono.trim(),
        email: email.trim(),
        password,
      });
      setOk('Cuenta registrada. Ya puedes iniciar sesión con tu correo y contraseña.');
      if (onRegistrado) onRegistrado(email.trim());
      setPassword('');
    } catch (err) {
      setError(
        !err.response
          ? 'Sin conexión con el servidor. Intenta nuevamente en unos minutos.'
          : err.response?.data?.message || 'No se pudo completar el registro.'
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5">
      {error && (
        <div
          role="alert"
          className="bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs px-3 py-2.5 rounded-lg font-medium"
        >
          {error}
        </div>
      )}
      {ok && (
        <div
          role="status"
          className="bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs px-3 py-2.5 rounded-lg font-medium"
        >
          {ok}
        </div>
      )}

      <div className="grid grid-cols-3 gap-2">
        <div>
          <label htmlFor="rp-tipo" className={labelCls}>
            Documento
          </label>
          <select
            id="rp-tipo"
            value={tipoDoc}
            onChange={(e) => {
              setTipoDoc(e.target.value);
              setNumeroDoc('');
            }}
            className={`${inputCls} font-bold !px-2`}
          >
            <option value="DNI">DNI</option>
            <option value="CE">Carnet Ext.</option>
            <option value="PASAPORTE">Pasaporte</option>
          </select>
        </div>
        <div className="col-span-2">
          <label htmlFor="rp-num" className={labelCls}>
            N.º de documento
          </label>
          <div className="flex gap-1.5">
            <input
              id="rp-num"
              name="numero_documento"
              type="text"
              inputMode={tipoDoc === 'DNI' ? 'numeric' : 'text'}
              autoComplete="off"
              maxLength={tipoDoc === 'DNI' ? 8 : 15}
              required
              value={numeroDoc}
              onChange={(e) => handleDocChange(e.target.value)}
              placeholder={tipoDoc === 'DNI' ? '8 dígitos' : 'Número de documento'}
              className={`${inputCls} font-mono tabular-nums`}
            />
            {tipoDoc === 'DNI' && (
              <button
                type="button"
                onClick={buscarReniec}
                disabled={consultando}
                className="bg-[#111827] text-[#FACC15] hover:bg-zinc-800 disabled:opacity-60 px-3 rounded-lg text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
              >
                {consultando ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                RENIEC
              </button>
            )}
          </div>
        </div>
      </div>

      <div>
        <label htmlFor="rp-nombre" className={labelCls}>
          Nombres y apellidos
        </label>
        <input
          id="rp-nombre"
          name="nombre_completo"
          type="text"
          autoComplete="name"
          required
          value={nombreCompleto}
          onChange={(e) => setNombreCompleto(e.target.value)}
          placeholder={tipoDoc === 'DNI' ? 'Se autocompleta con RENIEC' : 'Como figura en tu documento'}
          className={inputCls}
        />
      </div>

      <div className={`grid grid-cols-1 ${compact ? '' : 'sm:grid-cols-2'} gap-2.5`}>
        <div>
          <label htmlFor="rp-tel" className={labelCls}>
            Celular
          </label>
          <input
            id="rp-tel"
            name="telefono"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            value={telefono}
            onChange={(e) => setTelefono(e.target.value.replace(/[^\d+]/g, ''))}
            placeholder="951000000"
            className={`${inputCls} tabular-nums`}
          />
        </div>
        <div>
          <label htmlFor="rp-mail" className={labelCls}>
            Correo electrónico
          </label>
          <input
            id="rp-mail"
            name="email"
            type="email"
            autoComplete="email"
            spellCheck={false}
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="correo@ejemplo.com"
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <label htmlFor="rp-pass" className={labelCls}>
          Contraseña
        </label>
        <input
          id="rp-pass"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Mínimo 6 caracteres"
          className={inputCls}
        />
      </div>

      <button
        type="submit"
        disabled={enviando}
        className="w-full bg-[#FACC15] hover:bg-[#EAB308] disabled:opacity-60 text-[#111827] font-extrabold py-3 rounded-lg transition flex items-center justify-center gap-2 cursor-pointer"
      >
        {enviando ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
        {enviando ? 'Creando cuenta…' : 'Crear cuenta de Persona'}
      </button>
    </form>
  );
}
