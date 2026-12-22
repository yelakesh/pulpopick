import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Ruta } from '../types'
import { clearProgress, loadRun, touchProgress, trailKey } from './useRouteProgress'

const HOUR = 60 * 60 * 1000
const ruta = { id: 'r1', paradas: [{ id: 'a' }, { id: 'b' }] } as Ruta
const guided = { ...ruta, rastro: [{ lat: 0, lng: 0 }, { lat: 1, lng: 1 }] } as Ruta

beforeEach(() => {
  const data = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  })
})

const markDone = (...ids: string[]) => localStorage.setItem('progreso:r1', JSON.stringify(ids))

describe('last run of a route', () => {
  it('is nothing when it was never started', () => {
    expect(loadRun(guided)).toMatchObject({ halfDone: false, finished: false, stale: false })
  })
  it('goes on without asking the same day', () => {
    markDone('a')
    touchProgress('r1')
    expect(loadRun(guided, Date.now() + 2 * HOUR)).toMatchObject({ done: 1, halfDone: true, stale: false })
  })
  it('asks after 12 hours, or when the date is unknown', () => {
    markDone('a')
    expect(loadRun(guided).stale).toBe(true)
    touchProgress('r1')
    expect(loadRun(guided, Date.now() + 13 * HOUR).stale).toBe(true)
  })
  it('never asks about a finished one', () => {
    markDone('a', 'b')
    expect(loadRun(guided)).toMatchObject({ finished: true, halfDone: false, stale: false })
  })
  it('remembers a trail that is still to be saved, and forgets it when starting again', () => {
    localStorage.setItem(trailKey('r1'), '[]')
    expect(loadRun(ruta)).toMatchObject({ halfDone: true, unsavedTrail: true })
    expect(loadRun(guided).unsavedTrail).toBe(false)
    clearProgress('r1')
    expect(loadRun(ruta)).toMatchObject({ halfDone: false, unsavedTrail: false })
  })
})
