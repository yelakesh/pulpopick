import { useLayoutEffect, useRef } from 'react'
import { Icon } from './Icon'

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
  onConfirm: () => void
  onCancel: () => void
}

// Bottom sheet, consistent with the thumb-zone panels of the design. A native modal dialog is drawn
// above everything whatever its z-index, keeps the focus inside and closes with Escape or Android's back.
export function ConfirmDialog({ title, message, confirmLabel, tone = 'danger', busy, busyLabel = 'Espera…', cancelLabel = 'Cancelar', discardLabel, onDiscard, onConfirm, onCancel }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const safeButton = useRef<HTMLButtonElement>(null)

  // Layout effect: its cleanup runs while the dialog is still in the page, so close() can give the
  // focus back to the button that opened it.
  useLayoutEffect(() => {
    const el = dialog.current
    el?.showModal()
    // Start on the harmless option, so a stray Enter never deletes anything.
    safeButton.current?.focus()
    return () => el?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="confirm-title"
      aria-describedby="confirm-message"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onCancel()
      }}
      onClick={(e) => {
        // Only the backdrop: clicks on the content have another target.
        if (e.target === e.currentTarget && !busy) onCancel()
      }}
      className="fixed inset-x-0 bottom-0 top-auto mx-auto w-full max-w-[430px] max-h-dvh overflow-y-auto bg-surface-container-low text-on-surface border-t border-outline rounded-t-lg backdrop:bg-black/70"
    >
      <div className="p-xl pb-[max(24px,env(safe-area-inset-bottom))] flex flex-col gap-lg">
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
            <button type="button" onClick={onDiscard} disabled={busy} className="btn-secondary w-full text-error">{discardLabel}</button>
          )}
          <button ref={tone === 'danger' ? safeButton : undefined} type="button" onClick={onCancel} disabled={busy} className="btn-secondary w-full">{cancelLabel}</button>
        </div>
      </div>
    </dialog>
  )
}
