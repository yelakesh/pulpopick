import type { Map as LeafletMap } from 'leaflet'
import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { AvisoButton } from '../avisos/AvisoButton'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Delayed } from '../components/Delayed'
import { Icon } from '../components/Icon'
import { LoadingOverlay } from '../components/LoadingOverlay'
import { PulpoLoader } from '../components/PulpoLoader'
import { PulpoParty } from '../components/PulpoParty'
import { saveErrorMessage } from '../firebase/errors'
import { useAutoPlan } from '../calendario/useAutoPlan'
import { buildJornada } from '../historial/jornada'
import { createJornada, deleteJornada, newJornadaId } from '../historial/jornadasService'
import { IncidenciaSheet, type IncidenciaForm } from '../incidencias/IncidenciaSheet'
import { createIncidencia, deleteIncidencia } from '../incidencias/incidenciasService'
import { useLeaveGuard } from '../components/useLeaveGuard'
import { useScreen } from '../components/useScreen'
import { formatDistance, trailLength } from '../mapa/geo'
import { gpsProblemMessage } from '../mapa/gpsMessages'
import { MapView } from '../mapa/MapView'
import { TrackLine } from '../mapa/TrackLine'
import { useGeolocation } from '../mapa/useGeolocation'
import { MAX_TRACK_POINTS, useTrackRecorder } from '../mapa/useTrackRecorder'
import { updateRastro } from '../rutas/rutasService'
import { useRuta } from '../rutas/useRuta'
import type { Parada, PuntoRastro, Ruta } from '../types'
import type { TurnKind } from './guidance'
import { RouteMarkers } from './RouteMarkers'
import { useNavigation } from './useNavigation'
import { clearProgress, loadRun, touchProgress, trailKey, useRouteProgress } from './useRouteProgress'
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
      <div className="min-h-dvh w-full max-w-[430px] mx-auto p-lg pt-[calc(var(--spacing-lg)+var(--safe-top))] flex flex-col gap-lg">
        <div role="alert" className="alert">
          <Icon name="error" className="text-[18px] shrink-0" />
          <span>{error}</span>
        </div>
        <Link to="/" className="btn-secondary">Volver al calendario</Link>
      </div>
    )
  }
  if (!ruta) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <Delayed>
          <PulpoLoader message="Cargando ruta…" />
        </Delayed>
      </div>
    )
  }
  return <RouteStart key={ruta.id} ruta={ruta} />
}

const whenFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })

// Asked here and not in the list: the phone can also reopen the app straight on this screen.
function RouteStart({ ruta }: { ruta: Ruta }) {
  const navigate = useNavigate()
  const [run] = useState(() => loadRun(ruta))
  const [decided, setDecided] = useState(!run.stale)

  if (decided) return <RouteRunner ruta={ruta} />
  return (
    <ConfirmDialog
      tone="primary"
      title={`Dejaste ${ruta.nombre} a medias`}
      message={`${run.date ? `Fue el ${whenFormat.format(run.date)}, con` : 'Tenía'} ${run.done} de ${ruta.paradas.length} paradas hechas. Si hoy la haces entera, empieza de cero.`}
      confirmLabel="Empezar de cero"
      discardLabel="Seguir donde la dejé"
      discardIsSafe
      onDiscard={() => {
        touchProgress(ruta.id)
        setDecided(true)
      }}
      cancelLabel="Volver al calendario"
      onConfirm={() => {
        clearProgress(ruta.id)
        setDecided(true)
      }}
      onCancel={() => navigate('/')}
    />
  )
}

function RouteRunner({ ruta }: { ruta: Ruta }) {
  const navigate = useNavigate()
  const wakeLock = useWakeLock(true)
  const heading = useScreen(ruta.nombre)
  const uid = useAuth().user?.uid
  const readOnly = useProfile()?.readOnly === true
  const { doneIds, skipped, markDone, markSkipped, undoLast, reset, getHours, getJornadaId, setJornadaId } = useRouteProgress(ruta.id)
  const voice = useVoice()
  const { say } = voice
  const [following, setFollowing] = useState(true)
  const map = useRef<LeafletMap>(null)
  const topPanel = useRef<HTMLDivElement>(null)
  const bottomPanel = useRef<HTMLElement>(null)
  // The panels grow and shrink, so the truck is centred in whatever map is left between them.
  const [mapOffset, setMapOffset] = useState(60)
  useEffect(() => {
    const top = topPanel.current
    const bottom = bottomPanel.current
    if (!top || !bottom) return
    const observer = new ResizeObserver(() => setMapOffset(Math.round((bottom.offsetHeight - top.offsetHeight) / 2)))
    observer.observe(top)
    observer.observe(bottom)
    return () => observer.disconnect()
  }, [])
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  // Stops to choose from, fixed on opening: the GPS may finish one while the driver is typing.
  const [incidentFor, setIncidentFor] = useState<Parada[] | null>(null)
  const [incidentNotice, setIncidentNotice] = useState(false)

  // Stops are always walked in creation order.
  const paradas = useMemo(() => [...ruta.paradas].sort((a, b) => a.orden - b.orden), [ruta.paradas])
  const validDone = doneIds.filter((d) => paradas.some((p) => p.id === d))
  const total = paradas.length
  const completed = total > 0 && validDone.length === total
  const skippedIds = validDone.filter((d) => skipped[d])
  const collected = validDone.length - skippedIds.length

  // The saved trail is the guide and is never replaced here (that is done in the editor). Only a
  // route without one is recorded, kept on this device until saved.
  const guide = ruta.rastro ?? NO_TRACK
  const hasGuide = guide.length >= 2
  const storageKey = trailKey(ruta.id)
  const recorder = useTrackRecorder(NO_TRACK, hasGuide ? undefined : storageKey)
  useEffect(() => {
    // A run is dated from its start when it is being recorded, even before the first stop.
    if (!hasGuide && !completed) touchProgress(ruta.id)
  }, [hasGuide, completed, ruta.id])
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
  const { next, passed } = nav
  const { position, status, retry } = useGeolocation((fix) => {
    if (completed) return
    if (!hasGuide) recorder.add(fix)
    nav.onFix(fix)
  })
  const distance = nav.distanceFrom(position)
  const problem = gpsProblemMessage(status)

  const [startedPending] = useState(!completed)
  useEffect(() => {
    if (startedPending) say('inicio')
  }, [say, startedPending])

  const hasNewTrail = !hasGuide && recorder.points.length >= 2
  const shownTrail = hasGuide ? guide : recorder.points
  const guard = useLeaveGuard(hasNewTrail)

  const [historyFailed, setHistoryFailed] = useState(false)
  // Resolves false only if the server refuses it: without network it stays on the phone.
  async function recordJornada(): Promise<boolean> {
    const hours = getHours()
    if (!uid || !hours || getJornadaId()) return true
    const jornadaId = newJornadaId()
    // Marked before saving, so that reloading or finishing twice does not record the run again.
    setJornadaId(jornadaId)
    try {
      await createJornada(jornadaId, buildJornada(ruta, validDone, skippedIds, uid, hours))
      return true
    } catch {
      setJornadaId(null)
      return false
    }
  }
  useAutoPlan(ruta, uid, validDone.length > 0 ? (getHours()?.fin ?? null) : null)
  async function record() {
    const ok = await recordJornada()
    setHistoryFailed(!ok)
  }
  // Only on completing: everything it records is already settled by then.
  const onCompleted = useEffectEvent(recordJornada)
  useEffect(() => {
    if (completed) void onCompleted().then((ok) => setHistoryFailed(!ok))
  }, [completed])

  const [ending, setEnding] = useState(false)
  const [closing, setClosing] = useState(false)
  // "Terminar jornada": recorded as incomplete, and the route starts from zero next time.
  async function endRun(keepTrail: boolean) {
    setClosing(true)
    const saved = !keepTrail || (await saveTrail())
    const recorded = saved && (await recordJornada())
    if (saved) setHistoryFailed(!recorded)
    if (!recorded) {
      setClosing(false)
      setEnding(false)
      return
    }
    guard.allow()
    recorder.clear()
    clearProgress(ruta.id)
    navigate('/')
  }

  function undo() {
    const undone = undoLast()
    if (!undone) return
    nav.undone(undone.id)
    // The route is no longer complete: its record goes, and is written again on completing it.
    const recorded = getJornadaId()
    if (recorded) {
      setJornadaId(null)
      deleteJornada(recorded).catch(() => setSaveError('La parada vuelve a estar pendiente, pero la ruta sigue en el historial. Bórrala desde Historial.'))
    }
    setHistoryFailed(false)
    // Skipped by mistake: the incident goes too, or it would stay in the history.
    if (undone.incidenciaId) {
      deleteIncidencia(undone.incidenciaId).catch(() => setSaveError('La parada vuelve a estar pendiente, pero no se ha podido borrar su incidencia. Bórrala desde Incidencias.'))
    }
  }

  function openIncident(parada?: Parada) {
    setIncidentNotice(false)
    if (parada) return setIncidentFor([parada])
    // A stop already marked as not collected has its incident.
    setIncidentFor([next, lastDone && !skipped[lastDone.id] ? lastDone : null].filter((p) => p !== null))
  }

  async function saveIncident({ id, parada, tipo, nota, sinRecoger }: IncidenciaForm) {
    if (!uid) throw new Error('no session')
    const nombre = parada.nombre?.trim()
    await createIncidencia(id, {
      rutaId: ruta.id,
      rutaNombre: ruta.nombre,
      paradaId: parada.id,
      paradaOrden: parada.orden,
      ...(nombre && { paradaNombre: nombre }),
      tipo,
      ...(nota && { nota }),
      sinRecoger,
      autorUid: uid,
      ocurridaEn: Date.now(),
    })
    if (sinRecoger) {
      markSkipped(parada.id, id)
      if (!validDone.includes(parada.id)) nav.manualDone(parada.id)
    }
    setIncidentNotice(!sinRecoger)
    setIncidentFor(null)
  }

  // Resolves true when saved, or kept on the phone to be sent later. On failure the points stay in memory and on the device.
  async function saveTrail(): Promise<boolean> {
    setSaveError(null)
    setSaving(true)
    try {
      await updateRastro(ruta, recorder.points)
      recorder.clear()
      return true
    } catch (err) {
      setSaveError(saveErrorMessage(err))
      return false
    } finally {
      setSaving(false)
    }
  }

  // From the dialog it goes on to wherever the driver was going; from the panel, to the list.
  function leave() {
    guard.allow()
    if (guard.asking) guard.leave()
    else navigate('/')
  }

  async function saveAndLeave() {
    if (await saveTrail()) leave()
    // Close the dialog on failure so the error below it is visible.
    else guard.stay()
  }

  function leaveWithoutSaving() {
    recorder.clear()
    leave()
  }

  // What would throw away the recorded trail waits for a confirmation.
  const [discarding, setDiscarding] = useState<'leave' | 'repeat' | null>(null)

  function repeatRoute() {
    setDiscarding(null)
    recorder.clear()
    nav.restart()
    reset()
    setHistoryFailed(false)
  }

  const lastDone = paradas.find((p) => p.id === validDone[validDone.length - 1]) ?? null
  const goingToStart = nav.hasGuide && !nav.started
  // The start of the trail before the first stop; the next stop once the route is under way.
  const toTrailStart = goingToStart && validDone.length === 0
  const mapsTarget = toTrailStart ? guide[0] : next
  const mapsMatters = goingToStart || nav.offRoute

  const doneRow = lastDone && (
    <div className="flex items-center justify-between gap-sm">
      <p role="status" className="flex items-center gap-sm min-w-0 text-label-lg">
        <Icon name={skipped[lastDone.id] ? 'report' : 'check_circle'} className={`text-[24px] shrink-0 ${skipped[lastDone.id] ? 'text-error' : 'text-primary'}`} />
        <span className="line-clamp-2 min-w-0 break-words">{lastDone.nombre?.trim() || `Parada ${lastDone.orden}`}: {skipped[lastDone.id] ? 'sin recoger' : 'hecha'}</span>
      </p>
      <button type="button" onClick={undo} className="min-h-12 px-md inline-flex items-center gap-xs text-label-lg text-primary shrink-0">
        <Icon name="undo" className="text-[20px]" />
        Deshacer
      </button>
    </div>
  )

  return (
    <div className="fixed inset-0 bg-surface">
      <MapView
        label="Mapa de la ruta"
        position={position}
        autoCenter={false}
        follow={{ active: following, onDrag: () => setFollowing(false), offsetPx: mapOffset }}
        mapRef={map}
        attribution={false}
        className="absolute inset-0"
      >
        <TrackLine points={shownTrail} driven={completed ? 0 : nav.drivenIndex} />
        <RouteMarkers paradas={paradas} doneIds={validDone} skippedIds={skippedIds} nextId={next?.id ?? null} />
      </MapView>

      <div ref={topPanel} className="absolute top-0 inset-x-0 z-[1000] max-w-[430px] mx-auto p-md pt-[calc(var(--spacing-md)+var(--safe-top))]">
        <div className="bg-surface-lowest/95 border border-outline-variant rounded-md p-md flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <div className="flex items-center gap-sm min-w-0">
              <button
                type="button"
                onClick={() => navigate('/')}
                aria-label="Volver al calendario"
                className="w-12 h-12 rounded-full bg-surface-container-low border border-outline inline-flex items-center justify-center shrink-0"
              >
                <Icon name="arrow_back" className="text-[20px]" />
              </button>
              <h1 ref={heading} tabIndex={-1} className="font-title text-title-md uppercase line-clamp-2 break-words">{ruta.nombre}</h1>
            </div>
            <div className="flex items-center gap-sm shrink-0">
              <AvisoButton screen="En modo ruta" />
              <button
                type="button"
                onClick={voice.toggleMuted}
                aria-label={voice.muted ? 'Activar la voz' : 'Silenciar la voz'}
                className={`w-12 h-12 inline-flex items-center justify-center rounded-full border border-outline ${voice.muted ? 'bg-surface-container-high text-on-surface-variant' : 'bg-secondary-container text-on-surface'}`}
              >
                <Icon name={voice.muted ? 'volume_off' : 'volume_up'} className="text-[24px]" />
              </button>
            </div>
          </div>
          <div className="flex items-center gap-md">
            <span className="text-label-lg tabular-nums whitespace-nowrap">
              {collected} de {total} hechas{skippedIds.length > 0 && `, ${skippedIds.length} sin recoger`}
            </span>
            <div
              className="flex-1 h-3 rounded-full bg-surface-container border border-outline overflow-hidden"
              role="progressbar"
              aria-label="Paradas hechas"
              aria-valuemin={0}
              aria-valuemax={total}
              aria-valuenow={validDone.length}
              aria-valuetext={`${validDone.length} de ${total}`}
            >
              <div className="h-full bg-primary" style={{ width: `${total ? (validDone.length / total) * 100 : 0}%` }} />
            </div>
          </div>
        </div>

        {!completed && nav.turn && (
          <div className="mt-sm bg-primary text-on-primary rounded-md px-md py-sm flex items-center gap-md">
            <Icon name={TURN_VIEW[nav.turn.kind].icon} className="text-[56px] short:text-[40px] shrink-0" />
            <div className="min-w-0">
              <p className="text-distance tabular-nums">{formatDistance(nav.turn.distance)}</p>
              <p className="text-title-md font-semibold">{TURN_VIEW[nav.turn.kind].label}</p>
            </div>
          </div>
        )}
        {!completed && nav.offRoute && (
          <div role="alert" className="alert mt-sm">
            <Icon name="wrong_location" className="text-[22px] shrink-0" />
            <span>Te has salido de la ruta. Vuelve a la línea azul o usa Maps.</span>
          </div>
        )}
        {!completed && goingToStart && position && (
          <div role="status" className="mt-sm bg-surface-lowest/95 border border-outline-variant rounded-md px-md py-sm flex items-center gap-sm text-label-lg">
            <Icon name="route" className="text-[22px] text-primary shrink-0" />
            <span>Ve hasta la línea azul: la guía empieza ahí.</span>
          </div>
        )}
        {!completed && voice.blocked && (
          <button type="button" onClick={voice.unlock} className="btn-secondary w-full mt-sm">
            <Icon name="volume_up" className="text-[22px]" />
            Activar voz
          </button>
        )}
      </div>

      <div className="absolute bottom-0 inset-x-0 z-[1000] max-w-[430px] mx-auto flex flex-col gap-sm pointer-events-none">
        <div className="flex items-end justify-between px-md">
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="pointer-events-auto px-sm rounded-sm bg-surface-lowest/90 text-[12px] leading-[24px]">
            © OpenStreetMap
          </a>
          <div className="pointer-events-auto flex gap-sm">
            <button type="button" onClick={() => map.current?.zoomOut()} aria-label="Alejar el mapa" className="btn-map">
              <Icon name="remove" className="text-[24px]" />
            </button>
            <button type="button" onClick={() => map.current?.zoomIn()} aria-label="Acercar el mapa" className="btn-map">
              <Icon name="add" className="text-[24px]" />
            </button>
            <button
              type="button"
              onClick={() => setFollowing(true)}
              disabled={!position}
              aria-label="Centrar mapa en mi posición y seguirme"
              aria-pressed={following}
              className={`btn-map ${following ? 'border-primary text-primary' : ''}`}
            >
              <Icon name="my_location" className="text-[24px]" />
            </button>
          </div>
        </div>

        <section ref={bottomPanel} className="pointer-events-auto max-h-[56dvh] overflow-y-auto overscroll-contain bg-surface-lowest border-t border-outline-variant rounded-t-lg px-lg pt-md pb-[max(16px,env(safe-area-inset-bottom))] flex flex-col gap-md short:gap-sm">
          {problem && (
            <div role="alert" className="alert">
              <Icon name="location_off" className="text-[18px] shrink-0" />
              <span>{problem}</span>
            </div>
          )}
          {status === 'denied' && <button type="button" onClick={retry} className="btn-secondary w-full">Reintentar</button>}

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
          {wakeLock === 'failed' && !completed && (
            // On a short phone it goes to the end: above, it pushed "Parada hecha" off the screen.
            <div role="alert" className="alert short:order-last">
              <Icon name="screen_lock_portrait" className="text-[20px] shrink-0" />
              <span>El móvil puede apagar la pantalla y cortar la guía. Alarga el tiempo de pantalla en los ajustes.</span>
            </div>
          )}
          {!hasGuide && !completed && total > 0 && !recorder.limitReached && (
            <p className="inline-flex items-center gap-sm text-label-sm tabular-nums">
              <span className="w-3 h-3 rounded-full bg-error shrink-0" aria-hidden="true" />
              Grabando el recorrido para guiarte otro día: {formatDistance(trailLength(recorder.points))}
            </p>
          )}

          {/* The guest is always refused: that is expected, so it is neither an error nor worth retrying. */}
          {historyFailed && readOnly && (
            <p role="status" className="flex items-center gap-sm text-body-md text-on-surface-variant">
              <Icon name="visibility" className="text-[22px] text-primary shrink-0" />
              Modo invitado: este recorrido no se guarda en el historial.
            </p>
          )}

          {historyFailed && !readOnly && (
            <>
              <div role="alert" className="alert">
                <Icon name="error" className="text-[18px] shrink-0" />
                <span>No se ha podido guardar en el historial.</span>
              </div>
              {completed && <button type="button" onClick={() => void record()} className="btn-secondary w-full">Reintentar</button>}
            </>
          )}

          {total === 0 && <p className="text-on-surface-variant">Esta ruta no tiene paradas. Edítala para añadir alguna.</p>}

          {incidentNotice && (
            <p role="status" className="flex items-center gap-sm text-label-lg">
              <Icon name="check_circle" className="text-[24px] text-primary shrink-0" />
              Incidencia guardada
            </p>
          )}

          {completed && (
            <>
              {doneRow}
              <div className="flex flex-col items-center text-center gap-sm">
                <PulpoParty className="w-[132px] short:w-[92px]" />
                <h2 className="text-headline-lg-mobile">Ruta completada</h2>
                <p className="text-body-md text-on-surface-variant">{skippedIds.length === 0 ? `Has recogido las ${total} paradas de ${ruta.nombre}.` : `Has recogido ${collected} de las ${total} paradas de ${ruta.nombre}. Lo que ha quedado sin recoger está en Incidencias.`}</p>
              </div>
              {hasNewTrail ? (
                <>
                  <button type="button" onClick={saveAndLeave} disabled={saving} className="btn-primary min-h-14 disabled:opacity-60">
                    <Icon name="save" className="text-[22px]" />
                    {saving ? 'Guardando…' : 'Guardar recorrido y volver'}
                  </button>
                  <button type="button" onClick={() => setDiscarding('leave')} disabled={saving} className="btn-secondary w-full">Volver sin guardar el recorrido</button>
                </>
              ) : (
                <Link to="/" className="btn-primary">Volver al calendario</Link>
              )}
              <div className="flex gap-sm">
                <button
                  type="button"
                  onClick={() => (hasNewTrail ? setDiscarding('repeat') : repeatRoute())}
                  className="btn-secondary flex-1 px-sm"
                >
                  <Icon name="replay" className="text-[20px]" />
                  Repetir ruta
                </button>
                {lastDone && !skipped[lastDone.id] && (
                  <button type="button" onClick={() => openIncident()} className="btn-secondary flex-1 px-sm">
                    <Icon name="report" className="text-[20px]" />
                    Incidencia
                    <span className="sr-only"> en la última parada</span>
                  </button>
                )}
              </div>
            </>
          )}

          {passed.length > 0 && (
            <div className="rounded-md border border-error px-md py-sm flex flex-col gap-xs">
              <p role="status" className="flex items-center gap-sm text-label-lg">
                <Icon name="wrong_location" className="text-[24px] text-error shrink-0" />
                <span className="line-clamp-2 min-w-0 break-words">
                  Sin marcar: {passed[0].nombre?.trim() || `Parada ${passed[0].orden}`}
                  {passed.length > 1 && ` y ${passed.length - 1} más`}
                </span>
              </p>
              <div className="flex gap-sm">
                <button type="button" onClick={() => nav.manualDone(passed[0].id)} className="btn-secondary flex-1 px-sm">
                  <Icon name="check_circle" className="text-[22px] shrink-0" />
                  Hecha
                </button>
                <button type="button" onClick={() => openIncident(passed[0])} className="btn-secondary flex-1 px-sm">
                  <Icon name="report" className="text-[22px] shrink-0" />
                  Incidencia
                </button>
              </div>
            </div>
          )}

          {next && (
            <>
              {/* One notice at a time: with a missed stop, the space is for it. */}
              {passed.length === 0 && doneRow}
              <div className="flex items-center gap-md">
                <span className="w-14 h-14 rounded-full bg-primary text-on-primary flex items-center justify-center text-[24px] font-bold tabular-nums shrink-0" aria-hidden="true">
                  {next.orden}
                </span>
                <div className="flex-1 min-w-0">
                  <h2 className="font-title text-headline-md line-clamp-2 break-words">
                    <span className="sr-only">Siguiente parada: </span>
                    {next.nombre?.trim() || `Parada ${next.orden}`}
                  </h2>
                  <p className="text-distance text-primary tabular-nums">
                    <span className="sr-only">Distancia: </span>
                    {distance !== null ? formatDistance(distance) : problem ? 'Sin GPS' : 'Buscando GPS…'}
                  </p>
                </div>
                <button type="button" onClick={() => openIncident()} className="self-start min-w-14 min-h-14 px-sm rounded-md bg-surface-container-high border border-outline flex flex-col items-center justify-center text-label-sm shrink-0">
                  <Icon name="report" className="text-[24px]" />
                  Incidencia
                </button>
              </div>
              {next.nota && (
                <p className="flex items-start gap-sm text-body-md">
                  <Icon name="sticky_note_2" className="text-[22px] text-primary shrink-0" />
                  <span className="line-clamp-3 min-w-0 break-words"><span className="sr-only">Nota: </span>{next.nota}</span>
                </p>
              )}
              {/* The two buttons never swap places: only the highlight moves to the one that matters now. */}
              <div className="flex flex-col short:flex-row gap-sm">
                <button type="button" onClick={() => nav.manualDone(next.id)} className={`${mapsMatters ? 'btn-secondary w-full' : 'btn-primary'} min-h-16 short:px-sm`}>
                  <Icon name="check_circle" className="text-[24px]" />
                  Parada hecha
                </button>
                {mapsTarget && (
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${mapsTarget.lat},${mapsTarget.lng}&travelmode=driving&dir_action=navigate`}
                    target="_blank"
                    rel="noreferrer"
                    className={`${mapsMatters ? 'btn-primary' : 'btn-secondary w-full'} short:px-sm`}
                  >
                    <Icon name="map" className="text-[24px]" />
                    {toTrailStart ? 'Ir al inicio con Maps' : mapsMatters ? 'Ir a la parada con Maps' : 'Abrir en Maps'}
                  </a>
                )}
              </div>
            </>
          )}

          {!completed && validDone.length > 0 && (
            // Quieter than the other two: it is used once a day at most.
            <button type="button" onClick={() => setEnding(true)} className="self-center min-h-12 px-lg inline-flex items-center gap-sm text-label-lg text-on-surface-variant">
              <Icon name="flag" className="text-[20px]" />
              Terminar jornada
            </button>
          )}
        </section>
      </div>

      {incidentFor && <IncidenciaSheet paradas={incidentFor} onSave={saveIncident} onCancel={() => setIncidentFor(null)} />}
      {ending && !completed && (
        <ConfirmDialog
          tone="primary"
          title="¿Terminar la jornada?"
          message={`Se guarda en el historial como incompleta: ${total - validDone.length === 1 ? 'queda 1 parada' : `quedan ${total - validDone.length} paradas`} sin marcar. La próxima vez, la ruta empieza de cero.`}
          confirmLabel={hasNewTrail ? 'Terminar y guardar recorrido' : 'Terminar jornada'}
          discardLabel={hasNewTrail ? 'Terminar sin guardar el recorrido' : undefined}
          onDiscard={() => void endRun(false)}
          cancelLabel="Seguir en la ruta"
          busy={closing}
          busyLabel="Guardando…"
          onConfirm={() => void endRun(hasNewTrail)}
          onCancel={() => setEnding(false)}
        />
      )}
      {discarding && (
        <ConfirmDialog
          title="¿Descartar el recorrido grabado?"
          message={`Has grabado ${formatDistance(trailLength(recorder.points))} y no está guardado. No se puede deshacer.`}
          confirmLabel={discarding === 'repeat' ? 'Descartar y repetir' : 'Descartar y volver'}
          onConfirm={discarding === 'repeat' ? repeatRoute : leaveWithoutSaving}
          onCancel={() => setDiscarding(null)}
        />
      )}
      {(saving || closing) && <LoadingOverlay message={closing ? 'Guardando jornada…' : 'Guardando recorrido…'} />}
      {guard.asking && !completed && (
        <ConfirmDialog
          tone="primary"
          title="¿Salir a mitad de la ruta?"
          message={`Quedan ${total - validDone.length} paradas. Lo grabado se queda en este móvil y, al volver, sigues donde estabas. Fuera de esta pantalla no se graba.`}
          confirmLabel="Salir y seguir después"
          cancelLabel="Seguir en la ruta"
          onConfirm={leave}
          onCancel={guard.stay}
        />
      )}
      {guard.asking && completed && (
        <ConfirmDialog
          title="¿Guardar el recorrido grabado?"
          message={`Has grabado ${formatDistance(trailLength(recorder.points))}. Te guiará la próxima vez.`}
          confirmLabel="Guardar y salir"
          tone="primary"
          busy={saving}
          busyLabel="Guardando…"
          discardLabel="Salir sin guardar"
          onDiscard={leaveWithoutSaving}
          cancelLabel="Quedarme aquí"
          onConfirm={saveAndLeave}
          onCancel={guard.stay}
        />
      )}
    </div>
  )
}
