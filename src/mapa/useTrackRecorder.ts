import { useRef, useState } from 'react'
import type { PuntoRastro } from '../types'
import { distanceMeters } from './geo'
import type { GpsPosition } from './useGeolocation'

// Recording rules (CLAUDE.md §2 and §6).
export const MIN_POINT_DISTANCE_M = 10
export const MAX_POINT_ACCURACY_M = 30
/** Slower than this (m/s) the truck is stopped and any movement is GPS drift. */
const MIN_SPEED = 0.5
export const MAX_TRACK_POINTS = 10000

// ~0.1 m of precision is plenty and keeps each point small: 10,000 points must fit in the
// 1 MiB Firestore document together with the stops.
const round = (n: number) => Math.round(n * 1e6) / 1e6

function loadStored(key: string): PuntoRastro[] | null {
  try {
    const raw = localStorage.getItem(key)
    const parsed: unknown = raw ? JSON.parse(raw) : null
    return Array.isArray(parsed) ? (parsed as PuntoRastro[]) : null
  } catch {
    return null
  }
}

// Collects trail points from GPS fixes. With `storageKey` the points are also kept in this
// device so an accidental reload while driving does not lose the recording.
export function useTrackRecorder(initial: PuntoRastro[], storageKey?: string) {
  const [points, setPoints] = useState<PuntoRastro[]>(() => (storageKey ? loadStored(storageKey) : null) ?? initial)
  const [limitReached, setLimitReached] = useState(false)
  // Fixes can arrive faster than React renders, so the latest points are read from a ref.
  const latest = useRef(points)

  function persist(next: PuntoRastro[]) {
    if (!storageKey) return
    try {
      if (next.length === 0) localStorage.removeItem(storageKey)
      else localStorage.setItem(storageKey, JSON.stringify(next))
    } catch {
      // Storage full or blocked: recording keeps working in memory.
    }
  }

  function add(position: GpsPosition) {
    if (position.accuracy >= MAX_POINT_ACCURACY_M) return
    const current = latest.current
    if (current.length >= MAX_TRACK_POINTS) {
      setLimitReached(true)
      return
    }
    const last = current[current.length - 1]
    if (last && position.speed !== null && position.speed < MIN_SPEED) return
    // With a poor fix the position drifts more, so it must move further to count.
    const minDistance = Math.max(MIN_POINT_DISTANCE_M, position.accuracy / 2)
    if (last && distanceMeters(last.lat, last.lng, position.lat, position.lng) < minDistance) return

    const next = [...current, { lat: round(position.lat), lng: round(position.lng) }]
    latest.current = next
    setPoints(next)
    persist(next)
    if (next.length >= MAX_TRACK_POINTS) setLimitReached(true)
  }

  function clear() {
    latest.current = []
    setPoints([])
    setLimitReached(false)
    persist([])
  }

  return { points, limitReached, add, clear }
}
