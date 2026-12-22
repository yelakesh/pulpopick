import { useEffect, useState } from 'react'

/** `failed`: the browser refused or cannot do it, so the screen may switch off by itself. */
export type WakeLockStatus = 'active' | 'off' | 'failed'

// Keeps the screen on while `enabled`. The browser drops the lock whenever the page is hidden,
// so it is requested again when the page becomes visible.
export function useWakeLock(enabled: boolean): WakeLockStatus {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const [status, setStatus] = useState<WakeLockStatus>('off')

  useEffect(() => {
    if (!supported || !enabled) return
    let cancelled = false
    let sentinel: WakeLockSentinel | null = null

    async function acquire() {
      try {
        const lock = await navigator.wakeLock.request('screen')
        if (cancelled) {
          void lock.release()
          return
        }
        sentinel = lock
        setStatus('active')
        // Released with the page in view: the phone did it (low battery), and the screen may go off.
        lock.addEventListener('release', () => {
          if (!cancelled) setStatus(document.visibilityState === 'visible' ? 'failed' : 'off')
        })
      } catch {
        // Refused, e.g. in battery saving mode.
        if (!cancelled && document.visibilityState === 'visible') setStatus('failed')
      }
    }

    function onVisible() {
      if (document.visibilityState === 'visible') void acquire()
    }

    void acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void sentinel?.release()
    }
  }, [supported, enabled])

  if (!enabled) return 'off'
  return supported ? status : 'failed'
}
