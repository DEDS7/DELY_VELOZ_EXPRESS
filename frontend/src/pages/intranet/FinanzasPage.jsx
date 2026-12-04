import { useEffect, useState } from 'react';
import { Wallet, Calculator, CloudRain, Receipt, Check, X, ExternalLink } from 'lucide-react';
import api from '../../api/axios';

export default function FinanzasPage() {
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
    api.get('/finanzas/caja').then(({ data }) => {
      if (data.ok) {
        setTotales(data.totales);
        setMovimientos(data.movimientos);
      }
    }).catch(() => {});
    api.get('/usuarios').then(({ data }) => {
      if (data.ok) setMotorizados(data.usuarios.filter((u) => u.rol === 'MOTORIZADO'));
    }).catch(() => {});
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
    await api.put(`/finanzas/bonos-clima/${b.sede}`, {
      activo: b.activo ? 0 : 1,
      monto_bono: b.monto_bono,
    }).catch(() => {});
    cargarTodo();
  };

  const apiRoot = (import.meta.env.VITE_API_URL || 'http://localhost:4000/api').replace(/\/api$/, '');

  return (
    <div className="space-y-6">
      <h2 className="text-xl font-black flex items-center gap-2">
        <Wallet className="w-5 h-5 text-[#EAB308]" />
        Caja, Arqueo, Gastos de Flota y Liquidaciones
      </h2>

      {/* Arqueo Diario */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 border-l-4 border-l-emerald-600">
          <p className="text-xs text-zinc-500 font-bold">Efectivo Hoy</p>
          <p className="text-2xl font-black text-emerald-600 tabular-nums mt-1">
            S/ {Number(totales.efectivo).toFixed(2)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 border-l-4 border-l-[#FACC15]">
          <p className="text-xs text-zinc-500 font-bold">Yape / Plin / Transf. Hoy</p>
          <p className="text-2xl font-black text-zinc-900 dark:text-[#FACC15] tabular-nums mt-1">
            S/ {Number(totales.digital).toFixed(2)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#111827] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 border-l-4 border-l-[#DC2626]">
          <p className="text-xs text-zinc-500 font-bold">Egresos Hoy</p>
          <p className="text-2xl font-black text-[#DC2626] tabular-nums mt-1">
            S/ {Number(totales.egresos).toFixed(2)}
          </p>
        </div>
      </div>

      {/* Bonos Clima por Sede */}
      <div className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3">
        <h3 className="font-extrabold text-sm flex items-center gap-2">
          <CloudRain className="w-4 h-4 text-[#EAB308]" />
          Bono Clima Activable por Sede (Lluvia / Helada)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {bonosClima.map((b) => (
            <div
              key={b.sede}
              className={`p-3.5 rounded-xl border flex items-center justify-between text-xs ${
                b.activo
                  ? 'border-[#FACC15] bg-amber-50/70 dark:bg-amber-950/30'
                  : 'border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <div>
                <div className="font-black text-sm">{b.sede}</div>
                <div className="text-zinc-500 tabular-nums">Bono: S/ {Number(b.monto_bono).toFixed(2)}</div>
              </div>
              <button
                type="button"
                onClick={() => toggleBonoSede(b)}
                className={`px-3 py-1.5 rounded-lg font-extrabold cursor-pointer ${
                  b.activo ? 'bg-emerald-600 text-white' : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {b.activo ? 'ACTIVO' : 'INACTIVO'}
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Liquidación Motorizado + Movimiento Manual */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form
          onSubmit={handleLiquidar}
          className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs"
        >
          <h3 className="font-extrabold text-sm flex items-center gap-2">
            <Calculator className="w-4 h-4 text-[#DC2626]" />
            Liquidación Diaria (Sueldo Fijo vs. 70/30 + Puntos)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className="block font-bold mb-1">Motorizado</label>
              <select
                required
                value={idMotorizado}
                onChange={(e) => setIdMotorizado(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-white dark:bg-zinc-900"
              >
                <option value="">Selecciona...</option>
                {motorizados.map((m) => (
                  <option key={m.id_usuario} value={m.id_usuario}>
                    {m.nombre_completo} ({m.modalidad_flota})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold mb-1">Bono Clima (S/)</label>
              <input
                type="number"
                step="0.50"
                value={bonoClima}
                onChange={(e) => setBonoClima(e.target.value)}
                className="w-full border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="bg-[#111827] dark:bg-[#FACC15] text-white dark:text-[#111827] px-4 py-2.5 rounded-lg font-extrabold cursor-pointer"
            >
              Calcular
            </button>
          </div>

          {resultadoLiq && (
            <div className="bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg p-3.5 space-y-1 tabular-nums">
              <p>
                <strong>{resultadoLiq.motorizado}</strong> ({resultadoLiq.modalidad_flota})
              </p>
              <p>
                Entregas: <strong>{resultadoLiq.cantidad_entregas}</strong> • Fletes:{' '}
                <strong>S/ {resultadoLiq.total_fletes.toFixed(2)}</strong> • Puntos:{' '}
                <strong>{resultadoLiq.puntos_dia} pts</strong>
              </p>
              {resultadoLiq.comision_extra > 0 && (
                <p className="text-amber-600 font-bold">
                  Comisión Extra Fuera de Horario: +S/ {resultadoLiq.comision_extra.toFixed(2)}
                </p>
              )}
              <p>
                Pago Motorizado: <strong className="text-emerald-600">S/ {resultadoLiq.pago_motorizado.toFixed(2)}</strong> •{' '}
                Ingreso Agencia: <strong>S/ {resultadoLiq.ingreso_empresa.toFixed(2)}</strong>
              </p>
            </div>
          )}
        </form>

        <form
          onSubmit={handleRegistrarMov}
          className="bg-white dark:bg-[#111827] p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-3 text-xs"
        >
          <h3 className="font-extrabold text-sm">Registrar Movimiento en Caja</h3>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={nuevoMov.tipo_movimiento}
              onChange={(e) => setNuevoMov({ ...nuevoMov, tipo_movimiento: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-white dark:bg-zinc-900"
            >
              <option value="INGRESO_FLETE">INGRESO FLETE</option>
              <option value="INGRESO_CONTRAENTREGA">INGRESO CONTRAENTREGA</option>
              <option value="EGRESO_OPERATIVO">EGRESO OPERATIVO</option>
              <option value="EGRESO_LIQUIDACION_CONVENIO">EGRESO LIQUIDACIÓN CONVENIO</option>
            </select>
            <select
              value={nuevoMov.metodo_pago}
              onChange={(e) => setNuevoMov({ ...nuevoMov, metodo_pago: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-white dark:bg-zinc-900"
            >
              <option value="EFECTIVO">EFECTIVO</option>
              <option value="YAPE">YAPE</option>
              <option value="PLIN">PLIN</option>
              <option value="TRANSFERENCIA">TRANSFERENCIA</option>
            </select>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <input
              type="number"
              step="0.10"
              required
              placeholder="Monto S/"
              value={nuevoMov.monto}
              onChange={(e) => setNuevoMov({ ...nuevoMov, monto: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent tabular-nums"
            />
            <input
              placeholder="Cód. Op. Yape/Plin"
              value={nuevoMov.codigo_operacion_digital}
              onChange={(e) => setNuevoMov({ ...nuevoMov, codigo_operacion_digital: e.target.value })}
              className="border border-zinc-300 dark:border-zinc-700 rounded-lg px-2.5 py-2 bg-transparent font-mono"
            />
            <button
              type="submit"
              className="bg-[#FACC15] hover:bg-[#EAB308] text-[#111827] font-extrabold rounded-lg cursor-pointer"
            >
              Registrar
            </button>
          </div>
        </form>
      </div>

      {/* Aprobación de Gastos de Flota */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 font-extrabold text-sm flex items-center gap-2">
          <Receipt className="w-4 h-4 text-[#DC2626]" />
          Aprobación de Gastos de Flota con Comprobante ({gastos.length})
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
            <tr>
              <th className="p-3">Motorizado</th>
              <th className="p-3">Concepto / Comprobante</th>
              <th className="p-3">Monto</th>
              <th className="p-3">Foto</th>
              <th className="p-3">Estado</th>
              <th className="p-3 text-right">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {gastos.map((g) => (
              <tr key={g.id_gasto}>
                <td className="p-3 font-bold">{g.motorizado_nombre}</td>
                <td className="p-3">
                  {g.concepto} — <span className="font-mono">{g.numero_comprobante}</span>
                </td>
                <td className="p-3 font-black tabular-nums">S/ {Number(g.monto).toFixed(2)}</td>
                <td className="p-3">
                  <a
                    href={`${apiRoot}${g.foto_comprobante_url}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-blue-600 dark:text-[#FACC15] font-bold hover:underline"
                  >
                    Ver Foto <ExternalLink className="w-3 h-3" />
                  </a>
                </td>
                <td className="p-3 font-extrabold">{g.estado_aprobacion}</td>
                <td className="p-3 text-right space-x-1">
                  <button
                    onClick={() => handleEstadoGasto(g.id_gasto, 'APROBADO')}
                    className="p-1.5 rounded bg-emerald-100 text-emerald-700 cursor-pointer"
                    title="Aprobar"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleEstadoGasto(g.id_gasto, 'RECHAZADO')}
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

      {/* Movimientos de Caja */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 font-extrabold text-sm">
          Movimientos de Caja Hoy ({movimientos.length})
        </div>
        <table className="w-full text-xs text-left">
          <thead className="bg-zinc-50 dark:bg-zinc-900 uppercase text-zinc-500">
            <tr>
              <th className="p-3">Tipo</th>
              <th className="p-3">Método</th>
              <th className="p-3">Monto</th>
              <th className="p-3">Usuario</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800">
            {movimientos.map((m) => (
              <tr key={m.id_movimiento}>
                <td className="p-3 font-semibold">{m.tipo_movimiento}</td>
                <td className="p-3">{m.metodo_pago}</td>
                <td className="p-3 font-black tabular-nums">S/ {Number(m.monto).toFixed(2)}</td>
                <td className="p-3">{m.usuario_nombre}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
