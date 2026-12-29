import { useRef, useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import type { Parada } from '../types'
import { MAX_STOP_NAME_LENGTH, MAX_STOP_NOTE_LENGTH } from './paradasUtils'

interface Props {
  parada: Parada
  onSave: (change: { nombre: string; nota: string }) => void
  onCancel: () => void
}

// Name and note of a stop. In a sheet of its own, with its own save button, so that there is no doubt
// about when the text is kept and nothing else can be tapped by accident meanwhile.
export function ParadaSheet({ parada, onSave, onCancel }: Props) {
  const [nombre, setNombre] = useState(parada.nombre ?? '')
  const [nota, setNota] = useState(parada.nota ?? '')
  const heading = useRef<HTMLHeadingElement>(null)
  const changed = nombre !== (parada.nombre ?? '') || nota !== (parada.nota ?? '')

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    onSave({ nombre: nombre.trim(), nota: nota.trim() })
  }

  return (
    <Sheet labelledBy="stop-title" initialFocus={heading} keepOnBackdrop={changed} onCancel={onCancel}>
      <h2 ref={heading} id="stop-title" tabIndex={-1} className="text-title-lg">Parada {parada.orden}</h2>
      <form onSubmit={handleSubmit} className="flex flex-col gap-lg">
        <div className="flex flex-col gap-xs">
          <label htmlFor="stop-name" className="flex items-center gap-sm text-label-lg">
            <Icon name="label" className="text-[22px] text-primary shrink-0" />
            Nombre
          </label>
          <p id="stop-name-help" className="text-label-sm font-normal text-on-surface-variant">Para reconocerla en el mapa y en la lista.</p>
          <input
            id="stop-name"
            name="stop-name"
            type="text"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={MAX_STOP_NAME_LENGTH}
            placeholder="Ej. bar Pepe"
            autoComplete="off"
            enterKeyHint="done"
            aria-describedby="stop-name-help"
            className="field"
          />
        </div>
        <div className="flex flex-col gap-xs">
          <label htmlFor="stop-note" className="flex items-center gap-sm text-label-lg">
            <Icon name="sticky_note_2" className="text-[22px] text-primary shrink-0" />
            Nota para la recogida
          </label>
          <p id="stop-note-help" className="text-label-sm font-normal text-on-surface-variant">Qué hay que hacer allí. La voz la lee al llegar.</p>
          <textarea
            id="stop-note"
              name="stop-note"
            rows={3}
            value={nota}
            onChange={(e) => setNota(e.target.value)}
            maxLength={MAX_STOP_NOTE_LENGTH}
            placeholder="Ej. 2 cubos, portón verde"
            aria-describedby="stop-note-help"
            className="field"
          />
        </div>
        <div className="flex gap-sm">
          <button type="button" onClick={onCancel} className="btn-secondary flex-1 px-sm">Cancelar</button>
          <button type="submit" className="btn-primary flex-1 px-sm">
            <Icon name="check" className="text-[22px] shrink-0" />
            Guardar
          </button>
        </div>
      </form>
    </Sheet>
  )
}
