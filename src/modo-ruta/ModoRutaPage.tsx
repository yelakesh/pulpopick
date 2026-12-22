import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Icon'
import { saveErrorMessage } from '../firebase/errors'
import { formatDistance } from '../mapa/geo'
import { gpsProblemMessage } from '../mapa/gpsMessages'
import { MapView } from '../mapa/MapView'
import { TrackLine } from '../mapa/TrackLine'
import { useGeolocation } from '../mapa/useGeolocation'
import { MAX_TRACK_POINTS, useTrackRecorder } from '../mapa/useTrackRecorder'
import { updateRastro } from '../rutas/rutasService'
import { useRuta } from '../rutas/useRuta'
import { withTimeout } from '../rutas/withTimeout'
import type { PuntoRastro, Ruta } from '../types'
import type { TurnKind } from './guidance'
import { RouteMarkers } from './RouteMarkers'
import { useNavigation } from './useNavigation'
import { useRouteProgress } from './useRouteProgress'
import { useVoice } from './useVoice'
import { useWakeLock } from './useWakeLock'

// Stable reference, so the guidance is not recalculated on every render.
const NO_TRACK: PuntoRastro[] = []

const TURN_VIEW: Record<TurnKind, { icon: string; label: string }> = {
  left: { icon: 'turn_left', label: 'Gira a la izquierda' },
  right: { icon: 'turn_right', label: 'Gira a la derecha' },
  uturn: { icon: 'u_turn_left', label: 'Cambia de sentido' },
}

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
  const wakeLock = useWakeLock()
  const { doneIds, markDone, undoLast, reset } = useRouteProgress(ruta.id)
  const voice = useVoice()
  const { say } = voice
  const [following, setFollowing] = useState(true)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [confirmLeave, setConfirmLeave] = useState(false)

  // Stops are always walked in creation order.
  const paradas = useMemo(() => [...ruta.paradas].sort((a, b) => a.orden - b.orden), [ruta.paradas])
  const validDone = doneIds.filter((d) => paradas.some((p) => p.id === d))
  const next = paradas.find((p) => !validDone.includes(p.id)) ?? null
  const total = paradas.length
  const completed = total > 0 && next === null

  // The saved trail is the guide and is never replaced here (that is done in the editor). Only a
  // route without one is recorded, kept on this device until saved.
  const guide = ruta.rastro ?? NO_TRACK
  const hasGuide = guide.length >= 2
  const storageKey = `rastro:${ruta.id}`
  const recorder = useTrackRecorder(NO_TRACK, hasGuide ? undefined : storageKey)
  useEffect(() => {
    // Leftover of older versions, which recorded on every run.
    if (!hasGuide) return
    try {
      localStorage.removeItem(storageKey)
    } catch {
      // Storage blocked: nothing was kept there either.
    }
  }, [hasGuide, storageKey])

  const nav = useNavigation({ guide, paradas, doneIds: validDone, onDone: markDone, say })
  const { position, status } = useGeolocation((fix) => {
    if (completed) return
    if (!hasGuide) recorder.add(fix)
    nav.onFix(fix)
  })
  const distance = nav.distanceFrom(position)
  const problem = gpsProblemMessage(status)

  const [startedPending] = useState(next !== null)
  useEffect(() => {
    if (startedPending) say('inicio')
  }, [say, startedPending])

  const hasNewTrail = !hasGuide && recorder.points.length >= 2
  const shownTrail = hasGuide ? guide : recorder.points

  function undo() {
    const id = undoLast()
    if (id) nav.undone(id)
  }

  // Resolves true when saved. On failure the points stay in memory and on the device.
  async function saveTrail(): Promise<boolean> {
    if (!navigator.onLine) {
      setSaveError('Sin conexión. El rastro se mantiene en este dispositivo: vuelve a pulsar Guardar cuando tengas cobertura.')
      return false
    }
    setSaveError(null)
    setSaving(true)
    try {
      await withTimeout(updateRastro(ruta.id, recorder.points))
      recorder.clear()
      return true
    } catch (err) {
      setSaveError(saveErrorMessage(err))
      return false
    } finally {
      setSaving(false)
    }
  }

  async function saveAndLeave() {
    if (await saveTrail()) navigate('/')
    // Close the dialog on failure so the error below it is visible.
    else setConfirmLeave(false)
  }

  function leaveWithoutSaving() {
    recorder.clear()
    navigate('/')
  }

  function goBack() {
    if (hasNewTrail) setConfirmLeave(true)
    else navigate('/')
  }

  const wakeLabel =
    wakeLock.status === 'active' ? 'Pantalla activa' : wakeLock.status === 'unsupported' ? 'Pantalla sin bloqueo' : 'Pantalla puede apagarse'

  return (
    <div className="fixed inset-0 bg-surface">
      <MapView position={position} follow={{ active: following, onDrag: () => setFollowing(false) }} className="absolute inset-0">
        <TrackLine points={shownTrail} />
        <RouteMarkers paradas={paradas} doneIds={validDone} nextId={next?.id ?? null} />
      </MapView>

      <div className="absolute top-0 inset-x-0 z-[1000] max-w-[430px] mx-auto p-md">
        <div className="bg-surface-lowest/95 border border-outline-variant rounded-md p-md flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <div className="flex items-center gap-sm min-w-0">
              <button
                type="button"
                onClick={goBack}
                aria-label="Volver a las rutas"
                className="w-12 h-12 rounded-full bg-surface-container-low border border-outline-variant inline-flex items-center justify-center shrink-0"
              >
                <Icon name="arrow_back" className="text-[20px]" />
              </button>
              <h1 className="font-title text-title-md truncate">{ruta.nombre}</h1>
            </div>
            <div className="flex items-center gap-sm shrink-0">
              <button
                type="button"
                onClick={voice.toggleMuted}
                aria-pressed={!voice.muted}
                aria-label={voice.muted ? 'Activar la voz' : 'Silenciar la voz'}
                className={`w-12 h-12 inline-flex items-center justify-center rounded-full border border-outline-variant ${voice.muted ? 'bg-surface-container-high text-on-surface-variant' : 'bg-secondary-container text-on-surface'}`}
              >
                <Icon name={voice.muted ? 'volume_off' : 'volume_up'} className="text-[22px]" />
              </button>
              {wakeLock.status !== 'unsupported' && (
                <button
                  type="button"
                  onClick={wakeLock.toggle}
                  aria-pressed={wakeLock.status === 'active'}
                  aria-label={wakeLabel}
                  title={wakeLabel}
                  className={`w-12 h-12 inline-flex items-center justify-center rounded-full border border-outline-variant ${
                    wakeLock.status === 'active' ? 'bg-secondary-container text-on-surface' : 'bg-surface-container-high text-on-surface-variant'
                  }`}
                >
                  <Icon name={wakeLock.status === 'active' ? 'light_mode' : 'bedtime'} className="text-[22px]" />
                </button>
              )}
            </div>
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

        {!completed && nav.turn && (
          <div className="mt-sm bg-primary text-on-primary rounded-md px-md py-sm flex items-center gap-md">
            <Icon name={TURN_VIEW[nav.turn.kind].icon} className="text-[40px]" />
            <div className="min-w-0">
              <p className="text-distance tabular-nums">{formatDistance(nav.turn.distance)}</p>
              <p className="text-label-lg">{TURN_VIEW[nav.turn.kind].label}</p>
            </div>
          </div>
        )}
        {!completed && nav.offRoute && (
          <div role="alert" className="alert mt-sm">
            <Icon name="wrong_location" className="text-[22px] shrink-0" />
            <span>Te has salido de la ruta. Vuelve a la línea azul o abre Maps.</span>
          </div>
        )}
        {!completed && nav.hasGuide && !nav.started && position && (
          <div role="status" className="mt-sm bg-surface-lowest/95 border border-outline-variant rounded-md px-md py-sm flex items-center gap-sm text-label-sm">
            <Icon name="route" className="text-[22px] text-primary shrink-0" />
            <span>Ve hasta la línea azul para empezar el guiado. Maps te puede llevar.</span>
          </div>
        )}
        {!completed && voice.blocked && (
          <button type="button" onClick={voice.unlock} className="btn-secondary w-full mt-sm">
            <Icon name="volume_up" className="text-[22px]" />
            Activar voz
          </button>
        )}
      </div>

      <div className="absolute bottom-0 inset-x-0 z-[1000] max-w-[430px] mx-auto flex flex-col gap-sm">
        <div className="self-end pr-md flex flex-col gap-sm">
          <button
            type="button"
            onClick={() => setFollowing(true)}
            disabled={!position}
            aria-label="Centrar mapa en mi posición y seguirme"
            aria-pressed={following}
            className={`w-12 h-12 rounded-full bg-surface-lowest border inline-flex items-center justify-center disabled:opacity-50 ${following ? 'border-primary text-primary' : 'border-outline-variant'}`}
          >
            <Icon name="my_location" className="text-[22px]" />
          </button>
        </div>

        <section className="bg-surface-lowest border-t border-outline-variant rounded-t-lg p-lg pb-[max(16px,env(safe-area-inset-bottom))] flex flex-col gap-md">
          {problem && (
            <div role="alert" className="alert">
              <Icon name="location_off" className="text-[18px] shrink-0" />
              <span>{problem}</span>
            </div>
          )}

          {recorder.limitReached && (
            <div role="alert" className="alert">
              <Icon name="warning" className="text-[18px] shrink-0" />
              <span>Límite de {MAX_TRACK_POINTS.toLocaleString('es-ES')} puntos alcanzado: el rastro ha dejado de grabarse. Las paradas siguen funcionando.</span>
            </div>
          )}
          {saveError && (
            <div role="alert" className="alert">
              <Icon name="error" className="text-[18px] shrink-0" />
              <span>{saveError}</span>
            </div>
          )}
          {!hasGuide && !completed && total > 0 && !recorder.limitReached && (
            <p className="inline-flex items-center gap-xs text-label-sm text-on-surface-variant tabular-nums" role="status">
              <Icon name="fiber_manual_record" className="text-[14px] text-error" />
              Grabando rastro · {recorder.points.length.toLocaleString('es-ES')} puntos
            </p>
          )}

          {total === 0 && <p className="text-on-surface-variant">Esta ruta no tiene paradas. Edítala para añadir alguna.</p>}

          {completed && (
            <>
              <div className="flex flex-col items-center text-center gap-sm">
                <div className="w-14 h-14 rounded-full bg-secondary text-[#05291d] flex items-center justify-center">
                  <Icon name="task_alt" className="text-[32px]" />
                </div>
                <h2 className="text-headline-lg-mobile">Ruta completada</h2>
                <p className="text-body-md text-on-surface-variant">Has recogido las {total} paradas de {ruta.nombre}.</p>
              </div>
              {hasNewTrail ? (
                <>
                  <button type="button" onClick={saveAndLeave} disabled={saving} className="btn-primary min-h-14 disabled:opacity-60">
                    <Icon name="save" className="text-[22px]" />
                    {saving ? 'Guardando…' : 'Guardar rastro y volver'}
                  </button>
                  <button type="button" onClick={leaveWithoutSaving} disabled={saving} className="btn-secondary w-full">Volver sin guardar el rastro</button>
                </>
              ) : (
                <Link to="/" className="btn-primary">Volver a las rutas</Link>
              )}
              <button
                type="button"
                onClick={() => {
                  recorder.clear()
                  nav.restart()
                  reset()
                }}
                className="btn-secondary w-full"
              >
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
                  {next.nombre?.trim() && <p className="text-body-md text-on-surface-variant">{next.nombre}</p>}
                </div>
                <div className="flex flex-col items-end shrink-0">
                  <span className="text-label-sm text-on-surface-variant">Distancia</span>
                  <span className="text-distance text-primary tabular-nums">{distance === null ? '—' : formatDistance(distance)}</span>
                </div>
              </div>
              <button type="button" onClick={() => nav.manualDone(next.id)} className="btn-primary min-h-14">
                <Icon name="check_circle" className="text-[24px]" />
                Parada hecha
              </button>
              <div className="flex gap-sm">
                {validDone.length > 0 && (
                  <button type="button" onClick={undo} className="btn-secondary flex-1 px-md">
                    <Icon name="undo" className="text-[20px]" />
                    Deshacer
                  </button>
                )}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${next.lat},${next.lng}&travelmode=driving&dir_action=navigate`}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-secondary flex-1 px-md"
                >
                  <Icon name="map" className="text-[20px]" />
                  Abrir en Maps
                </a>
              </div>
            </>
          )}
        </section>
      </div>

      {confirmLeave && (
        <ConfirmDialog
          title="¿Guardar el rastro grabado?"
          message={
            completed
              ? `Has grabado ${recorder.points.length.toLocaleString('es-ES')} puntos. Este rastro te guiará la próxima vez.`
              : `Quedan ${total - validDone.length} paradas. Este rastro será la guía de la ruta: si lo guardas ahora, estará incompleta y para rehacerla tendrás que grabarla desde Editar ruta.`
          }
          confirmLabel="Guardar y salir"
          tone="primary"
          busy={saving}
          busyLabel="Guardando…"
          discardLabel="Salir sin guardar"
          onDiscard={leaveWithoutSaving}
          cancelLabel="Seguir en la ruta"
          onConfirm={saveAndLeave}
          onCancel={() => setConfirmLeave(false)}
        />
      )}
    </div>
  )
}
