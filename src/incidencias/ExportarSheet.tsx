import { useRef, useState } from 'react'
import { canShareFile, downloadFile, mustShare, shareFile } from '../components/files'
import { Delayed } from '../components/Delayed'
import { Icon } from '../components/Icon'
import { PulpoLoader } from '../components/PulpoLoader'
import { Sheet } from '../components/Sheet'
import type { Incidencia } from '../types'
import { buildParte, MAX_OBSERVACIONES_LENGTH, type RutaDelDia } from './parte'

interface Props {
  incidencias: Incidencia[]
  authorName: (uid: string) => string
  /** Set for the report of one route on one day, from the calendar. */
  ruta?: RutaDelDia
  onClose: () => void
}

export function ExportarSheet({ incidencias, authorName, ruta, onClose }: Props) {
  // Fixed on opening: the list behind may change.
  const [chosen] = useState(incidencias)
  const [observaciones, setObservaciones] = useState('')
  const [busy, setBusy] = useState(false)
  // Made first and handed over with another tap: phones only open the share sheet right after one.
  const [file, setFile] = useState<File | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)

  async function create() {
    setBusy(true)
    setMessage(null)
    try {
      const { drawParte } = await import('./partePdf')
      const parte = buildParte(chosen, authorName, observaciones, new Date(), ruta)
      setFile(new File([drawParte(parte)], `parte-incidencias-${parte.ref}.pdf`, { type: 'application/pdf' }))
      heading.current?.focus()
    } catch {
      setMessage({ ok: false, text: 'No se ha podido crear el PDF. Cierra la app, vuelve a abrirla con cobertura e inténtalo de nuevo.' })
    } finally {
      setBusy(false)
    }
  }

  async function share(ready: File) {
    setMessage(null)
    try {
      await shareFile(ready)
    } catch {
      setMessage({ ok: false, text: 'El móvil no ha podido compartir el PDF.' })
    }
  }

  const total = `${chosen.length} ${chosen.length === 1 ? 'incidencia' : 'incidencias'}`
  return (
    <Sheet labelledBy="export-title" initialFocus={heading} keepOnBackdrop={file !== null || observaciones.trim() !== ''} onCancel={onClose}>
      <h2 ref={heading} id="export-title" tabIndex={-1} className="text-title-lg break-words">{file ? 'Parte listo' : ruta ? `Parte de ${ruta.nombre}` : `Parte de ${total}`}</h2>
      {file ? (
        <p className="text-body-md">{total} en PDF. Lleva nombres, rutas y paradas: compártelo solo con quien deba verlo.</p>
      ) : (
        <div className="flex flex-col gap-xs">
          {ruta && <p className="text-body-md">{total} ese día.</p>}
          <label htmlFor="export-notes" className="text-label-lg">Observaciones (opcional)</label>
          <textarea
            id="export-notes"
            name="export-notes"
            rows={4}
            value={observaciones}
            onChange={(e) => setObservaciones(e.target.value)}
            maxLength={MAX_OBSERVACIONES_LENGTH}
            aria-describedby="export-notes-help"
            className="field"
          />
          <p id="export-notes-help" className="text-label-sm font-normal text-on-surface-variant">Salen al final del parte. Si no pones nada, queda el hueco para escribir a mano.</p>
        </div>
      )}
      {message && (
        <p role={message.ok ? 'status' : 'alert'} className={message.ok ? 'flex items-center gap-sm text-label-lg' : 'alert'}>
          <Icon name={message.ok ? 'check_circle' : 'error'} className={`text-[22px] shrink-0 ${message.ok ? 'text-primary' : ''}`} />
          {message.text}
        </p>
      )}
      {busy && (
        <Delayed>
          <PulpoLoader message="Creando el PDF…" size={110} />
        </Delayed>
      )}
      <div className="flex flex-col gap-sm">
        {!file && (
          <button type="button" onClick={create} disabled={busy} className="btn-primary">
            <Icon name="picture_as_pdf" className="text-[22px] shrink-0" />
            {busy ? 'Creando…' : 'Crear PDF'}
          </button>
        )}
        {file && canShareFile(file) && (
          <button type="button" onClick={() => share(file)} className="btn-primary">
            <Icon name="share" className="text-[22px] shrink-0" />
            {mustShare(file) ? 'Compartir o guardar' : 'Compartir'}
          </button>
        )}
        {file && !mustShare(file) && (
          <button
            type="button"
            onClick={() => {
              downloadFile(file)
              setMessage({ ok: true, text: 'PDF descargado' })
            }}
            className={canShareFile(file) ? 'btn-secondary w-full' : 'btn-primary'}
          >
            <Icon name="download" className="text-[22px] shrink-0" />
            Descargar
          </button>
        )}
        {/* Never disabled: loading the PDF code can stall on a bad network, and this is the way out. */}
        <button type="button" onClick={onClose} className="btn-secondary w-full">{file ? 'Cerrar' : 'Cancelar'}</button>
      </div>
    </Sheet>
  )
}
