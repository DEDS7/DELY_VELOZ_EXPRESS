import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Store, Search, PlusCircle, FileText, FileCheck2, Check, X } from 'lucide-react';
import api from '../../api/axios';
import { generarPdfEstandarConvenio, generarPdfSuperDetalladoConvenio } from '../../utils/pdfReports';
import { PageHeader, TabBar, SectionCard, inputCls, labelCls } from '../../components/intranet/IntranetUI';

const FORM_INICIAL = {
  ruc: '',
  razon_social: '',
  nombre_comercial: '',
  categoria_tarifa: 'B',
  maneja_stock_almacen: 1,
  email: '',
  telefono: '',
  password: '',
};

export default function ComercialPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = ['solicitudes', 'convenios', 'tarifario'].includes(tabParam) ? tabParam : 'solicitudes';
  const setTab = (t) => setSearchParams({ tab: t });
  const [convenios, setConvenios] = useState([]);
  const [tarifas, setTarifas] = useState([]);
  const [solicitudes, setSolicitudes] = useState([]);
  const [busquedaConv, setBusquedaConv] = useState('');
  const [mostrarFormConv, setMostrarFormConv] = useState(false);
  const [form, setForm] = useState(FORM_INICIAL);

  const cargarDatos = () => {
    api.get('/comercial/convenios').then(({ data }) => data.ok && setConvenios(data.convenios)).catch(() => {});
    api.get('/comercial/tarifas').then(({ data }) => data.ok && setTarifas(data.tarifas)).catch(() => {});
    api.get('/comercial/solicitudes').then(({ data }) => data.ok && setSolicitudes(data.solicitudes)).catch(() => {});
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const conveniosFiltrados = useMemo(() => {
    const q = busquedaConv.trim().toLowerCase();
    if (!q) return convenios;
    return convenios.filter(
      (c) =>
        String(c.nombre_comercial || '').toLowerCase().includes(q) ||
        String(c.razon_social || '').toLowerCase().includes(q) ||
        String(c.ruc || '').includes(q)
    );
  }, [convenios, busquedaConv]);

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
      setForm(FORM_INICIAL);
      setMostrarFormConv(false);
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
    <div className="space-y-6">
      <PageHeader
        icon={Store}
        title="Comercial, Convenios y Marcas Aliadas"
        subtitle="Gestiona solicitudes de nuevos emprendedores, convenios activos (RUC opcional / SUNAT) y tarifario vigente"
        actions={
          tab === 'convenios' ? (
            <button
              type="button"
              onClick={() => setMostrarFormConv((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs sm:text-sm font-extrabold cursor-pointer transition"
            >
              {mostrarFormConv ? <X className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
              {mostrarFormConv ? 'Cerrar Formulario' : 'Nuevo Convenio'}
            </button>
          ) : null
        }
      />

      <TabBar
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'solicitudes', label: 'Solicitudes del Portal', count: pendientesSol },
          { id: 'convenios', label: 'Convenios y Marcas', count: convenios.length },
          { id: 'tarifario', label: 'Tarifario por Sede', count: tarifas.length },
        ]}
      />

      {tab === 'solicitudes' && (
        <SectionCard title={`Solicitudes de Convenio desde Portal Público (${solicitudes.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">RUC</th>
                  <th className="px-5 py-3.5">Marca / Razón Social</th>
                  <th className="px-5 py-3.5">Contacto</th>
                  <th className="px-5 py-3.5">Volumen</th>
                  <th className="px-5 py-3.5">Estado</th>
                  <th className="px-5 py-3.5 text-right">Gestión</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {solicitudes.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-zinc-400">
                      No hay solicitudes de convenio registradas.
                    </td>
                  </tr>
                ) : (
                  solicitudes.map((s) => (
                    <tr key={s.id_solicitud} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="px-5 py-3.5 font-mono tabular-nums">{s.ruc || 'Sin RUC'}</td>
                      <td className="px-5 py-3.5 font-bold">{s.nombre_comercial}</td>
                      <td className="px-5 py-3.5">
                        <span className="font-semibold">{s.contacto_nombre}</span>{' '}
                        <span className="tabular-nums text-zinc-500">({s.telefono})</span>
                        <div className="text-xs text-zinc-500">{s.email}</div>
                      </td>
                      <td className="px-5 py-3.5">{s.volumen_estimado || '-'}</td>
                      <td className="px-5 py-3.5 font-extrabold">{s.estado}</td>
                      <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => cambiarEstadoSolicitud(s.id_solicitud, 'APROBADA')}
                          className="p-2 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 cursor-pointer transition"
                          title="Aprobar"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => cambiarEstadoSolicitud(s.id_solicitud, 'RECHAZADA')}
                          className="p-2 rounded-lg bg-red-100 text-red-700 hover:bg-red-200 cursor-pointer transition"
                          title="Rechazar"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {tab === 'convenios' && (
        <div className="space-y-6">
          {mostrarFormConv ? (
            <SectionCard title="Alta de Nueva Marca / Convenio (Consulta SUNAT opcional)" icon={PlusCircle}>
              <form onSubmit={handleCrear} className="p-6 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className={labelCls}>RUC (Opcional, 11 dígitos)</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        maxLength={11}
                        value={form.ruc}
                        onChange={(e) => setForm({ ...form, ruc: e.target.value.replace(/\D/g, '') })}
                        placeholder="Opcional si es emprendedor"
                        className={`${inputCls} font-mono tabular-nums`}
                      />
                      <button
                        type="button"
                        onClick={consultarSunat}
                        className="shrink-0 bg-[#111827] text-[#FACC15] px-3.5 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer hover:bg-zinc-800 transition"
                      >
                        <Search className="w-3.5 h-3.5" />
                        SUNAT
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Razón Social o Titular *</label>
                    <input
                      type="text"
                      required
                      value={form.razon_social}
                      onChange={(e) => setForm({ ...form, razon_social: e.target.value })}
                      className={inputCls}
                    />
                  </div>

                  <div>
                    <label className={labelCls}>Nombre Comercial / Marca</label>
                    <input
                      type="text"
                      value={form.nombre_comercial}
                      onChange={(e) => setForm({ ...form, nombre_comercial: e.target.value })}
                      placeholder="Ej. NILS Perú"
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <label className={labelCls}>Categoría Tarifa</label>
                    <select
                      value={form.categoria_tarifa}
                      onChange={(e) => setForm({ ...form, categoria_tarifa: e.target.value })}
                      className={`${inputCls} font-bold`}
                    >
                      <option value="A">Categoría A (Preferencial)</option>
                      <option value="B">Categoría B (Estándar)</option>
                      <option value="C">Categoría C (Volumen)</option>
                    </select>
                  </div>
                  <div>
                    <label className={labelCls}>Correo de Acceso *</label>
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Teléfono</label>
                    <input
                      type="text"
                      value={form.telefono}
                      onChange={(e) => setForm({ ...form, telefono: e.target.value })}
                      className={`${inputCls} tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Contraseña Inicial *</label>
                    <input
                      type="password"
                      required
                      value={form.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <label className="flex items-center gap-2.5 text-xs font-bold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Number(form.maneja_stock_almacen) === 1}
                      onChange={(e) => setForm({ ...form, maneja_stock_almacen: e.target.checked ? 1 : 0 })}
                      className="w-4 h-4 accent-[#111827]"
                    />
                    Maneja inventario/stock en almacén Dely Veloz
                  </label>
                  <button
                    type="submit"
                    className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] px-6 py-2.5 rounded-lg text-xs sm:text-sm font-extrabold cursor-pointer transition"
                  >
                    Registrar Convenio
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
                  value={busquedaConv}
                  onChange={(e) => setBusquedaConv(e.target.value)}
                  placeholder="Buscar convenio por marca, razón social o RUC..."
                  className={`${inputCls} pl-10`}
                />
              </div>
              <span className="text-xs text-zinc-500 font-semibold tabular-nums">
                {conveniosFiltrados.length} marcas aliadas
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                  <tr>
                    <th className="px-5 py-3.5">RUC</th>
                    <th className="px-5 py-3.5">Marca / Razón Social</th>
                    <th className="px-5 py-3.5">Tarifa</th>
                    <th className="px-5 py-3.5">Stock Almacén</th>
                    <th className="px-5 py-3.5 text-right">Reportes PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {conveniosFiltrados.map((c) => (
                    <tr key={c.id_convenio} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="px-5 py-3.5 font-mono font-bold tabular-nums">{c.ruc || 'Sin RUC'}</td>
                      <td className="px-5 py-3.5 font-bold">
                        {c.nombre_comercial}
                        <div className="text-xs font-normal text-zinc-500">
                          {c.razon_social} · {c.email}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-extrabold">Cat. {c.categoria_tarifa}</td>
                      <td className="px-5 py-3.5 font-bold">{c.maneja_stock_almacen ? 'Sí' : 'No'}</td>
                      <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => exportarPdf(c, 'estandar')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#111827] text-[#FACC15] text-xs font-bold cursor-pointer hover:bg-zinc-800 transition"
                        >
                          <FileText className="w-3.5 h-3.5" /> Normal
                        </button>
                        <button
                          type="button"
                          onClick={() => exportarPdf(c, 'super')}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#DC2626] text-white text-xs font-bold cursor-pointer hover:bg-red-700 transition"
                        >
                          <FileCheck2 className="w-3.5 h-3.5" /> Súper Detallado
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

      {tab === 'tarifario' && (
        <SectionCard title={`Tarifario Vigente por Sede y Categoría (${tarifas.length})`}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Sede</th>
                  <th className="px-5 py-3.5">Sector</th>
                  <th className="px-5 py-3.5">Categoría</th>
                  <th className="px-5 py-3.5">Flete (S/)</th>
                  <th className="px-5 py-3.5">Puntos Motorizado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {tarifas.map((t) => (
                  <tr key={t.id_tarifa} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                    <td className="px-5 py-3.5 font-bold">{t.sede_destino}</td>
                    <td className="px-5 py-3.5">{t.sector_zona}</td>
                    <td className="px-5 py-3.5 font-bold">{t.categoria_cliente}</td>
                    <td className="px-5 py-3.5 font-extrabold tabular-nums">S/ {Number(t.precio_flete).toFixed(2)}</td>
                    <td className="px-5 py-3.5 tabular-nums">{t.puntos_entrega} pts</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}
    </div>
  );
}
