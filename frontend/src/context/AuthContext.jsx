import { createContext, useContext, useMemo, useState } from 'react';
import api from '../api/axios';

const AuthContext = createContext(null);

function calcularSedesDisponibles(user) {
  if (!user) return ['JULIACA'];
  if (user.rol === 'SUPERADMIN') {
    return ['TODAS', 'JULIACA', 'AZANGARO', 'LAMPA'];
  }
  const raw = String(user.sedes_autorizadas || user.sede_asignada || 'JULIACA')
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter(Boolean);
  return raw.length > 0 ? [...new Set(raw)] : ['JULIACA'];
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('dv_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [permisos, setPermisos] = useState(() => {
    const saved = localStorage.getItem('dv_permisos');
    return saved ? JSON.parse(saved) : [];
  });
  const [convenio, setConvenio] = useState(() => {
    const saved = localStorage.getItem('dv_convenio');
    return saved ? JSON.parse(saved) : null;
  });
  const [sedeActiva, setSedeActiva] = useState(() => {
    const saved = localStorage.getItem('dv_user');
    const u = saved ? JSON.parse(saved) : null;
    if (!u) return 'TODAS';
    if (u.rol === 'SUPERADMIN') return 'TODAS';
    return u.sede_asignada || 'JULIACA';
  });
  const [loading, setLoading] = useState(false);

  const sedesDisponibles = useMemo(() => calcularSedesDisponibles(user), [user]);

  async function login(credenciales) {
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', credenciales);
      localStorage.setItem('dv_token', data.token);
      localStorage.setItem('dv_user', JSON.stringify(data.user));
      localStorage.setItem('dv_permisos', JSON.stringify(data.permisos || []));
      if (data.convenio) {
        localStorage.setItem('dv_convenio', JSON.stringify(data.convenio));
      } else {
        localStorage.removeItem('dv_convenio');
      }
      setUser(data.user);
      setPermisos(data.permisos || []);
      setConvenio(data.convenio || null);
      setSedeActiva(data.user.rol === 'SUPERADMIN' ? 'TODAS' : data.user.sede_asignada || 'JULIACA');
      return data.user;
    } finally {
      setLoading(false);
    }
  }

  function logout() {
    localStorage.removeItem('dv_token');
    localStorage.removeItem('dv_user');
    localStorage.removeItem('dv_permisos');
    localStorage.removeItem('dv_convenio');
    setUser(null);
    setPermisos([]);
    setConvenio(null);
    setSedeActiva('TODAS');
  }

  function tienePermiso(modulo, accion = 'puede_ver') {
    if (!user) return false;
    if (user.rol === 'SUPERADMIN') return true;
    const mod = permisos.find((p) => p.modulo === modulo);
    return Boolean(mod && Number(mod[accion]) === 1);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        permisos,
        convenio,
        sedeActiva,
        setSedeActiva,
        sedesDisponibles,
        loading,
        login,
        logout,
        tienePermiso,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
