import { useEffect, useState } from 'react';
import { Package, Truck, CheckCircle, AlertTriangle, Wallet, Navigation, Warehouse } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';

export default function DashboardPage() {
  const { sedeActiva } = useAuth();
  const [stats, setStats] = useState({
    ingresados_hoy: 0,
    en_almacen: 0,
    en_ruta: 0,
    entregados: 0,
    incidencias: 0,
    recaudacion_efectivo: 0,
    recaudacion_digital: 0,
    flota_activa: [],
  });

  useEffect(() => {
    api
      .get('/dashboard/resumen', { params: { sede: sedeActiva } })
      .then(({ data }) => {
        if (data.ok) setStats(data.resumen);
      })
      .catch(() => {});
  }, [sedeActiva]);

  const cajaNeta = Number(stats.recaudacion_efectivo) + Number(stats.recaudacion_digital);

  const cards = [
    { label: 'Pedidos Hoy', value: stats.ingresados_hoy, icon: Package, accent: 'border-l-[#FACC15]' },
    { label: 'En Almacén', value: stats.en_almacen, icon: Warehouse, accent: 'border-l-zinc-700' },
    { label: 'En Ruta Móvil', value: stats.en_ruta, icon: Truck, accent: 'border-l-[#EAB308]' },
    { label: 'Entregados', value: stats.entregados, icon: CheckCircle, accent: 'border-l-emerald-600' },
    { label: 'Incidencias', value: stats.incidencias, icon: AlertTriangle, accent: 'border-l-[#DC2626]' },
    { label: 'Caja del Día', value: `S/ ${cajaNeta.toFixed(2)}`, icon: Wallet, accent: 'border-l-emerald-700' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black tracking-tight">
            Panel Operativo — Sede: <span className="text-[#EAB308]">{sedeActiva}</span>
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Indicadores en tiempo real, recaudación y monitoreo GPS de flota motorizada
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs bg-white dark:bg-[#111827] border border-zinc-200 dark:border-zinc-800 px-3.5 py-2 rounded-xl">
          <span className="text-zinc-500">Efectivo:</span>
          <strong className="tabular-nums text-emerald-600">S/ {Number(stats.recaudacion_efectivo).toFixed(2)}</strong>
          <span className="text-zinc-300">|</span>
          <span className="text-zinc-500">Yape/Plin:</span>
          <strong className="tabular-nums text-zinc-900 dark:text-[#FACC15]">S/ {Number(stats.recaudacion_digital).toFixed(2)}</strong>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className={`bg-white dark:bg-[#111827] p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 border-l-4 ${c.accent} shadow-xs`}
            >
              <div className="flex items-center justify-between text-zinc-400 mb-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wide">{c.label}</span>
                <Icon className="w-4 h-4" />
              </div>
              <p className="text-2xl font-black tabular-nums">{c.value}</p>
            </div>
          );
        })}
      </div>

      <div className="bg-white dark:bg-[#111827] rounded-xl border border-zinc-200 dark:border-zinc-800 shadow-xs p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-extrabold flex items-center gap-2 text-sm">
            <Navigation className="w-4 h-4 text-[#DC2626]" />
            Flota Motorizada Activa en Campo
          </h3>
          <span className="text-xs text-zinc-400">Última coordenada GPS registrada</span>
        </div>

        {stats.flota_activa.length === 0 ? (
          <p className="text-sm text-zinc-500 py-8 text-center bg-zinc-50 dark:bg-zinc-900 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800">
            No hay motorizados con ruta activa en este momento.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {stats.flota_activa.map((m) => (
              <div
                key={m.id_motorizado}
                className="border border-zinc-200 dark:border-zinc-800 rounded-xl p-3.5 flex items-center justify-between bg-zinc-50/50 dark:bg-zinc-900/40"
              >
                <div>
                  <p className="font-bold text-sm">{m.nombre_completo}</p>
                  <p className="text-xs text-zinc-500 tabular-nums">
                    Pedidos activos: <strong>{m.pendientes}</strong>
                  </p>
                </div>
                {m.ultima_latitud && m.ultima_longitud ? (
                  <a
                    href={`https://www.google.com/maps?q=${m.ultima_latitud},${m.ultima_longitud}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs bg-[#111827] text-[#FACC15] hover:bg-zinc-800 px-3 py-1.5 rounded-lg font-bold"
                  >
                    Ver GPS
                  </a>
                ) : (
                  <span className="text-[11px] text-zinc-400">Sin GPS</span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
