import { useCallback, useEffect, useState } from 'react';
import {
  Package,
  Truck,
  CheckCircle,
  AlertTriangle,
  Wallet,
  Navigation,
  Warehouse,
  LayoutDashboard,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, SectionCard } from '../../components/intranet/IntranetUI';
import MapaFlotaGPS from '../../components/intranet/MapaFlotaGPS';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import api from '../../api/axios';

export default function DashboardPage() {
  const { sedeActiva, setSedeActiva, sedesDisponibles } = useAuth();
  const [ultimaActualizacion, setUltimaActualizacion] = useState(null);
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

  const cargarResumen = useCallback(() => {
    api
      .get('/dashboard/resumen', { params: { sede: sedeActiva } })
      .then(({ data }) => {
        if (data.ok) {
          setStats(data.resumen);
          setUltimaActualizacion(new Date().toISOString());
        }
      })
      .catch(() => {});
  }, [sedeActiva]);

  useEffect(() => {
    cargarResumen();
  }, [cargarResumen]);

  useRealtimeSync(cargarResumen, 10000);

  const cajaNeta = Number(stats.recaudacion_efectivo) + Number(stats.recaudacion_digital);
  const totalEnOperacion = Number(stats.entregados) + Number(stats.en_ruta) + Number(stats.incidencias);
  const tasaEntrega = totalEnOperacion > 0 ? Math.round((Number(stats.entregados) / totalEnOperacion) * 100) : 0;

  const cards = [
    { label: 'Pedidos Hoy', value: stats.ingresados_hoy, icon: Package, accent: 'border-l-[#FACC15]' },
    { label: 'En Almacén', value: stats.en_almacen, icon: Warehouse, accent: 'border-l-zinc-700' },
    { label: 'En Ruta Móvil', value: stats.en_ruta, icon: Truck, accent: 'border-l-[#EAB308]' },
    { label: 'Entregados', value: stats.entregados, icon: CheckCircle, accent: 'border-l-emerald-600' },
    { label: 'Incidencias', value: stats.incidencias, icon: AlertTriangle, accent: 'border-l-[#DC2626]' },
    { label: 'Caja del Día', value: `S/ ${cajaNeta.toFixed(2)}`, icon: Wallet, accent: 'border-l-emerald-700' },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        icon={LayoutDashboard}
        title={
          <>
            Panel Operativo — Sede: <span className="text-[#EAB308]">{sedeActiva}</span>
          </>
        }
        subtitle="Indicadores filtrables por sede, desglose Efectivo vs. Yape/Plin, rendimiento operativo y GPS activo en campo"
        actions={
          <div className="flex flex-wrap items-center gap-3">
            {sedesDisponibles.length > 1 ? (
              <div className="flex items-center gap-1 bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-zinc-800 p-1 rounded-xl">
                {sedesDisponibles.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSedeActiva(s)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold cursor-pointer transition ${
                      sedeActiva === s
                        ? 'bg-[#111827] text-[#FACC15] dark:bg-[#FACC15] dark:text-[#111827]'
                        : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            ) : null}

            <div className="flex items-center gap-3 text-xs bg-white dark:bg-[#111827] border border-[#E2E8F0] dark:border-zinc-800 px-4 py-2.5 rounded-xl shadow-xs">
              <span className="text-zinc-500 font-semibold">Efectivo:</span>
              <strong className="tabular-nums text-emerald-600 text-sm">
                S/ {Number(stats.recaudacion_efectivo).toFixed(2)}
              </strong>
              <span className="text-zinc-300 dark:text-zinc-700">|</span>
              <span className="text-zinc-500 font-semibold">Yape/Plin:</span>
              <strong className="tabular-nums text-zinc-900 dark:text-[#FACC15] text-sm">
                S/ {Number(stats.recaudacion_digital).toFixed(2)}
              </strong>
            </div>
          </div>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className={`bg-white dark:bg-[#111827] p-5 rounded-xl border border-[#E2E8F0] dark:border-zinc-800 border-l-4 ${c.accent} shadow-xs`}
            >
              <div className="flex items-center justify-between text-zinc-400 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider">{c.label}</span>
                <Icon className="w-4 h-4" />
              </div>
              <p className="text-2xl font-black tabular-nums text-zinc-900 dark:text-white">{c.value}</p>
            </div>
          );
        })}
      </div>

      {/* Rendimiento Operativo */}
      <div className="bg-white dark:bg-[#111827] rounded-xl border border-[#E2E8F0] dark:border-zinc-800 p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="space-y-1">
          <p className="text-xs font-extrabold uppercase tracking-wider text-zinc-500">Rendimiento Operativo</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-300">
            Efectividad de entregas sobre envíos despachados a campo en{' '}
            <strong className="text-zinc-900 dark:text-white">{sedeActiva}</strong>
          </p>
        </div>
        <div className="flex items-center gap-6">
          <div className="w-44 h-2.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div className="h-full bg-[#FACC15] rounded-full transition-all" style={{ width: `${tasaEntrega}%` }} />
          </div>
          <span className="text-2xl font-black tabular-nums text-zinc-900 dark:text-[#FACC15]">{tasaEntrega}%</span>
        </div>
      </div>

      <SectionCard
        title="Flota Motorizada Activa en Campo"
        icon={Navigation}
        actions={
          <span className="text-xs text-zinc-500 font-semibold tabular-nums">
            Monitoreo GPS en vivo (actualización cada 15s)
          </span>
        }
      >
        <div className="p-6">
          <MapaFlotaGPS
            flota={stats.flota_activa}
            sedeActiva={sedeActiva}
            ultimaActualizacion={ultimaActualizacion}
          />
        </div>
      </SectionCard>
    </div>
  );
}
