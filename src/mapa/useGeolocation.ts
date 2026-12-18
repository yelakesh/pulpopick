import { useEffect, useState } from 'react'

export interface GpsPosition {
  lat: number
  lng: number
  /** Accuracy radius in metres. */
  accuracy: number
}

export type GpsStatus = 'searching' | 'ready' | 'denied' | 'unavailable' | 'unsupported'

// Live GPS position. watchPosition keeps updating while driving; high accuracy is
// needed to mark bins at the right side of the street.
export function useGeolocation(): { position: GpsPosition | null; status: GpsStatus } {
  const supported = typeof navigator !== 'undefined' && 'geolocation' in navigator
  const [position, setPosition] = useState<GpsPosition | null>(null)
  const [status, setStatus] = useState<GpsStatus>(supported ? 'searching' : 'unsupported')

  useEffect(() => {
    if (!supported) return
    const id = navigator.geolocation.watchPosition(
      (pos) => {
        setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy })
        setStatus('ready')
      },
      (err) => {
        // Keep the last known position if we already had one.
        setStatus(err.code === err.PERMISSION_DENIED ? 'denied' : 'unavailable')
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
    )
    return () => navigator.geolocation.clearWatch(id)
  }, [supported])

  return { position, status }
}
