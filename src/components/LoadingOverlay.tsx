import { useLayoutEffect, useRef } from 'react'
import { Delayed } from './Delayed'
import { PulpoLoader } from './PulpoLoader'

function Overlay({ message }: { message: string }) {
  const dialog = useRef<HTMLDialogElement>(null)

  // A native modal dialog, like Sheet: it has to cover the confirmation dialogs that are already open.
  useLayoutEffect(() => {
    const el = dialog.current
    el?.showModal()
    return () => el?.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      // It takes the focus but is not a control: this leaves it without the focus frame (index.css).
      tabIndex={-1}
      aria-label={message}
      onCancel={(e) => e.preventDefault()}
      className="fixed inset-0 m-auto w-fit bg-transparent text-on-surface overflow-visible backdrop:bg-surface/90"
    >
      <PulpoLoader message={message} />
    </dialog>
  )
}

/** Covers the screen while something is being saved. Render it only meanwhile. */
export function LoadingOverlay({ message }: { message: string }) {
  return (
    <Delayed>
      <Overlay message={message} />
    </Delayed>
  )
}
