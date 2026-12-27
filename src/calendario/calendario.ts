import type { Jornada, Planificada } from '../types'

const pad = (n: number) => String(n).padStart(2, '0')

/** The day by the phone's clock, as "2026-12-28". Never toISOString(): it gives the day in UTC. */
export const dayKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`

export function fromDayKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** The days of a month in weeks starting on Monday; null fills the gap before the first one. */
export function monthGrid(year: number, month: number): (string | null)[] {
  const first = new Date(year, month, 1)
  const gap = (first.getDay() + 6) % 7
  const days = new Date(year, month + 1, 0).getDate()
  return [...Array<null>(gap).fill(null), ...Array.from({ length: days }, (_, i) => dayKey(new Date(year, month, i + 1)))]
}

export type Estado = 'completa' | 'incompleta' | 'pendiente' | 'no-hecha'

/** A route of one driver on one day: planned, done, or both. */
export interface Entrada {
  key: string
  autorUid: string
  rutaId: string
  rutaNombre: string
  fecha: string
  plan?: Planificada
  /** The run that counts that day: a completed one over an incomplete one. */
  jornada?: Jornada
  estado: Estado
}

/** Everything on the calendar by day. A route done without planning it shows up too. */
export function entradasPorDia(planes: Planificada[], jornadas: Jornada[], today: string): Map<string, Entrada[]> {
  const entries = new Map<string, Entrada>()
  const entry = (autorUid: string, rutaId: string, rutaNombre: string, fecha: string) => {
    const key = `${autorUid}_${fecha}_${rutaId}`
    let found = entries.get(key)
    if (!found) {
      found = { key, autorUid, rutaId, rutaNombre, fecha, estado: fecha < today ? 'no-hecha' : 'pendiente' }
      entries.set(key, found)
    }
    return found
  }
  for (const plan of planes) entry(plan.autorUid, plan.rutaId, plan.rutaNombre, plan.fecha).plan = plan
  for (const jornada of jornadas) {
    const found = entry(jornada.autorUid, jornada.rutaId, jornada.rutaNombre, dayKey(jornada.terminadaEn.toDate()))
    if (found.estado === 'completa') continue
    found.jornada = jornada
    found.estado = jornada.pendientes.length === 0 ? 'completa' : 'incompleta'
  }
  const days = new Map<string, Entrada[]>()
  for (const item of [...entries.values()].sort((a, b) => a.rutaNombre.localeCompare(b.rutaNombre, 'es', { numeric: true }))) {
    days.set(item.fecha, [...(days.get(item.fecha) ?? []), item])
  }
  return days
}

export function addDays(key: string, days: number): string {
  const date = fromDayKey(key)
  // By calendar day, not by 24 hours: a clock change must not skip or repeat one.
  date.setDate(date.getDate() + days)
  return dayKey(date)
}

/** The Monday to Sunday week that contains the day. */
export function weekOf(key: string): string[] {
  const monday = addDays(key, -((fromDayKey(key).getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}
