import { useEffect, useMemo, useState } from 'react'
import { Marker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import { prefersReducedMotion } from '../components/motion'
import type { Parada } from '../types'
import { pinIcon } from './pinIcon'

interface MarkersProps {
  paradas: Parada[]
  selectedId: string | null
  onMove: (id: string, lat: number, lng: number) => void
  onSelect: (id: string) => void
}

function StopMarker({ parada: p, selected, onMove, onSelect }: { parada: Parada; selected: boolean } & Pick<MarkersProps, 'onMove' | 'onSelect'>) {
  // A new icon replaces the element under the finger, so it is only rebuilt when it changes.
  const icon = useMemo(
    () => pinIcon({ orden: p.orden, nombre: p.nombre, size: 36, className: selected ? 'stop-pin--selected' : '', state: selected ? 'seleccionada para moverla' : undefined }),
    [p.orden, p.nombre, selected],
  )
  return (
    <Marker
      position={[p.lat, p.lng]}
      icon={icon}
      // Only the selected stop: otherwise a finger moving the map can drag a stop by accident.
      draggable={selected}
      zIndexOffset={selected ? 1000 : 0}
      eventHandlers={{
        dragend: (e) => {
          const { lat, lng } = (e.target as L.Marker).getLatLng()
          onMove(p.id, lat, lng)
        },
        click: () => onSelect(p.id),
      }}
    />
  )
}

// Numbered markers. The path between them is drawn by the recorded trail, not here.
export function StopMarkers({ paradas, selectedId, onMove, onSelect }: MarkersProps) {
  return (
    <>
      {paradas.map((p) => (
        <StopMarker key={p.id} parada={p} selected={p.id === selectedId} onMove={onMove} onSelect={onSelect} />
      ))}
    </>
  )
}

// Leaflet reports a finger held on the map as `contextmenu`, on Android and iPhone. With a mouse it is
// the right button.
export function MapPressHandler({ onTap, onHold }: Record<'onTap' | 'onHold', (lat: number, lng: number) => void>) {
  useMapEvents({
    click: (e) => onTap(e.latlng.lat, e.latlng.lng),
    contextmenu: (e) => onHold(e.latlng.lat, e.latlng.lng),
  })
  return null
}

// Frames the map on the given stops once, when an existing route is opened.
export function FitToStops({ paradas }: { paradas: Parada[] }) {
  const map = useMap()
  // Only the stops present on mount count: later edits must not move the map under the driver's finger.
  const [initial] = useState(paradas)
  useEffect(() => {
    if (initial.length === 0) return
    map.fitBounds(L.latLngBounds(initial.map((p): [number, number] => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 18 })
  }, [map, initial])
  return null
}

export interface FocusTarget {
  lat: number
  lng: number
}

// Moves the map to a stop whenever a new target object is set (even the same stop twice).
export function FlyToTarget({ target }: { target: FocusTarget | null }) {
  const map = useMap()
  useEffect(() => {
    if (target) map.setView([target.lat, target.lng], Math.max(map.getZoom(), 18), { animate: !prefersReducedMotion() })
  }, [map, target])
  return null
}
