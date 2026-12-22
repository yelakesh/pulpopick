import { useMemo } from 'react'
import { Marker } from 'react-leaflet'
import { pinIcon } from '../mapa/pinIcon'
import type { Parada } from '../types'

type PinState = 'done' | 'skipped' | 'next' | 'pending'

const SPOKEN: Record<PinState, string> = { done: 'hecha', skipped: 'sin recoger', next: 'siguiente', pending: 'pendiente' }

function RouteMarker({ parada: p, state }: { parada: Parada; state: PinState }) {
  const icon = useMemo(
    () => pinIcon({ orden: p.orden, nombre: p.nombre, size: state === 'next' ? 48 : 36, className: `stop-pin--${state}`, text: state === 'done' ? '✓' : state === 'skipped' ? '!' : undefined, state: SPOKEN[state] }),
    [p.orden, p.nombre, state],
  )
  // Not a control: keyboard={false} keeps it out of the tab order.
  return <Marker position={[p.lat, p.lng]} icon={icon} interactive={false} keyboard={false} zIndexOffset={state === 'next' ? 1000 : 0} />
}

interface Props {
  paradas: Parada[]
  doneIds: string[]
  /** Also in doneIds, but left without collecting. */
  skippedIds: string[]
  nextId: string | null
}

// Read-only markers: done stops fade, the next stop is big and highlighted.
export function RouteMarkers({ paradas, doneIds, skippedIds, nextId }: Props) {
  return (
    <>
      {paradas.map((p) => (
        <RouteMarker key={p.id} parada={p} state={p.id === nextId ? 'next' : skippedIds.includes(p.id) ? 'skipped' : doneIds.includes(p.id) ? 'done' : 'pending'} />
      ))}
    </>
  )
}
