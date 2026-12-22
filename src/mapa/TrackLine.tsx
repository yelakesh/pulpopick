import { memo, useMemo } from 'react'
import { Polyline } from 'react-leaflet'
import type { PuntoRastro } from '../types'

const NOTHING: [number, number][] = []

// The recorded trail: a continuous line, separate from the stop markers. Sky blue alone gets lost
// on the pale streets of the map, so it runs over a wider dark blue edge.
// `driven`: index of the last point already behind the truck. That part is grey, and goes underneath:
// on a street driven twice, what is left is what must be seen.
// Memoised: a trail can have 10,000 points and the screen is redrawn on every GPS fix.
export const TrackLine = memo(function TrackLine({ points, driven = 0 }: { points: PuntoRastro[]; driven?: number }) {
  const positions = useMemo(() => points.map((p): [number, number] => [p.lat, p.lng]), [points])
  const ahead = useMemo(() => (driven > 0 ? positions.slice(driven) : positions), [positions, driven])
  const behind = useMemo(() => (driven > 0 ? positions.slice(0, driven + 1) : NOTHING), [positions, driven])
  if (points.length < 2) return null
  return (
    <>
      <Polyline positions={behind} interactive={false} pathOptions={{ color: '#5b6b78', weight: 7, opacity: 0.7 }} />
      <Polyline positions={ahead} interactive={false} pathOptions={{ color: '#0b4f9e', weight: 11, opacity: 1 }} />
      <Polyline positions={ahead} interactive={false} pathOptions={{ color: '#38bdf8', weight: 5, opacity: 1 }} />
    </>
  )
})
