import { useRef } from 'react'
import { Link } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'

const LINKS = [
  { to: '/calendario', icon: 'calendar_month', label: 'Calendario' },
  { to: '/historial', icon: 'history', label: 'Historial' },
  { to: '/copia', icon: 'backup', label: 'Copia de seguridad' },
  { to: '/novedades', icon: 'new_releases', label: 'Novedades' },
]

interface Props {
  name?: string | null
  onLogOut: () => void
  onClose: () => void
}

export function UserMenu({ name, onLogOut, onClose }: Props) {
  const heading = useRef<HTMLHeadingElement>(null)

  return (
    <Sheet labelledBy="user-menu-title" initialFocus={heading} onCancel={onClose}>
      <div className="flex items-center justify-between gap-md">
        <h2 ref={heading} id="user-menu-title" tabIndex={-1} className="text-title-lg min-w-0 break-words">{name ?? 'Tu cuenta'}</h2>
        <button type="button" onClick={onClose} aria-label="Cerrar el menú" className="w-12 h-12 rounded-full border border-outline inline-flex items-center justify-center shrink-0">
          <Icon name="close" className="text-[22px]" />
        </button>
      </div>
      <nav aria-label="Menú" className="flex flex-col gap-sm">
        {LINKS.map(({ to, icon, label }) => (
          <Link key={to} to={to} className="btn-secondary w-full justify-start gap-md min-h-14">
            <Icon name={icon} className="text-[24px] shrink-0 text-primary" />
            {label}
          </Link>
        ))}
      </nav>
      {/* Apart from the rest: the only one that loses something. */}
      <button type="button" onClick={onLogOut} className="btn-secondary w-full justify-start gap-md min-h-14 mt-md">
        <Icon name="logout" className="text-[24px] shrink-0 text-error" />
        Cerrar sesión
      </button>
    </Sheet>
  )
}
