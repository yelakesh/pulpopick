import { useEffect, useState } from 'react'
import { Marker, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import type { Parada } from '../types'

function pinIcon(orden: number, selected: boolean): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<div class="stop-pin${selected ? ' stop-pin--selected' : ''}">${orden}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  })
}

interface MarkersProps {
  paradas: Parada[]
  selectedId: string | null
  onMove: (id: string, lat: number, lng: number) => void
  onSelect: (id: string) => void
}

// Numbered, draggable markers. The path between them is drawn by the recorded trail, not here.
export function StopMarkers({ paradas, selectedId, onMove, onSelect }: MarkersProps) {
  return (
    <>
      {paradas.map((p) => (
        <Marker
          key={p.id}
          position={[p.lat, p.lng]}
          icon={pinIcon(p.orden, p.id === selectedId)}
          draggable
          zIndexOffset={p.id === selectedId ? 1000 : 0}
          eventHandlers={{
            dragend: (e) => {
              const { lat, lng } = (e.target as L.Marker).getLatLng()
              onMove(p.id, lat, lng)
            },
            click: () => onSelect(p.id),
          }}
        />
      ))}
    </>
  )
}

export function MapClickHandler({ onClick }: { onClick: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onClick(e.latlng.lat, e.latlng.lng) })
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
    if (target) map.setView([target.lat, target.lng], Math.max(map.getZoom(), 18), { animate: true })
  }, [map, target])
  return null
}
