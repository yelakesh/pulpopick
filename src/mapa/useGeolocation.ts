import { useEffect, useRef, useState } from 'react'

export interface GpsPosition {
  lat: number
  lng: number
  /** Accuracy radius in metres. */
  accuracy: number
  /** Driving direction in degrees from north. Kept while stopped; null until known. */
  heading: number | null
  /** Metres per second, null when the device does not report it. */
  speed: number | null
}

export type GpsStatus = 'searching' | 'ready' | 'denied' | 'unavailable' | 'unsupported'

// Live GPS position. watchPosition keeps updating while driving; high accuracy is
// needed to mark bins at the right side of the street.
// `onPosition` runs for every fix (used to record the trail); it may change on each render.
export function useGeolocation(onPosition?: (position: GpsPosition) => void): { position: GpsPosition | null; status: GpsStatus; retry: () => void } {
  const supported = typeof navigator !== 'undefined' && 'geolocation' in navigator
  const [position, setPosition] = useState<GpsPosition | null>(null)
  const [status, setStatus] = useState<GpsStatus>(supported ? 'searching' : 'unsupported')
  // The browser stops for good after a refusal, so watching has to be started again.
  const [attempt, setAttempt] = useState(0)
  const handler = useRef(onPosition)
  const lastHeading = useRef<number | null>(null)

  useEffect(() => {
    handler.current = onPosition
  })

  useEffect(() => {
    if (!supported) return
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy, heading, speed } = pos.coords
        // Below walking pace the reported direction is random (or NaN), so the last good one stays.
        if (heading !== null && !Number.isNaN(heading) && (speed ?? 0) > 1) lastHeading.current = heading
        const next: GpsPosition = { lat: latitude, lng: longitude, accuracy, heading: lastHeading.current, speed }
        setPosition(next)
        setStatus('ready')
        handler.current?.(next)
      },
      (err) => {
        // Keep the last known position if we already had one.
        setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable')
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [supported, attempt])

  function retry() {
    setStatus('searching')
    setAttempt((n) => n + 1)
  }

  // Allowed in the phone settings while the app was open.
  useEffect(() => {
    if (status !== 'denied' || !navigator.permissions) return
    let permission: PermissionStatus | null = null
    let cancelled = false
    const onChange = () => {
      if (permission?.state !== 'granted') return
      setStatus('searching')
      setAttempt((n) => n + 1)
    }
    navigator.permissions.query({ name: 'geolocation' }).then(
      (found) => {
        if (cancelled) return
        permission = found
        found.addEventListener('change', onChange)
      },
      // Not supported: there is still the button.
      () => {},
    )
    return () => {
      cancelled = true
      permission?.removeEventListener('change', onChange)
    }
  }, [status])

  return { position, status, retry }
}
