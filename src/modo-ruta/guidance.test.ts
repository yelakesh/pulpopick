import { describe, expect, it } from 'vitest'
import type { Parada } from '../types'
import { INITIAL_ADVANCE, isPassed, nextStop, stepAdvance, undoAdvance } from './autoAdvance'
import { buildTrack, findTurns, initialTrackState, insertionIndex, placeStops, stepTrack, type Fix } from './guidance'

// Streets are drawn in metres from a corner of Madrid: x to the east, y to the north.
type XY = [number, number]
const M_PER_DEG = (6371000 * Math.PI) / 180
const LAT = 40.4
const at = (x: number, y: number) => ({ lat: LAT + y / M_PER_DEG, lng: -3.7 + x / (M_PER_DEG * Math.cos((LAT * Math.PI) / 180)) })
const stop = (id: string, x: number, y: number): Parada => ({ id, orden: 0, hecha: false, ...at(x, y) })

// Fixed seed: the same noise on every run.
function noise(seed = 7) {
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return () => Math.sqrt(-2 * Math.log(next())) * Math.cos(6.283 * next())
}

function drive(corners: XY[], step: number, metres = 0): Fix[] {
  const gauss = noise()
  const fixes: Fix[] = []
  for (let i = 0; i < corners.length - 1; i++) {
    const [x, y] = corners[i]
    const [toX, toY] = corners[i + 1]
    const length = Math.hypot(toX - x, toY - y)
    const heading = ((Math.atan2(toX - x, toY - y) * 180) / Math.PI + 360) % 360
    for (let s = 0; s < length; s += step) {
      const t = s / length
      fixes.push({ ...at(x + (toX - x) * t + gauss() * metres, y + (toY - y) * t + gauss() * metres), heading, accuracy: 8 })
    }
  }
  const [x, y] = corners[corners.length - 1]
  return [...fixes, { ...at(x, y), heading: null, accuracy: 8 }]
}

function run(trail: XY[], stops: Parada[], driven: XY[], { noise: metres = 3 } = {}) {
  const track = buildTrack(drive(trail, 10, 1.5))!
  const placed = placeStops(track, stops)
  let position = initialTrackState(0)
  let advance = INITIAL_ADVANCE
  const done: string[] = []
  const passed: string[] = []
  let offRoute = 0
  for (const fix of drive(driven, 8, metres)) {
    position = stepTrack(track, position, fix)
    if (position.offRoute) offRoute++
    const step = stepAdvance(advance, {
      fix,
      pending: stops.filter((s) => !done.includes(s.id)),
      along: position.onTrack ? position.along : null,
      stopAlong: (id) => placed[stops.findIndex((s) => s.id === id)],
    })
    advance = step.state
    done.push(...step.done.map((p) => p.id))
    passed.push(...step.passed.map((p) => p.id))
  }
  return { track, placed, done, passed, offRoute, advance, pending: stops.filter((s) => !done.includes(s.id)) }
}

const STRAIGHT: XY[] = [[0, 0], [0, 600]]
const ZIGZAG: XY[] = [[0, 0], [0, 300], [300, 300], [300, 600]]
const DEAD_END: XY[] = [[0, 0], [0, 400], [4, 400], [4, 0], [-300, 0]]

describe('turns', () => {
  it('finds each corner and its side', () => {
    expect(findTurns(buildTrack(drive(ZIGZAG, 10, 2))!).map((t) => t.kind)).toEqual(['right', 'left'])
  })
  it('stays quiet on a straight street', () => {
    expect(findTurns(buildTrack(drive([[0, 0], [0, 2000]], 10, 2))!)).toEqual([])
  })
  it('sees the U-turn of a dead end', () => {
    expect(findTurns(buildTrack(drive(DEAD_END, 10, 1.5))!).some((t) => t.kind === 'uturn')).toBe(true)
  })
})

describe('stops along the way', () => {
  it('finishes them in order', () => {
    const r = run(ZIGZAG, [stop('A', 3, 150), stop('B', 150, 303), stop('C', 300, 500)], ZIGZAG)
    expect(r.done).toEqual(['A', 'B', 'C'])
    expect(r.passed).toEqual([])
    expect(r.offRoute).toBe(0)
  })
  it('tells apart the two sides of a dead end', () => {
    expect(run(DEAD_END, [stop('A', -3, 200), stop('E', 2, 395), stop('B', 7, 205)], DEAD_END).done).toEqual(['A', 'E', 'B'])
  })
  it('counts every bin when they are 10 m apart', () => {
    const bins = [0, 1, 2, 3, 4, 5].map((i) => stop(`s${i}`, 3, 200 + i * 10))
    const r = run(STRAIGHT, bins, STRAIGHT)
    expect(r.done).toHaveLength(6)
    expect(r.passed).toEqual([])
  })
  it('warns of a detour and goes on afterwards', () => {
    const r = run([[0, 0], [0, 1000]], [stop('A', 0, 100), stop('B', 0, 900)], [[0, 0], [0, 300], [200, 300], [200, 700], [0, 700], [0, 1000]])
    expect(r.offRoute).toBeGreaterThan(10)
    expect(r.done).toEqual(['A', 'B'])
  })
  it('keeps two laps of the same block apart', () => {
    const laps: XY[] = [[0, 0], [0, 200], [200, 200], [200, 0], [0, 0], [0, 200], [200, 200], [200, 0]]
    expect(run(laps, [stop('A', 0, 100), stop('B', 200, 100), stop('C', 0, 110)], laps).done).toEqual(['A', 'B', 'C'])
  })
})

describe('missed stops', () => {
  // 35 m from the street: too far to count as reached.
  it('goes on with the next ones and leaves it pending', () => {
    const r = run(STRAIGHT, [stop('A', 35, 150), stop('B', 0, 300), stop('C', 0, 450)], STRAIGHT)
    expect(r.passed).toEqual(['A'])
    expect(r.done).toEqual(['B', 'C'])
    expect(nextStop(r.advance, r.pending)?.id).toBe('A')
  })
  it('does not lose the one right after it', () => {
    expect(run(STRAIGHT, [stop('A', 35, 150), stop('B', 0, 180)], STRAIGHT).done).toEqual(['B'])
  })
  it('handles several in a row, and the last one', () => {
    const r = run(STRAIGHT, [stop('A', 35, 100), stop('B', 35, 200), stop('C', 0, 300), stop('D', 35, 450)], STRAIGHT)
    expect(r.passed).toEqual(['A', 'B', 'D'])
    expect(r.done).toEqual(['C'])
    expect(nextStop(r.advance, r.pending)?.id).toBe('A')
  })
  it('counts it when the driver goes back for it', () => {
    const r = run(STRAIGHT, [stop('A', 35, 150), stop('B', 0, 450)], [[0, 0], [0, 260], [0, 150], [30, 150], [0, 150], [0, 600]])
    expect(r.passed).toEqual(['A'])
    expect(r.done).toEqual(['A', 'B'])
  })
  it('is not fooled by one wrong position', () => {
    const A = stop('A', 0, 100)
    const input = (along: number) => ({ fix: { ...at(0, 0), accuracy: 5 }, pending: [A], along, stopAlong: () => 100 })
    let state = stepAdvance(INITIAL_ADVANCE, input(400)).state
    state = stepAdvance(state, input(400)).state
    state = stepAdvance(state, input(0)).state
    state = stepAdvance(state, input(400)).state
    expect(isPassed(state, 'A')).toBe(false)
  })
})

describe('undo', () => {
  it('only counts the stop again after leaving it and coming back', () => {
    const A = stop('A', 0, 0)
    let state = undoAdvance({ ...INITIAL_ADVANCE, arrived: ['A'] }, 'A')
    const move = (y: number) => {
      const step = stepAdvance(state, { fix: { ...at(0, y), accuracy: 5 }, pending: [A], along: null, stopAlong: () => null })
      state = step.state
      return step
    }
    expect(move(5).reached).toHaveLength(0)
    expect(move(50).done).toHaveLength(0)
    expect(move(5).reached).toHaveLength(1)
    expect(move(45).done).toHaveLength(1)
  })
})

describe('place of a new stop', () => {
  const trail = drive(ZIGZAG, 10)
  const stops = [stop('A', 0, 100), stop('B', 150, 300), stop('C', 300, 500)]
  it.each([
    ['at the start', 0, 40, 0],
    ['between two', 0, 250, 1],
    ['before the last', 300, 400, 2],
    ['at the end', 300, 590, 3],
    ['far from the trail, at the end', 900, 100, 3],
  ])('%s', (_, x, y, index) => {
    expect(insertionIndex(trail, stops, at(x, y))).toBe(index)
  })
  it('goes last without a trail', () => {
    expect(insertionIndex([], stops, at(0, 40))).toBe(3)
  })
})
