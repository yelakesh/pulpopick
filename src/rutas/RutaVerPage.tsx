import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Delayed } from '../components/Delayed'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { PulpoLoader } from '../components/PulpoLoader'
import { MapView } from '../mapa/MapView'
import { FitToStops, FlyToTarget, type FocusTarget } from '../mapa/StopMarkers'
import { TrackLine } from '../mapa/TrackLine'
import { RouteMarkers } from '../modo-ruta/RouteMarkers'
import type { Parada, Ruta } from '../types'
import { useRuta } from './useRuta'

const NONE: string[] = []

function RouteView({ ruta }: { ruta: Ruta }) {
  const paradas = useMemo(() => [...ruta.paradas].sort((a, b) => a.orden - b.orden), [ruta.paradas])
  const trail = ruta.rastro ?? []
  const [target, setTarget] = useState<FocusTarget | null>(null)
  // The whole way, not only the stops, has to fit in the map.
  const [frame] = useState(() => [...paradas, ...(ruta.rastro ?? []).map((p, i): Parada => ({ ...p, id: `r${i}`, orden: 0, hecha: false }))])

  return (
    <>
      <MapView label={`Mapa de ${ruta.nombre}`} position={null} autoCenter={false} className="sticky top-[calc(65px+var(--safe-top))] h-[46dvh] shrink-0">
        <FitToStops paradas={frame} />
        <FlyToTarget target={target} />
        <TrackLine points={trail} />
        <RouteMarkers paradas={paradas} doneIds={NONE} skippedIds={NONE} nextId={null} />
      </MapView>
      <main className="flex-1 px-lg py-lg pb-[112px] flex flex-col gap-md">
        <p className="text-body-md text-on-surface-variant">
          {paradas.length === 1 ? '1 parada' : `${paradas.length} paradas`}
          {trail.length < 2 && ', sin recorrido grabado'}
        </p>
        <ol className="flex flex-col gap-sm">
          {paradas.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setTarget({ lat: p.lat, lng: p.lng })}
                className="[content-visibility:auto] [contain-intrinsic-size:auto_74px] w-full min-h-14 p-md rounded-md border border-outline-variant bg-surface-container-low flex items-center gap-md text-left break-words"
              >
                <span aria-hidden="true" className="w-9 h-9 rounded-full bg-on-surface text-surface inline-flex items-center justify-center font-mono shrink-0">{p.orden}</span>
                <span className="flex-1 min-w-0 flex flex-col">
                  <span className="text-label-lg">{p.nombre?.trim() || `Parada ${p.orden}`}</span>
                  {p.nota && <span className="text-body-md text-on-surface-variant">{p.nota}</span>}
                </span>
                <Icon name="my_location" className="text-[20px] text-on-surface-variant shrink-0" />
              </button>
            </li>
          ))}
        </ol>
      </main>
      <div className="fixed bottom-0 inset-x-0 z-20 max-w-[430px] mx-auto bg-surface/90 backdrop-blur-lg border-t border-white/5 px-lg pt-md pb-[max(12px,env(safe-area-inset-bottom))]">
        <Link to={`/ruta/${ruta.id}/editar`} className="btn-secondary w-full">
          <Icon name="edit" className="text-[22px]" />
          Editar ruta
        </Link>
      </div>
    </>
  )
}

/** A route to look at: nothing here can change it. */
export function RutaVerPage() {
  const { id } = useParams()
  const { ruta, error } = useRuta(id)

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <PageHeader title={ruta?.nombre ?? 'Ver ruta'} back />
      {error && (
        <div role="alert" className="alert m-lg">
          <Icon name="error" className="text-[18px] shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {!ruta && !error && (
        <div className="flex-1 flex items-center justify-center">
          <Delayed>
            <PulpoLoader message="Cargando ruta…" />
          </Delayed>
        </div>
      )}
      {ruta && <RouteView key={ruta.id} ruta={ruta} />}
    </div>
  )
}
