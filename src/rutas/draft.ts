import type { Parada, PuntoRastro } from '../types'

// Unsaved changes are kept on this device until they are saved: closing the app, a reload or an
// empty battery must not lose a whole morning of stops.
export interface Draft {
  nombre: string
  paradas: Parada[]
  /** Missing when the trail of an existing route has not been touched. */
  rastro?: PuntoRastro[]
  /** When the route had last been updated (ms) as the changes began; null for a new one. */
  base: number | null
}

/** `rutaId` missing: the route being created. */
const keyOf = (rutaId?: string) => `borrador:${rutaId ?? 'nueva'}`

export function loadDraft(rutaId?: string): Draft | null {
  try {
    const raw = localStorage.getItem(keyOf(rutaId))
    const parsed = raw ? (JSON.parse(raw) as Partial<Draft>) : null
    if (!parsed || !Array.isArray(parsed.paradas)) return null
    return {
      nombre: typeof parsed.nombre === 'string' ? parsed.nombre : '',
      paradas: parsed.paradas,
      ...(Array.isArray(parsed.rastro) && { rastro: parsed.rastro }),
      base: typeof parsed.base === 'number' ? parsed.base : null,
    }
  } catch {
    return null
  }
}

export function saveDraft(draft: Draft, rutaId?: string) {
  try {
    localStorage.setItem(keyOf(rutaId), JSON.stringify(draft))
  } catch {
    // Storage full or blocked: the route is still in memory.
  }
}

export function clearDraft(rutaId?: string) {
  try {
    localStorage.removeItem(keyOf(rutaId))
  } catch {
    // Storage blocked: there was no draft either.
  }
}
