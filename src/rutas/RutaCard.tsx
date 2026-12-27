import { Link } from 'react-router-dom'
import type { Ruta } from '../types'
import { Icon } from '../components/Icon'
import { clearProgress, loadRun } from '../modo-ruta/useRouteProgress'

interface Props {
  ruta: Ruta
  /** Who created it, when it is not the user's own. */
  owner: string | null
  onRestart: (ruta: Ruta) => void
}

export function RutaCard({ ruta, owner, onRestart }: Props) {
  const total = ruta.paradas.length
  const { done, skipped, halfDone, finished, unsavedTrail } = loadRun(ruta)
  const hasGuide = (ruta.rastro?.length ?? 0) >= 2

  return (
    <article className="w-full bg-surface-container-low rounded-lg p-lg border border-outline-variant flex flex-col gap-md" aria-label={ruta.nombre}>
      <div className="flex flex-col gap-xs min-w-0">
        <h2 className="font-title text-title-lg uppercase break-words">{ruta.nombre}</h2>
        {owner && <p className="text-label-lg text-secondary">De {owner}</p>}
        <p className="text-body-md tabular-nums">
          {total} {total === 1 ? 'parada' : 'paradas'}
          {/* Having it is the normal thing: only the lack of it is worth saying. */}
          {!hasGuide && ', sin guía por voz'}
        </p>
        {ruta.sinSubir && <p className="text-label-sm font-normal text-on-surface-variant">Guardada en este móvil, pendiente de subir</p>}
      </div>

      {halfDone && (
        <div className="flex items-center justify-between gap-sm">
          <p className="text-label-lg text-primary tabular-nums">{done - skipped} de {total} hechas{skipped > 0 && `, ${skipped} sin recoger`}</p>
          <button type="button" onClick={() => onRestart(ruta)} className="min-h-12 px-md text-label-lg shrink-0">Empezar de cero</button>
        </div>
      )}

      <footer className="flex flex-col gap-sm">
        {total === 0 ? (
          <Link to={`/ruta/${ruta.id}/editar`} className="btn-primary w-full px-md">
            <Icon name="add_location_alt" className="text-[20px] shrink-0" />
            Añadir paradas
          </Link>
        ) : (
          <Link
            to={`/ruta/${ruta.id}`}
            // A finished route starts again instead of opening on "Ruta completada", unless that is
            // where the trail it recorded is still waiting to be saved.
            onClick={() => {
              if (finished && !unsavedTrail) clearProgress(ruta.id)
            }}
            className="btn-primary w-full px-md"
          >
            <Icon name={finished && unsavedTrail ? 'save' : 'navigation'} className="text-[20px] shrink-0" />
            {halfDone ? 'Continuar ruta' : finished && unsavedTrail ? 'Guardar recorrido' : 'Iniciar ruta'}
          </Link>
        )}
        <div className="grid grid-cols-2 gap-sm">
          <Link to={`/ruta/${ruta.id}/ver`} aria-label={`Ver ${ruta.nombre}`} className="btn-secondary">
            <Icon name="map" className="text-[22px] shrink-0" />
            Ver ruta
          </Link>
          <Link to={`/ruta/${ruta.id}/editar`} aria-label={`Editar ${ruta.nombre}`} className="btn-secondary">
            <Icon name="edit" className="text-[22px] shrink-0" />
            Editar
          </Link>
        </div>
      </footer>
    </article>
  )
}
