import { Link } from 'react-router-dom'
import type { Ruta } from '../types'
import { Icon } from '../components/Icon'

const dateFormat = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

interface Props {
  ruta: Ruta
  onDelete: (ruta: Ruta) => void
}

export function RutaCard({ ruta, onDelete }: Props) {
  const total = ruta.paradas.length
  const updated = ruta.actualizadaEn ? dateFormat.format(ruta.actualizadaEn.toDate()) : 'Guardando…'

  return (
    <article className="w-full bg-surface-container-low rounded-lg p-lg border border-outline-variant flex flex-col gap-md">
      <header className="flex items-start justify-between gap-sm">
        <div className="flex items-start gap-sm min-w-0">
          <div className="w-10 h-10 rounded-full bg-secondary-container/70 text-secondary flex items-center justify-center shrink-0">
            <Icon name="recycling" className="text-[20px]" />
          </div>
          <div className="flex flex-col gap-xs min-w-0">
            <h2 className="font-title text-title-lg break-words">{ruta.nombre}</h2>
            <p className="text-body-md text-on-surface-variant tabular-nums">Actualizada {updated}</p>
          </div>
        </div>
        <span className="shrink-0 px-md py-xs rounded-full bg-surface-container-high font-mono text-[14px] tabular-nums">
          {total} {total === 1 ? 'parada' : 'paradas'}
        </span>
      </header>
      <footer className="flex items-center justify-between gap-sm pt-md border-t border-outline-variant/60">
        <Link
          to={`/ruta/${ruta.id}`}
          className="inline-flex items-center justify-center gap-xs min-h-12 px-lg rounded-full bg-primary text-on-primary text-label-lg"
        >
          <Icon name="navigation" className="text-[18px]" />
          Iniciar ruta
        </Link>
        <div className="flex items-center gap-xs">
          <Link
            to={`/ruta/${ruta.id}/editar`}
            aria-label={`Editar ${ruta.nombre}`}
            className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-high"
          >
            <Icon name="edit" className="text-[20px]" />
          </Link>
          <button
            type="button"
            onClick={() => onDelete(ruta)}
            aria-label={`Borrar ${ruta.nombre}`}
            className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-high text-error"
          >
            <Icon name="delete" className="text-[20px]" />
          </button>
        </div>
      </footer>
    </article>
  )
}
