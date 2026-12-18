import { Icon } from './Icon'

interface Props {
  title: string
  message: string
  confirmLabel: string
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
}

// Bottom sheet, consistent with the thumb-zone panels of the design.
export function ConfirmDialog({ title, message, confirmLabel, busy, onConfirm, onCancel }: Props) {
  return (
    <div className="fixed inset-0 z-40 bg-black/70 flex items-end" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
      <div className="w-full max-w-[430px] mx-auto bg-surface-container-low border-t border-outline-variant rounded-t-lg p-xl flex flex-col gap-lg">
        <div className="flex items-start gap-md">
          <Icon name="warning" className="text-[24px] text-error shrink-0" />
          <div className="flex flex-col gap-xs">
            <h2 id="confirm-title" className="text-title-lg">{title}</h2>
            <p className="text-body-md text-on-surface-variant">{message}</p>
          </div>
        </div>
        <div className="flex flex-col gap-sm">
          <button type="button" onClick={onConfirm} disabled={busy} className="btn-danger w-full disabled:opacity-60">
            {busy ? 'Borrando…' : confirmLabel}
          </button>
          <button type="button" onClick={onCancel} disabled={busy} className="btn-secondary w-full">Cancelar</button>
        </div>
      </div>
    </div>
  )
}
