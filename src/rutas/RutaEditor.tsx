import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { AvisoButton } from '../avisos/AvisoButton'
import { firestoreErrorMessage, saveErrorMessage } from '../firebase/errors'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useLeaveGuard } from '../components/useLeaveGuard'
import { Icon } from '../components/Icon'
import { LoadingOverlay } from '../components/LoadingOverlay'
import { prefersReducedMotion } from '../components/motion'
import { useScreen } from '../components/useScreen'
import { formatDistance, trailLength } from '../mapa/geo'
import { gpsProblemMessage } from '../mapa/gpsMessages'
import { MapView } from '../mapa/MapView'
import { FitToStops, FlyToTarget, MapPressHandler, StopMarkers, type FocusTarget } from '../mapa/StopMarkers'
import { TrackLine } from '../mapa/TrackLine'
import { useGeolocation } from '../mapa/useGeolocation'
import { MAX_TRACK_POINTS, useTrackRecorder } from '../mapa/useTrackRecorder'
import { insertionIndex } from '../modo-ruta/guidance'
import { clearProgress } from '../modo-ruta/useRouteProgress'
import { useWakeLock } from '../modo-ruta/useWakeLock'
import type { Parada, PuntoRastro } from '../types'
import { clearDraft, saveDraft } from './draft'
import { ParadaSheet } from './ParadaSheet'
import { cleanParadas, createParada, renumber } from './paradasUtils'
import { createRuta, deleteRuta, newRutaRef, updateRuta } from './rutasService'

// Above this GPS accuracy radius (metres) the driver is warned before marking a stop.
const MAX_GOOD_ACCURACY = 30
// Two taps this close together (ms) are one bouncing finger, not two bins.
const DOUBLE_TAP_MS = 1500
const HINT_MS = 5000

// Stable reference: a new [] on every render would make the trail look modified.
const NO_TRACK: PuntoRastro[] = []

interface Props {
  /** Present when editing an existing route. */
  rutaId?: string
  initialNombre?: string
  initialParadas?: Parada[]
  initialRastro?: PuntoRastro[]
  /** When the route was last updated (ms). */
  base?: number | null
  /** The initial data is an unsaved draft: leaving without saving would lose it. */
  recovered?: boolean
  /** The trail too was recorded in that draft. */
  recoveredTrack?: boolean
  /** Only its owner can delete a route, not even the administrator. */
  canDelete?: boolean
}

export function RutaEditor({ rutaId, initialNombre = '', initialParadas = [], initialRastro = NO_TRACK, base = null, recovered = false, recoveredTrack = false, canDelete = false }: Props) {
  const navigate = useNavigate()
  const { user } = useAuth()
  // Generated once, so a retried save rewrites the same document.
  const [newRef] = useState(newRutaRef)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const renameButton = useRef<HTMLButtonElement>(null)
  /** The name to go back to while its field is open; null while the name is shown as a title. */
  const [nameBefore, setNameBefore] = useState<string | null>(initialNombre.trim() ? null : '')
  const nameOpen = nameBefore !== null
  const isEditing = Boolean(rutaId)
  const heading = useScreen(isEditing ? 'Editar ruta' : 'Nueva ruta')
  const [recording, setRecording] = useState(false)
  const [confirmNewTrack, setConfirmNewTrack] = useState(false)
  const [confirmNoTrack, setConfirmNoTrack] = useState(false)
  const [confirmFinish, setConfirmFinish] = useState(false)
  // A trail recorded on this screen can be continued; one saved another day would jump across the map.
  const [recordedHere, setRecordedHere] = useState(recoveredTrack)
  const [following, setFollowing] = useState(true)
  const wakeLock = useWakeLock(recording)
  const recorder = useTrackRecorder(initialRastro)
  const { points } = recorder
  // While recording, every GPS fix is offered to the recorder, which applies the distance and accuracy rules.
  const { position, status, retry } = useGeolocation((fix) => {
    if (recording) recorder.add(fix)
  })
  const [recenterKey, setRecenterKey] = useState(0)
  const [nombre, setNombre] = useState(initialNombre)
  const [paradas, setParadas] = useState<Parada[]>(initialParadas)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  /** The stop of the list that shows its actions. */
  const [openId, setOpenId] = useState<string | null>(null)
  const [lastAddedId, setLastAddedId] = useState<string | null>(null)
  /** The stop whose name and note are being written. */
  const [describingId, setDescribingId] = useState<string | null>(null)
  const lastMark = useRef(0)
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null)
  const mapSectionRef = useRef<HTMLDivElement>(null)
  const [confirmLowAccuracy, setConfirmLowAccuracy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [holdHint, setHoldHint] = useState(false)
  const [lastDeleted, setLastDeleted] = useState<{ parada: Parada; index: number } | null>(null)

  const problem = gpsProblemMessage(status)
  const selected = paradas.find((p) => p.id === selectedId) ?? null
  // Null again as soon as that stop is deleted, which hides the confirmation card.
  const lastAdded = paradas.find((p) => p.id === lastAddedId) ?? null
  const describing = paradas.find((p) => p.id === describingId) ?? null

  // On a route that already has its trail, the stop goes where the trail passes by it. While driving
  // the route for the first time the order is the one in which they are marked.
  function addStop(lat: number, lng: number, byGps: boolean) {
    const inOrder = recording || (byGps && recordedHere)
    const index = inOrder ? paradas.length : insertionIndex(points, paradas, { lat, lng })
    const added = createParada(lat, lng, index + 1)
    setParadas((prev) => renumber([...prev.slice(0, index), added, ...prev.slice(index)]))
    setLastAddedId(added.id)
    setLastDeleted(null)
    // "Marca al menos una parada" no longer applies.
    setSaveError(null)
    // Lets the driver notice without looking at the screen. Missing on iPhone.
    navigator.vibrate?.(80)
  }

  function moveStop(id: string, lat: number, lng: number) {
    setParadas((prev) => prev.map((p) => (p.id === id ? { ...p, lat, lng } : p)))
  }

  function removeStop(id: string) {
    setParadas((prev) => renumber(prev.filter((p) => p.id !== id)))
    setSelectedId((current) => (current === id ? null : current))
    setOpenId((current) => (current === id ? null : current))
  }

  function deleteStop(id: string) {
    const index = paradas.findIndex((p) => p.id === id)
    if (index === -1) return
    setLastDeleted({ parada: paradas[index], index })
    setLastAddedId(null)
    removeStop(id)
  }

  function restoreStop() {
    if (!lastDeleted) return
    const { parada, index } = lastDeleted
    setParadas((prev) => renumber([...prev.slice(0, index), parada, ...prev.slice(index)]))
    setLastDeleted(null)
  }

  useEffect(() => {
    if (!holdHint) return
    const timer = setTimeout(() => setHoldHint(false), HINT_MS)
    return () => clearTimeout(timer)
  }, [holdHint])

  function placeSelected(lat: number, lng: number): boolean {
    if (!selectedId) return false
    moveStop(selectedId, lat, lng)
    setSelectedId(null)
    return true
  }

  // Adding takes a held finger: the map is touched by accident too often while driving.
  function handleMapTap(lat: number, lng: number) {
    if (!placeSelected(lat, lng)) setHoldHint(true)
  }

  function handleMapHold(lat: number, lng: number) {
    setNotice(null)
    setHoldHint(false)
    if (!placeSelected(lat, lng)) addStop(lat, lng, false)
  }

  function markCurrentPosition() {
    if (Date.now() - lastMark.current < DOUBLE_TAP_MS) return
    setNotice(null)
    if (!position) {
      setNotice(
        status === 'searching'
          ? 'Aún no hay señal GPS. Espera un momento o mantén el dedo en el mapa para añadir la parada.'
          : 'No hay posición GPS disponible. Mantén el dedo en el mapa para añadir la parada.',
      )
      return
    }
    if (position.accuracy > MAX_GOOD_ACCURACY) {
      setConfirmLowAccuracy(true)
      return
    }
    lastMark.current = Date.now()
    addStop(position.lat, position.lng, true)
  }

  function toggleSelect(id: string) {
    setSelectedId((current) => (current === id ? null : id))
  }

  // From the list the map may be off screen, and moving a stop needs it (scroll-mt keeps it clear of
  // the sticky header).
  function adjustStop(p: Parada) {
    setSelectedId(p.id)
    showOnMap(p)
    mapSectionRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }

  function shiftStop(id: string, step: -1 | 1) {
    setParadas((prev) => {
      const from = prev.findIndex((p) => p.id === id)
      const to = from + step
      if (from === -1 || to < 0 || to >= prev.length) return prev
      const next = [...prev]
      ;[next[from], next[to]] = [next[to], next[from]]
      return renumber(next)
    })
  }

  function showOnMap(p: Parada) {
    setFollowing(false)
    setFocusTarget({ lat: p.lat, lng: p.lng })
  }

  // The list stays where it is: its buttons must not move away from the finger.
  function toggleOpen(p: Parada) {
    // Its card would take the space of the list.
    setLastAddedId(null)
    setOpenId((current) => (current === p.id ? null : p.id))
    if (openId !== p.id) showOnMap(p)
  }

  // Compared against the loaded route so that leaving without changes never asks.
  const [initialStopsSnapshot] = useState(() => JSON.stringify(initialParadas))
  const trackChanged = recoveredTrack || (points !== initialRastro && !(points.length === 0 && initialRastro.length === 0))
  const dirty = useMemo(
    () => recovered || nombre !== initialNombre || JSON.stringify(paradas) !== initialStopsSnapshot || trackChanged,
    [recovered, nombre, initialNombre, paradas, initialStopsSnapshot, trackChanged],
  )

  const guard = useLeaveGuard(dirty)
  const isEmpty = !isEditing && paradas.length === 0 && points.length === 0 && !nombre.trim()
  useEffect(() => {
    if (!dirty || isEmpty) clearDraft(rutaId)
    // The trail can be large: it is only copied when it is not the saved one.
    else saveDraft({ nombre, paradas, ...((!rutaId || trackChanged) && { rastro: points }), base }, rutaId)
  }, [rutaId, dirty, isEmpty, trackChanged, nombre, paradas, points, base])

  const trailMeters = useMemo(() => trailLength(points), [points])
  const hasTrack = points.length >= 2

  function startRecording() {
    setRecording(true)
    setRecordedHere(true)
    setFollowing(true)
    setSelectedId(null)
    setConfirmNewTrack(false)
  }

  function requestRecording() {
    if (points.length > 0) setConfirmNewTrack(true)
    else startRecording()
  }

  function recenter() {
    setFollowing(true)
    setRecenterKey((k) => k + 1)
  }

  function leave() {
    clearDraft(rutaId)
    guard.leave()
  }

  function keepName(event: FormEvent) {
    event.preventDefault()
    if (!nombre.trim()) {
      setNameError('Escribe un nombre, por ejemplo Ruta 5.')
      return
    }
    setNombre(nombre.trim())
    closeName()
  }

  function closeName() {
    setNameError(null)
    setNameBefore(null)
    // The button that had the focus is gone.
    requestAnimationFrame(() => renameButton.current?.focus({ preventScroll: true }))
  }

  function openName() {
    setNameBefore(nombre)
    requestAnimationFrame(() => nameInput.current?.focus())
  }

  function canSave(): boolean {
    setSaveError(null)
    if (!nombre.trim()) {
      setNameError('Escribe un nombre para guardar la ruta, por ejemplo Ruta 5.')
      nameInput.current?.focus()
      return false
    }
    if (paradas.length === 0) {
      setSaveError('Marca al menos una parada antes de guardar.')
      return false
    }
    return true
  }

  async function save(withoutTrack = false) {
    const cleanName = nombre.trim()
    setConfirmNoTrack(false)
    if (!canSave()) return
    if (!user) {
      setConfirmFinish(false)
      setSaveError('La sesión ha caducado. Vuelve a iniciar sesión.')
      return
    }
    if (!isEditing && !hasTrack && !withoutTrack) {
      setConfirmNoTrack(true)
      return
    }
    setSaving(true)
    try {
      // Without network it also goes on: the route stays on the phone and the list says it is not sent yet.
      if (rutaId) await updateRuta(rutaId, cleanName, cleanParadas(paradas), recorder.points, base)
      else await createRuta(newRef, cleanName, user.uid, cleanParadas(paradas), recorder.points)
      clearDraft(rutaId)
      guard.allow()
      navigate('/rutas', { replace: true })
    } catch (err) {
      // Stops stay in memory so nothing is lost; the driver can retry.
      setSaveError(saveErrorMessage(err))
    } finally {
      setSaving(false)
      setConfirmFinish(false)
    }
  }

  async function remove(id: string) {
    setDeleting(true)
    setSaveError(null)
    try {
      await deleteRuta(id)
      // Places visited must not stay on the phone without their route.
      clearProgress(id)
      clearDraft(id)
      guard.allow()
      navigate('/rutas', { replace: true })
    } catch (err) {
      setSaveError(firestoreErrorMessage(err))
    } finally {
      setDeleting(false)
      setConfirmDelete(false)
    }
  }

  const markButton = (className: string) => (
    <button type="button" onClick={markCurrentPosition} className={className}>
      <Icon name="add_location_alt" className="text-[24px] shrink-0" />
      Marcar parada
    </button>
  )
  const saveButton = (className: string) => (
    <button type="button" onClick={() => save()} disabled={saving} className={className}>
      <Icon name="save" className="text-[24px] shrink-0" />
      {saving ? 'Guardando…' : 'Guardar ruta'}
    </button>
  )

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <header className="sticky top-0 z-[1100] bg-surface border-b border-outline-variant px-lg narrow:px-md pb-sm pt-[calc(var(--spacing-sm)+var(--safe-top))] flex items-center justify-between gap-sm">
        <div className="flex items-center gap-sm min-w-0">
          <button
            type="button"
            onClick={() => navigate('/rutas')}
            aria-label="Volver a las rutas"
            className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low border border-outline shrink-0"
          >
            <Icon name="arrow_back" className="text-[24px]" />
          </button>
          <h1 ref={heading} tabIndex={-1} className="font-title text-title-md whitespace-nowrap">{isEditing ? 'Editar ruta' : 'Nueva ruta'}</h1>
        </div>
        <div className="flex items-center gap-sm shrink-0">
          <span className="text-label-lg narrow:text-label-sm tabular-nums whitespace-nowrap">
            {paradas.length} {paradas.length === 1 ? 'parada' : 'paradas'}
          </span>
          <AvisoButton screen={recording ? 'Grabando una ruta' : isEditing ? 'Editando una ruta' : 'Creando una ruta'} />
        </div>
      </header>

      <div ref={mapSectionRef} className="relative w-full h-[46dvh] min-h-[280px] scroll-mt-[calc(64px+var(--safe-top))] border-b border-outline-variant overflow-hidden">
        <MapView
          label="Mapa para añadir y mover paradas"
          position={position}
          recenterKey={recenterKey}
          autoCenter={initialParadas.length === 0}
          follow={{ active: recording && following, onDrag: () => setFollowing(false) }}
          className="absolute inset-0"
        >
          <FitToStops paradas={initialParadas} />
          <TrackLine points={points} />
          <FlyToTarget target={focusTarget} />
          <MapPressHandler onTap={handleMapTap} onHold={handleMapHold} />
          <StopMarkers paradas={paradas} selectedId={selectedId} onMove={moveStop} onSelect={toggleSelect} />
        </MapView>

        <div className="absolute top-md left-md right-[72px] z-[1000] flex flex-col items-start gap-sm pointer-events-none">
          {(recording || hasTrack) && (
            <p className="inline-flex items-center gap-sm px-md py-xs rounded-full bg-surface-lowest border border-outline text-label-sm tabular-nums">
              {recording && <span className="w-3 h-3 rounded-full bg-error shrink-0" aria-hidden="true" />}
              {recording ? 'Grabando' : 'Rastro grabado'}: {formatDistance(trailMeters)}
            </p>
          )}
          {position && position.accuracy > MAX_GOOD_ACCURACY && (
            <p className="px-md py-xs rounded-full bg-surface-lowest border border-outline text-label-sm tabular-nums">
              Señal GPS floja: ±{Math.round(position.accuracy)}&nbsp;m
            </p>
          )}
          {holdHint && (
            <p role="status" className="px-md py-xs rounded-md bg-surface-lowest border border-primary text-label-sm">
              Mantén el dedo en el mapa para añadir una parada
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={recenter}
          disabled={!position}
          aria-label="Centrar mapa en mi posición"
          className="absolute bottom-xl right-md z-[1000] w-12 h-12 rounded-full bg-surface-lowest border border-outline inline-flex items-center justify-center disabled:opacity-50"
        >
          <Icon name="my_location" className="text-[24px]" />
        </button>
      </div>

      <main className="flex-1 px-lg py-lg flex flex-col gap-lg">
        {problem && (
          <div role="alert" className="alert">
            <Icon name="location_off" className="text-[20px] shrink-0" />
            <span>{problem} Puedes añadir paradas manteniendo el dedo en el mapa.</span>
          </div>
        )}
        {status === 'denied' && <button type="button" onClick={retry} className="btn-secondary w-full">Reintentar</button>}
        {recording && wakeLock === 'failed' && (
          <div role="alert" className="alert">
            <Icon name="screen_lock_portrait" className="text-[20px] shrink-0" />
            <span>El móvil puede apagar la pantalla y cortar la grabación. Alarga el tiempo de pantalla en los ajustes.</span>
          </div>
        )}
        {recorder.limitReached && (
          <div role="alert" className="alert">
            <Icon name="warning" className="text-[20px] shrink-0" />
            <span>Se ha alcanzado el límite de {MAX_TRACK_POINTS.toLocaleString('es-ES')} puntos y la grabación se ha detenido. Las paradas se guardan igualmente.</span>
          </div>
        )}

        {!nameOpen && (
          <div className="flex items-center justify-between gap-sm">
            {/* Capitals only on screen: the name is stored as it was written. */}
            <h2 className="font-title text-title-lg uppercase break-words min-w-0">{nombre}</h2>
            <button ref={renameButton} type="button" onClick={openName} aria-label="Cambiar el nombre de la ruta" className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-high shrink-0">
              <Icon name="edit" className="text-[24px]" />
            </button>
          </div>
        )}
        {nameOpen && (
          <form onSubmit={keepName} className="flex flex-col gap-sm">
            <label htmlFor="route-name" className="text-label-lg">Nombre de la ruta</label>
            <div className="flex items-center gap-sm">
              <input
                ref={nameInput}
                id="route-name"
                name="route-name"
                type="text"
                value={nombre}
                onChange={(e) => {
                  setNombre(e.target.value)
                  setNameError(null)
                }}
                placeholder="Ej. Ruta 5"
                maxLength={60}
                autoComplete="off"
                enterKeyHint="done"
                aria-invalid={nameError !== null}
                aria-describedby={nameError ? 'route-name-error' : undefined}
                className={`field flex-1 min-w-0 scroll-mt-[calc(80px+var(--safe-top))] ${nameError ? 'border-error' : ''}`}
              />
              {nameBefore && (
                <button
                  type="button"
                  onClick={() => {
                    setNombre(nameBefore)
                    closeName()
                  }}
                  aria-label="Cancelar"
                  className="inline-flex items-center justify-center w-12 h-12 rounded-full shrink-0 border border-outline"
                >
                  <Icon name="close" className="text-[24px]" />
                </button>
              )}
              <button type="submit" aria-label="Guardar nombre" className="inline-flex items-center justify-center w-12 h-12 rounded-full shrink-0 bg-surface-container-high border border-outline text-primary">
                <Icon name="check" className="text-[24px]" />
              </button>
            </div>
            {nameError && <p id="route-name-error" role="alert" className="text-label-sm text-error">{nameError}</p>}
          </form>
        )}

        <section className="flex flex-col gap-sm">
          <h2 className="font-body text-label-lg">Paradas</h2>

          {paradas.length === 0 && (
            <p className="text-body-md text-on-surface-variant">
              {isEditing || hasTrack || recording
                ? 'Aún no hay paradas. Pulsa “Marcar parada” al llegar a cada cubo o mantén el dedo en el mapa.'
                : 'Pulsa “Empezar a grabar” al salir y “Marcar parada” en cada cubo. También puedes mantener el dedo en el mapa.'}
            </p>
          )}

          {/* Newest first on screen only: the stored array keeps the collection order. */}
          <ol reversed className="flex flex-col gap-sm">
            {[...paradas].reverse().map((p) => {
              const isSelected = p.id === selectedId
              const isOpen = p.id === openId
              return (
                <li
                  key={p.id}
                  className={`[content-visibility:auto] [contain-intrinsic-size:auto_66px] flex flex-col gap-sm rounded-md p-sm border ${
                    isSelected || isOpen ? 'border-primary bg-surface-container' : 'border-outline-variant bg-surface-container-low'
                  }`}
                >
                  <button type="button" onClick={() => toggleOpen(p)} aria-expanded={isOpen} className="w-full min-h-12 px-xs flex items-center gap-md text-left">
                    <span className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center font-mono text-[16px] shrink-0">
                      <span className="sr-only">Parada </span>
                      {p.orden}
                    </span>
                    {/* The number is already in the circle, so a custom name replaces the "Parada N" label. */}
                    <span className="flex-1 min-w-0 text-label-lg break-words">
                      {p.nombre?.trim() || `Parada ${p.orden}`}
                      {p.nota?.trim() && (
                        <span className="flex items-start gap-xs text-label-sm font-normal text-on-surface-variant">
                          <Icon name="sticky_note_2" className="text-[18px] shrink-0" />
                          <span className={`min-w-0 break-words ${isOpen ? '' : 'line-clamp-2'}`}><span className="sr-only">Nota: </span>{p.nota}</span>
                        </span>
                      )}
                    </span>
                    <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="text-[24px] text-on-surface-variant shrink-0" />
                  </button>
                  {isOpen && (
                    <div className="grid grid-cols-2 gap-sm">
                      <button type="button" onClick={() => setDescribingId(p.id)} className="btn-secondary col-span-2 px-sm">
                        <Icon name="edit" className="text-[22px] shrink-0" />
                        Nombre y nota
                      </button>
                      <button type="button" onClick={() => shiftStop(p.id, -1)} disabled={p.orden === 1} className="btn-secondary px-sm disabled:opacity-50">
                        <Icon name="remove" className="text-[22px] shrink-0" />
                        Una antes
                      </button>
                      <button type="button" onClick={() => shiftStop(p.id, 1)} disabled={p.orden === paradas.length} className="btn-secondary px-sm disabled:opacity-50">
                        <Icon name="add" className="text-[22px] shrink-0" />
                        Una después
                      </button>
                      <button type="button" onClick={() => adjustStop(p)} className="btn-secondary px-sm">
                        <Icon name="edit_location_alt" className="text-[22px] shrink-0" />
                        Mover
                        <span className="sr-only"> en el mapa</span>
                      </button>
                      <button type="button" onClick={() => deleteStop(p.id)} className="btn-secondary px-sm text-error">
                        <Icon name="delete" className="text-[22px] shrink-0" />
                        Borrar
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        </section>

        {canDelete && !recording && (
          <button type="button" onClick={() => setConfirmDelete(true)} className="self-center min-h-12 px-lg inline-flex items-center gap-sm text-label-lg text-error">
            <Icon name="delete" className="text-[20px]" />
            Borrar ruta
          </button>
        )}
      </main>

      {/* Sticky rather than fixed: it takes its own space, so it never covers the end of the list. */}
      <div className="sticky tiny:static bottom-0 z-[1100] bg-surface-lowest border-t border-outline-variant px-lg pt-md pb-[max(12px,env(safe-area-inset-bottom))] flex flex-col gap-sm">
        {selected ? (
          <div className="flex items-center justify-between gap-sm">
            <p role="status" className="text-label-lg">Toca el mapa donde va la parada {selected.orden}, o arrástrala</p>
            <button type="button" onClick={() => setSelectedId(null)} className="min-h-12 px-md text-label-lg text-primary shrink-0">Listo</button>
          </div>
        ) : lastAdded ? (
          // Nothing to fill in here: the next stop can be marked straight away.
          <div className="flex flex-col gap-xs">
            <div className="flex items-center justify-between gap-sm">
              <p role="status" className="inline-flex items-center gap-sm text-label-lg text-primary min-w-0">
                <Icon name="check_circle" className="text-[24px] shrink-0" />
                <span className="line-clamp-2 min-w-0 break-words">
                  {lastAdded.nombre?.trim() ? `${lastAdded.orden}. ${lastAdded.nombre}` : lastAdded.orden === paradas.length ? `Parada ${lastAdded.orden} añadida` : `Añadida como parada ${lastAdded.orden}`}
                </span>
              </p>
              <button type="button" onClick={() => removeStop(lastAdded.id)} className="min-h-12 px-md inline-flex items-center gap-xs text-label-lg text-error shrink-0">
                <Icon name="undo" className="text-[20px]" />
                Deshacer
              </button>
            </div>
            <button type="button" onClick={() => setDescribingId(lastAdded.id)} className="btn-secondary w-full">
              <Icon name="edit" className="text-[22px] shrink-0" />
              {lastAdded.nombre?.trim() || lastAdded.nota?.trim() ? 'Cambiar nombre o nota' : 'Poner nombre y nota'}
            </button>
          </div>
        ) : (
          lastDeleted && (
            <div className="flex items-center justify-between gap-sm">
              <p role="status" className="text-label-lg">Parada {lastDeleted.parada.orden} borrada</p>
              <button type="button" onClick={restoreStop} className="min-h-12 px-md inline-flex items-center gap-xs text-label-lg text-primary shrink-0">
                <Icon name="undo" className="text-[20px]" />
                Deshacer
              </button>
            </div>
          )
        )}
        {notice && (
          <div role="alert" className="alert">
            <Icon name="info" className="text-[20px] shrink-0" />
            <span>{notice}</span>
          </div>
        )}
        {saveError && (
          <div role="alert" className="alert">
            <Icon name="error" className="text-[20px] shrink-0" />
            <span>{saveError}</span>
          </div>
        )}

        {/* The big button is always the next logical step: record, then mark, then save. */}
        {recording ? (
          <>
            {markButton('btn-primary min-h-16')}
            {/* Recording goes on until the route is really saved. There is no pause: a stopped truck records nothing. */}
            <button type="button" onClick={() => canSave() && setConfirmFinish(true)} className="btn-secondary w-full">
              <Icon name="stop_circle" className="text-[24px] text-error shrink-0" />
              Terminar y guardar
            </button>
          </>
        ) : isEditing || hasTrack ? (
          <>
            {saveButton('btn-primary min-h-14')}
            <div className="flex gap-sm">
              {markButton('btn-secondary flex-1 px-sm')}
              <button type="button" onClick={requestRecording} className="btn-secondary flex-1 px-sm">
                <Icon name="radio_button_checked" className="text-[24px] text-error shrink-0" />
                {recordedHere ? 'Seguir grabando' : hasTrack ? 'Volver a grabar' : 'Grabar rastro'}
              </button>
            </div>
          </>
        ) : (
          <>
            <button type="button" onClick={requestRecording} className="btn-primary min-h-16">
              <Icon name="radio_button_checked" className="text-[24px] shrink-0" />
              Empezar a grabar
            </button>
            {paradas.length > 0 && (
              <div className="flex gap-sm">
                {markButton('btn-secondary flex-1 px-sm')}
                {saveButton('btn-secondary flex-1 px-sm')}
              </div>
            )}
          </>
        )}
      </div>

      {confirmLowAccuracy && position && (
        <ConfirmDialog
          tone="primary"
          title="Posición poco precisa"
          message={`El GPS tiene una precisión de ±${Math.round(position.accuracy)}\u00a0m (más de ${MAX_GOOD_ACCURACY}\u00a0m). La parada puede quedar lejos del cubo. Puedes esperar a mejor señal o ajustarla después.`}
          confirmLabel="Marcar de todos modos"
          onConfirm={() => {
            lastMark.current = Date.now()
            addStop(position.lat, position.lng, true)
            setConfirmLowAccuracy(false)
          }}
          onCancel={() => setConfirmLowAccuracy(false)}
        />
      )}
      {confirmNewTrack &&
        (recordedHere ? (
          <ConfirmDialog
            tone="primary"
            title="¿Seguir con la grabación?"
            message={`Llevas ${formatDistance(trailMeters)} grabados. Si sigues, se añade a lo que ya tienes.`}
            confirmLabel="Seguir grabando"
            discardLabel="Borrar y grabar de nuevo"
            onDiscard={() => {
              recorder.clear()
              startRecording()
            }}
            onConfirm={startRecording}
            onCancel={() => setConfirmNewTrack(false)}
          />
        ) : (
          <ConfirmDialog
            title="¿Grabar un rastro nuevo?"
            message="Esta ruta ya tiene un rastro. Si empiezas a grabar, el rastro anterior se sustituirá al guardar."
            confirmLabel="Sustituir y grabar"
            onConfirm={() => {
              recorder.clear()
              startRecording()
            }}
            onCancel={() => setConfirmNewTrack(false)}
          />
        ))}
      {confirmFinish && (
        <ConfirmDialog
          tone="primary"
          title="¿Has terminado la ruta?"
          message={`${paradas.length} ${paradas.length === 1 ? 'parada' : 'paradas'}${hasTrack ? ` y ${formatDistance(trailMeters)} de recorrido. Después no se podrá seguir esta grabación, solo hacer otra desde el principio.` : '. Aún no se ha grabado recorrido, así que no tendrá guía por voz.'}`}
          confirmLabel="Guardar ruta"
          busy={saving}
          busyLabel="Guardando…"
          cancelLabel="Seguir grabando"
          onConfirm={() => save(true)}
          onCancel={() => setConfirmFinish(false)}
        />
      )}
      {confirmDelete && rutaId && (
        <ConfirmDialog
          title={`¿Borrar ${initialNombre}?`}
          message="Se eliminará la ruta y todas sus paradas. No se puede deshacer."
          confirmLabel="Borrar ruta"
          busy={deleting}
          busyLabel="Borrando…"
          onConfirm={() => void remove(rutaId)}
          onCancel={() => setConfirmDelete(false)}
        />
      )}
      {saving && <LoadingOverlay message="Guardando ruta…" />}
      {confirmNoTrack && (
        <ConfirmDialog
          tone="primary"
          title="Esta ruta no tendrá guía por voz"
          message="No has grabado el recorrido, así que verás las paradas pero no los giros. Se grabará la primera vez que la recorras."
          confirmLabel="Guardar sin guía"
          onConfirm={() => save(true)}
          onCancel={() => setConfirmNoTrack(false)}
        />
      )}
      {describing && (
        <ParadaSheet
          key={describing.id}
          parada={describing}
          onSave={(change) => {
            setParadas((prev) => prev.map((p) => (p.id === describing.id ? cleanParadas([{ ...p, ...change }])[0] : p)))
            setDescribingId(null)
          }}
          onCancel={() => setDescribingId(null)}
        />
      )}
      {guard.asking && (
        <ConfirmDialog
          title="¿Salir sin guardar?"
          message="Hay cambios sin guardar que se perderán."
          confirmLabel="Salir y descartar"
          cancelLabel="Seguir editando"
          onConfirm={leave}
          onCancel={guard.stay}
        />
      )}
    </div>
  )
}
