import { Polyline } from 'react-leaflet'
import type { PuntoRastro } from '../types'

// The recorded trail: a continuous line, separate from the stop markers. Sky blue alone gets lost
// on the pale streets of the map, so it runs over a wider dark blue edge.
export function TrackLine({ points }: { points: PuntoRastro[] }) {
  if (points.length < 2) return null
  const positions = points.map((p): [number, number] => [p.lat, p.lng])
  return (
    <>
      <Polyline positions={positions} interactive={false} pathOptions={{ color: '#0b4f9e', weight: 11, opacity: 1 }} />
      <Polyline positions={positions} interactive={false} pathOptions={{ color: '#38bdf8', weight: 5, opacity: 1 }} />
    </>
  )
}
