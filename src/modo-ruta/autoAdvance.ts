import { distanceMeters } from '../mapa/geo'
import type { Parada } from '../types'

// Automatic stop completion: reached within ARRIVE_M, done once the truck is LEAVE_M away.
export const ARRIVE_M = 25
export const LEAVE_M = 40
const MAX_ACCURACY_M = 30
/** Same place but another pass of the trail (e.g. the way back along the street). */
const MAX_ALONG_GAP_M = 60
/** A single wrong position on the trail must not count as having driven past a stop. */
const PASSED_FIXES = 3

export interface AdvanceState {
  arrived: string[]
  /** Undone stops: they must be left behind before they can count again. */
  blocked: string[]
  /** Fixes in a row, by stop, with the truck well past it and no arrival detected. */
  behind: Record<string, number>
}

export const INITIAL_ADVANCE: AdvanceState = { arrived: [], blocked: [], behind: {} }

/** The truck drove past it without getting close enough: still pending, but it holds nothing up. */
export const isPassed = (state: AdvanceState, id: string) => (state.behind[id] ?? 0) >= PASSED_FIXES

/** The next stop is the first one not driven past; those are left for the end. */
export function nextStop(state: AdvanceState, pending: Parada[]): Parada | null {
  return pending.find((p) => !isPassed(state, p.id)) ?? pending[0] ?? null
}

interface Input {
  fix: { lat: number; lng: number; accuracy: number }
  /** Stops not done yet, in order. */
  pending: Parada[]
  /** Truck position along the trail, null without trail or off it. */
  along: number | null
  stopAlong: (id: string) => number | null
}

export function stepAdvance(state: AdvanceState, { fix, pending, along, stopAlong }: Input): { state: AdvanceState; reached: Parada[]; done: Parada[]; passed: Parada[] } {
  if (fix.accuracy >= MAX_ACCURACY_M) return { state, reached: [], done: [], passed: [] }
  const distance = (p: Parada) => distanceMeters(fix.lat, fix.lng, p.lat, p.lng)

  const blocked = state.blocked.filter((id) => pending.some((p) => p.id === id && distance(p) <= LEAVE_M))
  const arrived = new Set(state.arrived)
  const reached: Parada[] = []

  // Bins can be closer together than LEAVE_M, so the following stops are also checked while the
  // current one is still open. It ends at the first unreached stop, unless the trail says it is
  // already behind: otherwise one missed stop would silence all the rest.
  for (const p of pending) {
    if (arrived.has(p.id)) continue
    const at = stopAlong(p.id)
    const otherPass = at !== null && along !== null && Math.abs(at - along) > MAX_ALONG_GAP_M
    if (blocked.includes(p.id) || otherPass || distance(p) > ARRIVE_M) {
      if (isPassed(state, p.id) || (at !== null && along !== null && along - at > ARRIVE_M)) continue
      break
    }
    arrived.add(p.id)
    reached.push(p)
  }

  const done = pending.filter((p) => arrived.has(p.id) && distance(p) > LEAVE_M)
  for (const p of done) arrived.delete(p.id)

  const behind: Record<string, number> = {}
  const passed: Parada[] = []
  for (const p of pending) {
    if (arrived.has(p.id) || done.includes(p)) continue
    const before = state.behind[p.id] ?? 0
    const at = stopAlong(p.id)
    // Off the trail nothing new is known. Driving back to before the stop makes it a normal one again.
    const fixes = along === null || at === null ? before : along - at > MAX_ALONG_GAP_M ? before + 1 : 0
    if (fixes > 0) behind[p.id] = Math.min(fixes, PASSED_FIXES)
    if (before < PASSED_FIXES && fixes >= PASSED_FIXES) passed.push(p)
  }
  return { state: { arrived: [...arrived], blocked, behind }, reached, done, passed }
}

export function undoAdvance(state: AdvanceState, id: string): AdvanceState {
  return { ...state, arrived: state.arrived.filter((a) => a !== id), blocked: [...state.blocked, id] }
}
