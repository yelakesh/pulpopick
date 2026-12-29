import { useEffect, useState } from 'react'
import { AppVersion } from './AppVersion'
import { prefersReducedMotion } from './motion'
import { Pulpo, PulpoRoad } from './Pulpo'
import './SplashScreen.css'

type Phase = 'playing' | 'leaving' | 'done'

const SEEN_KEY = 'splash-seen'
// The animation itself is in SplashScreen.css. About 2.7 s in total.
const HOLD_MS = 2400
const LEAVE_MS = 300

function shouldShow(): boolean {
  try {
    if (sessionStorage.getItem(SEEN_KEY)) return false
  } catch {
    // Storage blocked: show it anyway.
  }
  return !prefersReducedMotion()
}

// Short launch screen, once per app launch. Tapping skips it.
export function SplashScreen() {
  const [phase, setPhase] = useState<Phase>(() => (shouldShow() ? 'playing' : 'done'))

  useEffect(() => {
    if (phase === 'done') return
    const timer = setTimeout(
      () => {
        if (phase === 'playing') {
          setPhase('leaving')
          return
        }
        try {
          sessionStorage.setItem(SEEN_KEY, '1')
        } catch {
          // Not essential.
        }
        setPhase('done')
      },
      phase === 'playing' ? HOLD_MS : LEAVE_MS,
    )
    return () => clearTimeout(timer)
  }, [phase])

  if (phase === 'done') return null

  return (
    <div
      aria-hidden="true"
      onClick={() => setPhase('leaving')}
      className={`fixed inset-0 z-[5000] overflow-hidden bg-surface flex flex-col items-center justify-center gap-xl transition-opacity duration-300 ease-out ${
        phase === 'leaving' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="splash-scene">
        <svg viewBox="0 0 240 240" fill="none" className="splash-road">
          <PulpoRoad />
        </svg>
        <div className="splash-window">
          <div className="splash-pulpo">
            <Pulpo scene={false} />
          </div>
        </div>
      </div>
      <p className="splash-name" translate="no">PulpoPick</p>
      <AppVersion className="absolute inset-x-0 bottom-[max(24px,env(safe-area-inset-bottom))]" />
    </div>
  )
}
