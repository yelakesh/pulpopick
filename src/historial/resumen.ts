import { dayKey, weekOf } from '../calendario/calendario'
import type { Jornada } from '../types'
import { recogidas } from './jornada'

/** From the first stop marked to the last; null when there is nothing to measure. */
export function duracion(ms: number): string | null {
  const minutes = Math.round(ms / 60_000)
  if (minutes < 1) return null
  const hours = Math.floor(minutes / 60)
  if (hours === 0) return `${minutes} min`
  return minutes % 60 === 0 ? `${hours} h` : `${hours} h ${minutes % 60} min`
}

const milliseconds = (j: Jornada) => j.terminadaEn.toMillis() - j.iniciadaEn.toMillis()

export interface ResumenRuta {
  /** The latest run. */
  ultima: Jornada
  milisegundos: number
  /** Runs of this route by this driver in the current week. */
  vecesSemana: number
}

export interface Resumen {
  /** The latest routes done, one per driver and route, newest first. */
  rutas: ResumenRuta[]
  semana: { jornadas: number; recogidas: number; milisegundos: number }
}

export function resumen(jornadas: Jornada[], today: string, limit: number): Resumen {
  const week = new Set(weekOf(today))
  const inWeek = (j: Jornada) => week.has(dayKey(j.terminadaEn.toDate()))
  const rutas = new Map<string, ResumenRuta>()
  const semana = { jornadas: 0, recogidas: 0, milisegundos: 0 }
  for (const j of [...jornadas].sort((a, b) => b.terminadaEn.toMillis() - a.terminadaEn.toMillis())) {
    const key = `${j.autorUid}_${j.rutaId}`
    let item = rutas.get(key)
    if (!item) {
      item = { ultima: j, milisegundos: milliseconds(j), vecesSemana: 0 }
      rutas.set(key, item)
    }
    if (inWeek(j)) {
      item.vecesSemana += 1
      semana.jornadas += 1
      semana.recogidas += recogidas(j)
      semana.milisegundos += milliseconds(j)
    }
  }
  return { rutas: [...rutas.values()].slice(0, limit), semana }
}
