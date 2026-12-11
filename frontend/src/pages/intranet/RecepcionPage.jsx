import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ClipboardCheck, PlusCircle, RotateCcw, Search, Printer, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import EtiquetaTermicaModal from '../../components/EtiquetaTermicaModal';
import { PageHeader, TabBar, SectionCard, inputCls, labelCls } from '../../components/intranet/IntranetUI';
import api from '../../api/axios';

const FLETE_BASE_SEDE = { JULIACA: 10, AZANGARO: 15, LAMPA: 14 };

const SECTORES_JULIACA_UBIGEO = [
  'JULIACA - CERCADO / SAN MIGUEL (UBIGEO 211101)',
  'JULIACA - SALIDA PUNO / TAPARACHI',
  'JULIACA - SALIDA CUSCO / TAMBOPATA',
  'JULIACA - SALIDA AREQUIPA / CHILLA',
];

export default function RecepcionPage() {
  const { sedeActiva } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = ['confirmar', 'nuevo', 'devoluciones'].includes(tabParam) ? tabParam : 'confirmar';
  const setTab = (t) => setSearchParams({ tab: t });

  const [porConfirmar, setPorConfirmar] = useState([]);
  const [devoluciones, setDevoluciones] = useState([]);
  const [convenios, setConvenios] = useState([]);
  const [tarifas, setTarifas] = useState([]);
  const [etiquetaPedido, setEtiquetaPedido] = useState(null);
  const [busquedaConfirmar, setBusquedaConfirmar] = useState('');
  const [busquedaDev, setBusquedaDev] = useState('');

  const [seleccionConfirmar, setSeleccionConfirmar] = useState(null);
  const [datosConfirmar, setDatosConfirmar] = useState({
    peso_kg: 1,
    tamano_paquete: 'MEDIANO',
    modalidad_cobro: 'DESTINATARIO',
    monto_producto_cobrar: 0,
  });

  const [envio, setEnvio] = useState({
    id_convenio: '',
    codigo_externo: '',
    remitente_nombre: '',
    remitente_telefono: '',
    destinatario_dni: '',
    destinatario_nombre: '',
    destinatario_telefono: '',
    sede_destino: sedeActiva !== 'TODAS' ? sedeActiva : 'JULIACA',
    ubigeo_sector: SECTORES_JULIACA_UBIGEO[0],
    sector_entrega: 'URBANO CENTRAL',
    direccion_entrega: '',
    descripcion_contenido: '',
    peso_kg: 1,
    tamano_paquete: 'MEDIANO',
    modalidad_cobro: 'DESTINATARIO',
    monto_producto_cobrar: 0,
  });

  const cargarDatos = () => {
    api
      .get('/encomiendas', { params: { sede: sedeActiva, porConfirmar: 1 } })
      .then(({ data }) => data.ok && setPorConfirmar(data.encomiendas))
      .catch(() => {});
    api
      .get('/encomiendas', { params: { sede: sedeActiva } })
      .then(({ data }) => {
        if (data.ok) {
          setDevoluciones(
            data.encomiendas.filter((e) =>
              ['INCIDENCIA_REPROGRAMADO', 'DEVUELTO_ORIGEN', 'ANULADO'].includes(e.estado_actual)
            )
          );
        }
      })
      .catch(() => {});
    api.get('/comercial/convenios').then(({ data }) => data.ok && setConvenios(data.convenios)).catch(() => {});
    api.get('/comercial/tarifas').then(({ data }) => data.ok && setTarifas(data.tarifas)).catch(() => {});
  };

  useEffect(() => {
    cargarDatos();
  }, [sedeActiva]);

  const porConfirmarFiltrados = useMemo(() => {
    const q = busquedaConfirmar.trim().toLowerCase();
    if (!q) return porConfirmar;
    return porConfirmar.filter(
      (e) =>
        String(e.codigo_interno || '').toLowerCase().includes(q) ||
        String(e.destinatario_nombre || '').toLowerCase().includes(q) ||
        String(e.convenio_nombre || e.remitente_nombre || '').toLowerCase().includes(q)
    );
  }, [porConfirmar, busquedaConfirmar]);

  const devolucionesFiltradas = useMemo(() => {
    const q = busquedaDev.trim().toLowerCase();
    if (!q) return devoluciones;
    return devoluciones.filter(
      (d) =>
        String(d.codigo_interno || '').toLowerCase().includes(q) ||
        String(d.destinatario_nombre || '').toLowerCase().includes(q)
    );
  }, [devoluciones, busquedaDev]);

  const fleteCalculado = useMemo(() => {
    const convSel = convenios.find((c) => String(c.id_convenio) === String(envio.id_convenio));
    const cat = convSel ? convSel.categoria_tarifa : 'REGULAR';
    const match = tarifas.find(
      (t) => t.sede_destino === envio.sede_destino && (t.categoria_cliente === cat || t.categoria_cliente === 'B')
    );
    const base = match ? Number(match.precio_flete) : FLETE_BASE_SEDE[envio.sede_destino] || 10;
    const extraPeso = Math.max(0, Number(envio.peso_kg || 1) - 3) * 1.5;
    return base + extraPeso;
  }, [envio.id_convenio, envio.sede_destino, envio.peso_kg, convenios, tarifas]);

  const totalCobrarCalculado =
    (envio.modalidad_cobro === 'PAGADO' ? 0 : fleteCalculado) +
    (envio.modalidad_cobro === 'CONTRAENTREGA' ? Number(envio.monto_producto_cobrar || 0) : 0);

  const consultarReniec = async () => {
    if (!/^\d{8}$/.test(envio.destinatario_dni)) return alert('Ingresa un DNI de 8 dígitos');
    try {
      const { data } = await api.get(`/consultas/dni/${envio.destinatario_dni}`);
      setEnvio((p) => ({ ...p, destinatario_nombre: data.nombre_completo || p.destinatario_nombre }));
    } catch {
      alert('No se pudo consultar RENIEC; completa el nombre manualmente.');
    }
  };

  const handleConfirmarFisico = async (e) => {
    e.preventDefault();
    if (!seleccionConfirmar) return;
    const esContra = datosConfirmar.modalidad_cobro === 'CONTRAENTREGA' ? 1 : 0;
    const quienPaga = datosConfirmar.modalidad_cobro === 'PAGADO' ? 'REMITENTE' : 'DESTINATARIO';
    try {
      await api.put(`/encomiendas/${seleccionConfirmar.id_encomienda}/confirmar`, {
        peso_kg: datosConfirmar.peso_kg,
        tamano_paquete: datosConfirmar.tamano_paquete,
        quien_paga_flete: quienPaga,
        es_contraentrega: esContra,
        monto_producto_cobrar: esContra ? datosConfirmar.monto_producto_cobrar : 0,
      });
      setSeleccionConfirmar(null);
      cargarDatos();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al confirmar recepción');
    }
  };

  const handleCrearEnvio = async (e) => {
    e.preventDefault();
    const esContra = envio.modalidad_cobro === 'CONTRAENTREGA' ? 1 : 0;
    const quienPaga = envio.modalidad_cobro === 'PAGADO' ? 'REMITENTE' : 'DESTINATARIO';
    try {
      const { data } = await api.post('/encomiendas', {
        ...envio,
        sector_entrega: envio.sede_destino === 'JULIACA' ? envio.ubigeo_sector : envio.sector_entrega,
        es_contraentrega: esContra,
        quien_paga_flete: quienPaga,
        monto_producto_cobrar: esContra ? envio.monto_producto_cobrar : 0,
      });
      alert(`Envío registrado en agencia: ${data.codigo_interno} (Flete S/ ${data.monto_flete})`);
      setEnvio({
        ...envio,
        codigo_externo: '',
        destinatario_dni: '',
        destinatario_nombre: '',
        destinatario_telefono: '',
        direccion_entrega: '',
        descripcion_contenido: '',
        monto_producto_cobrar: 0,
      });
      cargarDatos();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al registrar envío');
    }
  };

  const handleReprogramar = async (id) => {
    await api.put(`/encomiendas/${id}/reprogramar`, {}).catch(() => {});
    cargarDatos();
  };

  const handleDevolver = async (id) => {
    if (!confirm('¿Confirmar devolución a origen y liberar stock reservado?')) return;
    await api.put(`/encomiendas/${id}/anular`, { estado: 'DEVUELTO_ORIGEN' }).catch(() => {});
    cargarDatos();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={ClipboardCheck}
        title="Atención y Recepción en Agencia"
        subtitle="Confirma pre-registros entrantes de convenios, registra envíos directos de ventanilla o gestiona devoluciones"
      />

      <TabBar
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'confirmar', label: 'Pre-registros de Convenios', count: porConfirmar.length },
          { id: 'nuevo', label: 'Ingreso Directo en Agencia' },
          { id: 'devoluciones', label: 'Devoluciones y Reprogramaciones', count: devoluciones.length, tone: 'danger' },
        ]}
      />

      {tab === 'confirmar' && (
        <SectionCard>
          <div className="px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busquedaConfirmar}
                onChange={(e) => setBusquedaConfirmar(e.target.value)}
                placeholder="Buscar por código DV, marca o destinatario..."
                className={`${inputCls} pl-10`}
              />
            </div>
            <span className="text-xs text-zinc-500 font-semibold tabular-nums">
              {porConfirmarFiltrados.length} pendientes de recepción física
            </span>
          </div>

          {/* Vista Móvil (< md) */}
          <div className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {porConfirmarFiltrados.length === 0 ? (
              <p className="p-8 text-center text-xs text-zinc-400">
                No hay pedidos pendientes de confirmación física en ventanilla.
              </p>
            ) : (
              porConfirmarFiltrados.map((e) => (
                <div key={e.id_encomienda} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono font-black text-sm tabular-nums text-zinc-900 dark:text-[#FACC15]">
                        {e.codigo_interno}
                      </p>
                      <p className="font-bold">{e.convenio_nombre || e.remitente_nombre}</p>
                    </div>
                    <span className="font-black tabular-nums">S/ {Number(e.monto_flete).toFixed(2)}</span>
                  </div>
                  <p className="text-zinc-500">
                    {e.destinatario_nombre} · <strong>{e.sede_destino}</strong>
                    {Number(e.es_contraentrega) === 1 ? (
                      <span className="ml-2 text-[#DC2626] font-bold tabular-nums">
                        COD S/ {Number(e.monto_producto_cobrar).toFixed(2)}
                      </span>
                    ) : null}
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => {
                        setSeleccionConfirmar(e);
                        setDatosConfirmar({
                          peso_kg: e.peso_kg || 1,
                          tamano_paquete: e.tamano_paquete || 'MEDIANO',
                          modalidad_cobro:
                            Number(e.es_contraentrega) === 1
                              ? 'CONTRAENTREGA'
                              : e.quien_paga_flete === 'REMITENTE'
                                ? 'PAGADO'
                                : 'DESTINATARIO',
                          monto_producto_cobrar: e.monto_producto_cobrar || 0,
                        });
                      }}
                      className="flex-1 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
                    >
                      Confirmar Recepción
                    </button>
                    <button
                      onClick={() => setEtiquetaPedido(e)}
                      className="px-3 py-2 rounded-lg bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                    >
                      <Printer className="w-4 h-4 inline" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Código</th>
                  <th className="px-5 py-3.5">Origen / Marca</th>
                  <th className="px-5 py-3.5">Destinatario</th>
                  <th className="px-5 py-3.5">Sede</th>
                  <th className="px-5 py-3.5">Flete / COD</th>
                  <th className="px-5 py-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {porConfirmarFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-12 text-center text-zinc-400">
                      No hay pedidos pendientes de confirmación física en ventanilla.
                    </td>
                  </tr>
                ) : (
                  porConfirmarFiltrados.map((e) => (
                    <tr key={e.id_encomienda} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="px-5 py-3.5 font-mono font-bold tabular-nums">{e.codigo_interno}</td>
                      <td className="px-5 py-3.5 font-bold">
                        {e.convenio_nombre || e.remitente_nombre}
                        <span className="block text-[11px] font-normal text-zinc-400">{e.origen_registro}</span>
                      </td>
                      <td className="px-5 py-3.5">{e.destinatario_nombre}</td>
                      <td className="px-5 py-3.5 font-bold">{e.sede_destino}</td>
                      <td className="px-5 py-3.5 tabular-nums">
                        <span>Flete: S/ {Number(e.monto_flete).toFixed(2)}</span>
                        {Number(e.es_contraentrega) === 1 ? (
                          <span className="block text-[#DC2626] font-bold">
                            COD: S/ {Number(e.monto_producto_cobrar).toFixed(2)}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => {
                            setSeleccionConfirmar(e);
                            setDatosConfirmar({
                              peso_kg: e.peso_kg || 1,
                              tamano_paquete: e.tamano_paquete || 'MEDIANO',
                              modalidad_cobro:
                                Number(e.es_contraentrega) === 1
                                  ? 'CONTRAENTREGA'
                                  : e.quien_paga_flete === 'REMITENTE'
                                    ? 'PAGADO'
                                    : 'DESTINATARIO',
                              monto_producto_cobrar: e.monto_producto_cobrar || 0,
                            });
                          }}
                          className="px-3.5 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs font-extrabold cursor-pointer transition"
                        >
                          Confirmar Recepción
                        </button>
                        <button
                          onClick={() => setEtiquetaPedido(e)}
                          title="Imprimir etiqueta 10×10"
                          className="p-2 rounded-lg bg-[#111827] text-[#FACC15] font-bold cursor-pointer hover:bg-zinc-800 transition"
                        >
                          <Printer className="w-4 h-4 inline" />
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

      {tab === 'nuevo' && (
        <SectionCard title="Ingreso Directo en Ventanilla (Reparto Local o Interprovincial)" icon={PlusCircle}>
          <form onSubmit={handleCrearEnvio} className="p-6 space-y-8">
            {/* Bloque 1: Remitente */}
            <div className="space-y-4">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 border-b border-zinc-100 dark:border-zinc-800 pb-2">
                1. Remitente o Convenio Aliado
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Convenio / Cliente</label>
                  <select
                    value={envio.id_convenio}
                    onChange={(e) => setEnvio({ ...envio, id_convenio: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">Cliente Regular (Sin Convenio)</option>
                    {convenios.map((c) => (
                      <option key={c.id_convenio} value={c.id_convenio}>
                        {c.nombre_comercial} (Cat. {c.categoria_tarifa})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Nombre o Empresa Remitente</label>
                  <input
                    placeholder="Nombre completo o razón social"
                    value={envio.remitente_nombre}
                    onChange={(e) => setEnvio({ ...envio, remitente_nombre: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Teléfono Remitente</label>
                  <input
                    placeholder="951 000 000"
                    value={envio.remitente_telefono}
                    onChange={(e) => setEnvio({ ...envio, remitente_telefono: e.target.value })}
                    className={`${inputCls} tabular-nums`}
                  />
                </div>
              </div>
            </div>

            {/* Bloque 2: Destinatario y Destino */}
            <div className="space-y-4">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 border-b border-zinc-100 dark:border-zinc-800 pb-2">
                2. Destinatario y Sede de Entrega
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>DNI Destinatario (8 dígitos)</label>
                  <div className="flex gap-2">
                    <input
                      placeholder="DNI"
                      maxLength={8}
                      value={envio.destinatario_dni}
                      onChange={(e) => setEnvio({ ...envio, destinatario_dni: e.target.value.replace(/\D/g, '') })}
                      className={`${inputCls} font-mono tabular-nums`}
                    />
                    <button
                      type="button"
                      onClick={consultarReniec}
                      className="shrink-0 bg-[#111827] text-[#FACC15] px-3.5 rounded-lg text-xs font-extrabold flex items-center gap-1 cursor-pointer hover:bg-zinc-800 transition"
                    >
                      <Search className="w-3.5 h-3.5" />
                      RENIEC
                    </button>
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Nombre Destinatario *</label>
                  <input
                    required
                    placeholder="Nombre completo"
                    value={envio.destinatario_nombre}
                    onChange={(e) => setEnvio({ ...envio, destinatario_nombre: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Teléfono Destinatario *</label>
                  <input
                    required
                    placeholder="951 000 000"
                    value={envio.destinatario_telefono}
                    onChange={(e) => setEnvio({ ...envio, destinatario_telefono: e.target.value })}
                    className={`${inputCls} tabular-nums`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Sede de Destino</label>
                  <select
                    value={envio.sede_destino}
                    onChange={(e) => setEnvio({ ...envio, sede_destino: e.target.value })}
                    className={`${inputCls} font-bold`}
                  >
                    <option value="JULIACA">JULIACA (4 Sectores Ubigeo)</option>
                    <option value="AZANGARO">AZÁNGARO</option>
                    <option value="LAMPA">LAMPA</option>
                  </select>
                </div>

                <div>
                  <label className={labelCls}>Sector de Reparto</label>
                  {envio.sede_destino === 'JULIACA' ? (
                    <select
                      value={envio.ubigeo_sector}
                      onChange={(e) => setEnvio({ ...envio, ubigeo_sector: e.target.value })}
                      className={`${inputCls} font-semibold`}
                    >
                      {SECTORES_JULIACA_UBIGEO.map((sec) => (
                        <option key={sec} value={sec}>
                          {sec}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      placeholder="Sector / Barrio"
                      value={envio.sector_entrega}
                      onChange={(e) => setEnvio({ ...envio, sector_entrega: e.target.value })}
                      className={inputCls}
                    />
                  )}
                </div>

                <div>
                  <label className={labelCls}>Dirección Exacta de Entrega *</label>
                  <input
                    required
                    placeholder="Jr. / Av. / Referencia"
                    value={envio.direccion_entrega}
                    onChange={(e) => setEnvio({ ...envio, direccion_entrega: e.target.value })}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>

            {/* Bloque 3: Paquete y Cobro */}
            <div className="space-y-4">
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-zinc-500 border-b border-zinc-100 dark:border-zinc-800 pb-2">
                3. Contenido, Dimensiones y Modalidad de Cobro
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>Descripción del contenido *</label>
                  <input
                    required
                    placeholder="Ej. Prendas, electrónica, documentos"
                    value={envio.descripcion_contenido}
                    onChange={(e) => setEnvio({ ...envio, descripcion_contenido: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Peso (kg)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    value={envio.peso_kg}
                    onChange={(e) => setEnvio({ ...envio, peso_kg: e.target.value })}
                    className={`${inputCls} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Tamaño de paquete</label>
                  <select
                    value={envio.tamano_paquete}
                    onChange={(e) => setEnvio({ ...envio, tamano_paquete: e.target.value })}
                    className={inputCls}
                  >
                    <option value="SOBRE">Sobre / Documento</option>
                    <option value="PEQUENO">Paquete Pequeño</option>
                    <option value="MEDIANO">Paquete Mediano</option>
                    <option value="GRANDE">Caja Grande</option>
                  </select>
                </div>
              </div>

              <div className="bg-zinc-50 dark:bg-zinc-900/70 p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-4">
                <label className="block font-extrabold uppercase text-xs text-zinc-600 dark:text-zinc-300">
                  Modalidad de Cobro
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'PAGADO', label: 'Flete Pagado en Origen (Remitente)' },
                    { id: 'DESTINATARIO', label: 'Flete por Cobrar en Destino' },
                    { id: 'CONTRAENTREGA', label: 'Contraentrega (Producto + Flete)' },
                  ].map((op) => (
                    <button
                      key={op.id}
                      type="button"
                      onClick={() => setEnvio({ ...envio, modalidad_cobro: op.id })}
                      className={`py-3 px-4 rounded-xl text-xs font-extrabold border text-left cursor-pointer transition ${
                        envio.modalidad_cobro === op.id
                          ? 'bg-[#111827] text-[#FACC15] border-[#111827] dark:bg-[#FACC15] dark:text-[#111827]'
                          : 'bg-white dark:bg-zinc-950 border-zinc-300 dark:border-zinc-700 hover:border-[#EAB308]'
                      }`}
                    >
                      {op.label}
                    </button>
                  ))}
                </div>

                {envio.modalidad_cobro === 'CONTRAENTREGA' ? (
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <span className="text-xs font-extrabold text-[#DC2626]">Monto del producto a cobrar (S/):</span>
                    <input
                      type="number"
                      step="0.50"
                      required
                      value={envio.monto_producto_cobrar}
                      onChange={(e) => setEnvio({ ...envio, monto_producto_cobrar: e.target.value })}
                      className="w-44 border-2 border-[#DC2626] rounded-lg px-3.5 py-2 text-sm font-black tabular-nums bg-white dark:bg-zinc-950"
                    />
                  </div>
                ) : null}

                <div className="pt-3 border-t border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div>
                    <span className="text-zinc-500">Flete estimado ({envio.sede_destino}): </span>
                    <strong className="font-black tabular-nums text-sm">S/ {fleteCalculado.toFixed(2)}</strong>
                  </div>
                  <div>
                    <span className="text-zinc-500">Total a cobrar al destinatario: </span>
                    <strong className="font-black tabular-nums text-sm text-[#DC2626]">
                      S/ {totalCobrarCalculado.toFixed(2)}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] px-7 py-3 rounded-xl text-sm font-black cursor-pointer transition"
              >
                Registrar Envío en Agencia
              </button>
            </div>
          </form>
        </SectionCard>
      )}

      {tab === 'devoluciones' && (
        <SectionCard title="Gestión de Devoluciones y Reprogramaciones" icon={RotateCcw}>
          <div className="px-6 py-4 bg-zinc-50/70 dark:bg-zinc-900/50 border-b border-zinc-200 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px] max-w-md">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busquedaDev}
                onChange={(e) => setBusquedaDev(e.target.value)}
                placeholder="Buscar código o destinatario..."
                className={`${inputCls} pl-10`}
              />
            </div>
            <span className="text-xs text-zinc-500 font-semibold tabular-nums">
              {devolucionesFiltradas.length} registros
            </span>
          </div>

          {/* Vista Móvil (< md) */}
          <div className="md:hidden divide-y divide-zinc-200 dark:divide-zinc-800">
            {porConfirmarFiltrados.length === 0 ? (
              <p className="p-8 text-center text-xs text-zinc-400">
                No hay pedidos pendientes de confirmación física en ventanilla.
              </p>
            ) : (
              porConfirmarFiltrados.map((e) => (
                <div key={e.id_encomienda} className="p-4 space-y-2.5 text-xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-mono font-black text-sm tabular-nums text-zinc-900 dark:text-[#FACC15]">
                        {e.codigo_interno}
                      </p>
                      <p className="font-bold">{e.convenio_nombre || e.remitente_nombre}</p>
                    </div>
                    <span className="font-black tabular-nums">S/ {Number(e.monto_flete).toFixed(2)}</span>
                  </div>
                  <p className="text-zinc-500">
                    {e.destinatario_nombre} · <strong>{e.sede_destino}</strong>
                    {Number(e.es_contraentrega) === 1 ? (
                      <span className="ml-2 text-[#DC2626] font-bold tabular-nums">
                        COD S/ {Number(e.monto_producto_cobrar).toFixed(2)}
                      </span>
                    ) : null}
                  </p>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => {
                        setSeleccionConfirmar(e);
                        setDatosConfirmar({
                          peso_kg: e.peso_kg || 1,
                          tamano_paquete: e.tamano_paquete || 'MEDIANO',
                          modalidad_cobro:
                            Number(e.es_contraentrega) === 1
                              ? 'CONTRAENTREGA'
                              : e.quien_paga_flete === 'REMITENTE'
                                ? 'PAGADO'
                                : 'DESTINATARIO',
                          monto_producto_cobrar: e.monto_producto_cobrar || 0,
                        });
                      }}
                      className="flex-1 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
                    >
                      Confirmar Recepción
                    </button>
                    <button
                      onClick={() => setEtiquetaPedido(e)}
                      className="px-3 py-2 rounded-lg bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                    >
                      <Printer className="w-4 h-4 inline" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Código</th>
                  <th className="px-5 py-3.5">Destinatario / Sede</th>
                  <th className="px-5 py-3.5">Visitas</th>
                  <th className="px-5 py-3.5">Estado Actual</th>
                  <th className="px-5 py-3.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {devolucionesFiltradas.map((d) => (
                  <tr key={d.id_encomienda} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                    <td className="px-5 py-3.5 font-mono font-bold tabular-nums">{d.codigo_interno}</td>
                    <td className="px-5 py-3.5">
                      {d.destinatario_nombre} <span className="text-zinc-400">({d.sede_destino})</span>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums font-bold">{d.intentos_visita}/2</td>
                    <td className="px-5 py-3.5 font-bold text-[#DC2626]">{String(d.estado_actual).replaceAll('_', ' ')}</td>
                    <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => handleReprogramar(d.id_encomienda)}
                        className="px-3 py-1.5 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs font-bold cursor-pointer transition"
                      >
                        Reprogramar Mañana
                      </button>
                      {d.estado_actual !== 'DEVUELTO_ORIGEN' ? (
                        <button
                          onClick={() => handleDevolver(d.id_encomienda)}
                          className="px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/60 text-[#DC2626] text-xs font-bold cursor-pointer"
                        >
                          Devolver a Origen
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {/* Modal Confirmación Física */}
      {seleccionConfirmar ? (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmarFisico}
            className="bg-white dark:bg-[#111827] rounded-xl max-w-md w-full p-6 space-y-4 text-xs border border-zinc-200 dark:border-zinc-800 shadow-2xl"
          >
            <h3 className="font-black text-base flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              Confirmar Llegada Física: <span className="font-mono tabular-nums">{seleccionConfirmar.codigo_interno}</span>
            </h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Peso (kg)</label>
                <input
                  type="number"
                  step="0.5"
                  value={datosConfirmar.peso_kg}
                  onChange={(e) => setDatosConfirmar({ ...datosConfirmar, peso_kg: e.target.value })}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Tamaño</label>
                <select
                  value={datosConfirmar.tamano_paquete}
                  onChange={(e) => setDatosConfirmar({ ...datosConfirmar, tamano_paquete: e.target.value })}
                  className={inputCls}
                >
                  <option value="SOBRE">Sobre</option>
                  <option value="PEQUENO">Pequeño</option>
                  <option value="MEDIANO">Mediano</option>
                  <option value="GRANDE">Grande</option>
                </select>
              </div>
            </div>

            <div>
              <label className={labelCls}>Modalidad de Pago Confirmada</label>
              <select
                value={datosConfirmar.modalidad_cobro}
                onChange={(e) => setDatosConfirmar({ ...datosConfirmar, modalidad_cobro: e.target.value })}
                className={`${inputCls} font-bold`}
              >
                <option value="PAGADO">Flete Pagado (Remitente)</option>
                <option value="DESTINATARIO">Flete en Destino</option>
                <option value="CONTRAENTREGA">Contraentrega (COD)</option>
              </select>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setSeleccionConfirmar(null)}
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
              >
                Confirmar e Ingresar
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <EtiquetaTermicaModal pedido={etiquetaPedido} onClose={() => setEtiquetaPedido(null)} />
    </div>
  );
}
