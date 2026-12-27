import { useRef } from 'react'
import { Icon } from '../components/Icon'
import { fromDayKey, monthGrid, weekOf, type Entrada } from './calendario'
import { dayMark } from './estados'

export type Vista = 'semana' | 'mes'

const dayFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']
// Sideways distance (px) that counts as a swipe and not as a tap.
const SWIPE = 50

interface Props {
  vista: Vista
  selected: string
  today: string
  days: Map<string, Entrada[]>
  onSelect: (key: string) => void
  /** One week or month back (-1) or forward (1). */
  onStep: (step: -1 | 1) => void
}

export function DayPicker({ vista, selected, today, days, onSelect, onStep }: Props) {
  const touch = useRef<{ x: number; y: number } | null>(null)
  const month = fromDayKey(selected)
  const keys = vista === 'semana' ? weekOf(selected) : monthGrid(month.getFullYear(), month.getMonth())

  return (
    <div
      className="grid grid-cols-7 gap-[2px] text-center touch-pan-y"
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return
        const dx = e.changedTouches[0].clientX - touch.current.x
        const dy = e.changedTouches[0].clientY - touch.current.y
        touch.current = null
        if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 2) onStep(dx < 0 ? 1 : -1)
      }}
    >
      {WEEKDAYS.map((d) => (
        <span key={d} aria-hidden="true" className="text-label-sm text-on-surface-variant py-xs">{d}</span>
      ))}
      {keys.map((key, i) => {
        if (!key) return <span key={`gap-${i}`} />
        const found = days.get(key) ?? []
        const mark = dayMark(found)
        const isSelected = key === selected
        return (
          <button
            key={key}
            type="button"
            onClick={() => onSelect(key)}
            aria-pressed={isSelected}
            aria-current={key === today ? 'date' : undefined}
            aria-label={`${dayFormat.format(fromDayKey(key))}${mark ? `: ${found.length} ${found.length === 1 ? 'ruta' : 'rutas'}, ${mark.label.toLowerCase()}` : ''}`}
            className={`${vista === 'semana' ? 'h-[76px] rounded-full gap-xs' : 'h-14 rounded-sm'} flex flex-col items-center justify-center tabular-nums border ${
              isSelected ? 'bg-primary text-on-primary border-primary day-glow' : key === today ? 'border-primary' : 'border-transparent bg-surface-container-low'
            }`}
          >
            <span className={vista === 'semana' ? 'font-headline text-[22px] leading-none' : 'text-label-lg'}>{Number(key.slice(8))}</span>
            <span className="h-[18px] leading-none">{mark && <Icon name={mark.icon} className={`text-[18px] ${isSelected ? '' : mark.color}`} />}</span>
          </button>
        )
      })}
    </div>
  )
}
