import { useRef, useState } from 'react'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import type { Parada, TipoIncidencia } from '../types'
import { newIncidenciaId } from './incidenciasService'
import { MAX_INCIDENT_NOTE_LENGTH, TIPOS } from './tipos'

export interface IncidenciaForm {
  id: string
  parada: Parada
  tipo: TipoIncidencia
  nota: string
  sinRecoger: boolean
}

interface Props {
  /** Next stop first; the last finished one too, as the GPS may have just closed it. */
  paradas: Parada[]
  /** Rejects when it could not be saved. */
  onSave: (form: IncidenciaForm) => Promise<void>
  onCancel: () => void
}

const CHOICE = 'min-h-14 px-md py-sm rounded-md border border-outline bg-surface-container flex items-center gap-md text-label-lg cursor-pointer has-checked:border-primary has-checked:bg-surface-container-highest has-focus-visible:outline-3 has-focus-visible:outline-primary narrow:gap-xs narrow:px-sm'

export function IncidenciaSheet({ paradas, onSave, onCancel }: Props) {
  // Generated once, so a retried save rewrites the same incident.
  const [id] = useState(newIncidenciaId)
  const [paradaId, setParadaId] = useState(paradas[0].id)
  const [tipo, setTipo] = useState<TipoIncidencia | null>(null)
  const [nota, setNota] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const parada = paradas.find((p) => p.id === paradaId) ?? paradas[0]

  async function save(sinRecoger: boolean) {
    if (!tipo) {
      setError('Elige qué ha pasado.')
      return
    }
    setError(null)
    setSaving(true)
    try {
      await onSave({ id, parada, tipo, nota: nota.trim(), sinRecoger })
    } catch {
      setError('No se ha podido guardar la incidencia. Inténtalo de nuevo.')
      setSaving(false)
    }
  }

  return (
    <Sheet labelledBy="incident-title" initialFocus={heading} busy={saving} keepOnBackdrop={nota.trim() !== ''} onCancel={onCancel}>
      <h2 ref={heading} id="incident-title" tabIndex={-1} className="text-title-lg break-words">
        {paradas.length > 1 ? 'Incidencia' : `Incidencia en ${parada.nombre?.trim() || `la parada ${parada.orden}`}`}
      </h2>

      {paradas.length > 1 && (
        <fieldset className="flex flex-col gap-sm">
          <legend className="text-label-lg pb-sm">¿En qué parada?</legend>
          {paradas.map((p, i) => (
            <label key={p.id} className={CHOICE}>
              <input type="radio" name="parada" checked={p.id === paradaId} onChange={() => setParadaId(p.id)} className="sr-only" />
              <span className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center font-mono shrink-0">{p.orden}</span>
              <span className="min-w-0 break-words">
                {p.nombre?.trim() || `Parada ${p.orden}`}
                <span className="block text-label-sm font-normal text-on-surface-variant">{i === 0 ? 'La siguiente' : 'La última hecha'}</span>
              </span>
            </label>
          ))}
        </fieldset>
      )}

      <fieldset className="flex flex-col gap-sm">
        <legend className="text-label-lg pb-sm">¿Qué ha pasado?</legend>
        {/* Two columns, so the save buttons fit on the screen without scrolling. */}
        <div className="grid grid-cols-2 gap-sm">
          {(Object.keys(TIPOS) as TipoIncidencia[]).map((t) => (
            <label key={t} className={CHOICE}>
              <input
                type="radio"
                name="tipo"
                checked={tipo === t}
                onChange={() => {
                  setTipo(t)
                  setError(null)
                }}
                className="sr-only"
              />
              <Icon name={TIPOS[t].icon} className="text-[24px] shrink-0" />
              <span className="min-w-0 break-words">{TIPOS[t].label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-xs">
        <label htmlFor="incident-note" className="text-label-lg">Nota (opcional)</label>
        <textarea id="incident-note" name="incident-note" rows={2} value={nota} onChange={(e) => setNota(e.target.value)} maxLength={MAX_INCIDENT_NOTE_LENGTH} className="field" />
      </div>

      {error && (
        <div role="alert" className="alert">
          <Icon name="error" className="text-[20px] shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col gap-sm">
        <button type="button" onClick={() => save(true)} disabled={saving} className="btn-primary min-h-14">
          {saving ? 'Guardando…' : 'Guardar como no recogida'}
        </button>
        <button type="button" onClick={() => save(false)} disabled={saving} className="btn-secondary w-full">Guardar solo el aviso</button>
        <button type="button" onClick={onCancel} disabled={saving} className="min-h-12 text-label-lg">Cancelar</button>
      </div>
    </Sheet>
  )
}
