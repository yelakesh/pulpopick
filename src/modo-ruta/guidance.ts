import type { PuntoRastro } from '../types'

// Pure navigation maths over the recorded trail. "Along" is always metres from the trail start.

export const OFF_ROUTE_M = 40
const OFF_ROUTE_FIXES = 3
/** A stop further than this from the trail cannot be placed on it. */
const STOP_MAX_OFFSET_M = 60
/** Direction is measured this far before and after a corner: long enough to outweigh GPS noise. */
const TURN_ARM_M = 40
const TURN_MIN_ARM_M = 20
/** Corners closer than this are one turn. */
const TURN_MERGE_M = 25
const TURN_MIN_DEG = 40
const U_TURN_MIN_DEG = 150
const TURN_NOISE_M = 9
const DWELL_RADIUS_M = 20
const DWELL_MIN_POINTS = 5

export interface Track {
  points: PuntoRastro[]
  /** Distance along the trail of each point. */
  cum: number[]
  length: number
}

export interface Fix {
  lat: number
  lng: number
  accuracy: number
  /** Degrees clockwise from north, null when unknown. */
  heading: number | null
}

export type TurnKind = 'left' | 'right' | 'uturn'
export interface Turn {
  at: number
  kind: TurnKind
}

interface LatLng {
  lat: number
  lng: number
}

const RAD = Math.PI / 180
const M_PER_DEG = 6371000 * RAD

// Flat approximation around `o`, in metres. Exact enough at street scale and far cheaper than haversine.
function toXY(o: LatLng, p: LatLng): [number, number] {
  return [(p.lng - o.lng) * M_PER_DEG * Math.cos(o.lat * RAD), (p.lat - o.lat) * M_PER_DEG]
}

function dist(a: LatLng, b: LatLng): number {
  const [x, y] = toXY(a, b)
  return Math.hypot(x, y)
}

function bearing(a: LatLng, b: LatLng): number {
  const [x, y] = toXY(a, b)
  return Math.atan2(x, y) / RAD
}

/** Signed difference b - a in (-180, 180]; positive is clockwise (right). */
function angleDiff(a: number, b: number): number {
  const d = (((b - a) % 360) + 360) % 360
  return d > 180 ? d - 360 : d
}

export function buildTrack(points: PuntoRastro[]): Track | null {
  if (points.length < 2) return null
  const cum = [0]
  for (let i = 1; i < points.length; i++) cum.push(cum[i - 1] + dist(points[i - 1], points[i]))
  const length = cum[cum.length - 1]
  return length > 0 ? { points, cum, length } : null
}

interface Hit {
  along: number
  offset: number
  bearing: number
}

function projectOnSegment(track: Track, i: number, p: LatLng): Hit {
  const a = track.points[i]
  const b = track.points[i + 1]
  const [bx, by] = toXY(p, b)
  const [ax, ay] = toXY(p, a)
  const dx = bx - ax
  const dy = by - ay
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, -(ax * dx + ay * dy) / len2))
  return {
    along: track.cum[i] + t * (track.cum[i + 1] - track.cum[i]),
    offset: Math.hypot(ax + t * dx, ay + t * dy),
    bearing: Math.atan2(dx, dy) / RAD,
  }
}

/**
 * Best place on the trail for a fix, or null when it is too far away. `expected` is where the truck
 * should be: when the trail uses a street twice, the pass closest to it (and in the driving
 * direction) wins.
 */
export function locate(track: Track, fix: Fix, expected: number): number | null {
  const limit = Math.max(OFF_ROUTE_M, fix.accuracy)

  function search(from: number, to: number, perMetre: number): number | null {
    let best: number | null = null
    let bestScore = Infinity
    for (let i = 0; i < track.points.length - 1; i++) {
      if (track.cum[i + 1] < from || track.cum[i] > to) continue
      const hit = projectOnSegment(track, i, fix)
      if (hit.offset > limit) continue
      const wrongWay = fix.heading !== null && Math.abs(angleDiff(fix.heading, hit.bearing)) > 100
      const score = hit.offset + Math.abs(hit.along - expected) * perMetre + (wrongWay ? 25 : 0)
      if (score < bestScore) {
        bestScore = score
        best = hit.along
      }
    }
    return best
  }

  // Near the last known progress first; the whole trail only when that does not fit.
  return search(expected - 30, expected + 150, 0.1) ?? search(-Infinity, Infinity, 0.02)
}

export interface TrackState {
  /** Last known progress. Kept while off the route. */
  along: number
  onTrack: boolean
  /** False until the truck first reaches the trail: driving from the depot is not "off route". */
  started: boolean
  offRoute: boolean
  misses: number
}

export function initialTrackState(expected: number): TrackState {
  return { along: expected, onTrack: false, started: false, offRoute: false, misses: 0 }
}

export function stepTrack(track: Track, state: TrackState, fix: Fix): TrackState {
  const along = locate(track, fix, state.along)
  if (along !== null) return { along, onTrack: true, started: true, offRoute: false, misses: 0 }
  // A single bad fix must not raise the alarm, and neither must driving on past the end of the trail.
  const misses = state.misses + 1
  const pastEnd = state.along >= track.length - OFF_ROUTE_M * 1.5
  const offRoute = state.offRoute || (state.started && !pastEnd && misses >= OFF_ROUTE_FIXES)
  return { ...state, misses, offRoute, onTrack: state.onTrack && misses < OFF_ROUTE_FIXES }
}

/** Every local approach of the trail to a stop: one per pass along its street. */
function approaches(track: Track, stop: LatLng): Hit[] {
  const hits = track.points.slice(0, -1).map((_, i) => projectOnSegment(track, i, stop))
  return hits.filter(
    (h, i) =>
      h.offset <= STOP_MAX_OFFSET_M &&
      (i === 0 || h.offset < hits[i - 1].offset) &&
      (i === hits.length - 1 || h.offset <= hits[i + 1].offset),
  )
}

interface Placement {
  along: number
  cost: number
  /** Linked list of the chosen position per stop, newest first. */
  path: { value: number | null; prev: Placement['path'] } | null
}

/**
 * Places the stops on the trail keeping their order. Choosing the nearest pass for each stop
 * separately would fail on streets driven twice, so the cheapest ordered combination is picked.
 * Stops that do not fit (moved away, added later) get null.
 */
export function placeStops(track: Track, stops: LatLng[]): (number | null)[] {
  const skipCost = STOP_MAX_OFFSET_M + 20
  let states: Placement[] = [{ along: 0, cost: 0, path: null }]
  for (const stop of stops) {
    const next: Placement[] = states.map((s) => ({ along: s.along, cost: s.cost + skipCost, path: { value: null, prev: s.path } }))
    for (const hit of approaches(track, stop)) {
      let best: Placement | null = null
      for (const s of states) {
        // Small tolerance: two bins side by side may project slightly out of order.
        if (s.along <= hit.along + 15 && (!best || s.cost < best.cost)) best = s
      }
      if (best) next.push({ along: Math.max(best.along, hit.along), cost: best.cost + hit.offset, path: { value: hit.along, prev: best.path } })
    }
    // A state that is both further along and more expensive than another can never win.
    next.sort((a, b) => a.along - b.along || a.cost - b.cost)
    let cheapest = Infinity
    states = next.filter((s) => s.cost < cheapest && ((cheapest = s.cost), true))
  }
  const result: (number | null)[] = []
  for (let node = states[states.length - 1].path; node; node = node.prev) result.push(node.value)
  return result.reverse()
}

/**
 * Where a new stop goes in the list so that the order follows the trail; at the end when it is too far
 * from it. On a street driven twice the closest pass wins, which can be the wrong one.
 */
export function insertionIndex(points: PuntoRastro[], stops: LatLng[], added: LatLng): number {
  const track = buildTrack(points)
  if (!track) return stops.length
  const [first, ...rest] = approaches(track, added)
  if (!first) return stops.length
  const { along } = rest.reduce((best, h) => (h.offset < best.offset ? h : best), first)
  const index = placeStops(track, stops).findIndex((at) => at !== null && at > along)
  return index === -1 ? stops.length : index
}

/** Index of the last trail point already driven. */
export function pointIndexAt(track: Track, along: number): number {
  let lo = 0
  let hi = track.cum.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (track.cum[mid] <= along) lo = mid
    else hi = mid
  }
  return lo
}

function pointAt(track: Track, along: number): LatLng {
  const { points, cum } = track
  const lo = pointIndexAt(track, along)
  const hi = lo + 1
  const span = cum[hi] - cum[lo]
  const t = span === 0 ? 0 : (along - cum[lo]) / span
  return { lat: points[lo].lat + t * (points[hi].lat - points[lo].lat), lng: points[lo].lng + t * (points[hi].lng - points[lo].lng) }
}

/**
 * Trail points that describe its shape, without GPS noise: clusters recorded while stopped are
 * collapsed, then points within TURN_NOISE_M of the straight line are dropped (Douglas-Peucker).
 */
function shapeIndices(points: PuntoRastro[]): number[] {
  const moving: number[] = []
  for (let i = 0; i < points.length; ) {
    moving.push(i)
    let end = i
    while (end + 1 < points.length && dist(points[i], points[end + 1]) < DWELL_RADIUS_M) end++
    // Points are at least 10 m apart, so a moving truck leaves the radius within a few of them.
    i = end - i >= DWELL_MIN_POINTS ? end : i + 1
    if (i === points.length - 1 && moving[moving.length - 1] !== i) {
      moving.push(i)
      break
    }
  }

  const keep = new Set([0, moving.length - 1])
  const pending: [number, number][] = [[0, moving.length - 1]]
  for (let range = pending.pop(); range; range = pending.pop()) {
    const [from, to] = range
    const a = points[moving[from]]
    const [bx, by] = toXY(a, points[moving[to]])
    const len2 = bx * bx + by * by
    let worst = TURN_NOISE_M
    let split = -1
    for (let k = from + 1; k < to; k++) {
      const [x, y] = toXY(a, points[moving[k]])
      const t = len2 === 0 ? 0 : Math.min(1, Math.max(0, (x * bx + y * by) / len2))
      const off = Math.hypot(x - t * bx, y - t * by)
      if (off > worst) {
        worst = off
        split = k
      }
    }
    if (split !== -1) {
      keep.add(split)
      pending.push([from, split], [split, to])
    }
  }
  return [...keep].sort((x, y) => x - y).map((k) => moving[k])
}

/** Turns found by comparing the direction before and after each corner of the cleaned trail. */
export function findTurns(source: Track): Turn[] {
  const indices = shapeIndices(source.points)
  const track = buildTrack(indices.map((i) => source.points[i]))
  if (!track) return []
  const turns: Turn[] = []
  let group: { at: number; delta: number } | null = null
  let lastAt = 0

  const flush = () => {
    if (group) turns.push({ at: group.at, kind: Math.abs(group.delta) >= U_TURN_MIN_DEG ? 'uturn' : group.delta > 0 ? 'right' : 'left' })
    group = null
  }

  track.cum.forEach((at, i) => {
    // Shorter arms near the ends of the trail.
    const armBefore = Math.min(TURN_ARM_M, at)
    const armAfter = Math.min(TURN_ARM_M, track.length - at)
    if (Math.min(armBefore, armAfter) < TURN_MIN_ARM_M) return
    const here = track.points[i]
    const before = pointAt(track, at - armBefore)
    const after = pointAt(track, at + armAfter)
    // Leftover noise folds the trail over itself: not a real turn.
    if (dist(before, here) < armBefore * 0.6 || dist(here, after) < armAfter * 0.6) return
    const delta = angleDiff(bearing(before, here), bearing(here, after))
    if (Math.abs(delta) < TURN_MIN_DEG) return
    // Neighbouring points see the same corner: keep only the sharpest one.
    if (group && (at - lastAt > TURN_MERGE_M || Math.sign(group.delta) !== Math.sign(delta))) flush()
    if (!group || Math.abs(delta) > Math.abs(group.delta)) group = { at: source.cum[indices[i]], delta }
    lastAt = at
  })
  flush()
  return turns
}
