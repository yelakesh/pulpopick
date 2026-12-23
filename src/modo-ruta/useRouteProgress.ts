import { useRef, useState } from 'react'
import type { Horas } from '../historial/jornada'
import type { Ruta } from '../types'

const key = (rutaId: string) => `progreso:${rutaId}`
// Stops left without collecting: they also count as passed (they are in the list above), and each one
// points to the incident that explains why.
const skippedKey = (rutaId: string) => `saltadas:${rutaId}`

// When the run was last touched (ms), to tell today's from one left half done another day.
const dateKey = (rutaId: string) => `progreso-fecha:${rutaId}`
/** Trail recorded in route mode and not saved yet. */
export const trailKey = (rutaId: string) => `rastro:${rutaId}`

// For the history: when the first and last stops were marked, and the record already saved for this run.
const hoursKey = (rutaId: string) => `horas:${rutaId}`
const jornadaKey = (rutaId: string) => `jornada:${rutaId}`

function readHours(rutaId: string): Horas | null {
  try {
    const parsed = JSON.parse(localStorage.getItem(hoursKey(rutaId)) ?? 'null') as Partial<Horas> | null
    return typeof parsed?.inicio === 'number' && typeof parsed.fin === 'number' ? { inicio: parsed.inicio, fin: parsed.fin } : null
  } catch {
    return null
  }
}

function store(name: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(name)
    else localStorage.setItem(name, value)
  } catch {
    // Storage full or blocked: it still works in memory for this session.
  }
}

const STALE_MS = 12 * 60 * 60 * 1000

export function touchProgress(rutaId: string) {
  try {
    localStorage.setItem(dateKey(rutaId), String(Date.now()))
  } catch {
    // Storage blocked: there is no saved progress to date either.
  }
}

function loadDate(rutaId: string): number | null {
  try {
    return Number(localStorage.getItem(dateKey(rutaId))) || null
  } catch {
    return null
  }
}

function hasStoredTrail(rutaId: string): boolean {
  try {
    return localStorage.getItem(trailKey(rutaId)) !== null
  } catch {
    return false
  }
}

export interface RunState {
  /** Stops passed, including the ones left without collecting. */
  done: number
  skipped: number
  /** Started and not finished. */
  halfDone: boolean
  finished: boolean
  /** The first run recorded a trail that is only on this phone. */
  unsavedTrail: boolean
  /** Last activity (ms), null when unknown. */
  date: number | null
  /** Half done, but so long ago that it is probably another day's. */
  stale: boolean
}

/** What this phone remembers of the last run of a route. */
export function loadRun(ruta: Ruta, now = Date.now()): RunState {
  const doneIds = loadProgress(ruta.id)
  const skippedIds = loadSkipped(ruta.id)
  const passed = ruta.paradas.filter((p) => doneIds.includes(p.id))
  const finished = passed.length > 0 && passed.length === ruta.paradas.length
  const unsavedTrail = (ruta.rastro?.length ?? 0) < 2 && hasStoredTrail(ruta.id)
  const halfDone = !finished && ruta.paradas.length > 0 && (passed.length > 0 || unsavedTrail)
  const date = loadDate(ruta.id)
  return {
    done: passed.length,
    skipped: passed.filter((p) => skippedIds[p.id]).length,
    halfDone,
    finished,
    unsavedTrail,
    date,
    stale: halfDone && (date === null || now - date > STALE_MS),
  }
}

export function loadSkipped(rutaId: string): Record<string, string> {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(skippedKey(rutaId)) ?? '{}')
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

export function loadProgress(rutaId: string): string[] {
  try {
    const raw = localStorage.getItem(key(rutaId))
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

/** Forgets the run, with its unsaved trail: a new one must not be added to the end of the old one. */
export function clearProgress(rutaId: string) {
  try {
    localStorage.removeItem(key(rutaId))
    localStorage.removeItem(skippedKey(rutaId))
    localStorage.removeItem(dateKey(rutaId))
    localStorage.removeItem(trailKey(rutaId))
    localStorage.removeItem(hoursKey(rutaId))
    localStorage.removeItem(jornadaKey(rutaId))
  } catch {
    // Storage blocked: there was no saved progress either.
  }
}

// Progress (ids of done stops, in the order they were marked) lives in this device, not in
// Firestore: it works without network and starting the route again never touches the saved route.
// It survives an accidental reload while driving.
export function useRouteProgress(rutaId: string) {
  const [doneIds, setDoneIds] = useState<string[]>(() => loadProgress(rutaId))
  // Stops can be completed by the GPS between two renders, so changes build on the latest list.
  const latest = useRef(doneIds)
  const [skipped, setSkipped] = useState(() => loadSkipped(rutaId))
  const latestSkipped = useRef(skipped)
  const hours = useRef<Horas | null>(null)
  const jornada = useRef<string | null | undefined>(undefined)

  function setHours(next: Horas | null) {
    hours.current = next
    store(hoursKey(rutaId), next && JSON.stringify(next))
  }

  function setJornadaId(id: string | null) {
    jornada.current = id
    store(jornadaKey(rutaId), id)
  }

  function persist(next: string[]) {
    latest.current = next
    setDoneIds(next)
    try {
      if (next.length === 0) localStorage.removeItem(key(rutaId))
      else localStorage.setItem(key(rutaId), JSON.stringify(next))
    } catch {
      // Storage full or blocked: progress still works in memory for this session.
    }
  }

  function persistSkipped(next: Record<string, string>) {
    latestSkipped.current = next
    setSkipped(next)
    try {
      if (Object.keys(next).length === 0) localStorage.removeItem(skippedKey(rutaId))
      else localStorage.setItem(skippedKey(rutaId), JSON.stringify(next))
    } catch {
      // Storage full or blocked: it still works in memory for this session.
    }
  }

  function markDone(ids: string[]) {
    const added = ids.filter((id) => !latest.current.includes(id))
    if (added.length === 0) return
    const now = Date.now()
    const started = latest.current.length > 0 ? (hours.current ?? readHours(rutaId))?.inicio : undefined
    setHours({ inicio: started ?? now, fin: now })
    persist([...latest.current, ...added])
    touchProgress(rutaId)
  }

  return {
    doneIds,
    /** Incident id by stop id. */
    skipped,
    markDone,
    /** Null when no stop has been marked since the history exists. */
    getHours: (): Horas | null => hours.current ?? readHours(rutaId),
    /** Id of the history record of this run, null while there is none. */
    getJornadaId: (): string | null => {
      if (jornada.current !== undefined) return jornada.current
      try {
        return localStorage.getItem(jornadaKey(rutaId))
      } catch {
        return null
      }
    },
    setJornadaId,
    /** The caller also marks it as done, which moves on to the next stop. */
    markSkipped: (id: string, incidenciaId: string) => persistSkipped({ ...latestSkipped.current, [id]: incidenciaId }),
    /** Returns the stop that is pending again and the incident that explained it, if it had been skipped. */
    undoLast: (): { id: string; incidenciaId?: string } | null => {
      const last = latest.current.at(-1)
      if (!last) return null
      persist(latest.current.slice(0, -1))
      const { [last]: incidenciaId, ...rest } = latestSkipped.current
      if (incidenciaId) persistSkipped(rest)
      return { id: last, incidenciaId }
    },
    reset: () => {
      persist([])
      persistSkipped({})
      setHours(null)
      setJornadaId(null)
    },
  }
}
