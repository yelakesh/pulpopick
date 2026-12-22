import { useRef, useState } from 'react'

const key = (rutaId: string) => `progreso:${rutaId}`
// Stops left without collecting: they also count as passed (they are in the list above), and each one
// points to the incident that explains why.
const skippedKey = (rutaId: string) => `saltadas:${rutaId}`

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

export function clearProgress(rutaId: string) {
  try {
    localStorage.removeItem(key(rutaId))
    localStorage.removeItem(skippedKey(rutaId))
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
    if (added.length > 0) persist([...latest.current, ...added])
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
