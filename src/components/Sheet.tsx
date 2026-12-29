import { useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'

interface Props {
  /** Ids of the elements that name and describe the sheet. */
  labelledBy: string
  describedBy?: string
  /** Gets the focus on opening: the harmless option, so a stray Enter never does anything. */
  initialFocus: RefObject<HTMLElement | null>
  busy?: boolean
  /** Something has been written: a tap outside must not throw it away. */
  keepOnBackdrop?: boolean
  onCancel: () => void
  children: ReactNode
}

// Bottom sheet, consistent with the thumb-zone panels of the design. A native modal dialog is drawn
// above everything whatever its z-index, keeps the focus inside and closes with Escape or Android's back.
export function Sheet({ labelledBy, describedBy, initialFocus, busy, keepOnBackdrop, onCancel, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)

  // Layout effect: its cleanup runs while the dialog is still in the page, so close() can give the
  // focus back to the button that opened it.
  useLayoutEffect(() => {
    const el = dialog.current
    el?.showModal()
    initialFocus.current?.focus()
    return () => el?.close()
  }, [initialFocus])

  return (
    <dialog
      ref={dialog}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) onCancel()
      }}
      onClick={(e) => {
        // Only the backdrop: clicks on the content have another target.
        if (e.target === e.currentTarget && !busy && !keepOnBackdrop) onCancel()
      }}
      className="fixed inset-x-0 bottom-0 top-auto mx-auto w-full max-w-[430px] max-h-dvh overflow-y-auto overscroll-contain bg-surface-container-low text-on-surface border-t border-outline rounded-t-lg backdrop:bg-black/70"
    >
      <div className="p-xl pb-[max(24px,env(safe-area-inset-bottom))] flex flex-col gap-lg">{children}</div>
    </dialog>
  )
}
