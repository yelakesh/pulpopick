import type { Parada, PuntoRastro } from '../types'

// A route being created is kept on this device until it is saved: closing the app, a reload or an
// empty battery must not lose a whole morning of stops.
export interface Draft {
  nombre: string
  paradas: Parada[]
  rastro: PuntoRastro[]
}

const KEY = 'borrador:nueva'

export function loadDraft(): Draft | null {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed = raw ? (JSON.parse(raw) as Partial<Draft>) : null
    if (!parsed || !Array.isArray(parsed.paradas) || !Array.isArray(parsed.rastro)) return null
    return { nombre: typeof parsed.nombre === 'string' ? parsed.nombre : '', paradas: parsed.paradas, rastro: parsed.rastro }
  } catch {
    return null
  }
}

export function saveDraft(draft: Draft) {
  try {
    localStorage.setItem(KEY, JSON.stringify(draft))
  } catch {
    // Storage full or blocked: the route is still in memory.
  }
}

export function clearDraft() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Storage blocked: there was no draft either.
  }
}
