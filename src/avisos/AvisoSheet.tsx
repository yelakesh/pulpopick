import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { MAX_AVISO_LENGTH, sendAviso, type Aviso } from './avisos'

const TIPOS: { tipo: Aviso['tipo']; icon: string }[] = [
  { tipo: 'Fallo', icon: 'bug_report' },
  { tipo: 'Idea', icon: 'lightbulb' },
]

// Inside the app rather than in Google's form, so that the GPS, the voice and the recording go on.
export function AvisoSheet({ screen, onClose }: { screen: string; onClose: () => void }) {
  const [tipo, setTipo] = useState<Aviso['tipo']>('Fallo')
  const [texto, setTexto] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [state, setState] = useState<'writing' | 'sending' | 'sent' | 'queued'>('writing')
  const heading = useRef<HTMLHeadingElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  const done = state === 'sent' || state === 'queued'

  useEffect(() => {
    // The button that had the focus is gone.
    if (done) closeButton.current?.focus()
  }, [done])

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!texto.trim()) {
      setError('Escribe qué ha pasado o qué se te ha ocurrido.')
      return
    }
    setError(null)
    setState('sending')
    try {
      setState(await sendAviso({ tipo, pantalla: screen, texto: texto.trim(), version: __APP_VERSION__ }))
    } catch {
      setError('No se ha podido enviar. Inténtalo de nuevo cuando haya cobertura.')
      setState('writing')
    }
  }

  return (
    <Sheet labelledBy="aviso-title" initialFocus={heading} busy={state === 'sending'} keepOnBackdrop={!done && texto.trim() !== ''} onCancel={onClose}>
      <h2 ref={heading} id="aviso-title" tabIndex={-1} className="text-title-lg">Avisar de un fallo o idea</h2>
      {done ? (
        <>
          <p role="status" className="flex items-start gap-sm text-body-md">
            <Icon name={state === 'sent' ? 'check_circle' : 'cloud_off'} className="text-[24px] text-primary shrink-0" />
            {state === 'sent' ? 'Aviso enviado. ¡Gracias!' : 'Guardado en este móvil. Se enviará solo cuando haya cobertura y la app esté abierta.'}
          </p>
          <button ref={closeButton} type="button" onClick={onClose} className="btn-primary">Cerrar</button>
        </>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-lg">
          <fieldset className="grid grid-cols-2 gap-sm">
            <legend className="sr-only">Tipo de aviso</legend>
            {TIPOS.map((t) => (
              <label key={t.tipo} className="min-h-14 px-md rounded-md border border-outline bg-surface-container flex items-center gap-sm text-label-lg has-checked:border-primary has-checked:bg-surface-container-highest has-focus-visible:outline-3 has-focus-visible:outline-primary">
                <input type="radio" name="aviso-tipo" checked={tipo === t.tipo} onChange={() => setTipo(t.tipo)} className="sr-only" />
                <Icon name={t.icon} className="text-[24px] shrink-0" />
                {t.tipo}
              </label>
            ))}
          </fieldset>
          <div className="flex flex-col gap-xs">
            <label htmlFor="aviso-text" className="text-label-lg">{tipo === 'Fallo' ? '¿Qué ha pasado?' : '¿Qué se te ha ocurrido?'}</label>
            <textarea
              id="aviso-text"
              name="aviso-text"
              rows={4}
              value={texto}
              onChange={(e) => {
                setTexto(e.target.value)
                setError(null)
              }}
              maxLength={MAX_AVISO_LENGTH}
              aria-invalid={error !== null}
              aria-describedby={error ? 'aviso-error aviso-help' : 'aviso-help'}
              className="field"
            />
            {error && <p id="aviso-error" role="alert" className="text-label-sm text-error">{error}</p>}
            <p id="aviso-help" className="text-label-sm font-normal text-on-surface-variant">Se envía con la pantalla en la que estás y la versión de la app. No pongas contraseñas ni datos de nadie.</p>
          </div>
          <div className="flex gap-sm">
            <button type="button" onClick={onClose} disabled={state === 'sending'} className="btn-secondary flex-1 px-sm">Cancelar</button>
            <button type="submit" disabled={state === 'sending'} className="btn-primary flex-1 px-sm">
              <Icon name="send" className="text-[22px] shrink-0" />
              {state === 'sending' ? 'Enviando…' : 'Enviar'}
            </button>
          </div>
        </form>
      )}
    </Sheet>
  )
}
