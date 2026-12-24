import type { CSSProperties } from 'react'
import { Pulpo } from './Pulpo'

const COLORS = ['#9cf032', '#3ddc97', '#38bdf8', '#ffffff', '#ff8b85', '#ffd166']

// Spread out like a fan from behind the head. Fixed, not random, so that drawing it again changes nothing.
const CONFETTI = Array.from({ length: 28 }, (_, i) => {
  const angle = Math.PI * (0.06 + (0.88 * i) / 27)
  const reach = 95 + ((i * 37) % 50)
  return {
    color: COLORS[i % COLORS.length],
    style: { '--x': `${Math.round(-Math.cos(angle) * reach * 1.25)}px`, '--y': `${Math.round(-Math.sin(angle) * reach * 0.75)}px`, '--delay': `${(i * 53) % 260}ms` } as CSSProperties,
  }
})

export function PulpoParty({ className = '' }: { className?: string }) {
  return (
    <div className={`pulpo-party ${className}`} aria-hidden="true">
      <svg viewBox="0 0 240 240" className="pulpo-confetti">
        {CONFETTI.map(({ color, style }, i) => (
          <rect key={i} x={i % 2 ? 116 : 114} y="84" width={i % 2 ? 8 : 12} height={i % 2 ? 12 : 7} rx="2" fill={color} style={style} />
        ))}
      </svg>
      <Pulpo mood="party" loops={4} />
    </div>
  )
}
