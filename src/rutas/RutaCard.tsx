import { Link } from 'react-router-dom'
import type { Ruta } from '../types'
import { Icon } from '../components/Icon'
import { clearProgress, loadProgress, loadSkipped } from '../modo-ruta/useRouteProgress'

const dateFormat = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

interface Props {
  ruta: Ruta
  /** Who created it, when it is not the user's own: those cannot be deleted. */
  owner: string | null
  onDelete: (ruta: Ruta) => void
  onRestart: (ruta: Ruta) => void
}

export function RutaCard({ ruta, owner, onDelete, onRestart }: Props) {
  const total = ruta.paradas.length
  const doneIds = loadProgress(ruta.id)
  const done = ruta.paradas.filter((p) => doneIds.includes(p.id)).length
  const skippedIds = loadSkipped(ruta.id)
  const skipped = ruta.paradas.filter((p) => doneIds.includes(p.id) && skippedIds[p.id]).length
  const halfDone = done > 0 && done < total
  const hasGuide = (ruta.rastro?.length ?? 0) >= 2
  const updated = ruta.actualizadaEn ? dateFormat.format(ruta.actualizadaEn.toDate()) : 'Guardando…'

  return (
    <article className="w-full bg-surface-container-low rounded-lg p-lg border border-outline-variant flex flex-col gap-md" aria-label={ruta.nombre}>
      <div className="flex flex-col gap-xs min-w-0">
        <h2 className="font-title text-title-lg break-words">{ruta.nombre}</h2>
        {owner && <p className="text-label-lg text-secondary">De {owner}</p>}
        <p className="text-body-md tabular-nums">
          {total} {total === 1 ? 'parada' : 'paradas'}, {hasGuide ? 'con guía por voz' : 'sin guía por voz'}
        </p>
        <p className="text-label-sm font-normal text-on-surface-variant tabular-nums">{ruta.sinSubir ? 'Guardada en este móvil, pendiente de subir' : `Actualizada ${updated}`}</p>
      </div>

      {halfDone && (
        <div className="flex items-center justify-between gap-sm">
          <p className="text-label-lg text-primary tabular-nums">{done - skipped} de {total} hechas{skipped > 0 && `, ${skipped} sin recoger`}</p>
          <button type="button" onClick={() => onRestart(ruta)} className="min-h-12 px-md text-label-lg shrink-0">Empezar de cero</button>
        </div>
      )}

      <footer className="flex items-center justify-between gap-sm">
        {total === 0 ? (
          <Link to={`/ruta/${ruta.id}/editar`} className="btn-primary flex-1 px-md">
            <Icon name="add_location_alt" className="text-[20px] shrink-0" />
            Añadir paradas
          </Link>
        ) : (
          <Link
            to={`/ruta/${ruta.id}`}
            // A finished route starts again instead of opening on "Ruta completada".
            onClick={() => {
              if (done === total) clearProgress(ruta.id)
            }}
            className="btn-primary flex-1 px-md"
          >
            <Icon name="navigation" className="text-[20px] shrink-0" />
            {halfDone ? 'Continuar ruta' : 'Iniciar ruta'}
          </Link>
        )}
        <div className="flex items-center gap-sm">
          <Link
            to={`/ruta/${ruta.id}/editar`}
            aria-label={`Editar ${ruta.nombre}`}
            className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-high"
          >
            <Icon name="edit" className="text-[24px]" />
          </Link>
          {!owner && (
            <button
              type="button"
              onClick={() => onDelete(ruta)}
              aria-label={`Borrar ${ruta.nombre}`}
              className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-high text-error"
            >
              <Icon name="delete" className="text-[20px]" />
            </button>
          )}
        </div>
      </footer>
    </article>
  )
}
