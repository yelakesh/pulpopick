import { Marker, Polyline } from 'react-leaflet'
import L from 'leaflet'
import type { Parada } from '../types'

type PinState = 'done' | 'next' | 'pending'

function pinIcon(orden: number, state: PinState): L.DivIcon {
  const size = state === 'next' ? 48 : 34
  return L.divIcon({
    className: '',
    html: `<div class="stop-pin stop-pin--${state}">${state === 'done' ? '✓' : orden}</div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}

interface Props {
  paradas: Parada[]
  doneIds: string[]
  nextId: string | null
}

// Read-only markers: done stops fade, the next stop is big and highlighted.
export function RouteMarkers({ paradas, doneIds, nextId }: Props) {
  const pendingLine = paradas.filter((p) => !doneIds.includes(p.id)).map((p): [number, number] => [p.lat, p.lng])
  return (
    <>
      {pendingLine.length > 1 && <Polyline positions={pendingLine} pathOptions={{ color: '#9ee939', weight: 3, opacity: 0.8, dashArray: '6 10' }} />}
      {paradas.map((p) => {
        const state: PinState = p.id === nextId ? 'next' : doneIds.includes(p.id) ? 'done' : 'pending'
        return (
          <Marker
            key={`${p.id}-${state}`}
            position={[p.lat, p.lng]}
            icon={pinIcon(p.orden, state)}
            interactive={false}
            zIndexOffset={state === 'next' ? 1000 : 0}
          />
        )
      })}
    </>
  )
}
