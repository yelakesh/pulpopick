import { useEffect, useRef, type ReactNode } from 'react'
import { Circle, CircleMarker, MapContainer, TileLayer, useMap } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import type { GpsPosition } from './useGeolocation'

// Centre of Spain, only used until the first GPS fix arrives.
const DEFAULT_CENTER: [number, number] = [40.4168, -3.7038]

// Moves the map to the user on the first fix, and again whenever `recenterKey` changes.
function Recenter({ position, recenterKey, autoCenter }: { position: GpsPosition | null; recenterKey: number; autoCenter: boolean }) {
  const map = useMap()
  const centered = useRef(false)
  // The button effect must not re-run on every GPS update, so it reads the latest position from a ref.
  const latest = useRef(position)

  useEffect(() => {
    latest.current = position
    if (position && autoCenter && !centered.current) {
      centered.current = true
      map.setView([position.lat, position.lng], 18)
    }
  }, [map, position, autoCenter])

  useEffect(() => {
    const current = latest.current
    if (recenterKey > 0 && current) map.setView([current.lat, current.lng], Math.max(map.getZoom(), 17))
  }, [map, recenterKey])

  return null
}

interface Props {
  position: GpsPosition | null
  recenterKey: number
  className?: string
  /** Centre on the first GPS fix. Turn off when the map is framed on existing stops. */
  autoCenter?: boolean
  /** Extra layers (stop markers, click handlers…). */
  children?: ReactNode
}

export function MapView({ position, recenterKey, className = 'absolute inset-0', autoCenter = true, children }: Props) {
  return (
    <MapContainer center={DEFAULT_CENTER} zoom={6} zoomControl={false} className={`${className} z-0`} style={{ background: '#161d1a' }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={19}
      />
      {position && (
        <>
          {/* Accuracy radius, so the driver can judge how reliable the position is. */}
          <Circle
            center={[position.lat, position.lng]}
            radius={position.accuracy}
            pathOptions={{ color: '#2b8cff', weight: 1, fillColor: '#2b8cff', fillOpacity: 0.15 }}
          />
          <CircleMarker
            center={[position.lat, position.lng]}
            radius={9}
            pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2b8cff', fillOpacity: 1 }}
          />
        </>
      )}
      <Recenter position={position} recenterKey={recenterKey} autoCenter={autoCenter} />
      {children}
    </MapContainer>
  )
}
