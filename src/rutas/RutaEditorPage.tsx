import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { gpsProblemMessage } from '../mapa/gpsMessages'
import { MapView } from '../mapa/MapView'
import { useGeolocation } from '../mapa/useGeolocation'

// Block 3: map with the live position. Stops, naming and saving arrive in blocks 4 and 5.
export function RutaEditorPage() {
  const navigate = useNavigate()
  const { position, status } = useGeolocation()
  const [recenterKey, setRecenterKey] = useState(0)
  const problem = gpsProblemMessage(status)

  return (
    <div className="fixed inset-0 bg-surface">
      <MapView position={position} recenterKey={recenterKey} />

      <div className="absolute top-0 inset-x-0 z-[1000] max-w-[430px] mx-auto p-lg flex items-center justify-between gap-sm pointer-events-none">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Volver a las rutas"
          className="pointer-events-auto w-12 h-12 rounded-full bg-surface-lowest border border-outline-variant inline-flex items-center justify-center"
        >
          <Icon name="arrow_back" className="text-[24px]" />
        </button>
        {position && (
          <span role="status" className="pointer-events-auto px-md py-sm rounded-full bg-surface-lowest border border-outline-variant font-mono text-[14px] tabular-nums">
            Precisión ±{Math.round(position.accuracy)} m
          </span>
        )}
      </div>

      <div className="absolute bottom-0 inset-x-0 z-[1000] max-w-[430px] mx-auto bg-surface-lowest border-t border-outline-variant rounded-t-lg p-lg flex flex-col gap-md">
        {problem && (
          <div role="alert" className="alert">
            <Icon name="location_off" className="text-[18px] shrink-0" />
            <span>{problem}</span>
          </div>
        )}
        {status === 'searching' && <p role="status" className="text-on-surface-variant">Buscando señal GPS…</p>}
        <button type="button" onClick={() => setRecenterKey((k) => k + 1)} disabled={!position} className="btn-secondary w-full disabled:opacity-50">
          <Icon name="my_location" className="text-[22px]" />
          Centrar en mi posición
        </button>
      </div>
    </div>
  )
}
