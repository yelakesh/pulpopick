import { useEffect, useMemo, useRef, type ReactNode, type Ref } from 'react'
import { Circle, CircleMarker, MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Icon } from '../components/Icon'
import { prefersReducedMotion } from '../components/motion'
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

export interface FollowOptions {
  active: boolean
  /** Runs when the driver moves the map. */
  onDrag: () => void
  /** Keeps the truck this far above the centre, when a bottom panel hides part of the map. */
  offsetPx?: number
}

// Keeps the truck in view while driving, until the driver drags the map.
function Follow({ position, active, onDrag, offsetPx = 0 }: { position: GpsPosition | null } & FollowOptions) {
  const map = useMap()
  const placed = useRef(false)
  useMapEvents({ dragstart: onDrag })

  useEffect(() => {
    if (!active) {
      // Following again starts from a street-level zoom.
      placed.current = false
      return
    }
    if (!position) return
    // After the first time the driver's own zoom is respected.
    const zoom = placed.current ? map.getZoom() : Math.max(map.getZoom(), 17)
    const target = map.unproject(map.project([position.lat, position.lng], zoom).add([0, offsetPx]), zoom)
    map.setView(target, zoom, { animate: placed.current && !prefersReducedMotion() })
    placed.current = true
  }, [map, position, active, offsetPx])

  return null
}

// Pinching needs two fingers; these need one thumb.
function ZoomButtons() {
  const map = useMap()
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // Without this a tap on a button also reaches the map, which would add a stop underneath.
    if (box.current) L.DomEvent.disableClickPropagation(box.current)
  }, [])
  return (
    <div ref={box} className="absolute top-md right-md z-[1000] flex flex-col gap-sm">
      <button type="button" onClick={() => map.zoomIn()} aria-label="Acercar el mapa" className="btn-map">
        <Icon name="add" className="text-[24px]" />
      </button>
      <button type="button" onClick={() => map.zoomOut()} aria-label="Alejar el mapa" className="btn-map">
        <Icon name="remove" className="text-[24px]" />
      </button>
    </div>
  )
}

function headingIcon(heading: number): L.DivIcon {
  return L.divIcon({
    className: '',
    html: `<svg width="44" height="44" viewBox="0 0 44 44" style="display:block;transform:rotate(${Math.round(heading)}deg)"><path d="M22 4 36 38 22 30 8 38Z" fill="#2b8cff" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/></svg>`,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
  })
}

interface Props {
  /** Name of the map for screen readers. */
  label: string
  position: GpsPosition | null
  recenterKey?: number
  className?: string
  /** Centre on the first GPS fix. Turn off when the map is framed on existing stops. */
  autoCenter?: boolean
  follow?: FollowOptions
  /** For screens that place their own zoom buttons; the built-in ones are then left out. */
  mapRef?: Ref<L.Map>
  /** Turn off only when the screen credits OpenStreetMap elsewhere. */
  attribution?: boolean
  /** Extra layers (stop markers, click handlers…). */
  children?: ReactNode
}

export function MapView({ label, position, recenterKey = 0, className = 'absolute inset-0', autoCenter = true, follow, mapRef, attribution = true, children }: Props) {
  const animate = !prefersReducedMotion()
  const heading = position?.heading ?? null
  const arrow = useMemo(() => (heading === null ? null : headingIcon(heading)), [heading])
  return (
    <section aria-label={label} className={`${className} z-0`}>
      <MapContainer
        ref={mapRef}
        center={DEFAULT_CENTER}
        zoom={6}
        zoomControl={false}
        attributionControl={attribution}
        zoomAnimation={animate}
        fadeAnimation={animate}
        markerZoomAnimation={animate}
        className="w-full h-full"
        style={{ background: '#152230' }}
      >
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
            {arrow === null ? (
              <CircleMarker
                center={[position.lat, position.lng]}
                radius={9}
                pathOptions={{ color: '#ffffff', weight: 3, fillColor: '#2b8cff', fillOpacity: 1 }}
              />
            ) : (
              <Marker position={[position.lat, position.lng]} icon={arrow} interactive={false} keyboard={false} zIndexOffset={2000} />
            )}
          </>
        )}
        <Recenter position={position} recenterKey={recenterKey} autoCenter={autoCenter} />
        {follow && <Follow position={position} {...follow} />}
        {!mapRef && <ZoomButtons />}
        {children}
      </MapContainer>
    </section>
  )
}
