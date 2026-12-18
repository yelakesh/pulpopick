import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Icon'
import { gpsProblemMessage } from '../mapa/gpsMessages'
import { MapView } from '../mapa/MapView'
import { MapClickHandler, StopMarkers } from '../mapa/StopMarkers'
import { useGeolocation } from '../mapa/useGeolocation'
import type { Parada } from '../types'
import { createParada, renumber } from './paradasUtils'

// Above this GPS accuracy radius (metres) the driver is warned before marking a stop.
const MAX_GOOD_ACCURACY = 30

// Blocks 4: stops can be marked, adjusted and deleted. Naming and saving arrive in block 5.
export function RutaEditorPage() {
  const navigate = useNavigate()
  const { position, status } = useGeolocation()
  const [recenterKey, setRecenterKey] = useState(0)
  const [nombre, setNombre] = useState('')
  const [paradas, setParadas] = useState<Parada[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [confirmLowAccuracy, setConfirmLowAccuracy] = useState(false)
  const [confirmLeave, setConfirmLeave] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  const problem = gpsProblemMessage(status)
  const selected = paradas.find((p) => p.id === selectedId) ?? null

  function addStop(lat: number, lng: number) {
    setParadas((prev) => [...prev, createParada(lat, lng, prev.length + 1)])
  }

  function moveStop(id: string, lat: number, lng: number) {
    setParadas((prev) => prev.map((p) => (p.id === id ? { ...p, lat, lng } : p)))
  }

  function deleteStop(id: string) {
    setParadas((prev) => renumber(prev.filter((p) => p.id !== id)))
    setSelectedId((current) => (current === id ? null : current))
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

  function goBack() {
    if (paradas.length > 0) setConfirmLeave(true)
    else navigate('/')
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
          <h1 className="font-title text-title-md truncate">Nueva ruta</h1>
        </div>
        <span className="shrink-0 font-mono text-[14px] px-md py-xs rounded-full bg-surface-container border border-outline-variant tabular-nums">
          {paradas.length} {paradas.length === 1 ? 'parada' : 'paradas'}
        </span>
      </header>

      <section className="px-lg py-md border-b border-outline-variant flex flex-col gap-xs">
        <label htmlFor="route-name" className="text-label-lg">Nombre de la ruta</label>
        <div className="relative flex items-center">
          <Icon name="recycling" className="text-[20px] text-primary absolute left-md pointer-events-none" />
          <input
            id="route-name"
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            placeholder="Ej. Ruta 5"
            maxLength={60}
            className="field pl-12"
          />
        </div>
      </section>

      <section aria-label="Mapa para marcar y ajustar paradas" className="relative w-full h-[300px] border-b border-outline-variant overflow-hidden">
        <MapView position={position} recenterKey={recenterKey} className="absolute inset-0">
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

      <main className="flex-1 px-lg pt-md pb-2xl flex flex-col gap-lg">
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

        <section className="flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <h2 className="font-body text-label-lg text-on-surface-variant">Orden de paradas ({paradas.length})</h2>
            {paradas.length > 0 && <span className="text-label-sm text-on-surface-variant">Ajusta o borra</span>}
          </div>

          {paradas.length === 0 && (
            <p className="text-body-md text-on-surface-variant">
              Aún no hay paradas. Usa “Marcar parada” con el GPS o toca el mapa.
            </p>
          )}

          <ol className="flex flex-col gap-sm">
            {paradas.map((p) => {
              const isSelected = p.id === selectedId
              return (
                <li
                  key={p.id}
                  className={`flex items-center gap-md rounded-md p-sm pl-md border ${
                    isSelected ? 'border-primary bg-surface-container' : 'border-outline-variant bg-surface-container-low'
                  }`}
                >
                  <span className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center font-mono text-[16px] shrink-0">
                    {p.orden}
                  </span>
                  <span className="flex-1 min-w-0 font-mono text-[13px] text-on-surface-variant tabular-nums truncate">
                    {p.lat.toFixed(5)}, {p.lng.toFixed(5)}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleSelect(p.id)}
                    aria-pressed={isSelected}
                    aria-label={`Ajustar posición de la parada ${p.orden}`}
                    className={`w-12 h-12 rounded-full inline-flex items-center justify-center ${
                      isSelected ? 'bg-primary text-on-primary' : 'bg-surface-container-high'
                    }`}
                  >
                    <Icon name="edit_location_alt" className="text-[22px]" />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteStop(p.id)}
                    aria-label={`Borrar parada ${p.orden}`}
                    className="w-12 h-12 rounded-full bg-surface-container-high text-error inline-flex items-center justify-center"
                  >
                    <Icon name="delete" className="text-[22px]" />
                  </button>
                </li>
              )
            })}
          </ol>
        </section>
      </main>

      {confirmLowAccuracy && position && (
        <ConfirmDialog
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
      {confirmLeave && (
        <ConfirmDialog
          title="¿Salir sin guardar?"
          message={`Hay ${paradas.length} ${paradas.length === 1 ? 'parada marcada' : 'paradas marcadas'} que se perderán.`}
          confirmLabel="Salir y descartar"
          onConfirm={() => navigate('/')}
          onCancel={() => setConfirmLeave(false)}
        />
      )}
    </div>
  )
}
