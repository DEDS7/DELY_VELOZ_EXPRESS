import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Wallet, Calculator, CloudRain, Receipt, Check, X, ExternalLink } from 'lucide-react';
import { PageHeader, TabBar, SectionCard, inputCls, labelCls } from '../../components/intranet/IntranetUI';
import api from '../../api/axios';

export default function FinanzasPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const tab = ['caja', 'gastos', 'liquidacion', 'clima'].includes(tabParam) ? tabParam : 'caja';
  const setTab = (t) => setSearchParams({ tab: t });
  const [totales, setTotales] = useState({ efectivo: 0, digital: 0, egresos: 0 });
  const [movimientos, setMovimientos] = useState([]);
  const [motorizados, setMotorizados] = useState([]);
  const [gastos, setGastos] = useState([]);
  const [bonosClima, setBonosClima] = useState([]);

  const [idMotorizado, setIdMotorizado] = useState('');
  const [bonoClima, setBonoClima] = useState(0);
  const [resultadoLiq, setResultadoLiq] = useState(null);

  const [nuevoMov, setNuevoMov] = useState({
    tipo_movimiento: 'INGRESO_FLETE',
    metodo_pago: 'EFECTIVO',
    monto: '',
    codigo_operacion_digital: '',
  });

  const cargarTodo = () => {
    api
      .get('/finanzas/caja')
      .then(({ data }) => {
        if (data.ok) {
          setTotales(data.totales);
          setMovimientos(data.movimientos);
        }
      })
      .catch(() => {});
    api
      .get('/usuarios')
      .then(({ data }) => {
        if (data.ok) setMotorizados(data.usuarios.filter((u) => u.rol === 'MOTORIZADO'));
      })
      .catch(() => {});
    api.get('/finanzas/gastos').then(({ data }) => data.ok && setGastos(data.gastos)).catch(() => {});
    api.get('/finanzas/bonos-clima').then(({ data }) => data.ok && setBonosClima(data.bonos)).catch(() => {});
  };

  useEffect(() => {
    cargarTodo();
  }, []);

  const handleLiquidar = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/finanzas/liquidar-motorizado', {
        id_motorizado: Number(idMotorizado),
        bono_clima: Number(bonoClima),
      });
      if (data.ok) setResultadoLiq(data.liquidacion);
    } catch (err) {
      alert(err.response?.data?.message || 'Error al calcular liquidación');
    }
  };

  const handleRegistrarMov = async (e) => {
    e.preventDefault();
    try {
      await api.post('/finanzas/caja', nuevoMov);
      setNuevoMov({ tipo_movimiento: 'INGRESO_FLETE', metodo_pago: 'EFECTIVO', monto: '', codigo_operacion_digital: '' });
      cargarTodo();
    } catch (err) {
      alert(err.response?.data?.message || 'Error al registrar movimiento');
    }
  };

  const handleEstadoGasto = async (id, estado_aprobacion) => {
    await api.patch(`/finanzas/gastos/${id}`, { estado_aprobacion }).catch(() => {});
    cargarTodo();
  };

  const toggleBonoSede = async (b) => {
    await api
      .put(`/finanzas/bonos-clima/${b.sede}`, {
        activo: b.activo ? 0 : 1,
        monto_bono: b.monto_bono,
      })
      .catch(() => {});
    cargarTodo();
  };

  const apiRoot = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/api$/, '');
  const gastosPendientes = gastos.filter((g) => g.estado_aprobacion === 'PENDIENTE').length;

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Wallet}
        title="Caja, Arqueo, Gastos y Liquidaciones"
        subtitle="Control de efectivo vs. Yape/Plin, aprobación de gastos con comprobante, liquidación de flota y bono clima por sede"
      />

      {/* Arqueo Diario */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 border-l-4 border-l-emerald-600 shadow-xs">
          <p className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Efectivo Hoy</p>
          <p className="text-2xl sm:text-3xl font-black text-emerald-600 tabular-nums mt-1.5">
            S/ {Number(totales.efectivo).toFixed(2)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 border-l-4 border-l-[#FACC15] shadow-xs">
          <p className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Yape / Plin / Transf. Hoy</p>
          <p className="text-2xl sm:text-3xl font-black text-zinc-900 dark:text-[#FACC15] tabular-nums mt-1.5">
            S/ {Number(totales.digital).toFixed(2)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 border-l-4 border-l-[#DC2626] shadow-xs">
          <p className="text-xs text-zinc-500 font-bold uppercase tracking-wider">Egresos Hoy</p>
          <p className="text-2xl sm:text-3xl font-black text-[#DC2626] tabular-nums mt-1.5">
            S/ {Number(totales.egresos).toFixed(2)}
          </p>
        </div>
      </div>

      <TabBar
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'caja', label: 'Caja y Movimientos', count: movimientos.length },
          { id: 'gastos', label: 'Gastos de Flota', count: gastosPendientes },
          { id: 'liquidacion', label: 'Liquidación y Puntos' },
          { id: 'clima', label: 'Bono Clima por Sede', count: bonosClima.length },
        ]}
      />

      {tab === 'caja' && (
        <div className="space-y-6">
          <SectionCard title="Registrar Movimiento en Caja">
            <form onSubmit={handleRegistrarMov} className="p-6 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                <div>
                  <label className={labelCls}>Tipo de Movimiento</label>
                  <select
                    value={nuevoMov.tipo_movimiento}
                    onChange={(e) => setNuevoMov({ ...nuevoMov, tipo_movimiento: e.target.value })}
                    className={inputCls}
                  >
                    <option value="INGRESO_FLETE">INGRESO FLETE</option>
                    <option value="INGRESO_CONTRAENTREGA">INGRESO CONTRAENTREGA</option>
                    <option value="EGRESO_OPERATIVO">EGRESO OPERATIVO</option>
                    <option value="EGRESO_LIQUIDACION_CONVENIO">EGRESO LIQUIDACIÓN CONVENIO</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Método de Pago</label>
                  <select
                    value={nuevoMov.metodo_pago}
                    onChange={(e) => setNuevoMov({ ...nuevoMov, metodo_pago: e.target.value })}
                    className={inputCls}
                  >
                    <option value="EFECTIVO">EFECTIVO</option>
                    <option value="YAPE">YAPE</option>
                    <option value="PLIN">PLIN</option>
                    <option value="TRANSFERENCIA">TRANSFERENCIA</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Monto (S/) *</label>
                  <input
                    type="number"
                    step="0.10"
                    required
                    placeholder="0.00"
                    value={nuevoMov.monto}
                    onChange={(e) => setNuevoMov({ ...nuevoMov, monto: e.target.value })}
                    className={`${inputCls} tabular-nums`}
                  />
                </div>
                <div>
                  <label className={labelCls}>Cód. Op. Yape / Plin</label>
                  <input
                    placeholder="Opcional"
                    value={nuevoMov.codigo_operacion_digital}
                    onChange={(e) => setNuevoMov({ ...nuevoMov, codigo_operacion_digital: e.target.value })}
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <button
                  type="submit"
                  className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold rounded-lg py-2.5 px-4 text-sm cursor-pointer transition"
                >
                  Registrar
                </button>
              </div>
            </form>
          </SectionCard>

          <SectionCard title={`Movimientos de Caja Hoy (${movimientos.length})`}>
            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-sm text-left">
                <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                  <tr>
                    <th className="px-5 py-3.5">Tipo</th>
                    <th className="px-5 py-3.5">Método</th>
                    <th className="px-5 py-3.5">Monto</th>
                    <th className="px-5 py-3.5">Usuario</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {movimientos.map((m) => (
                    <tr key={m.id_movimiento} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                      <td className="px-5 py-3.5 font-semibold">{m.tipo_movimiento}</td>
                      <td className="px-5 py-3.5">{m.metodo_pago}</td>
                      <td className="px-5 py-3.5 font-black tabular-nums">S/ {Number(m.monto).toFixed(2)}</td>
                      <td className="px-5 py-3.5">{m.usuario_nombre}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        </div>
      )}

      {tab === 'gastos' && (
        <SectionCard title={`Aprobación de Gastos de Flota con Comprobante (${gastos.length})`} icon={Receipt}>
          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm text-left">
              <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-[11px] text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Motorizado</th>
                  <th className="px-5 py-3.5">Concepto / Comprobante</th>
                  <th className="px-5 py-3.5">Monto</th>
                  <th className="px-5 py-3.5">Foto</th>
                  <th className="px-5 py-3.5">Estado</th>
                  <th className="px-5 py-3.5 text-right">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
                {gastos.map((g) => (
                  <tr key={g.id_gasto} className="hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40">
                    <td className="px-5 py-3.5 font-bold">{g.motorizado_nombre}</td>
                    <td className="px-5 py-3.5">
                      {g.concepto} — <span className="font-mono">{g.numero_comprobante}</span>
                    </td>
                    <td className="px-5 py-3.5 font-black tabular-nums">S/ {Number(g.monto).toFixed(2)}</td>
                    <td className="px-5 py-3.5">
                      <a
                        href={`${apiRoot}${g.foto_comprobante_url}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-blue-600 dark:text-[#FACC15] font-bold hover:underline"
                      >
                        Ver Foto <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </td>
                    <td className="px-5 py-3.5 font-extrabold">{g.estado_aprobacion}</td>
                    <td className="px-5 py-3.5 text-right space-x-2 whitespace-nowrap">
                      <button
                        onClick={() => handleEstadoGasto(g.id_gasto, 'APROBADO')}
                        className="p-2 rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200 cursor-pointer transition"
                        title="Aprobar"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleEstadoGasto(g.id_gasto, 'RECHAZADO')}
                        className="p-2 rounded-lg bg-red-100 text-red-700 hover:bg-red-200 cursor-pointer transition"
                        title="Rechazar"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {tab === 'liquidacion' && (
        <SectionCard title="Liquidación Diaria (Sueldo Fijo vs. 70/30 + Puntos)" icon={Calculator}>
          <form onSubmit={handleLiquidar} className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className={labelCls}>Motorizado *</label>
                <select
                  required
                  value={idMotorizado}
                  onChange={(e) => setIdMotorizado(e.target.value)}
                  className={inputCls}
                >
                  <option value="">Selecciona motorizado...</option>
                  {motorizados.map((m) => (
                    <option key={m.id_usuario} value={m.id_usuario}>
                      {m.nombre_completo} ({m.modalidad_flota})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Bono Clima (S/)</label>
                <input
                  type="number"
                  step="0.50"
                  value={bonoClima}
                  onChange={(e) => setBonoClima(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <button
                type="submit"
                className="bg-[#111827] dark:bg-[#FACC15] text-white dark:text-[#111827] px-6 py-2.5 rounded-lg text-sm font-extrabold cursor-pointer transition"
              >
                Calcular Liquidación
              </button>
            </div>

            {resultadoLiq ? (
              <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 space-y-2 text-sm tabular-nums">
                <p className="font-black text-base">
                  {resultadoLiq.motorizado}{' '}
                  <span className="text-xs font-bold text-zinc-500">({resultadoLiq.modalidad_flota})</span>
                </p>
                <p>
                  Entregas: <strong>{resultadoLiq.cantidad_entregas}</strong> · Fletes:{' '}
                  <strong>S/ {resultadoLiq.total_fletes.toFixed(2)}</strong> · Puntos:{' '}
                  <strong>{resultadoLiq.puntos_dia} pts</strong>
                </p>
                {resultadoLiq.comision_extra > 0 ? (
                  <p className="text-amber-600 font-bold">
                    Comisión Extra Fuera de Horario: +S/ {resultadoLiq.comision_extra.toFixed(2)}
                  </p>
                ) : null}
                <p className="pt-2 border-t border-zinc-200 dark:border-zinc-800">
                  Pago Motorizado:{' '}
                  <strong className="text-emerald-600 text-base">S/ {resultadoLiq.pago_motorizado.toFixed(2)}</strong> ·
                  Ingreso Agencia: <strong>S/ {resultadoLiq.ingreso_empresa.toFixed(2)}</strong>
                </p>
              </div>
            ) : null}
          </form>
        </SectionCard>
      )}

      {tab === 'clima' && (
        <SectionCard title="Bono Clima Activable por Sede (Lluvia / Helada)" icon={CloudRain}>
          <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {bonosClima.map((b) => (
              <div
                key={b.sede}
                className={`p-5 rounded-xl border flex items-center justify-between gap-4 ${
                  b.activo
                    ? 'border-[#FACC15] bg-amber-50/70 dark:bg-amber-950/30'
                    : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/30'
                }`}
              >
                <div>
                  <div className="font-black text-base">{b.sede}</div>
                  <div className="text-xs text-zinc-500 tabular-nums mt-0.5">
                    Bono: S/ {Number(b.monto_bono).toFixed(2)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleBonoSede(b)}
                  className={`px-4 py-2 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                    b.activo
                      ? 'bg-emerald-600 text-white'
                      : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                  }`}
                >
                  {b.activo ? 'ACTIVO' : 'INACTIVO'}
                </button>
              </div>
            ))}
          </div>
        </SectionCard>
      )}
    </div>
  );
}
