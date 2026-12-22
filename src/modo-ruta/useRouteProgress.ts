import { useRef, useState } from 'react'
import type { Ruta } from '../types'

const key = (rutaId: string) => `progreso:${rutaId}`
// Stops left without collecting: they also count as passed (they are in the list above), and each one
// points to the incident that explains why.
const skippedKey = (rutaId: string) => `saltadas:${rutaId}`

// When the run was last touched (ms), to tell today's from one left half done another day.
const dateKey = (rutaId: string) => `progreso-fecha:${rutaId}`
/** Trail recorded in route mode and not saved yet. */
export const trailKey = (rutaId: string) => `rastro:${rutaId}`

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
    persist([...latest.current, ...added])
    touchProgress(rutaId)
  }

  return {
    doneIds,
    /** Incident id by stop id. */
    skipped,
    markDone,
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
    },
  }
}
