import { useLayoutEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AvisoButton } from '../avisos/AvisoButton'
import { Icon } from './Icon'
import { useScreen } from './useScreen'

/** `back`: return to the screen it was opened from, instead of the home screen. */
export function PageHeader({ title, back }: { title: string; back?: boolean }) {
  const navigate = useNavigate()
  const heading = useScreen(title)
  // The page keeps the scroll of the previous one, and these are opened from far down the list.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [])
  return (
    <header className="sticky top-0 z-10 bg-surface border-b border-outline-variant px-lg pb-sm pt-[calc(var(--spacing-sm)+var(--safe-top))] flex items-center gap-sm">
      <Link
        to="/"
        aria-label={back ? 'Volver' : 'Volver al calendario'}
        onClick={(e) => {
          // Opened directly (reload, shared link) there is nowhere to go back to: the link stays.
          if (!back || !window.history.state?.idx) return
          e.preventDefault()
          navigate(-1)
        }}
        className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low border border-outline shrink-0"
      >
        <Icon name="arrow_back" className="text-[24px]" />
      </Link>
      <h1 ref={heading} tabIndex={-1} className="font-title text-title-md flex-1 min-w-0 break-words">{title}</h1>
      <AvisoButton screen={`Pantalla ${title}`} />
    </header>
  )
}
