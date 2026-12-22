import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { saveErrorMessage } from '../firebase/errors'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Icon'
import { gpsProblemMessage } from '../mapa/gpsMessages'
import { MapView } from '../mapa/MapView'
import { FitToStops, FlyToTarget, MapClickHandler, StopMarkers, type FocusTarget } from '../mapa/StopMarkers'
import { TrackLine } from '../mapa/TrackLine'
import { useGeolocation } from '../mapa/useGeolocation'
import { MAX_TRACK_POINTS, useTrackRecorder } from '../mapa/useTrackRecorder'
import type { Parada, PuntoRastro } from '../types'
import { cleanParadas, createParada, MAX_STOP_NAME_LENGTH, renumber } from './paradasUtils'
import { createRuta, newRutaRef, updateNombre, updateRuta } from './rutasService'
import { withTimeout } from './withTimeout'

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
}

export function RutaEditor({ rutaId, initialNombre = '', initialParadas = [], initialRastro = NO_TRACK }: Props) {
  const navigate = useNavigate()
  const { user } = useAuth()
  // Generated once, so a retried save rewrites the same document.
  const [newRef] = useState(newRutaRef)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const isEditing = Boolean(rutaId)
  // Set once the route exists in Firestore: it already did when editing, or after saving the name alone.
  const [savedId, setSavedId] = useState<string | null>(rutaId ?? null)
  const [savedName, setSavedName] = useState(initialNombre)
  const [savingName, setSavingName] = useState(false)
  const [nameMessage, setNameMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const [recording, setRecording] = useState(false)
  const [confirmNewTrack, setConfirmNewTrack] = useState(false)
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
  const [focusTarget, setFocusTarget] = useState<FocusTarget | null>(null)
  const mapSectionRef = useRef<HTMLElement>(null)
  const [confirmLowAccuracy, setConfirmLowAccuracy] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const problem = gpsProblemMessage(status)
  const selected = paradas.find((p) => p.id === selectedId) ?? null
  // Null again as soon as that stop is deleted, which hides the confirmation card.
  const lastAdded = paradas.find((p) => p.id === lastAddedId) ?? null

  function addStop(lat: number, lng: number) {
    const added = createParada(lat, lng, paradas.length + 1)
    setParadas((prev) => [...prev, { ...added, orden: prev.length + 1 }])
    setLastAddedId(added.id)
    // Lets the driver notice without looking at the screen. Missing on iPhone.
    navigator.vibrate?.(80)
  }

  function moveStop(id: string, lat: number, lng: number) {
    setParadas((prev) => prev.map((p) => (p.id === id ? { ...p, lat, lng } : p)))
  }

  function deleteStop(id: string) {
    setParadas((prev) => renumber(prev.filter((p) => p.id !== id)))
    setSelectedId((current) => (current === id ? null : current))
    setFocusedId((current) => (current === id ? null : current))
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

  function renameStop(id: string, nombre: string) {
    setParadas((prev) => prev.map((p) => (p.id === id ? { ...p, nombre } : p)))
  }

  // Tapping a stop in the list shows it on the map. The map sits above the list, so it is also
  // scrolled into view (scroll-mt keeps it clear of the sticky header).
  function focusStop(p: Parada) {
    setFocusedId(p.id)
    setFocusTarget({ lat: p.lat, lng: p.lng })
    mapSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Compared against the loaded route so that leaving without changes never asks.
  const [initialStopsSnapshot] = useState(() => JSON.stringify(initialParadas))
  const trackChanged = recorder.points !== initialRastro && !(recorder.points.length === 0 && initialRastro.length === 0)
  const dirty = useMemo(
    () => nombre !== savedName || JSON.stringify(paradas) !== initialStopsSnapshot || trackChanged,
    [nombre, savedName, paradas, initialStopsSnapshot, trackChanged],
  )

  function toggleRecording() {
    if (recording) {
      setRecording(false)
    } else if (recorder.points.length > 0) {
      setConfirmNewTrack(true)
    } else {
      setRecording(true)
    }
  }

  function goBack() {
    if (dirty) setConfirmLeave(true)
    else navigate('/')
  }

  // Saves only the name (separately from the stops). A new route is created with no stops yet.
  async function saveName() {
    const cleanName = nombre.trim()
    setNameMessage(null)
    if (!cleanName) {
      setNameMessage({ kind: 'error', text: 'Escribe un nombre para la ruta.' })
      return
    }
    if (!navigator.onLine) {
      setNameMessage({ kind: 'error', text: 'Sin conexión. Guardar requiere red: el nombre sigue aquí, vuelve a pulsar cuando tengas cobertura.' })
      return
    }
    if (!user) {
      setNameMessage({ kind: 'error', text: 'La sesión ha caducado. Vuelve a iniciar sesión.' })
      return
    }
    setSavingName(true)
    try {
      if (savedId) {
        await withTimeout(updateNombre(savedId, cleanName))
      } else {
        await withTimeout(createRuta(newRef, cleanName, user.uid, [], []))
        setSavedId(newRef.id)
      }
      setNombre(cleanName)
      setSavedName(cleanName)
      setNameMessage({ kind: 'ok', text: 'Nombre guardado' })
    } catch (err) {
      setNameMessage({ kind: 'error', text: saveErrorMessage(err) })
    } finally {
      setSavingName(false)
    }
  }

  async function save() {
    const cleanName = nombre.trim()
    if (!cleanName) {
      setSaveError('Escribe un nombre para la ruta.')
      return
    }
    if (paradas.length === 0) {
      setSaveError('Marca al menos una parada antes de guardar.')
      return
    }
    if (!navigator.onLine) {
      setSaveError('Sin conexión. Guardar requiere red: tus paradas siguen aquí, vuelve a pulsar Guardar cuando tengas cobertura.')
      return
    }
    if (!user) {
      setSaveError('La sesión ha caducado. Vuelve a iniciar sesión.')
      return
    }
    setSaveError(null)
    setSaving(true)
    try {
      await withTimeout(
        savedId
          ? updateRuta(savedId, cleanName, cleanParadas(paradas), recorder.points)
          : createRuta(newRef, cleanName, user.uid, cleanParadas(paradas), recorder.points),
      )
      navigate('/', { replace: true })
    } catch (err) {
      // Stops stay in memory so nothing is lost; the driver can retry.
      setSaveError(saveErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <header className="sticky top-0 z-[1100] bg-surface border-b border-outline-variant px-lg py-md flex items-center justify-between gap-sm">
        <div className="flex items-center gap-sm min-w-0">
          <button
            type="button"
            onClick={goBack}
            aria-label="Volver a las rutas"
            className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low border border-outline-variant shrink-0"
          >
            <Icon name="arrow_back" className="text-[20px]" />
          </button>
          <h1 className="font-title text-title-md truncate">{savedId ? 'Editar ruta' : 'Nueva ruta'}</h1>
        </div>
        <span className="shrink-0 font-mono text-[14px] px-md py-xs rounded-full bg-surface-container border border-outline-variant tabular-nums">
          {paradas.length} {paradas.length === 1 ? 'parada' : 'paradas'}
        </span>
      </header>

      <section className="px-lg py-md border-b border-outline-variant flex flex-col gap-xs">
        <label htmlFor="route-name" className="text-label-lg">Nombre de la ruta</label>
        <div className="flex items-center gap-sm">
          <div className="relative flex items-center flex-1 min-w-0">
            <Icon name="recycling" className="text-[20px] text-primary absolute left-md pointer-events-none" />
            <input
              id="route-name"
              type="text"
              value={nombre}
              onChange={(e) => {
                setNombre(e.target.value)
                setNameMessage(null)
              }}
              placeholder="Ej. Ruta 5"
              maxLength={60}
              className="field pl-12"
            />
          </div>
          <button
            type="button"
            onClick={saveName}
            disabled={savingName || !nombre.trim() || nombre.trim() === savedName}
            aria-label="Guardar nombre"
            title="Guardar nombre"
            className="shrink-0 w-12 h-12 rounded-full bg-primary text-on-primary inline-flex items-center justify-center disabled:opacity-40"
          >
            <Icon name={savingName ? 'hourglass_top' : 'save'} className="text-[22px]" />
          </button>
        </div>
        {nameMessage && (
          <p
            role={nameMessage.kind === 'error' ? 'alert' : 'status'}
            className={`text-label-sm ${nameMessage.kind === 'error' ? 'text-error' : 'text-primary'}`}
          >
            {nameMessage.text}
          </p>
        )}
      </section>

      <section ref={mapSectionRef} aria-label="Mapa para marcar y ajustar paradas" className="relative w-full h-[300px] scroll-mt-20 border-b border-outline-variant overflow-hidden">
        <MapView position={position} recenterKey={recenterKey} autoCenter={!isEditing || initialParadas.length === 0} className="absolute inset-0">
          <FitToStops paradas={initialParadas} />
          <TrackLine points={recorder.points} />
          <FlyToTarget target={focusTarget} />
          <MapClickHandler onClick={handleMapClick} />
          <StopMarkers paradas={paradas} selectedId={selectedId} onMove={moveStop} onSelect={toggleSelect} />
        </MapView>

        {position && (
          <span role="status" className="absolute top-md left-md z-[1000] px-md py-xs rounded-full bg-surface-lowest border border-outline-variant font-mono text-[13px] tabular-nums pointer-events-none">
            GPS ±{Math.round(position.accuracy)} m
          </span>
        )}
        <span className="absolute bottom-md left-md z-[1000] inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface-lowest border border-outline-variant text-label-sm pointer-events-none">
          <Icon name="touch_app" className="text-[16px] text-primary" />
          {selected ? `Toca el mapa para mover la parada ${selected.orden}` : 'Toca el mapa para añadir'}
        </span>
        <button
          type="button"
          onClick={() => setRecenterKey((k) => k + 1)}
          disabled={!position}
          aria-label="Centrar mapa en mi posición"
          className="absolute bottom-md right-md z-[1000] w-12 h-12 rounded-full bg-surface-lowest border border-outline-variant inline-flex items-center justify-center disabled:opacity-50"
        >
          <Icon name="my_location" className="text-[22px]" />
        </button>
      </section>

      <main className="flex-1 px-lg pt-md pb-[108px] flex flex-col gap-lg">
        {problem && (
          <div role="alert" className="alert">
            <Icon name="location_off" className="text-[18px] shrink-0" />
            <span>{problem} Puedes marcar paradas tocando el mapa.</span>
          </div>
        )}
        {notice && (
          <div role="alert" className="alert">
            <Icon name="info" className="text-[18px] shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <button
          type="button"
          onClick={markCurrentPosition}
          className="w-full inline-flex items-center justify-center gap-sm min-h-[52px] px-xl py-md rounded-full bg-surface-container-low border-2 border-primary text-primary text-label-lg"
        >
          <Icon name="add_location_alt" className="text-[22px]" />
          Marcar parada
        </button>

        {/* Not auto-focused: the keyboard would cover the map while driving. */}
        {lastAdded && (
          <div className="flex flex-col gap-sm rounded-md p-md border border-primary bg-surface-container">
            <div className="flex items-center justify-between gap-sm">
              <p role="status" className="inline-flex items-center gap-sm text-label-lg text-primary">
                <Icon name="check_circle" className="text-[22px]" />
                Parada {lastAdded.orden} añadida
              </p>
              <button type="button" onClick={() => deleteStop(lastAdded.id)} className="min-h-12 px-md inline-flex items-center gap-xs text-label-lg text-error">
                <Icon name="undo" className="text-[20px]" />
                Deshacer
              </button>
            </div>
            <input
              key={lastAdded.id}
              type="text"
              value={lastAdded.nombre ?? ''}
              onChange={(e) => renameStop(lastAdded.id, e.target.value)}
              maxLength={MAX_STOP_NAME_LENGTH}
              placeholder="Nombre (opcional), ej. bar Pepe"
              aria-label={`Nombre de la parada ${lastAdded.orden} recién añadida`}
              className="field"
            />
          </div>
        )}

        <div className="flex flex-col gap-sm">
          <button type="button" onClick={toggleRecording} aria-pressed={recording} className={`btn-secondary w-full ${recording ? 'border-error text-error' : ''}`}>
            <Icon name={recording ? 'stop_circle' : 'fiber_manual_record'} className="text-[22px]" />
            {recording ? 'Parar rastro' : 'Grabar rastro'}
          </button>
          <p className="text-label-sm text-on-surface-variant tabular-nums" role="status">
            {recording ? 'Grabando rastro' : 'Rastro'} · {recorder.points.length.toLocaleString('es-ES')} puntos
          </p>
          {recorder.limitReached && (
            <div role="alert" className="alert">
              <Icon name="warning" className="text-[18px] shrink-0" />
              <span>Se ha alcanzado el límite de {MAX_TRACK_POINTS.toLocaleString('es-ES')} puntos y la grabación se ha detenido. Las paradas se guardan igualmente.</span>
            </div>
          )}
        </div>

        <section className="flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <h2 className="font-body text-label-lg text-on-surface-variant">Paradas (la última, arriba)</h2>
            {paradas.length > 0 && <span className="text-label-sm text-on-surface-variant">Toca para ver en el mapa</span>}
          </div>

          {paradas.length === 0 && (
            <p className="text-body-md text-on-surface-variant">
              Aún no hay paradas. Usa “Marcar parada” con el GPS o toca el mapa.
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
                      aria-label={`Ver la parada ${p.orden} en el mapa`}
                      className="flex-1 min-w-0 min-h-12 flex items-center gap-md text-left"
                    >
                      <span className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center font-mono text-[16px] shrink-0">
                        {p.orden}
                      </span>
                      {/* The number is already in the circle, so a custom name replaces the "Parada N" label. */}
                      <span className="flex-1 min-w-0 text-label-lg truncate">{p.nombre?.trim() || `Parada ${p.orden}`}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleSelect(p.id)}
                      aria-pressed={isSelected}
                      aria-label={`Ajustar posición de la parada ${p.orden}`}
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
                    <input
                      type="text"
                      value={p.nombre ?? ''}
                      onChange={(e) => renameStop(p.id, e.target.value)}
                      maxLength={MAX_STOP_NAME_LENGTH}
                      placeholder="Nombre de la parada (opcional), ej. cubos detrás del bar Pepe"
                      aria-label={`Nombre de la parada ${p.orden}`}
                      className="field"
                    />
                  )}
                </li>
              )
            })}
          </ol>
        </section>
      </main>

      <div className="fixed bottom-0 inset-x-0 z-[1100] max-w-[430px] mx-auto bg-surface-lowest border-t border-outline-variant px-lg pt-md pb-[max(12px,env(safe-area-inset-bottom))] flex flex-col gap-sm">
        {saveError && (
          <div role="alert" className="alert">
            <Icon name="error" className="text-[18px] shrink-0" />
            <span>{saveError}</span>
          </div>
        )}
        <button type="button" onClick={save} disabled={saving} className="btn-primary min-h-14">
          <Icon name="save" className="text-[22px]" />
          {saving ? 'Guardando…' : 'Guardar ruta'}
        </button>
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
      {confirmNewTrack && (
        <ConfirmDialog
          title="¿Grabar un rastro nuevo?"
          message="Esta ruta ya tiene un rastro. Si empiezas a grabar, el rastro anterior se sustituirá al guardar."
          confirmLabel="Sustituir y grabar"
          onConfirm={() => {
            recorder.clear()
            setRecording(true)
            setConfirmNewTrack(false)
          }}
          onCancel={() => setConfirmNewTrack(false)}
        />
      )}
      {confirmLeave && (
        <ConfirmDialog
          title="¿Salir sin guardar?"
          message="Hay cambios sin guardar que se perderán."
          confirmLabel="Salir y descartar"
          onConfirm={() => navigate('/')}
          onCancel={() => setConfirmLeave(false)}
        />
      )}
    </div>
  )
}
