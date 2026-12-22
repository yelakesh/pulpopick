import type { Parada } from '../types'

// Stop numbers always follow creation order (1, 2, 3…), so they are rebuilt from the array index.
export function renumber(paradas: Parada[]): Parada[] {
  return paradas.map((p, index) => ({ ...p, orden: index + 1 }))
}

export function createParada(lat: number, lng: number, orden: number): Parada {
  return { id: crypto.randomUUID(), orden, lat, lng, hecha: false }
}

export const MAX_STOP_NAME_LENGTH = 60
export const MAX_STOP_NOTE_LENGTH = 200

// While typing, names and notes are kept as written (a trailing space is part of the next word). Before saving,
// they are trimmed and empty ones dropped: Firestore rejects `undefined` values, so the key must not exist.
export function cleanParadas(paradas: Parada[]): Parada[] {
  return paradas.map((p) => {
    const { nombre, nota, ...rest } = p
    const name = nombre?.trim()
    const note = nota?.trim()
    return { ...rest, ...(name && { nombre: name }), ...(note && { nota: note }) }
  })
}
