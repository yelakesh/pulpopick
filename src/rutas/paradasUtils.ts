import type { Parada } from '../types'

// Stop numbers always follow creation order (1, 2, 3…), so they are rebuilt from the array index.
export function renumber(paradas: Parada[]): Parada[] {
  return paradas.map((p, index) => ({ ...p, orden: index + 1 }))
}

export function createParada(lat: number, lng: number, orden: number): Parada {
  return { id: crypto.randomUUID(), orden, lat, lng, hecha: false }
}
