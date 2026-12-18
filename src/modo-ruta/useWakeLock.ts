import { useCallback, useEffect, useRef, useState } from 'react'

export type WakeLockStatus = 'active' | 'off' | 'unsupported'

// Keeps the screen on while driving. The browser drops the lock whenever the page is hidden,
// so it is requested again when the page becomes visible.
export function useWakeLock(): { status: WakeLockStatus; toggle: () => void } {
  const supported = typeof navigator !== 'undefined' && 'wakeLock' in navigator
  const [wanted, setWanted] = useState(true)
  const [status, setStatus] = useState<WakeLockStatus>(supported ? 'off' : 'unsupported')
  const sentinel = useRef<WakeLockSentinel | null>(null)

  useEffect(() => {
    if (!supported || !wanted) return
    let cancelled = false

    async function acquire() {
      try {
        const lock = await navigator.wakeLock.request('screen')
        if (cancelled) {
          void lock.release()
          return
        }
        sentinel.current = lock
        setStatus('active')
        lock.addEventListener('release', () => setStatus('off'))
      } catch {
        // Refused (e.g. low battery mode): the pill shows the screen is not kept on.
        setStatus('off')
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
      void sentinel.current?.release()
      sentinel.current = null
    }
  }, [supported, wanted])

  const toggle = useCallback(() => setWanted((w) => !w), [])
  return { status: wanted ? status : supported ? 'off' : 'unsupported', toggle }
}
