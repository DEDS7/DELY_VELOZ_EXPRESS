import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { UserPlus, Search, Shield, KeyRound, Plus, MapPin, AlertTriangle, X } from 'lucide-react';
import api from '../../api/axios';
import { PageHeader, TabBar, SectionCard, inputCls, labelCls } from '../../components/intranet/IntranetUI';

const MODULOS = ['DASHBOARD', 'COMERCIAL', 'ALMACEN', 'OPERACIONES', 'FINANZAS', 'SEGURIDAD'];
const SEDES = ['JULIACA', 'AZANGARO', 'LAMPA'];

const plantillaPorRol = (rol) =>
  MODULOS.map((m) => {
    if (rol === 'SUPERADMIN') return { modulo: m, puede_ver: 1, puede_crear: 1, puede_editar: 1, puede_eliminar: 1 };
    if (rol === 'ALMACEN') {
      const ok = m === 'ALMACEN' || m === 'DASHBOARD';
      return {
        modulo: m,
        puede_ver: ok ? 1 : 0,
        puede_crear: m === 'ALMACEN' ? 1 : 0,
        puede_editar: m === 'ALMACEN' ? 1 : 0,
        puede_eliminar: 0,
      };
    }
    if (rol === 'CAJA') {
      const ok = m === 'FINANZAS' || m === 'DASHBOARD';
      return {
        modulo: m,
        puede_ver: ok ? 1 : 0,
        puede_crear: m === 'FINANZAS' ? 1 : 0,
        puede_editar: m === 'FINANZAS' ? 1 : 0,
        puede_eliminar: 0,
      };
    }
    return {
      modulo: m,
      puede_ver: m !== 'SEGURIDAD' ? 1 : 0,
      puede_crear: m !== 'SEGURIDAD' ? 1 : 0,
      puede_editar: 0,
      puede_eliminar: 0,
    };
  });

const FORM_INICIAL = {
  numero_documento: '',
  nombre_completo: '',
  telefono: '',
  email: '',
  password: '',
  rol: 'CENTRAL',
  modalidad_flota: 'NO_APLICA',
  sueldo_base: 0,
  sede_asignada: 'JULIACA',
  sedes_autorizadas: ['JULIACA'],
};

export default function SeguridadPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = ['trabajadores', 'roles', 'sedes'].includes(tabParam) ? tabParam : 'trabajadores';
  const setTab = (t) => setSearchParams({ tab: t });
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('TODOS');
  const [mostrarFormUsuario, setMostrarFormUsuario] = useState(false);

  const [form, setForm] = useState(FORM_INICIAL);
  const [permisosMatrix, setPermisosMatrix] = useState(plantillaPorRol('CENTRAL'));
  const [personalizado, setPersonalizado] = useState(false);

  const [nuevoRol, setNuevoRol] = useState({
    nombre_rol: '',
    rol_base: 'CENTRAL',
    descripcion: '',
  });
  const [rolMatrix, setRolMatrix] = useState(plantillaPorRol('CENTRAL'));
  const [rolPersonalizado, setRolPersonalizado] = useState(false);

  const [editSedesUser, setEditSedesUser] = useState(null);
  const [sedePrincipalEdit, setSedePrincipalEdit] = useState('JULIACA');
  const [sedesAuthEdit, setSedesAuthEdit] = useState(['JULIACA']);

  const cargarTodo = () => {
    api.get('/usuarios').then(({ data }) => data.ok && setUsuarios(data.usuarios)).catch(() => {});
    api.get('/usuarios/roles').then(({ data }) => data.ok && setRoles(data.roles)).catch(() => {});
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  const usuariosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return usuarios.filter((u) => {
      const matchRol = filtroRol === 'TODOS' || u.rol === filtroRol;
      const matchQ =
        !q ||
        String(u.nombre_completo || '').toLowerCase().includes(q) ||
        String(u.numero_documento || '').includes(q);
      return matchRol && matchQ;
    });
  }, [usuarios, busqueda, filtroRol]);

  const consultarReniec = async () => {
    if (form.numero_documento.length !== 8) {
      return alert('Ingresa un DNI válido de 8 dígitos');
    }
    try {
      const { data } = await api.get(`/consultas/dni/${form.numero_documento}`);
      setForm((prev) => ({ ...prev, nombre_completo: data.nombre_completo || '' }));
    } catch {
      alert('No se obtuvo respuesta de RENIEC; completa el nombre manualmente.');
    }
  };

  const handleCambioRol = (nuevo) => {
    setForm((prev) => ({ ...prev, rol: nuevo }));
    setPermisosMatrix(plantillaPorRol(nuevo));
    setPersonalizado(false);
  };

  const togglePermiso = (idx, campo) => {
    setPermisosMatrix((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [campo]: item[campo] ? 0 : 1 } : item))
    );
    setPersonalizado(true);
  };

  const togglePermisoRol = (idx, campo) => {
    setRolMatrix((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [campo]: item[campo] ? 0 : 1 } : item))
    );
    setRolPersonalizado(true);
  };

  const aplicarPlantillaRol = (rolObj) => {
    setForm((prev) => ({ ...prev, rol: rolObj.rol_base }));
    if (Array.isArray(rolObj.permisos)) {
      setPermisosMatrix(rolObj.permisos);
    }
    setPersonalizado(false);
    setMostrarFormUsuario(true);
  };

  const handleCrearUsuario = async (e) => {
    e.preventDefault();
    try {
      await api.post('/usuarios', { ...form, permisos: permisosMatrix });
      alert('Trabajador, sedes y facultades registrados correctamente.');
      setForm(FORM_INICIAL);
      setPermisosMatrix(plantillaPorRol('CENTRAL'));
      setPersonalizado(false);
      setMostrarFormUsuario(false);
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al registrar usuario');
    }
  };

  const handleCrearRol = async (e) => {
    e.preventDefault();
    try {
      await api.post('/usuarios/roles', {
        ...nuevoRol,
        permisos: rolMatrix,
      });
      alert('Rol / plantilla de facultades guardado.');
      setNuevoRol({ nombre_rol: '', rol_base: 'CENTRAL', descripcion: '' });
      setRolMatrix(plantillaPorRol('CENTRAL'));
      setRolPersonalizado(false);
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al guardar rol');
    }
  };

  const toggleActivo = async (u) => {
    await api.patch(`/usuarios/${u.id_usuario}/estado`, { activo: u.activo ? 0 : 1 }).catch(() => {});
    cargarTodo();
  };

  const handleGuardarSedesUsuario = async (e) => {
    e.preventDefault();
    if (!editSedesUser) return;
    try {
      await api.put(`/usuarios/${editSedesUser.id_usuario}/permisos`, {
        sede_asignada: sedePrincipalEdit,
        sedes_autorizadas: sedesAuthEdit,
        permisos: editSedesUser.permisos || [],
      });
      setEditSedesUser(null);
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'No se pudieron actualizar las sedes');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Shield}
        title="Seguridad, Trabajadores, Roles y Sedes"
        subtitle="Administra el personal con consulta RENIEC, plantillas de facultades y el alcance multi-sede"
        actions={
          tab === 'trabajadores' ? (
            <button
              type="button"
              onClick={() => setMostrarFormUsuario((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs sm:text-sm font-extrabold cursor-pointer transition"
            >
              {mostrarFormUsuario ? <X className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              {mostrarFormUsuario ? 'Cerrar Formulario' : 'Nuevo Trabajador'}
            </button>
          ) : null
        }
      />

      <TabBar
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'trabajadores', label: 'Trabajadores', count: usuarios.length },
          { id: 'roles', label: 'Roles y Facultades', count: roles.length },
          { id: 'sedes', label: 'Sedes y Maniobra', count: usuarios.length },
        ]}
      />

      {tab === 'trabajadores' && (
        <div className="space-y-6">
          {mostrarFormUsuario ? (
            <SectionCard title="Registrar Nuevo Trabajador (DNI RENIEC + Rol + Facultades)" icon={UserPlus}>
              <form onSubmit={handleCrearUsuario} className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className={labelCls}>DNI (8 dígitos) *</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={8}
                        required
                        value={form.numero_documento}
                        onChange={(e) => setForm({ ...form, numero_documento: e.target.value.replace(/\D/g, '') })}
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                      <button
                        type="button"
                        onClick={consultarReniec}
                        className="shrink-0 bg-[#111827] text-[#FACC15] px-3.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer hover:bg-zinc-800 transition"
                      >
                        <Search className="w-3.5 h-3.5" />
                        RENIEC
                      </button>
                    </div>
                  </div>

                  <div className="md:col-span-2">
                    <label className={labelCls}>Nombre Completo *</label>
                    <input
                      type="text"
                      required
                      value={form.nombre_completo}
                      onChange={(e) => setForm({ ...form, nombre_completo: e.target.value })}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Teléfono *</label>
                    <input
                      type="text"
                      required
                      value={form.telefono}
                      onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                      className={`${inputCls} tabular-nums`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className={labelCls}>Correo electrónico</label>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Contraseña inicial *</label>
                    <input
                      type="password"
                      required
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Rol Base</label>
                    <select
                      value={form.rol}
                      onChange={(e) => handleCambioRol(e.target.value)}
                      className={`${inputCls} font-bold`}
                    >
                      <option value="CENTRAL">CENTRAL</option>
                      <option value="ALMACEN">ALMACEN</option>
                      <option value="CAJA">CAJA</option>
                      <option value="MOTORIZADO">MOTORIZADO</option>
                      <option value="SUPERADMIN">SUPERADMIN</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Sede Principal</label>
                    <select
                      value={form.sede_asignada}
                      onChange={(e) =>
                        setForm({ ...form, sede_asignada: e.target.value, sedes_autorizadas: [e.target.value] })
                      }
                      className={`${inputCls} font-bold`}
                    >
                      {SEDES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {personalizado ? (
                  <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-[#FACC15] text-amber-900 dark:text-amber-200 text-xs font-bold flex items-center gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
                    Advertencia: Has alterado casillas de facultades fuera de la plantilla base del rol {form.rol}.
                  </div>
                ) : null}

                <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500 dark:text-zinc-400">
                      <tr>
                        <th className="px-5 py-3">Módulo</th>
                        <th className="px-5 py-3 text-center">Ver</th>
                        <th className="px-5 py-3 text-center">Crear</th>
                        <th className="px-5 py-3 text-center">Editar</th>
                        <th className="px-5 py-3 text-center">Eliminar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                      {permisosMatrix.map((p, idx) => (
                        <tr key={p.modulo} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                          <td className="px-5 py-3 font-extrabold">{p.modulo}</td>
                          {['puede_ver', 'puede_crear', 'puede_editar', 'puede_eliminar'].map((campo) => (
                            <td key={campo} className="px-5 py-3 text-center">
                              <input
                                type="checkbox"
                                checked={Boolean(p[campo])}
                                onChange={() => togglePermiso(idx, campo)}
                                className="w-4 h-4 accent-[#111827] cursor-pointer"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setMostrarFormUsuario(false)}
                    className="px-5 py-2.5 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-bold cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] px-6 py-2.5 rounded-lg text-xs font-extrabold cursor-pointer transition"
                  >
                    Guardar Trabajador y Permisos
                  </button>
                </div>
              </form>
            </SectionCard>
          ) : null}

          <SectionCard>
            <div className="px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex-1 min-w-[240px] max-w-md">
                <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar trabajador por nombre o DNI..."
                  className={`${inputCls} pl-10`}
                />
              </div>
              <select
                value={filtroRol}
                onChange={(e) => setFiltroRol(e.target.value)}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3.5 py-2.5 text-xs font-bold bg-white dark:bg-zinc-900"
              >
                <option value="TODOS">Todos los roles</option>
                <option value="SUPERADMIN">SUPERADMIN</option>
                <option value="CENTRAL">CENTRAL</option>
                <option value="ALMACEN">ALMACEN</option>
                <option value="CAJA">CAJA</option>
                <option value="MOTORIZADO">MOTORIZADO</option>
              </select>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                  <tr>
                    <th className="px-5 py-3.5">Documento</th>
                    <th className="px-5 py-3.5">Nombre Completo</th>
                    <th className="px-5 py-3.5">Rol</th>
                    <th className="px-5 py-3.5">Sede Base</th>
                    <th className="px-5 py-3.5">Estado</th>
                    <th className="px-5 py-3.5 text-right">Acción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {usuariosFiltrados.map((u) => (
                    <tr key={u.id_usuario} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="px-5 py-3.5 font-mono font-bold tabular-nums">{u.numero_documento}</td>
                      <td className="px-5 py-3.5 font-semibold">{u.nombre_completo}</td>
                      <td className="px-5 py-3.5 font-extrabold text-[#EAB308]">{u.rol}</td>
                      <td className="px-5 py-3.5 font-medium">{u.sede_asignada || 'JULIACA'}</td>
                      <td className="px-5 py-3.5 font-bold">
                        {u.activo ? (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            Activo
                          </span>
                        ) : (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300">
                            Inactivo
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => toggleActivo(u)}
                          className="px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-bold cursor-pointer transition"
                        >
                          {u.activo ? 'Desactivar' : 'Activar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      {tab === 'roles' && (
        <div className="space-y-6">
          <SectionCard title="Crear Plantilla de Rol con Facultades Predefinidas" icon={KeyRound}>
            <form onSubmit={handleCrearRol} className="p-6 space-y-5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                <div>
                  <label className={labelCls}>Nombre del Rol *</label>
                  <input
                    required
                    placeholder="Ej. SUPERVISOR JULIACA"
                    value={nuevoRol.nombre_rol}
                    onChange={(e) => setNuevoRol({ ...nuevoRol, nombre_rol: e.target.value })}
                    className={`${inputCls} uppercase font-bold`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Rol Base</label>
                  <select
                    value={nuevoRol.rol_base}
                    onChange={(e) => {
                      const val = e.target.value;
                      setNuevoRol({ ...nuevoRol, rol_base: val });
                      setRolMatrix(plantillaPorRol(val));
                      setRolPersonalizado(false);
                    }}
                    className={`${inputCls} font-bold`}
                  >
                    <option value="CENTRAL">Base: CENTRAL</option>
                    <option value="ALMACEN">Base: ALMACEN</option>
                    <option value="CAJA">Base: CAJA</option>
                    <option value="MOTORIZADO">Base: MOTORIZADO</option>
                    <option value="SUPERADMIN">Base: SUPERADMIN</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Descripción breve</label>
                  <input
                    placeholder="Alcance operativo del rol"
                    value={nuevoRol.descripcion}
                    onChange={(e) => setNuevoRol({ ...nuevoRol, descripcion: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <button
                  type="submit"
                  className="bg-[#111827] dark:bg-[#FACC15] text-white dark:text-[#111827] font-extrabold py-2.5 px-4 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Guardar Plantilla
                </button>
              </div>

              {rolPersonalizado ? (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-[#FACC15] text-amber-900 dark:text-amber-200 font-bold flex items-center gap-2.5">
                  <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
                  Advertencia: Estás modificando las casillas respecto a la plantilla estándar del rol base {nuevoRol.rol_base}.
                </div>
              ) : null}

              <div className="border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
                    <tr>
                      <th className="px-5 py-3">Módulo</th>
                      <th className="px-5 py-3 text-center">Ver</th>
                      <th className="px-5 py-3 text-center">Crear</th>
                      <th className="px-5 py-3 text-center">Editar</th>
                      <th className="px-5 py-3 text-center">Eliminar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                    {rolMatrix.map((p, idx) => (
                      <tr key={p.modulo}>
                        <td className="px-5 py-3 font-extrabold">{p.modulo}</td>
                        {['puede_ver', 'puede_crear', 'puede_editar', 'puede_eliminar'].map((campo) => (
                          <td key={campo} className="px-5 py-3 text-center">
                            <input
                              type="checkbox"
                              checked={Boolean(p[campo])}
                              onChange={() => togglePermisoRol(idx, campo)}
                              className="w-4 h-4 accent-[#111827] cursor-pointer"
                            />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </form>
          </SectionCard>

          <SectionCard title={`Plantillas Registradas (${roles.length})`}>
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {roles.map((r) => (
                <div
                  key={r.id_rol}
                  className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 flex flex-col justify-between gap-3"
                >
                  <div>
                    <p className="font-black text-sm">{r.nombre_rol}</p>
                    <p className="text-xs font-bold text-[#EAB308] mt-0.5">Base: {r.rol_base}</p>
                    {r.descripcion ? <p className="text-xs text-zinc-500 mt-1">{r.descripcion}</p> : null}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      aplicarPlantillaRol(r);
                      setTab('trabajadores');
                    }}
                    className="w-full py-2 rounded-lg bg-[#111827] text-[#FACC15] hover:bg-zinc-800 text-xs font-extrabold cursor-pointer transition"
                  >
                    Aplicar en Nuevo Trabajador
                  </button>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {tab === 'sedes' && (
        <SectionCard title="Maniobra Multi-Sede por Usuario (SUPERADMIN Global vs. Sedes Supervisadas)" icon={MapPin}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Usuario</th>
                  <th className="px-5 py-3.5">Rol</th>
                  <th className="px-5 py-3.5">Alcance</th>
                  <th className="px-5 py-3.5">Sede Principal</th>
                  <th className="px-5 py-3.5">Sedes Autorizadas</th>
                  <th className="px-5 py-3.5 text-right">Configurar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {usuarios.map((u) => {
                  const esGlobal = u.rol === 'SUPERADMIN';
                  return (
                    <tr key={u.id_usuario} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="px-5 py-3.5 font-bold">{u.nombre_completo}</td>
                      <td className="px-5 py-3.5 font-extrabold text-[#EAB308]">{u.rol}</td>
                      <td className="px-5 py-3.5">
                        {esGlobal ? (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FACC15]/25 text-zinc-900 dark:text-[#FACC15]">
                            Global (Todas)
                          </span>
                        ) : (
                          <span className="inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                            Por sede
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 font-bold">{u.sede_asignada || 'JULIACA'}</td>
                      <td className="px-5 py-3.5 text-zinc-600 dark:text-zinc-300">
                        {esGlobal ? 'TODAS LAS SEDES' : u.sedes_autorizadas || 'JULIACA'}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => {
                            setEditSedesUser(u);
                            setSedePrincipalEdit(u.sede_asignada || 'JULIACA');
                            setSedesAuthEdit(
                              String(u.sedes_autorizadas || 'JULIACA')
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean)
                            );
                          }}
                          className="px-3.5 py-1.5 rounded-lg bg-[#111827] text-[#FACC15] text-xs font-bold cursor-pointer hover:bg-zinc-800 transition"
                        >
                          Editar Sedes
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {editSedesUser ? (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleGuardarSedesUsuario}
            className="bg-white dark:bg-[#111827] rounded-xl max-w-md w-full p-6 space-y-5 text-xs border border-zinc-200 dark:border-zinc-800 shadow-2xl"
          >
            <h3 className="font-black text-base">Sedes Autorizadas: {editSedesUser.nombre_completo}</h3>
            <div>
              <label className={labelCls}>Sede Principal</label>
              <select
                value={sedePrincipalEdit}
                onChange={(e) => setSedePrincipalEdit(e.target.value)}
                className={`${inputCls} font-bold`}
              >
                {SEDES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <label className={labelCls}>Sedes Autorizadas para Maniobra:</label>
              {SEDES.map((s) => (
                <label key={s} className="flex items-center gap-2.5 font-semibold text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sedesAuthEdit.includes(s)}
                    onChange={() =>
                      setSedesAuthEdit((prev) =>
                        prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
                      )
                    }
                    className="w-4 h-4 accent-[#111827]"
                  />
                  {s}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditSedesUser(null)}
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
              >
                Guardar Sedes
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
