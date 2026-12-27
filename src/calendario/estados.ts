import type { Entrada, Estado } from './calendario'

/** Each state has its own icon, so it never depends on the colour alone. */
export const ESTADOS: Record<Estado, { label: string; icon: string; color: string }> = {
  completa: { label: 'Completada', icon: 'task_alt', color: 'text-primary' },
  incompleta: { label: 'Incompleta', icon: 'pending', color: 'text-error' },
  pendiente: { label: 'Pendiente', icon: 'schedule', color: 'text-on-surface-variant' },
  'no-hecha': { label: 'No hecha', icon: 'event_busy', color: 'text-error' },
}

/** The mark under a day, the worst news first. */
export function dayMark(entries: Entrada[]) {
  for (const estado of ['no-hecha', 'incompleta', 'pendiente', 'completa'] as const) {
    if (entries.some((e) => e.estado === estado)) return ESTADOS[estado]
  }
  return null
}
