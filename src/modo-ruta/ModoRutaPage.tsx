import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { distanceMeters, formatDistance } from '../mapa/geo'
import { gpsProblemMessage } from '../mapa/gpsMessages'
import { MapView } from '../mapa/MapView'
import { useGeolocation } from '../mapa/useGeolocation'
import { useRuta } from '../rutas/useRuta'
import type { Ruta } from '../types'
import { RouteMarkers } from './RouteMarkers'
import { useRouteProgress } from './useRouteProgress'
import { useWakeLock } from './useWakeLock'

export function ModoRutaPage() {
  const { id } = useParams()
  const { ruta, error } = useRuta(id)

  if (error) {
    return (
      <div className="min-h-dvh w-full max-w-[430px] mx-auto p-lg flex flex-col gap-lg">
        <div role="alert" className="alert">
          <Icon name="error" className="text-[18px] shrink-0" />
          <span>{error}</span>
        </div>
        <Link to="/" className="btn-secondary">Volver a las rutas</Link>
      </div>
    )
  }
  if (!ruta) return <p className="p-xl text-on-surface-variant" role="status">Cargando ruta…</p>
  return <RouteRunner ruta={ruta} />
}

function RouteRunner({ ruta }: { ruta: Ruta }) {
  const navigate = useNavigate()
  const { position, status } = useGeolocation()
  const wakeLock = useWakeLock()
  const { doneIds, markDone, undoLast, reset } = useRouteProgress(ruta.id)
  const [recenterKey, setRecenterKey] = useState(0)

  // Stops are always walked in creation order.
  const paradas = useMemo(() => [...ruta.paradas].sort((a, b) => a.orden - b.orden), [ruta.paradas])
  const validDone = doneIds.filter((d) => paradas.some((p) => p.id === d))
  const next = paradas.find((p) => !validDone.includes(p.id)) ?? null
  const total = paradas.length
  const completed = total > 0 && next === null
  const distance = next && position ? distanceMeters(position.lat, position.lng, next.lat, next.lng) : null
  const problem = gpsProblemMessage(status)

  const wakeLabel =
    wakeLock.status === 'active' ? 'Pantalla activa' : wakeLock.status === 'unsupported' ? 'Pantalla sin bloqueo' : 'Pantalla puede apagarse'

  return (
    <div className="fixed inset-0 bg-surface">
      <MapView position={position} recenterKey={recenterKey} className="absolute inset-0">
        <RouteMarkers paradas={paradas} doneIds={validDone} nextId={next?.id ?? null} />
      </MapView>

      <div className="absolute top-0 inset-x-0 z-[1000] max-w-[430px] mx-auto p-md">
        <div className="bg-surface-lowest/95 border border-outline-variant rounded-md p-md flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <div className="flex items-center gap-sm min-w-0">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Volver a las rutas"
                className="w-12 h-12 rounded-full bg-surface-container-low border border-outline-variant inline-flex items-center justify-center shrink-0"
              >
                <Icon name="arrow_back" className="text-[20px]" />
              </button>
              <h1 className="font-title text-title-md truncate">{ruta.nombre}</h1>
            </div>
            {wakeLock.status !== 'unsupported' && (
              <button
                type="button"
                onClick={wakeLock.toggle}
                aria-pressed={wakeLock.status === 'active'}
                className={`shrink-0 min-h-12 inline-flex items-center gap-xs px-md rounded-full border border-outline-variant text-label-sm ${
                  wakeLock.status === 'active' ? 'bg-secondary-container text-on-surface' : 'bg-surface-container-high'
                }`}
              >
                <Icon name="screen_lock_portrait" className="text-[16px]" />
                {wakeLabel}
              </button>
            )}
          </div>
          <div className="flex items-center gap-md">
            <span className="font-mono text-[14px] tabular-nums whitespace-nowrap">
              {completed ? `${total} de ${total}` : `Parada ${validDone.length + 1} de ${total}`}
            </span>
            <div className="flex-1 h-2 rounded-full bg-surface-container overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={validDone.length}>
              <div className="h-full rounded-full bg-primary" style={{ width: `${total ? (validDone.length / total) * 100 : 0}%` }} />
            </div>
            <span className="text-label-sm text-on-surface-variant tabular-nums whitespace-nowrap">{total - validDone.length} restantes</span>
          </div>
        </div>
      </div>

      <div className="absolute bottom-0 inset-x-0 z-[1000] max-w-[430px] mx-auto flex flex-col gap-sm">
        <div className="self-end pr-md flex flex-col gap-sm">
          <button
            type="button"
            onClick={() => setRecenterKey((k) => k + 1)}
            disabled={!position}
            aria-label="Centrar mapa en mi posición"
            className="w-12 h-12 rounded-full bg-surface-lowest border border-outline-variant inline-flex items-center justify-center disabled:opacity-50"
          >
            <Icon name="my_location" className="text-[22px]" />
          </button>
        </div>

        <section className="bg-surface-lowest border-t border-outline-variant rounded-t-lg p-lg flex flex-col gap-md">
          {problem && (
            <div role="alert" className="alert">
              <Icon name="location_off" className="text-[18px] shrink-0" />
              <span>{problem}</span>
            </div>
          )}

          {total === 0 && <p className="text-on-surface-variant">Esta ruta no tiene paradas. Edítala para añadir alguna.</p>}

          {completed && (
            <>
              <div className="flex flex-col items-center text-center gap-sm">
                <div className="w-14 h-14 rounded-full bg-secondary text-[#003824] flex items-center justify-center">
                  <Icon name="task_alt" className="text-[32px]" />
                </div>
                <h2 className="text-headline-lg-mobile">Ruta completada</h2>
                <p className="text-body-md text-on-surface-variant">Has recogido las {total} paradas de {ruta.nombre}.</p>
              </div>
              <Link to="/" className="btn-primary">Volver a las rutas</Link>
              <button type="button" onClick={reset} className="btn-secondary w-full">
                <Icon name="replay" className="text-[20px]" />
                Repetir ruta
              </button>
            </>
          )}

          {next && (
            <>
              <div className="flex items-end justify-between gap-md">
                <div className="flex flex-col gap-xs min-w-0">
                  <span className="inline-flex items-center gap-xs text-primary text-label-sm">
                    <Icon name="recycling" className="text-[18px]" />
                    Siguiente parada
                  </span>
                  <h2 className="text-headline-md">Parada {next.orden}</h2>
                </div>
                <div className="flex flex-col items-end shrink-0">
                  <span className="text-label-sm text-on-surface-variant">Distancia</span>
                  <span className="font-mono text-mono-lg text-primary tabular-nums">{distance === null ? '—' : formatDistance(distance)}</span>
                </div>
              </div>
              <button type="button" onClick={() => markDone(next.id)} className="btn-primary min-h-14">
                <Icon name="check_circle" className="text-[24px]" />
                Parada hecha
              </button>
              {validDone.length > 0 && (
                <button type="button" onClick={undoLast} className="btn-secondary w-full">
                  <Icon name="undo" className="text-[20px]" />
                  Deshacer última
                </button>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}
