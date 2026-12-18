import { useState } from 'react'

const key = (rutaId: string) => `progreso:${rutaId}`

function load(rutaId: string): string[] {
  try {
    const raw = localStorage.getItem(key(rutaId))
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

// Progress (ids of done stops, in the order they were marked) lives in this device, not in
// Firestore: it works without network and starting the route again never touches the saved route.
// It survives an accidental reload while driving.
export function useRouteProgress(rutaId: string) {
  const [doneIds, setDoneIds] = useState<string[]>(() => load(rutaId))

  function persist(next: string[]) {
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
    markDone: (id: string) => persist(doneIds.includes(id) ? doneIds : [...doneIds, id]),
    undoLast: () => persist(doneIds.slice(0, -1)),
    reset: () => persist([]),
  }
}
