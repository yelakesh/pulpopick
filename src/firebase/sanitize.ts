import type { Jornada, Parada, ParadaJornada, PuntoRastro, Ruta } from '../types'

// The security rules cannot look inside a list, so any allowed account can store a stop that is null or has
// no position. The administrator reads everyone's documents: one bad element must not break their screens.

type Loose = Record<string, unknown>

const isObject = (v: unknown): v is Loose => typeof v === 'object' && v !== null && !Array.isArray(v)
const items = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const isPoint = (v: unknown): v is Loose & PuntoRastro =>
  isObject(v) && typeof v.lat === 'number' && typeof v.lng === 'number' && Math.abs(v.lat) <= 90 && Math.abs(v.lng) <= 180
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined)

function readParadas(value: unknown): Parada[] {
  const ids = new Set<string>()
  const paradas: Parada[] = []
  for (const p of items(value)) {
    // A repeated id would mark two stops as done together.
    if (!isPoint(p) || typeof p.id !== 'string' || ids.has(p.id)) continue
    ids.add(p.id)
    const nombre = text(p.nombre)
    const nota = text(p.nota)
    paradas.push({
      id: p.id,
      orden: typeof p.orden === 'number' ? p.orden : paradas.length + 1,
      lat: p.lat,
      lng: p.lng,
      hecha: p.hecha === true,
      ...(nombre && { nombre }),
      ...(nota && { nota }),
    })
  }
  return paradas
}

export function readRutaData(data: Loose): Omit<Ruta, 'id'> {
  return {
    ...(data as unknown as Omit<Ruta, 'id'>),
    paradas: readParadas(data.paradas),
    ...(data.rastro !== undefined && { rastro: items(data.rastro).filter(isPoint).map(({ lat, lng }) => ({ lat, lng })) }),
  }
}

function readStops(value: unknown): ParadaJornada[] {
  return items(value).flatMap((p) => {
    if (!isObject(p) || typeof p.orden !== 'number') return []
    const nombre = text(p.nombre)
    return [{ orden: p.orden, ...(nombre && { nombre }) }]
  })
}

export function readJornadaData(data: Loose): Omit<Jornada, 'id'> {
  return {
    ...(data as unknown as Omit<Jornada, 'id'>),
    sinRecoger: readStops(data.sinRecoger),
    pendientes: readStops(data.pendientes),
  }
}
