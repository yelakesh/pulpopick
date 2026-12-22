import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { saveErrorMessage } from '../firebase/errors'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Icon'
import { prefersReducedMotion } from '../components/motion'
import { useScreen } from '../components/useScreen'
import { formatDistance, trailLength } from '../mapa/geo'
import { gpsProblemMessage } from '../mapa/gpsMessages'
import { MapView } from '../mapa/MapView'
import { FitToStops, FlyToTarget, MapClickHandler, StopMarkers, type FocusTarget } from '../mapa/StopMarkers'
import { TrackLine } from '../mapa/TrackLine'
import { useGeolocation } from '../mapa/useGeolocation'
import { MAX_TRACK_POINTS, useTrackRecorder } from '../mapa/useTrackRecorder'
import { useWakeLock } from '../modo-ruta/useWakeLock'
import type { Parada, PuntoRastro } from '../types'
import { clearDraft, saveDraft } from './draft'
import { cleanParadas, createParada, MAX_STOP_NAME_LENGTH, MAX_STOP_NOTE_LENGTH, renumber } from './paradasUtils'
import { createRuta, newRutaRef, updateRuta } from './rutasService'

// Above this GPS accuracy radius (metres) the driver is warned before marking a stop.
const MAX_GOOD_ACCURACY = 30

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
}

export function RutaEditor({ rutaId, initialNombre = '', initialParadas = [], initialRastro = NO_TRACK, base = null, recovered = false }: Props) {
  const navigate = useNavigate()
  const { user } = useAuth()
  // Generated once, so a retried save rewrites the same document.
  const [newRef] = useState(newRutaRef)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [nameError, setNameError] = useState<string | null>(null)
  const nameInput = useRef<HTMLInputElement>(null)
  const isEditing = Boolean(rutaId)
  const heading = useScreen(isEditing ? 'Editar ruta' : 'Nueva ruta')
  const [recording, setRecording] = useState(false)
  const [confirmNewTrack, setConfirmNewTrack] = useState(false)
  const [confirmNoTrack, setConfirmNoTrack] = useState(false)
  // A trail recorded on this screen can be continued; one saved another day would jump across the map.
  const [recordedHere, setRecordedHere] = useState(recovered)
  const [following, setFollowing] = useState(true)
  const wakeLock = useWakeLock(recording)
  const recorder = useTrackRecorder(initialRastro)
  // While recording, every GPS fix is offered to the recorder, which applies the distance and accuracy rules.
  const { position, status } = useGeolocation((fix) => {
    if (recording) recorder.add(fix)
  })
  const [recenterKey, setRecenterKey] = useState(0)
  const [nombre, setNombre] = useState(initialNombre)
  const [paradas, setParadas] = useState<Parada[]>(initialParadas)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focusedId, setFocusedId] = useState<string | null>(null)
  const [lastAddedId, setLastAddedId] = useState<string | null>(null)
  /** The stop just added is having a note written. */
  const [notingId, setNotingId] = useState<string | null>(null)
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null)
  const mapSectionRef = useRef<HTMLDivElement>(null)
  const [confirmLowAccuracy, setConfirmLowAccuracy] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [lastDeleted, setLastDeleted] = useState<{ parada: Parada; index: number } | null>(null)

  const problem = gpsProblemMessage(status)
  const selected = paradas.find((p) => p.id === selectedId) ?? null
  // Null again as soon as that stop is deleted, which hides the confirmation card.
  const lastAdded = paradas.find((p) => p.id === lastAddedId) ?? null

  function addStop(lat: number, lng: number) {
    const added = createParada(lat, lng, paradas.length + 1)
    setParadas((prev) => [...prev, { ...added, orden: prev.length + 1 }])
    setLastAddedId(added.id)
    setLastDeleted(null)
    // Lets the driver notice without looking at the screen. Missing on iPhone.
    navigator.vibrate?.(80)
  }

  function moveStop(id: string, lat: number, lng: number) {
    setParadas((prev) => prev.map((p) => (p.id === id ? { ...p, lat, lng } : p)))
  }

  function removeStop(id: string) {
    setParadas((prev) => renumber(prev.filter((p) => p.id !== id)))
    setSelectedId((current) => (current === id ? null : current))
    setFocusedId((current) => (current === id ? null : current))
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

  // A tap on the map moves the selected stop; with nothing selected it adds a new one.
  function handleMapClick(lat: number, lng: number) {
    setNotice(null)
    if (selectedId) {
      moveStop(selectedId, lat, lng)
      setSelectedId(null)
    } else {
      addStop(lat, lng)
    }
  }

  function markCurrentPosition() {
    setNotice(null)
    if (!position) {
      setNotice(
        status === 'searching'
          ? 'Aún no hay señal GPS. Espera un momento o toca el mapa para marcar la parada.'
          : 'No hay posición GPS disponible. Toca el mapa para marcar la parada.',
      )
      return
    }
    if (position.accuracy > MAX_GOOD_ACCURACY) {
      setConfirmLowAccuracy(true)
      return
    }
    addStop(position.lat, position.lng)
  }

  function toggleSelect(id: string) {
    setSelectedId((current) => (current === id ? null : id))
  }

  // From the list the map may be off screen, and moving a stop needs it.
  function adjustStop(p: Parada) {
    toggleSelect(p.id)
    if (p.id !== selectedId) focusStop(p)
  }

  function describeStop(id: string, change: Pick<Parada, 'nombre' | 'nota'>) {
    setParadas((prev) => prev.map((p) => (p.id === id ? { ...p, ...change } : p)))
  }

  // Tapping a stop in the list shows it on the map. The map sits above the list, so it is also
  // scrolled into view (scroll-mt keeps it clear of the sticky header).
  function focusStop(p: Parada) {
    setFocusedId(p.id)
    setFollowing(false)
    setFocusTarget({ lat: p.lat, lng: p.lng })
    mapSectionRef.current?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'start' })
  }

  // Compared against the loaded route so that leaving without changes never asks.
  const [initialStopsSnapshot] = useState(() => JSON.stringify(initialParadas))
  const trackChanged = recorder.points !== initialRastro && !(recorder.points.length === 0 && initialRastro.length === 0)
  const dirty = useMemo(
    () => recovered || nombre !== initialNombre || JSON.stringify(paradas) !== initialStopsSnapshot || trackChanged,
    [recovered, nombre, initialNombre, paradas, initialStopsSnapshot, trackChanged],
  )

  // Only new routes: an old draft over a route the other driver has changed since would undo their work.
  const points = recorder.points
  useEffect(() => {
    if (isEditing) return
    if (paradas.length === 0 && points.length === 0 && !nombre.trim()) clearDraft()
    else saveDraft({ nombre, paradas, rastro: points })
  }, [isEditing, nombre, paradas, points])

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
    if (!isEditing) clearDraft()
    navigate('/')
  }

  function goBack() {
    if (dirty) setConfirmLeave(true)
    else navigate('/')
  }

  async function save(withoutTrack = false) {
    const cleanName = nombre.trim()
    setConfirmNoTrack(false)
    setSaveError(null)
    if (!cleanName) {
      setNameError('Escribe un nombre para guardar la ruta, por ejemplo Ruta 5.')
      nameInput.current?.focus()
      return
    }
    if (paradas.length === 0) {
      setSaveError('Marca al menos una parada antes de guardar.')
      return
    }
    if (!user) {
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
      if (!isEditing) clearDraft()
      navigate('/', { replace: true })
    } catch (err) {
      // Stops stay in memory so nothing is lost; the driver can retry.
      setSaveError(saveErrorMessage(err))
    } finally {
      setSaving(false)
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
      <header className="sticky top-0 z-[1100] bg-surface border-b border-outline-variant px-lg py-sm flex items-center justify-between gap-sm">
        <div className="flex items-center gap-sm min-w-0">
          <button
            type="button"
            onClick={goBack}
            aria-label="Volver a las rutas"
            className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low border border-outline shrink-0"
          >
            <Icon name="arrow_back" className="text-[24px]" />
          </button>
          <h1 ref={heading} tabIndex={-1} className="font-title text-title-md">{isEditing ? 'Editar ruta' : 'Nueva ruta'}</h1>
        </div>
        <span className="shrink-0 text-label-lg tabular-nums">
          {paradas.length} {paradas.length === 1 ? 'parada' : 'paradas'}
        </span>
      </header>

      <div ref={mapSectionRef} className="relative w-full h-[46dvh] min-h-[280px] scroll-mt-16 border-b border-outline-variant overflow-hidden">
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
          <MapClickHandler onClick={handleMapClick} />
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
              Señal GPS floja: ±{Math.round(position.accuracy)} m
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
            <span>{problem} Puedes marcar paradas tocando el mapa.</span>
          </div>
        )}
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

        <div className="flex flex-col gap-xs">
          <label htmlFor="route-name" className="text-label-lg">Nombre de la ruta</label>
          <input
            ref={nameInput}
            id="route-name"
            type="text"
            value={nombre}
            onChange={(e) => {
              setNombre(e.target.value)
              setNameError(null)
            }}
            placeholder="Ej. Ruta 5"
            maxLength={60}
            autoComplete="off"
            aria-invalid={nameError !== null}
            aria-describedby={nameError ? 'route-name-error' : undefined}
            className={`field scroll-mt-20 ${nameError ? 'border-error' : ''}`}
          />
          {nameError && <p id="route-name-error" role="alert" className="text-label-sm text-error">{nameError}</p>}
        </div>

        <section className="flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <h2 className="font-body text-label-lg">Paradas (la última, arriba)</h2>
          </div>

          {paradas.length === 0 && (
            <p className="text-body-md text-on-surface-variant">
              {isEditing || hasTrack || recording
                ? 'Aún no hay paradas. Pulsa “Marcar parada” al llegar a cada cubo o toca el mapa.'
                : 'Pulsa “Empezar a grabar” al salir y “Marcar parada” en cada cubo. El recorrido grabado te guiará otro día. También puedes añadir paradas tocando el mapa.'}
            </p>
          )}

          {/* Newest first on screen only: the stored array keeps the collection order. */}
          <ol reversed className="flex flex-col gap-sm">
            {[...paradas].reverse().map((p) => {
              const isSelected = p.id === selectedId
              const isFocused = p.id === focusedId
              return (
                <li
                  key={p.id}
                  className={`flex flex-col gap-sm rounded-md p-sm pl-md border ${
                    isSelected || isFocused ? 'border-primary bg-surface-container' : 'border-outline-variant bg-surface-container-low'
                  }`}
                >
                  <div className="flex items-center gap-sm">
                    <button
                      type="button"
                      onClick={() => focusStop(p)}
                      aria-expanded={isFocused}
                      className="flex-1 min-w-0 min-h-12 flex items-center gap-md text-left"
                    >
                      <span className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center font-mono text-[16px] shrink-0">
                        <span className="sr-only">Parada </span>
                        {p.orden}
                      </span>
                      {/* The number is already in the circle, so a custom name replaces the "Parada N" label. */}
                      <span className="flex-1 min-w-0 text-label-lg break-words">
                        {p.nombre?.trim() || `Parada ${p.orden}`}
                        {!isFocused && p.nota?.trim() && <span className="block text-label-sm font-normal text-on-surface-variant line-clamp-2">{p.nota}</span>}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => adjustStop(p)}
                      aria-pressed={isSelected}
                      aria-label={`Mover la parada ${p.orden} en el mapa`}
                      className={`w-12 h-12 rounded-full inline-flex items-center justify-center shrink-0 ${
                        isSelected ? 'bg-primary text-on-primary' : 'bg-surface-container-high'
                      }`}
                    >
                      <Icon name="edit_location_alt" className="text-[22px]" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteStop(p.id)}
                      aria-label={`Borrar parada ${p.orden}`}
                      className="w-12 h-12 rounded-full bg-surface-container-high text-error inline-flex items-center justify-center shrink-0"
                    >
                      <Icon name="delete" className="text-[22px]" />
                    </button>
                  </div>
                  {isFocused && (
                    <>
                      <input
                        type="text"
                        value={p.nombre ?? ''}
                        onChange={(e) => describeStop(p.id, { nombre: e.target.value })}
                        maxLength={MAX_STOP_NAME_LENGTH}
                        placeholder="Nombre (opcional), ej. bar Pepe"
                        aria-label={`Nombre de la parada ${p.orden}`}
                        className="field"
                      />
                      <textarea
                        rows={2}
                        value={p.nota ?? ''}
                        onChange={(e) => describeStop(p.id, { nota: e.target.value })}
                        maxLength={MAX_STOP_NOTE_LENGTH}
                        placeholder="Nota (opcional), ej. 2 cubos, portón verde"
                        aria-label={`Nota de la parada ${p.orden}`}
                        className="field"
                      />
                    </>
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      </main>

      {/* Sticky rather than fixed: it takes its own space, so it never covers the end of the list. */}
      <div className="sticky tiny:static bottom-0 z-[1100] bg-surface-lowest border-t border-outline-variant px-lg pt-md pb-[max(12px,env(safe-area-inset-bottom))] flex flex-col gap-sm">
        {selected ? (
          <div className="flex items-center justify-between gap-sm">
            <p role="status" className="text-label-lg">Toca el mapa donde va la parada {selected.orden}, o arrástrala</p>
            <button type="button" onClick={() => setSelectedId(null)} className="min-h-12 px-md text-label-lg text-primary shrink-0">Listo</button>
          </div>
        ) : lastAdded ? (
          // Not auto-focused: the keyboard would cover the map while driving.
          <div className="flex flex-col gap-xs">
            <div className="flex items-center justify-between gap-sm">
              <p role="status" className="inline-flex items-center gap-sm text-label-lg text-primary">
                <Icon name="check_circle" className="text-[24px] shrink-0" />
                Parada {lastAdded.orden} añadida
              </p>
              <button type="button" onClick={() => removeStop(lastAdded.id)} className="min-h-12 px-md inline-flex items-center gap-xs text-label-lg text-error shrink-0">
                <Icon name="undo" className="text-[20px]" />
                Deshacer
              </button>
            </div>
            <div className="flex items-center gap-sm">
              <input
                key={lastAdded.id}
                type="text"
                value={lastAdded.nombre ?? ''}
                onChange={(e) => describeStop(lastAdded.id, { nombre: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setLastAddedId(null)
                }}
                enterKeyHint="done"
                maxLength={MAX_STOP_NAME_LENGTH}
                placeholder="Nombre (opcional), ej. bar Pepe"
                aria-label={`Nombre de la parada ${lastAdded.orden} recién añadida`}
                className="field"
              />
              {notingId !== lastAdded.id && (
                <button type="button" onClick={() => setNotingId(lastAdded.id)} className="min-h-12 px-md inline-flex items-center gap-xs text-label-lg text-primary shrink-0">
                  <Icon name="sticky_note_2" className="text-[20px]" />
                  Nota
                </button>
              )}
            </div>
            {notingId === lastAdded.id && (
              <input
                type="text"
                autoFocus
                value={lastAdded.nota ?? ''}
                onChange={(e) => describeStop(lastAdded.id, { nota: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setLastAddedId(null)
                }}
                enterKeyHint="done"
                maxLength={MAX_STOP_NOTE_LENGTH}
                placeholder="Nota, ej. 2 cubos, portón verde"
                aria-label={`Nota de la parada ${lastAdded.orden} recién añadida`}
                className="field"
              />
            )}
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
            <div className="flex gap-sm">
              <button type="button" onClick={() => setRecording(false)} className="btn-secondary flex-1 px-sm">
                <Icon name="stop_circle" className="text-[24px] text-error shrink-0" />
                Parar
                <span className="sr-only"> grabación</span>
              </button>
              {saveButton('btn-secondary flex-1 px-sm')}
            </div>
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
          message={`El GPS tiene una precisión de ±${Math.round(position.accuracy)} m (más de ${MAX_GOOD_ACCURACY} m). La parada puede quedar lejos del cubo. Puedes esperar a mejor señal o ajustarla después.`}
          confirmLabel="Marcar de todos modos"
          onConfirm={() => {
            addStop(position.lat, position.lng)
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
      {confirmLeave && (
        <ConfirmDialog
          title="¿Salir sin guardar?"
          message="Hay cambios sin guardar que se perderán."
          confirmLabel="Salir y descartar"
          cancelLabel="Seguir editando"
          onConfirm={leave}
          onCancel={() => setConfirmLeave(false)}
        />
      )}
    </div>
  )
}
