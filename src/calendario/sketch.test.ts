import { describe, expect, it } from 'vitest'
import { sketchRoute } from './sketch'

const stop = (orden: number, lat: number, lng: number) => ({ id: `p${orden}`, orden, lat, lng, hecha: false })

describe('sketchRoute', () => {
  it('has nothing to draw with less than two places', () => {
    expect(sketchRoute({ paradas: [] }, 100, 50, 5)).toBeNull()
    expect(sketchRoute({ paradas: [stop(1, 40, -3)] }, 100, 50, 5)).toBeNull()
    expect(sketchRoute({ paradas: [stop(1, 40, -3), stop(2, 40, -3)] }, 100, 50, 5)).toBeNull()
  })

  it('keeps north up and stays inside the box', () => {
    const sketch = sketchRoute({ paradas: [stop(2, 40.01, -3), stop(1, 40, -3)] }, 100, 50, 5)
    expect(sketch?.path).toBe('M50 45 L50 5')
  })

  it('draws the recorded trail when there is one, thinned out', () => {
    const rastro = Array.from({ length: 1000 }, (_, i) => ({ lat: 40, lng: -3 + i / 10_000 }))
    const sketch = sketchRoute({ paradas: [stop(1, 40, -3)], rastro }, 100, 50, 5)
    expect(sketch?.path.split(/[ML]/).length).toBeLessThanOrEqual(163)
    expect(sketch?.path.endsWith('L95 25')).toBe(true)
  })
})
