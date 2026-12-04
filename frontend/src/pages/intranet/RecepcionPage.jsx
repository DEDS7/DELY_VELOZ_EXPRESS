import { useEffect, useState } from 'react';
import { ClipboardCheck, PlusCircle, RotateCcw, Search, Printer, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import EtiquetaTermicaModal from '../../components/EtiquetaTermicaModal';
import api from '../../api/axios';

const SECTORES_JULIACA_UBIGEO = [
  'JULIACA - CERCADO / SAN MIGUEL (UBIGEO 211101)',
  'JULIACA - SALIDA PUNO / TAPARACHI',
  'JULIACA - SALIDA CUSCO / TAMBOPATA',
  'JULIACA - SALIDA AREQUIPA / CHILLA',
];

export default function RecepcionPage() {
  const { sedeActiva } = useAuth();
  const [tab, setTab] = useState('confirmar');
  const [porConfirmar, setPorConfirmar] = useState([]);
  const [devoluciones, setDevoluciones] = useState([]);
  const [convenios, setConvenios] = useState([]);
  const [etiquetaPedido, setEtiquetaPedido] = useState(null);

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
    modalidad_cobro: 'DESTINATARIO', // PAGADO | DESTINATARIO | CONTRAENTREGA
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
  };

  useEffect(() => {
    cargarDatos();
  }, [sedeActiva]);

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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black flex items-center gap-2">
            <ClipboardCheck className="w-5 h-5 text-[#EAB308]" />
            Atención y Recepción en Agencia
          </h2>
          <p className="text-xs text-zinc-500">
            Flujo separado: confirma pedidos entrantes de convenios o registra nuevos envíos de ventanilla
          </p>
        </div>
      </div>

      {/* Pestañas limpias */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <button
          onClick={() => setTab('confirmar')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'confirmar'
              ? 'bg-[#111827] text-[#FACC15]'
              : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          1. Confirmar Pedidos de Convenios ({porConfirmar.length})
        </button>
        <button
          onClick={() => setTab('nuevo')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'nuevo'
              ? 'bg-[#111827] text-[#FACC15]'
              : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          2. Nuevo Envío Directo en Agencia
        </button>
        <button
          onClick={() => setTab('devoluciones')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'devoluciones'
              ? 'bg-[#DC2626] text-white'
              : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          3. Devoluciones y Reprogramaciones ({devoluciones.length})
        </button>
      </div>

      {tab === 'confirmar' && (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
              <tr>
                <th className="p-3">Código</th>
                <th className="p-3">Origen / Marca</th>
                <th className="p-3">Destinatario</th>
                <th className="p-3">Sede</th>
                <th className="p-3">Flete / COD</th>
                <th className="p-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {porConfirmar.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-zinc-400">
                    No hay pedidos pendientes de confirmación física en ventanilla.
                  </td>
                </tr>
              ) : (
                porConfirmar.map((e) => (
                  <tr key={e.id_encomienda}>
                    <td className="p-3 font-mono font-bold tabular-nums">{e.codigo_interno}</td>
                    <td className="p-3 font-bold">
                      {e.convenio_nombre || e.remitente_nombre}
                      <span className="block text-[10px] text-zinc-400">{e.origen_registro}</span>
                    </td>
                    <td className="p-3">{e.destinatario_nombre}</td>
                    <td className="p-3 font-bold">{e.sede_destino}</td>
                    <td className="p-3 tabular-nums">
                      Flete: S/ {Number(e.monto_flete).toFixed(2)}
                      {Number(e.es_contraentrega) === 1 && (
                        <span className="block text-[#DC2626] font-bold">
                          COD: S/ {Number(e.monto_producto_cobrar).toFixed(2)}
                        </span>
                      )}
                    </td>
                    <td className="p-3 text-right space-x-1.5">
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
                        className="px-3 py-1.5 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
                      >
                        Confirmar Recepción
                      </button>
                      <button
                        onClick={() => setEtiquetaPedido(e)}
                        className="px-2.5 py-1.5 rounded-lg bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'nuevo' && (
        <form
          onSubmit={handleCrearEnvio}
          className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-4 text-xs"
        >
          <h3 className="font-extrabold text-sm flex items-center gap-2">
            <PlusCircle className="w-4 h-4 text-[#DC2626]" />
            Ingreso Directo en Ventanilla (Reparto Local o Interprovincial)
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={envio.id_convenio}
              onChange={(e) => setEnvio({ ...envio, id_convenio: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900"
            >
              <option value="">Cliente Regular (Sin Convenio)</option>
              {convenios.map((c) => (
                <option key={c.id_convenio} value={c.id_convenio}>
                  {c.nombre_comercial} (Cat. {c.categoria_tarifa})
                </option>
              ))}
            </select>
            <input
              placeholder="Remitente (Nombre o Empresa)"
              value={envio.remitente_nombre}
              onChange={(e) => setEnvio({ ...envio, remitente_nombre: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
            />
            <input
              placeholder="Teléfono Remitente"
              value={envio.remitente_telefono}
              onChange={(e) => setEnvio({ ...envio, remitente_telefono: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent tabular-nums"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="flex gap-1.5">
              <input
                placeholder="DNI Destinatario (8 dígitos)"
                maxLength={8}
                value={envio.destinatario_dni}
                onChange={(e) => setEnvio({ ...envio, destinatario_dni: e.target.value.replace(/\D/g, '') })}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent font-mono tabular-nums"
              />
              <button
                type="button"
                onClick={consultarReniec}
                className="bg-[#111827] text-[#FACC15] px-3 rounded-lg font-extrabold cursor-pointer"
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              required
              placeholder="Nombre Destinatario *"
              value={envio.destinatario_nombre}
              onChange={(e) => setEnvio({ ...envio, destinatario_nombre: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
            />
            <input
              required
              placeholder="Teléfono Destinatario *"
              value={envio.destinatario_telefono}
              onChange={(e) => setEnvio({ ...envio, destinatario_telefono: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent tabular-nums"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <select
              value={envio.sede_destino}
              onChange={(e) => setEnvio({ ...envio, sede_destino: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-bold"
            >
              <option value="JULIACA">JULIACA (4 Sectores Ubigeo)</option>
              <option value="AZANGARO">AZÁNGARO</option>
              <option value="LAMPA">LAMPA</option>
            </select>

            {envio.sede_destino === 'JULIACA' ? (
              <select
                value={envio.ubigeo_sector}
                onChange={(e) => setEnvio({ ...envio, ubigeo_sector: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-semibold"
              >
                {SECTORES_JULIACA_UBIGEO.map((sec) => (
                  <option key={sec} value={sec}>{sec}</option>
                ))}
              </select>
            ) : (
              <input
                placeholder="Sector / Barrio"
                value={envio.sector_entrega}
                onChange={(e) => setEnvio({ ...envio, sector_entrega: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
              />
            )}

            <input
              required
              placeholder="Dirección Exacta de Entrega *"
              value={envio.direccion_entrega}
              onChange={(e) => setEnvio({ ...envio, direccion_entrega: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <input
              required
              placeholder="Descripción del contenido *"
              value={envio.descripcion_contenido}
              onChange={(e) => setEnvio({ ...envio, descripcion_contenido: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent"
            />
            <input
              type="number"
              step="0.5"
              min="0.1"
              placeholder="Peso (kg)"
              value={envio.peso_kg}
              onChange={(e) => setEnvio({ ...envio, peso_kg: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent tabular-nums"
            />
            <select
              value={envio.tamano_paquete}
              onChange={(e) => setEnvio({ ...envio, tamano_paquete: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900"
            >
              <option value="SOBRE">Sobre / Documento</option>
              <option value="PEQUENO">Paquete Pequeño</option>
              <option value="MEDIANO">Paquete Mediano</option>
              <option value="GRANDE">Caja Grande</option>
            </select>
          </div>

          {/* Selector segmentado de modalidad de cobro */}
          <div className="bg-zinc-50 dark:bg-zinc-900 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3">
            <label className="block font-extrabold uppercase text-[11px] text-zinc-500">
              Modalidad de Cobro (Selecciona una opción clara)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {[
                { id: 'PAGADO', label: 'Flete Pagado en Origen (Remitente)' },
                { id: 'DESTINATARIO', label: 'Flete por Cobrar en Destino' },
                { id: 'CONTRAENTREGA', label: 'Contraentrega (Cobrar Producto + Flete)' },
              ].map((op) => (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setEnvio({ ...envio, modalidad_cobro: op.id })}
                  className={`py-2.5 px-3 rounded-lg font-extrabold border text-left cursor-pointer transition ${
                    envio.modalidad_cobro === op.id
                      ? 'bg-[#111827] text-[#FACC15] border-[#111827]'
                      : 'bg-white dark:bg-zinc-950 border-zinc-300 dark:border-zinc-700'
                  }`}
                >
                  {op.label}
                </button>
              ))}
            </div>

            {envio.modalidad_cobro === 'CONTRAENTREGA' && (
              <div className="flex items-center gap-3 pt-1">
                <span className="font-bold text-[#DC2626]">Monto del producto a cobrar (S/):</span>
                <input
                  type="number"
                  step="0.50"
                  required
                  value={envio.monto_producto_cobrar}
                  onChange={(e) => setEnvio({ ...envio, monto_producto_cobrar: e.target.value })}
                  className="w-40 border-2 border-[#DC2626] rounded-lg px-3 py-1.5 font-black tabular-nums bg-transparent"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] px-6 py-2.5 rounded-lg font-black cursor-pointer"
          >
            Registrar Envío en Agencia
          </button>
        </form>
      )}

      {tab === 'devoluciones' && (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
          <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 font-extrabold text-sm flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-[#DC2626]" />
            Gestión de Devoluciones y Reprogramaciones
          </div>
          <table className="w-full text-xs text-left">
            <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
              <tr>
                <th className="p-3">Código</th>
                <th className="p-3">Destinatario</th>
                <th className="p-3">Visitas</th>
                <th className="p-3">Estado Actual</th>
                <th className="p-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
              {devoluciones.map((d) => (
                <tr key={d.id_encomienda}>
                  <td className="p-3 font-mono font-bold tabular-nums">{d.codigo_interno}</td>
                  <td className="p-3">{d.destinatario_nombre} ({d.sede_destino})</td>
                  <td className="p-3 tabular-nums">{d.intentos_visita}/2</td>
                  <td className="p-3 font-bold text-[#DC2626]">{String(d.estado_actual).replaceAll('_', ' ')}</td>
                  <td className="p-3 text-right space-x-1.5">
                    <button
                      onClick={() => handleReprogramar(d.id_encomienda)}
                      className="px-2.5 py-1 rounded bg-[#FACC15] text-[#111827] font-bold cursor-pointer"
                    >
                      Reprogramar Mañana
                    </button>
                    {d.estado_actual !== 'DEVUELTO_ORIGEN' && (
                      <button
                        onClick={() => handleDevolver(d.id_encomienda)}
                        className="px-2.5 py-1 rounded bg-red-50 text-[#DC2626] font-bold cursor-pointer"
                      >
                        Devolver a Origen
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Confirmación Física */}
      {seleccionConfirmar && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleConfirmarFisico}
            className="bg-white dark:bg-[#111827] rounded-2xl max-w-md w-full p-5 space-y-3 text-xs border border-zinc-200 dark:border-zinc-800"
          >
            <h3 className="font-black text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              Confirmar Llegada Física: {seleccionConfirmar.codigo_interno}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold mb-1">Peso (kg)</label>
                <input
                  type="number"
                  step="0.5"
                  value={datosConfirmar.peso_kg}
                  onChange={(e) => setDatosConfirmar({ ...datosConfirmar, peso_kg: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent tabular-nums"
                />
              </div>
              <div>
                <label className="block font-bold mb-1">Tamaño</label>
                <select
                  value={datosConfirmar.tamano_paquete}
                  onChange={(e) => setDatosConfirmar({ ...datosConfirmar, tamano_paquete: e.target.value })}
                  className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900"
                >
                  <option value="SOBRE">Sobre</option>
                  <option value="PEQUENO">Pequeño</option>
                  <option value="MEDIANO">Mediano</option>
                  <option value="GRANDE">Grande</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1">Modalidad de Pago Confirmada</label>
              <select
                value={datosConfirmar.modalidad_cobro}
                onChange={(e) => setDatosConfirmar({ ...datosConfirmar, modalidad_cobro: e.target.value })}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-bold"
              >
                <option value="PAGADO">Flete Pagado (Remitente)</option>
                <option value="DESTINATARIO">Flete en Destino</option>
                <option value="CONTRAENTREGA">Contraentrega (COD)</option>
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSeleccionConfirmar(null)}
                className="px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 font-bold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#FACC15] text-[#111827] font-extrabold cursor-pointer"
              >
                Confirmar e Ingresar
              </button>
            </div>
          </form>
        </div>
      )}

      <EtiquetaTermicaModal pedido={etiquetaPedido} onClose={() => setEtiquetaPedido(null)} />
    </div>
  );
}
