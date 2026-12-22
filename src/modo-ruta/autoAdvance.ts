import { distanceMeters } from '../mapa/geo'
import type { Parada } from '../types'

// Automatic stop completion: reached within ARRIVE_M, done once the truck is LEAVE_M away.
export const ARRIVE_M = 25
export const LEAVE_M = 40
const MAX_ACCURACY_M = 30
/** Same place but another pass of the trail (e.g. the way back along the street). */
const MAX_ALONG_GAP_M = 60

export interface AdvanceState {
  arrived: string[]
  /** Undone stops: they must be left behind before they can count again. */
  blocked: string[]
}

export const INITIAL_ADVANCE: AdvanceState = { arrived: [], blocked: [] }

interface Input {
  fix: { lat: number; lng: number; accuracy: number }
  /** Stops not done yet, in order. */
  pending: Parada[]
  /** Truck position along the trail, null without trail or off it. */
  along: number | null
  stopAlong: (id: string) => number | null
}

export function stepAdvance(state: AdvanceState, { fix, pending, along, stopAlong }: Input): { state: AdvanceState; reached: Parada[]; done: Parada[] } {
  if (fix.accuracy >= MAX_ACCURACY_M) return { state, reached: [], done: [] }
  const distance = (p: Parada) => distanceMeters(fix.lat, fix.lng, p.lat, p.lng)

  const blocked = state.blocked.filter((id) => pending.some((p) => p.id === id && distance(p) <= LEAVE_M))
  const arrived = new Set(state.arrived)
  const reached: Parada[] = []

  // Bins can be closer together than LEAVE_M, so the following stops are also checked while the
  // current one is still open. It ends at the first unreached stop: none is ever skipped.
  for (const p of pending) {
    if (arrived.has(p.id)) continue
    const at = stopAlong(p.id)
    const otherPass = at !== null && along !== null && Math.abs(at - along) > MAX_ALONG_GAP_M
    if (blocked.includes(p.id) || otherPass || distance(p) > ARRIVE_M) break
    arrived.add(p.id)
    reached.push(p)
  }

  const done: Parada[] = []
  for (const p of pending) {
    if (!arrived.has(p.id) || distance(p) <= LEAVE_M) break
    done.push(p)
    arrived.delete(p.id)
  }
  return { state: { arrived: [...arrived], blocked }, reached, done }
}

export function undoAdvance(state: AdvanceState, id: string): AdvanceState {
  return { arrived: state.arrived.filter((a) => a !== id), blocked: [...state.blocked, id] }
}
