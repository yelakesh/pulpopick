import { Link } from 'react-router-dom'
import { Icon } from './Icon'
import { useScreen } from './useScreen'

export function PageHeader({ title }: { title: string }) {
  const heading = useScreen(title)
  return (
    <header className="sticky top-0 z-10 bg-surface border-b border-outline-variant px-lg py-sm flex items-center gap-sm">
      <Link
        to="/"
        aria-label="Volver a las rutas"
        className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low border border-outline shrink-0"
      >
        <Icon name="arrow_back" className="text-[24px]" />
      </Link>
      <h1 ref={heading} tabIndex={-1} className="font-title text-title-md">{title}</h1>
    </header>
  )
}
