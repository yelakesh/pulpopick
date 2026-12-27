import type { Ruta } from '../types'

interface Point {
  x: number
  y: number
}

export interface Sketch {
  /** SVG path of the way, inside a box of width x height. */
  path: string
  stops: Point[]
}

const MAX_POINTS = 160

/** The shape of a route, north up and keeping its proportions; null when there is nothing to draw. */
export function sketchRoute(ruta: Pick<Ruta, 'paradas' | 'rastro'>, width: number, height: number, pad: number): Sketch | null {
  const paradas = [...ruta.paradas].sort((a, b) => a.orden - b.orden)
  const trail = ruta.rastro ?? []
  // Without a recorded trail, the stops joined in order.
  const way = trail.length >= 2 ? trail : paradas
  if (way.length < 2) return null
  // A degree of longitude is shorter than one of latitude away from the equator.
  const squeeze = Math.cos((way[0].lat * Math.PI) / 180)
  const flat = ({ lat, lng }: { lat: number; lng: number }) => ({ x: lng * squeeze, y: -lat })
  const all = [...way, ...paradas].map(flat)
  const xs = all.map((p) => p.x)
  const ys = all.map((p) => p.y)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  const spanX = Math.max(...xs) - left
  const spanY = Math.max(...ys) - top
  if (spanX === 0 && spanY === 0) return null
  const scale = Math.min((width - pad * 2) / (spanX || 1e-9), (height - pad * 2) / (spanY || 1e-9))
  const place = (p: { lat: number; lng: number }) => {
    const { x, y } = flat(p)
    return {
      x: Math.round(((x - left) * scale + (width - spanX * scale) / 2) * 10) / 10,
      y: Math.round(((y - top) * scale + (height - spanY * scale) / 2) * 10) / 10,
    }
  }
  // Thinned out: a card does not need thousands of points.
  const step = Math.ceil(way.length / MAX_POINTS)
  const points = way.filter((_, i) => i % step === 0 || i === way.length - 1).map(place)
  return { path: points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' '), stops: paradas.map(place) }
}
