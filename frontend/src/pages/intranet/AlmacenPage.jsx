import { useEffect, useRef, useState } from 'react';
import {
  PackageCheck,
  ScanBarcode,
  Layers,
  Printer,
  FileSpreadsheet,
  Ban,
  Volume2,
  Box,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import EtiquetaTermicaModal from '../../components/EtiquetaTermicaModal';
import CargaMasivaModal from '../../components/CargaMasivaModal';
import api from '../../api/axios';

function reproducirBeep(exito) {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (exito) {
      osc.frequency.value = 1046;
      osc.type = 'sine';
      gain.gain.value = 0.15;
      osc.start();
      osc.stop(ctx.currentTime + 0.14);
    } else {
      osc.frequency.value = 210;
      osc.type = 'sawtooth';
      gain.gain.value = 0.22;
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    }
  } catch {
    // Ignorar
  }
}

export default function AlmacenPage() {
  const { sedeActiva } = useAuth();
  const scanInputRef = useRef(null);

  const [tab, setTab] = useState('escaner');
  const [encomiendas, setEncomiendas] = useState([]);
  const [convenios, setConvenios] = useState([]);
  const [inventario, setInventario] = useState([]);
  const [valijas, setValijas] = useState([]);
  const [etiquetaPedido, setEtiquetaPedido] = useState(null);
  const [modalMasiva, setModalMasiva] = useState(false);

  const [escaneo, setEscaneo] = useState({
    codigo: '',
    etapa: 'ADMISION_ALMACEN',
    sede_operacion: sedeActiva !== 'TODAS' ? sedeActiva : 'JULIACA',
    observacion: '',
  });
  const [msgEscaneo, setMsgEscaneo] = useState(null);

  const [lote, setLote] = useState({
    id_convenio: '',
    sku: '',
    nombre_producto: '',
    cantidad_apta: 0,
    cantidad_danada: 0,
    bolsas_marca: 0,
  });

  const [valijaForm, setValijaForm] = useState({
    codigo_valija: '',
    guia_remision: '',
    sede_origen: 'JULIACA',
    sede_destino: 'AZANGARO',
    ids_encomiendas: [],
  });
  const [verifCodigo, setVerifCodigo] = useState({});

  const cargarTodo = () => {
    api.get('/encomiendas', { params: { sede: sedeActiva } }).then(({ data }) => data.ok && setEncomiendas(data.encomiendas)).catch(() => {});
    api.get('/comercial/convenios').then(({ data }) => data.ok && setConvenios(data.convenios)).catch(() => {});
    api.get('/encomiendas/inventario').then(({ data }) => data.ok && setInventario(data.productos)).catch(() => {});
    api.get('/encomiendas/valijas').then(({ data }) => data.ok && setValijas(data.valijas)).catch(() => {});
  };

  useEffect(() => {
    cargarTodo();
    if (sedeActiva !== 'TODAS') {
      setEscaneo((p) => ({ ...p, sede_operacion: sedeActiva }));
    }
  }, [sedeActiva]);

  const handleEscanear = async (e) => {
    e.preventDefault();
    if (!escaneo.codigo.trim()) return;
    setMsgEscaneo(null);
    try {
      const { data } = await api.post('/encomiendas/escanear', escaneo);
      reproducirBeep(true);
      setMsgEscaneo({
        ok: true,
        texto: `${data.codigo_interno}: ${data.message} → ${data.nuevo_estado}`,
      });
      setEscaneo((p) => ({ ...p, codigo: '' }));
      scanInputRef.current?.focus();
      cargarTodo();
    } catch (err) {
      reproducirBeep(false);
      setMsgEscaneo({
        ok: false,
        texto: err.response?.data?.message || 'Error al escanear código',
      });
      setEscaneo((p) => ({ ...p, codigo: '' }));
      scanInputRef.current?.focus();
    }
  };

  const handleAgregarLote = async (e) => {
    e.preventDefault();
    try {
      await api.post('/encomiendas/inventario/lote', lote);
      setLote({ id_convenio: lote.id_convenio, sku: '', nombre_producto: '', cantidad_apta: 0, cantidad_danada: 0, bolsas_marca: 0 });
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al agregar lote');
    }
  };

  const toggleValijaItem = (idEnc) => {
    setValijaForm((prev) => {
      const exists = prev.ids_encomiendas.includes(idEnc);
      return {
        ...prev,
        ids_encomiendas: exists
          ? prev.ids_encomiendas.filter((x) => x !== idEnc)
          : [...prev.ids_encomiendas, idEnc],
      };
    });
  };

  const handleCrearValija = async (e) => {
    e.preventDefault();
    try {
      await api.post('/encomiendas/valijas', valijaForm);
      setValijaForm({ codigo_valija: '', guia_remision: '', sede_origen: 'JULIACA', sede_destino: 'AZANGARO', ids_encomiendas: [] });
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al crear valija');
    }
  };

  const handleVerificarValija = async (idValija) => {
    const cod = verifCodigo[idValija];
    if (!cod) return;
    try {
      const { data } = await api.post(`/encomiendas/valijas/${idValija}/verificar`, { codigo: cod });
      reproducirBeep(true);
      alert(data.message);
      setVerifCodigo((p) => ({ ...p, [idValija]: '' }));
      cargarTodo();
    } catch (err) {
      reproducirBeep(false);
      alert(err.response?.data?.message || 'Paquete no pertenece a la valija');
    }
  };

  const handleAnular = async (id) => {
    if (!confirm('¿Anular pedido y liberar stock reservado?')) return;
    await api.put(`/encomiendas/${id}/anular`, { estado: 'ANULADO' }).catch(() => {});
    cargarTodo();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-black flex items-center gap-2">
          <PackageCheck className="w-5 h-5 text-[#EAB308]" />
          Almacén, Inventario por SKU, Valijas y Escáner
        </h2>
        <button
          type="button"
          onClick={() => setModalMasiva(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] text-xs font-extrabold cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4" />
          Carga Masiva Excel / CSV
        </button>
      </div>

      {/* Pestañas */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <button
          onClick={() => setTab('escaner')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'escaner' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          Escáner Continuo y Paquetes ({encomiendas.length})
        </button>
        <button
          onClick={() => setTab('stock')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'stock' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          Stock por Producto / SKU ({inventario.length})
        </button>
        <button
          onClick={() => setTab('valijas')}
          className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer ${
            tab === 'valijas' ? 'bg-[#111827] text-[#FACC15]' : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800'
          }`}
        >
          Valijas / Shippers ({valijas.length})
        </button>
      </div>

      {tab === 'escaner' && (
        <div className="space-y-5">
          <form
            onSubmit={handleEscanear}
            className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-extrabold text-sm flex items-center gap-2">
                <ScanBarcode className="w-4 h-4 text-[#DC2626]" />
                Escáner Continuo (Pistola USB / Bloqueo Antiduplicados y Retroceso)
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] text-zinc-400">
                <Volume2 className="w-3.5 h-3.5" /> Alerta Sonora Activa
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                value={escaneo.etapa}
                onChange={(e) => setEscaneo({ ...escaneo, etapa: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-bold"
              >
                <option value="ADMISION_ALMACEN">1. Admisión Almacén</option>
                <option value="DESPACHO_INTERPROVINCIAL">2. Despacho Interprovincial</option>
                <option value="ARRIBO_SEDE">3. Arribo a Sede Destino</option>
                <option value="SALIDA_RUTA">4. Salida a Ruta Motorizado</option>
                <option value="RETORNO_ALMACEN">5. Retorno a Almacén</option>
              </select>

              <select
                value={escaneo.sede_operacion}
                onChange={(e) => setEscaneo({ ...escaneo, sede_operacion: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-bold"
              >
                <option value="JULIACA">JULIACA</option>
                <option value="AZANGARO">AZÁNGARO</option>
                <option value="LAMPA">LAMPA</option>
              </select>

              <button
                type="submit"
                className="bg-[#DC2626] hover:bg-red-700 text-white font-extrabold py-2 rounded-lg cursor-pointer"
              >
                Registrar Escaneo
              </button>
            </div>

            <input
              ref={scanInputRef}
              autoFocus
              value={escaneo.codigo}
              onChange={(e) => setEscaneo({ ...escaneo, codigo: e.target.value })}
              placeholder="Escanea con pistola USB o digita código + Enter..."
              className="w-full border-2 border-[#FACC15] rounded-xl px-4 py-3 text-base font-mono font-bold bg-transparent focus:outline-none"
            />

            {msgEscaneo && (
              <div
                className={`p-3.5 rounded-xl font-bold text-xs border ${
                  msgEscaneo.ok
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 text-emerald-800 dark:text-emerald-200'
                    : 'bg-red-50 dark:bg-red-950/60 border-red-300 text-[#DC2626] dark:text-red-300'
                }`}
              >
                {msgEscaneo.texto}
              </div>
            )}
          </form>

          <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
                <tr>
                  <th className="p-3">Código</th>
                  <th className="p-3">Destinatario</th>
                  <th className="p-3">Sede</th>
                  <th className="p-3">Flete</th>
                  <th className="p-3">Estado</th>
                  <th className="p-3 text-right">Etiqueta / Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {encomiendas.map((e) => (
                  <tr key={e.id_encomienda}>
                    <td className="p-3 font-mono font-bold tabular-nums">
                      {e.codigo_interno}
                      {e.codigo_externo && <div className="text-[10px] text-zinc-400">{e.codigo_externo}</div>}
                    </td>
                    <td className="p-3 font-medium">
                      {e.destinatario_nombre}
                      <div className="text-[11px] text-zinc-400">{e.convenio_nombre || 'Regular'}</div>
                    </td>
                    <td className="p-3 font-bold">{e.sede_destino}</td>
                    <td className="p-3 tabular-nums">S/ {Number(e.monto_flete).toFixed(2)}</td>
                    <td className="p-3 font-extrabold">{String(e.estado_actual).replaceAll('_', ' ')}</td>
                    <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEtiquetaPedido(e)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> 10×10
                      </button>
                      {!['ENTREGADO', 'ANULADO'].includes(e.estado_actual) && (
                        <button
                          type="button"
                          onClick={() => handleAnular(e.id_encomienda)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-red-50 text-[#DC2626] font-bold cursor-pointer"
                        >
                          <Ban className="w-3.5 h-3.5" /> Anular
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'stock' && (
        <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
          <h3 className="font-extrabold text-sm flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#EAB308]" />
            Ingreso de Lotes por Marca / Convenio (Aptas, Dañadas y Bolsas de Marca)
          </h3>

          <form onSubmit={handleAgregarLote} className="grid grid-cols-1 sm:grid-cols-7 gap-2.5 text-xs">
            <select
              required
              value={lote.id_convenio}
              onChange={(e) => setLote({ ...lote, id_convenio: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-white dark:bg-zinc-900"
            >
              <option value="">Convenio...</option>
              {convenios.map((c) => (
                <option key={c.id_convenio} value={c.id_convenio}>{c.nombre_comercial}</option>
              ))}
            </select>
            <input
              required
              placeholder="SKU"
              value={lote.sku}
              onChange={(e) => setLote({ ...lote, sku: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent font-mono uppercase"
            />
            <input
              required
              placeholder="Producto"
              value={lote.nombre_producto}
              onChange={(e) => setLote({ ...lote, nombre_producto: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent"
            />
            <input
              type="number"
              min={0}
              placeholder="Aptas"
              value={lote.cantidad_apta}
              onChange={(e) => setLote({ ...lote, cantidad_apta: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent tabular-nums"
            />
            <input
              type="number"
              min={0}
              placeholder="Dañadas"
              value={lote.cantidad_danada}
              onChange={(e) => setLote({ ...lote, cantidad_danada: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent tabular-nums"
            />
            <input
              type="number"
              min={0}
              placeholder="Bolsas Marca"
              value={lote.bolsas_marca}
              onChange={(e) => setLote({ ...lote, bolsas_marca: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent tabular-nums"
            />
            <button
              type="submit"
              className="bg-[#111827] dark:bg-[#FACC15] text-white dark:text-[#111827] font-extrabold rounded-lg py-2 cursor-pointer"
            >
              + Ingresar
            </button>
          </form>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
                <tr>
                  <th className="p-2.5">Convenio</th>
                  <th className="p-2.5">SKU</th>
                  <th className="p-2.5">Producto</th>
                  <th className="p-2.5">Disponible</th>
                  <th className="p-2.5">Reservado</th>
                  <th className="p-2.5">Dañado</th>
                  <th className="p-2.5">Bolsas Marca</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {inventario.map((p) => (
                  <tr key={p.id_producto}>
                    <td className="p-2.5 font-bold">{p.nombre_comercial}</td>
                    <td className="p-2.5 font-mono">{p.sku}</td>
                    <td className="p-2.5">{p.nombre_producto}</td>
                    <td className="p-2.5 font-black text-emerald-600 tabular-nums">{p.stock_disponible}</td>
                    <td className="p-2.5 font-bold text-amber-600 tabular-nums">{p.stock_reservado}</td>
                    <td className="p-2.5 font-bold text-red-600 tabular-nums">{p.stock_danado}</td>
                    <td className="p-2.5 tabular-nums">{p.bolsas_marca || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'valijas' && (
        <div className="space-y-5">
          <form
            onSubmit={handleCrearValija}
            className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs"
          >
            <h3 className="font-extrabold text-sm flex items-center gap-2">
              <Box className="w-4 h-4 text-[#DC2626]" />
              Armar Nueva Valija / Shipper Interprovincial
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <input
                required
                placeholder="Código Valija (ej. VAL-JUL-001)"
                value={valijaForm.codigo_valija}
                onChange={(e) => setValijaForm({ ...valijaForm, codigo_valija: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent font-mono uppercase"
              />
              <input
                placeholder="Guía de Remisión (opcional)"
                value={valijaForm.guia_remision}
                onChange={(e) => setValijaForm({ ...valijaForm, guia_remision: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-transparent font-mono"
              />
              <select
                value={valijaForm.sede_destino}
                onChange={(e) => setValijaForm({ ...valijaForm, sede_destino: e.target.value })}
                className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-2 bg-white dark:bg-zinc-900 font-bold"
              >
                <option value="JULIACA">Destino: JULIACA</option>
                <option value="AZANGARO">Destino: AZÁNGARO</option>
                <option value="LAMPA">Destino: LAMPA</option>
              </select>
              <button
                type="submit"
                className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold rounded-lg py-2 cursor-pointer"
              >
                Crear Valija ({valijaForm.ids_encomiendas.length})
              </button>
            </div>

            <div className="max-h-40 overflow-y-auto border border-zinc-200 dark:border-zinc-800 rounded-lg p-2 grid grid-cols-1 sm:grid-cols-3 gap-2">
              {encomiendas
                .filter((e) => !['ENTREGADO', 'ANULADO'].includes(e.estado_actual))
                .slice(0, 30)
                .map((e) => (
                  <label key={e.id_encomienda} className="flex items-center gap-2 p-1.5 rounded hover:bg-zinc-50 dark:hover:bg-zinc-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={valijaForm.ids_encomiendas.includes(e.id_encomienda)}
                      onChange={() => toggleValijaItem(e.id_encomienda)}
                    />
                    <span className="font-mono font-bold">{e.codigo_interno}</span>
                    <span className="text-zinc-400 truncate">({e.sede_destino})</span>
                  </label>
                ))}
            </div>
          </form>

          <div className="space-y-3">
            {valijas.map((v) => (
              <div
                key={v.id_valija}
                className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2.5 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-black text-sm">{v.codigo_valija}</span>
                    <span className="ml-2 text-zinc-400">
                      {v.sede_origen} → {v.sede_destino} {v.guia_remision ? `• Guía: ${v.guia_remision}` : ''}
                    </span>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full font-extrabold ${
                      v.estado === 'VERIFICADA' ? 'bg-emerald-100 text-emerald-800' : 'bg-[#FACC15] text-[#111827]'
                    }`}
                  >
                    {v.estado} ({v.items?.filter((i) => i.verificado).length || 0}/{v.items?.length || 0})
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    placeholder="Escanea código para verificar contenido de la valija..."
                    value={verifCodigo[v.id_valija] || ''}
                    onChange={(e) => setVerifCodigo((p) => ({ ...p, [v.id_valija]: e.target.value }))}
                    className="flex-1 border border-zinc-300 dark:border-zinc-700 rounded-lg px-3 py-1.5 bg-transparent font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => handleVerificarValija(v.id_valija)}
                    className="px-4 py-1.5 rounded-lg bg-[#111827] text-[#FACC15] font-bold cursor-pointer"
                  >
                    Verificar
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {v.items?.map((it) => (
                    <span
                      key={it.id_item}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-mono text-[11px] ${
                        it.verificado
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                      }`}
                    >
                      {it.verificado ? <CheckCircle2 className="w-3 h-3" /> : null}
                      {it.codigo_interno}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <EtiquetaTermicaModal pedido={etiquetaPedido} onClose={() => setEtiquetaPedido(null)} />
      <CargaMasivaModal open={modalMasiva} onClose={() => setModalMasiva(false)} onSuccess={cargarTodo} />
    </div>
  );
}
