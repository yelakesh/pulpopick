import { useRef } from 'react'
import { Icon } from './Icon'
import { Sheet } from './Sheet'

interface Props {
  title: string
  message: string
  confirmLabel: string
  /** `danger` (default) for deleting or discarding; `primary` when confirming is the safe choice. */
  tone?: 'danger' | 'primary'
  busy?: boolean
  busyLabel?: string
  cancelLabel?: string
  /** Optional extra action between confirm and cancel (e.g. leave without saving). */
  discardLabel?: string
  onDiscard?: () => void
  /** The extra action loses nothing, so it is not shown as a warning. */
  discardIsSafe?: boolean
  onConfirm: () => void
  onCancel: () => void
}

export function ConfirmDialog({ title, message, confirmLabel, tone = 'danger', busy, busyLabel = 'Espera…', cancelLabel = 'Cancelar', discardLabel, onDiscard, discardIsSafe, onConfirm, onCancel }: Props) {
  const safeButton = useRef<HTMLButtonElement>(null)

  return (
    <Sheet labelledBy="confirm-title" describedBy="confirm-message" initialFocus={safeButton} busy={busy} onCancel={onCancel}>
      <div className="flex items-start gap-md">
        <Icon name={tone === 'danger' ? 'warning' : 'help'} className={`text-[24px] shrink-0 ${tone === 'danger' ? 'text-error' : 'text-primary'}`} />
        <div className="flex flex-col gap-xs min-w-0">
          <h2 id="confirm-title" className="text-title-lg break-words">{title}</h2>
          <p id="confirm-message" className="text-body-md text-on-surface-variant">{message}</p>
        </div>
      </div>
      <div className="flex flex-col gap-sm">
        <button
          ref={tone === 'primary' ? safeButton : undefined}
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className={`${tone === 'danger' ? 'btn-danger' : 'btn-primary'} w-full disabled:opacity-60`}
        >
          {busy ? busyLabel : confirmLabel}
        </button>
        {discardLabel && onDiscard && (
          <button type="button" onClick={onDiscard} disabled={busy} className={`btn-secondary w-full ${discardIsSafe ? '' : 'text-error'}`}>{discardLabel}</button>
        )}
        <button ref={tone === 'danger' ? safeButton : undefined} type="button" onClick={onCancel} disabled={busy} className="btn-secondary w-full">{cancelLabel}</button>
      </div>
    </Sheet>
  )
}
