import type { ReactNode } from 'react'
import { Icon } from '../components/Icon'
import type { Ruta } from '../types'
import { ESTADOS } from './estados'
import type { Estado } from './calendario'
import { sketchRoute } from './sketch'

const WIDTH = 320
const HEIGHT = 112

interface Props {
  nombre: string
  estado: Estado
  /** Shown instead of the state while it is being driven. */
  enCurso: boolean
  /** Missing when the route no longer exists: it is what gets drawn. */
  ruta?: Ruta
  /** Missing when the entry cannot be removed. */
  onRemove?: () => void
  children?: ReactNode
}

/** A route on one day, headed by the drawing of its own way. */
export function RutaDiaCard({ nombre, estado, enCurso, ruta, onRemove, children }: Props) {
  const state = enCurso ? { label: 'En curso', icon: 'navigation', color: 'text-primary' } : ESTADOS[estado]
  const sketch = ruta ? sketchRoute(ruta, WIDTH, HEIGHT, 18) : null

  return (
    <li className="rounded-lg overflow-hidden border border-outline-variant bg-surface-container-low break-words">
      {sketch && (
        <div className="sketch-ground">
          <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="w-full h-auto block" aria-hidden="true">
            <path d={sketch.path} fill="none" stroke="var(--color-surface-container-highest)" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />
            <path className="sketch-way" d={sketch.path} pathLength="1" fill="none" stroke="var(--color-primary)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
            {sketch.stops.map((p, i) => (
              <circle key={i} cx={p.x} cy={p.y} r={i === 0 ? 7 : 4.5} fill={i === 0 ? 'var(--color-primary)' : 'var(--color-on-surface)'} stroke="var(--color-surface-lowest)" strokeWidth="3" />
            ))}
          </svg>
        </div>
      )}
      <div className="p-lg narrow:p-md flex flex-col gap-md">
        <div className="flex items-start gap-sm">
          <div className="flex-1 min-w-0 flex flex-col gap-xs">
            <h3 className="text-title-lg uppercase">{nombre}</h3>
            <p className="flex items-center gap-sm text-label-lg">
              <Icon name={state.icon} className={`text-[22px] shrink-0 ${state.color}`} />
              {state.label}
            </p>
            {ruta && <p className="text-body-md text-on-surface-variant">{ruta.paradas.length === 1 ? '1 parada' : `${ruta.paradas.length} paradas`}</p>}
          </div>
          {onRemove && (
            <button type="button" onClick={onRemove} aria-label={`Quitar ${nombre} de este día`} className="w-12 h-12 rounded-full bg-surface-container-high inline-flex items-center justify-center shrink-0">
              <Icon name="close" className="text-[22px]" />
            </button>
          )}
        </div>
        {children}
      </div>
    </li>
  )
}
