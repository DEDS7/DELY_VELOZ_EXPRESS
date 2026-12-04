import { useEffect, useState } from 'react';
import { Store, Search, PlusCircle, FileText, FileCheck2, Inbox, Check, X } from 'lucide-react';
import api from '../../api/axios';
import { generarPdfEstandarConvenio, generarPdfSuperDetalladoConvenio } from '../../utils/pdfReports';

export default function ComercialPage() {
  const [tab, setTab] = useState('convenios');
  const [convenios, setConvenios] = useState([]);
  const [tarifas, setTarifas] = useState([]);
  const [solicitudes, setSolicitudes] = useState([]);
  const [form, setForm] = useState({
    ruc: '',
    razon_social: '',
    nombre_comercial: '',
    categoria_tarifa: 'B',
    maneja_stock_almacen: 1,
    email: '',
    telefono: '',
    password: '',
  });

  const cargarDatos = () => {
    api.get('/comercial/convenios').then(({ data }) => data.ok && setConvenios(data.convenios)).catch(() => {});
    api.get('/comercial/tarifas').then(({ data }) => data.ok && setTarifas(data.tarifas)).catch(() => {});
    api.get('/comercial/solicitudes').then(({ data }) => data.ok && setSolicitudes(data.solicitudes)).catch(() => {});
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const consultarSunat = async () => {
    if (form.ruc.length !== 11) return alert('Ingresa un RUC válido de 11 dígitos para consultar SUNAT');
    try {
      const { data } = await api.get(`/consultas/ruc/${form.ruc}`);
      setForm((prev) => ({
        ...prev,
        razon_social: data.razon_social || prev.razon_social,
        nombre_comercial: data.razon_social || prev.nombre_comercial,
      }));
    } catch {
      alert('No se pudo consultar SUNAT; completa la razón social manualmente.');
    }
  };

  const handleCrear = async (e) => {
    e.preventDefault();
    try {
      await api.post('/comercial/convenios', form);
      alert('Convenio / Marca creado correctamente');
      setForm({
        ruc: '',
        razon_social: '',
        nombre_comercial: '',
        categoria_tarifa: 'B',
        maneja_stock_almacen: 1,
        email: '',
        telefono: '',
        password: '',
      });
      cargarDatos();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al registrar convenio');
    }
  };

  const cambiarEstadoSolicitud = async (id, estado) => {
    await api.patch(`/comercial/solicitudes/${id}`, { estado }).catch(() => {});
    cargarDatos();
  };

  const exportarPdf = async (conv, tipo) => {
    try {
      const { data } = await api.get('/encomiendas/reporte-convenio', {
        params: { convenioId: conv.id_convenio },
      });
      if (tipo === 'estandar') {
        generarPdfEstandarConvenio({ convenio: conv, pedidos: data.pedidos || [] });
      } else {
        await generarPdfSuperDetalladoConvenio({ convenio: conv, pedidos: data.pedidos || [] });
      }
    } catch {
      alert('No se pudo generar el reporte PDF');
    }
  };

  const pendientesSol = solicitudes.filter((s) => s.estado === 'PENDIENTE').length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black flex items-center gap-2">
            <Store className="w-5 h-5 text-[#EAB308]" />
            Comercial, Convenios y Marcas Aliadas
          </h2>
          <p className="text-xs text-zinc-500">
            Gestión de marcas/emprendedores que envían paquetes o lotes (RUC opcional para emprendedores)
          </p>
        </div>
      </div>

      {/* Pestañas */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <button
          onClick={() => setTab('convenios')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'convenios' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          Convenios y Marcas ({convenios.length})
        </button>
        <button
          onClick={() => setTab('solicitudes')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'solicitudes' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          Solicitudes del Portal ({pendientesSol} pendientes)
        </button>
        <button
          onClick={() => setTab('tarifario')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'tarifario' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          Tarifario por Sede ({tarifas.length})
        </button>
      </div>

      {tab === 'convenios' && (
        <div className="space-y-5">
          <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 font-extrabold text-sm">
              Marcas / Convenios Activos ({convenios.length})
            </div>
            <table className="w-full text-xs text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
                <tr>
                  <th className="p-3">RUC</th>
                  <th className="p-3">Marca / Razón Social</th>
                  <th className="p-3">Tarifa</th>
                  <th className="p-3">Stock Almacén</th>
                  <th className="p-3 text-right">Reportes PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {convenios.map((c) => (
                  <tr key={c.id_convenio}>
                    <td className="p-3 font-mono font-bold tabular-nums">{c.ruc || 'Sin RUC'}</td>
                    <td className="p-3 font-bold">
                      {c.nombre_comercial}
                      <div className="text-[11px] font-normal text-zinc-500">{c.razon_social} • {c.email}</div>
                    </td>
                    <td className="p-3 font-extrabold">Cat. {c.categoria_tarifa}</td>
                    <td className="p-3 font-bold">{c.maneja_stock_almacen ? 'Sí' : 'No'}</td>
                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => exportarPdf(c, 'estandar')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" /> Normal
                      </button>
                      <button
                        type="button"
                        onClick={() => exportarPdf(c, 'super')}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#DC2626] text-white font-bold cursor-pointer"
                      >
                        <FileCheck2 className="w-3.5 h-3.5" /> Súper Detallado
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleCrear}
            className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-4 text-xs"
          >
            <h3 className="font-extrabold text-sm flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-[#DC2626]" />
              Alta de Nueva Marca / Convenio (Consulta SUNAT opcional)
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold mb-1">RUC (Opcional, 11 dígitos)</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    maxLength={11}
                    value={form.ruc}
                    onChange={(e) => setForm({ ...form, ruc: e.target.value.replace(/\D/g, '') })}
                    placeholder="Opcional si es emprendedor"
                    className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent font-mono tabular-nums"
                  />
                  <button
                    type="button"
                    onClick={consultarSunat}
                    className="bg-[#111827] text-[#FACC15] px-3 rounded-lg font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    SUNAT
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-bold mb-1">Razón Social o Titular *</label>
                <input
                  type="text"
                  required
                  value={form.razon_social}
                  onChange={(e) => setForm({ ...form, razon_social: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
              </div>

              <div>
                <label className="block font-bold mb-1">Nombre Comercial / Marca</label>
                <input
                  type="text"
                  value={form.nombre_comercial}
                  onChange={(e) => setForm({ ...form, nombre_comercial: e.target.value })}
                  placeholder="Ej. NILS Perú"
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block font-bold mb-1">Categoría Tarifa</label>
                <select
                  value={form.categoria_tarifa}
                  onChange={(e) => setForm({ ...form, categoria_tarifa: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-bold"
                >
                  <option value="A">Categoría A (Preferencial)</option>
                  <option value="B">Categoría B (Estándar)</option>
                  <option value="C">Categoría C (Volumen)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">Correo de Acceso *</label>
                <input
                  type="email"
                  required
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Teléfono</label>
                <input
                  type="text"
                  value={form.telefono}
                  onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Contraseña Inicial *</label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 font-bold">
                <input
                  type="checkbox"
                  checked={Number(form.maneja_stock_almacen) === 1}
                  onChange={(e) => setForm({ ...form, maneja_stock_almacen: e.target.checked ? 1 : 0 })}
                />
                Maneja inventario/stock en almacén Dely Veloz
              </label>
              <button
                type="submit"
                className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] px-5 py-2.5 rounded-lg font-extrabold cursor-pointer"
              >
                Registrar Convenio
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'solicitudes' && (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 font-extrabold text-sm flex items-center gap-2">
            <Inbox className="w-4 h-4 text-[#DC2626]" />
            Solicitudes de Convenio desde Portal Público ({solicitudes.length})
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
              <tr>
                <th className="p-3">RUC</th>
                <th className="p-3">Marca</th>
                <th className="p-3">Contacto</th>
                <th className="p-3">Volumen</th>
                <th className="p-3">Estado</th>
                <th className="p-3 text-right">Gestión</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {solicitudes.map((s) => (
                <tr key={s.id_solicitud}>
                  <td className="p-3 font-mono tabular-nums">{s.ruc || 'Sin RUC'}</td>
                  <td className="p-3 font-bold">{s.nombre_comercial}</td>
                  <td className="p-3">
                    {s.contacto_nombre} ({s.telefono})
                    <div className="text-[11px] text-zinc-500">{s.email}</div>
                  </td>
                  <td className="p-3">{s.volumen_estimado || '-'}</td>
                  <td className="p-3 font-extrabold">{s.estado}</td>
                  <td className="p-3 text-right space-x-1">
                    <button
                      onClick={() => cambiarEstadoSolicitud(s.id_solicitud, 'APROBADA')}
                      className="p-1.5 rounded bg-emerald-100 text-emerald-700 cursor-pointer"
                      title="Aprobar"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => cambiarEstadoSolicitud(s.id_solicitud, 'RECHAZADA')}
                      className="p-1.5 rounded bg-red-100 text-red-700 cursor-pointer"
                      title="Rechazar"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'tarifario' && (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 font-extrabold text-sm">
            Tarifario Vigente por Sede y Categoría ({tarifas.length})
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
              <tr>
                <th className="p-3">Sede</th>
                <th className="p-3">Sector</th>
                <th className="p-3">Categoría</th>
                <th className="p-3">Flete (S/)</th>
                <th className="p-3">Puntos Motorizado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {tarifas.map((t) => (
                <tr key={t.id_tarifa}>
                  <td className="p-3 font-bold">{t.sede_destino}</td>
                  <td className="p-3">{t.sector_zona}</td>
                  <td className="p-3 font-bold">{t.categoria_cliente}</td>
                  <td className="p-3 font-extrabold tabular-nums">S/ {Number(t.precio_flete).toFixed(2)}</td>
                  <td className="p-3 tabular-nums">{t.puntos_entrega} pts</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
