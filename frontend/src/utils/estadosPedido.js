export const ESTADO_META = {
  REGISTRADO: {
    label: 'Pedido creado',
    orden: 1,
    cls: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
  },
  EN_ALMACEN_ORIGEN: {
    label: 'Admitido en Hub / Origen',
    orden: 2,
    cls: 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200',
  },
  EN_TRANSITO_SEDE: {
    label: 'Despachado a destino',
    orden: 3,
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  EN_ALMACEN_DESTINO: {
    label: 'Arribado a agencia destino',
    orden: 4,
    cls: 'bg-amber-100 text-amber-900 dark:bg-amber-950/60 dark:text-amber-200',
  },
  ASIGNADO_RUTA: {
    label: 'Agendado',
    orden: 5,
    cls: 'bg-[#FACC15]/30 text-[#111827] dark:text-[#FACC15]',
  },
  EN_CAMINO: {
    label: 'En ruta de reparto',
    orden: 6,
    cls: 'bg-[#FACC15] text-[#111827]',
  },
  INCIDENCIA_REPROGRAMADO: {
    label: 'Incidencia / Visitado (NC)',
    orden: 6,
    cls: 'bg-red-100 text-[#DC2626] dark:bg-red-950/60 dark:text-red-300',
  },
  ENTREGADO: {
    label: 'Entregado',
    orden: 7,
    cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  DEVUELTO_ORIGEN: {
    label: 'Devuelto a origen / Anulado',
    orden: 8,
    cls: 'bg-[#DC2626] text-white',
  },
  ANULADO: {
    label: 'Devuelto a origen / Anulado',
    orden: 9,
    cls: 'bg-[#DC2626] text-white',
  },
};

export function getEstadoMeta(estado) {
  return (
    ESTADO_META[estado] || {
      label: String(estado || '').replaceAll('_', ' '),
      orden: 0,
      cls: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
    }
  );
}
