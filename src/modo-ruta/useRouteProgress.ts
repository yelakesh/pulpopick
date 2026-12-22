import { useRef, useState } from 'react'

const key = (rutaId: string) => `progreso:${rutaId}`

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

  return {
    doneIds,
    markDone: (ids: string[]) => {
      const added = ids.filter((id) => !latest.current.includes(id))
      if (added.length > 0) persist([...latest.current, ...added])
    },
    /** Returns the id of the stop that is pending again. */
    undoLast: (): string | null => {
      const last = latest.current[latest.current.length - 1] ?? null
      persist(latest.current.slice(0, -1))
      return last
    },
    reset: () => persist([]),
  }
}
