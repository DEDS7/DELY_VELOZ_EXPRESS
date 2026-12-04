import { useEffect, useState } from 'react';
import { UserPlus, Search, Shield, KeyRound, Plus, MapPin, AlertTriangle } from 'lucide-react';
import api from '../../api/axios';

const MODULOS = ['DASHBOARD', 'COMERCIAL', 'ALMACEN', 'OPERACIONES', 'FINANZAS', 'SEGURIDAD'];
const SEDES = ['JULIACA', 'AZANGARO', 'LAMPA'];

const plantillaPorRol = (rol) =>
  MODULOS.map((m) => {
    if (rol === 'SUPERADMIN') return { modulo: m, puede_ver: 1, puede_crear: 1, puede_editar: 1, puede_eliminar: 1 };
    if (rol === 'ALMACEN') {
      const ok = m === 'ALMACEN' || m === 'DASHBOARD';
      return { modulo: m, puede_ver: ok ? 1 : 0, puede_crear: m === 'ALMACEN' ? 1 : 0, puede_editar: m === 'ALMACEN' ? 1 : 0, puede_eliminar: 0 };
    }
    if (rol === 'CAJA') {
      const ok = m === 'FINANZAS' || m === 'DASHBOARD';
      return { modulo: m, puede_ver: ok ? 1 : 0, puede_crear: m === 'FINANZAS' ? 1 : 0, puede_editar: m === 'FINANZAS' ? 1 : 0, puede_eliminar: 0 };
    }
    return { modulo: m, puede_ver: m !== 'SEGURIDAD' ? 1 : 0, puede_crear: m !== 'SEGURIDAD' ? 1 : 0, puede_editar: 0, puede_eliminar: 0 };
  });

export default function SeguridadPage() {
  const [tab, setTab] = useState('trabajadores');
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);

  const [form, setForm] = useState({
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
  });
  const [permisosMatrix, setPermisosMatrix] = useState(plantillaPorRol('CENTRAL'));
  const [personalizado, setPersonalizado] = useState(false);

  const [nuevoRol, setNuevoRol] = useState({
    nombre_rol: '',
    rol_base: 'CENTRAL',
    descripcion: '',
  });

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

  const toggleSedeAutorizada = (sede) => {
    setForm((prev) => {
      const exists = prev.sedes_autorizadas.includes(sede);
      const next = exists ? prev.sedes_autorizadas.filter((s) => s !== sede) : [...prev.sedes_autorizadas, sede];
      return { ...prev, sedes_autorizadas: next.length > 0 ? next : [prev.sede_asignada] };
    });
  };

  const aplicarPlantillaRol = (rolObj) => {
    setForm((prev) => ({ ...prev, rol: rolObj.rol_base }));
    if (Array.isArray(rolObj.permisos)) {
      setPermisosMatrix(rolObj.permisos);
    }
    setPersonalizado(false);
  };

  const handleCrearUsuario = async (e) => {
    e.preventDefault();
    try {
      await api.post('/usuarios', { ...form, permisos: permisosMatrix });
      alert('Trabajador, sedes y facultades registrados correctamente.');
      setForm({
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
      });
      setPermisosMatrix(plantillaPorRol('CENTRAL'));
      setPersonalizado(false);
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
        permisos: permisosMatrix,
      });
      alert('Rol / plantilla de facultades guardado.');
      setNuevoRol({ nombre_rol: '', rol_base: 'CENTRAL', descripcion: '' });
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
    <div className="space-y-5">
      <h2 className="text-xl font-black flex items-center gap-2">
        <Shield className="w-5 h-5 text-[#EAB308]" />
        Seguridad, Trabajadores, Roles y Maniobra de Sedes
      </h2>

      {/* Pestañas */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <button
          onClick={() => setTab('trabajadores')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'trabajadores' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          1. Trabajadores ({usuarios.length})
        </button>
        <button
          onClick={() => setTab('roles')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'roles' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          2. Roles y Facultades ({roles.length})
        </button>
        <button
          onClick={() => setTab('sedes')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'sedes' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          3. Sedes y Maniobra
        </button>
      </div>

      {tab === 'trabajadores' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCrearUsuario}
            className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-4 text-xs"
          >
            <h3 className="font-extrabold text-sm flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#EAB308]" />
              Registrar Nuevo Trabajador (DNI RENIEC + Rol + Facultades)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold mb-1">DNI (8 dígitos)</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    maxLength={8}
                    required
                    value={form.numero_documento}
                    onChange={(e) => setForm({ ...form, numero_documento: e.target.value.replace(/\D/g, '') })}
                    className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={consultarReniec}
                    className="bg-[#111827] text-[#FACC15] px-3 rounded-lg font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    RENIEC
                  </button>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block font-bold mb-1">Nombre Completo</label>
                <input
                  type="text"
                  required
                  value={form.nombre_completo}
                  onChange={(e) => setForm({ ...form, nombre_completo: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Teléfono</label>
                <input
                  type="text"
                  required
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label className="block font-bold mb-1">Correo</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Contraseña</label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Rol Base</label>
                <select
                  value={form.rol}
                  onChange={(e) => handleCambioRol(e.target.value)}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-bold"
                >
                  <option value="CENTRAL">CENTRAL</option>
                  <option value="ALMACEN">ALMACEN</option>
                  <option value="CAJA">CAJA</option>
                  <option value="MOTORIZADO">MOTORIZADO</option>
                  <option value="SUPERADMIN">SUPERADMIN</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Sede Principal</label>
                <select
                  value={form.sede_asignada}
                  onChange={(e) => setForm({ ...form, sede_asignada: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-bold"
                >
                  {SEDES.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
            </div>

            {personalizado && (
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/50 border border-[#FACC15] text-amber-900 dark:text-amber-200 font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#DC2626] shrink-0" />
                Advertencia: Has personalizado manualmente las facultades fuera de la plantilla base del rol {form.rol}.
              </div>
            )}

            <div className="border border-zinc-200 dark:border-zinc-800 rounded-lg overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-zinc-100 dark:bg-zinc-900 uppercase text-zinc-600 dark:text-zinc-300">
                  <tr>
                    <th className="p-2.5">Módulo</th>
                    <th className="p-2.5 text-center">Ver</th>
                    <th className="p-2.5 text-center">Crear</th>
                    <th className="p-2.5 text-center">Editar</th>
                    <th className="p-2.5 text-center">Eliminar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {permisosMatrix.map((p, idx) => (
                    <tr key={p.modulo}>
                      <td className="p-2.5 font-extrabold">{p.modulo}</td>
                      {['puede_ver', 'puede_crear', 'puede_editar', 'puede_eliminar'].map((campo) => (
                        <td key={campo} className="p-2.5 text-center">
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

            <button
              type="submit"
              className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] px-6 py-2.5 rounded-lg font-extrabold cursor-pointer"
            >
              Guardar Trabajador y Permisos
            </button>
          </form>

          <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
                <tr>
                  <th className="p-3">Documento</th>
                  <th className="p-3">Nombre</th>
                  <th className="p-3">Rol</th>
                  <th className="p-3">Estado</th>
                  <th className="p-3 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {usuarios.map((u) => (
                  <tr key={u.id_usuario}>
                    <td className="p-3 font-mono font-bold tabular-nums">{u.numero_documento}</td>
                    <td className="p-3 font-semibold">{u.nombre_completo}</td>
                    <td className="p-3 font-extrabold text-[#EAB308]">{u.rol}</td>
                    <td className="p-3 font-bold">
                      {u.activo ? <span className="text-emerald-600">Activo</span> : <span className="text-red-600">Inactivo</span>}
                    </td>
                    <td className="p-3 text-right">
                      <button
                        onClick={() => toggleActivo(u)}
                        className="px-2.5 py-1 rounded bg-zinc-100 dark:bg-zinc-800 font-bold cursor-pointer"
                      >
                        {u.activo ? 'Desactivar' : 'Activar'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'roles' && (
        <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-4 text-xs">
          <h3 className="font-extrabold text-sm flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#DC2626]" />
            Crear Plantilla de Rol con Facultades Predefinidas
          </h3>
          <form onSubmit={handleCrearRol} className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
            <input
              required
              placeholder="Nombre del Rol (ej. SUPERVISOR JULIACA)"
              value={nuevoRol.nombre_rol}
              onChange={(e) => setNuevoRol({ ...nuevoRol, nombre_rol: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent uppercase font-bold"
            />
            <select
              value={nuevoRol.rol_base}
              onChange={(e) => setNuevoRol({ ...nuevoRol, rol_base: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900"
            >
              <option value="CENTRAL">Base: CENTRAL</option>
              <option value="ALMACEN">Base: ALMACEN</option>
              <option value="CAJA">Base: CAJA</option>
              <option value="MOTORIZADO">Base: MOTORIZADO</option>
              <option value="SUPERADMIN">Base: SUPERADMIN</option>
            </select>
            <input
              placeholder="Descripción breve"
              value={nuevoRol.descripcion}
              onChange={(e) => setNuevoRol({ ...nuevoRol, descripcion: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
            />
            <button
              type="submit"
              className="bg-[#111827] dark:bg-[#FACC15] text-white dark:text-[#111827] font-extrabold py-2 rounded-lg flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Guardar Rol
            </button>
          </form>

          <div className="flex flex-wrap gap-2 pt-2">
            {roles.map((r) => (
              <button
                key={r.id_rol}
                type="button"
                onClick={() => {
                  aplicarPlantillaRol(r);
                  setTab('trabajadores');
                }}
                className="px-3.5 py-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-[#FACC15] hover:text-[#111827] font-bold cursor-pointer transition"
              >
                {r.nombre_rol} ({r.rol_base}) — Usar en Trabajador
              </button>
            ))}
          </div>
        </div>
      )}

      {tab === 'sedes' && (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 font-extrabold text-sm flex items-center gap-2">
            <MapPin className="w-4 h-4 text-[#DC2626]" />
            Maniobra Multi-Sede por Usuario
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
              <tr>
                <th className="p-3">Usuario</th>
                <th className="p-3">Rol</th>
                <th className="p-3">Sede Principal</th>
                <th className="p-3">Sedes Autorizadas</th>
                <th className="p-3 text-right">Configurar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {usuarios.map((u) => (
                <tr key={u.id_usuario}>
                  <td className="p-3 font-bold">{u.nombre_completo}</td>
                  <td className="p-3 font-extrabold text-[#EAB308]">{u.rol}</td>
                  <td className="p-3 font-bold">{u.sede_asignada || 'JULIACA'}</td>
                  <td className="p-3">{u.sedes_autorizadas || 'JULIACA'}</td>
                  <td className="p-3 text-right">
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
                      className="px-3 py-1 rounded bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                    >
                      Editar Sedes
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {editSedesUser && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleGuardarSedesUsuario}
            className="bg-white dark:bg-[#111827] rounded-2xl max-w-md w-full p-5 space-y-4 text-xs border border-zinc-200 dark:border-zinc-800"
          >
            <h3 className="font-black text-sm">Sedes Autorizadas: {editSedesUser.nombre_completo}</h3>
            <div>
              <label className="block font-bold mb-1">Sede Principal</label>
              <select
                value={sedePrincipalEdit}
                onChange={(e) => setSedePrincipalEdit(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-bold"
              >
                {SEDES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label className="block font-bold">Sedes Autorizadas para Maniobra:</label>
              {SEDES.map((s) => (
                <label key={s} className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={sedesAuthEdit.includes(s)}
                    onChange={() =>
                      setSedesAuthEdit((prev) =>
                        prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
                      )
                    }
                  />
                  {s}
                </label>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditSedesUser(null)}
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
              >
                Guardar Sedes
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
