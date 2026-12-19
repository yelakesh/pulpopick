import { Polyline } from 'react-leaflet'
import type { PuntoRastro } from '../types'

// The recorded trail: a continuous line, separate from the stop markers.
export function TrackLine({ points }: { points: PuntoRastro[] }) {
  if (points.length < 2) return null
  return (
    <Polyline
      positions={points.map((p): [number, number] => [p.lat, p.lng])}
      pathOptions={{ color: '#38bdf8', weight: 5, opacity: 0.9 }}
    />
  )
}
