import { describe, expect, it } from 'vitest'
import type { Ruta } from '../types'
import { buildJornada, recogidas } from './jornada'

const parada = (orden: number, nombre?: string) => ({ id: `p${orden}`, orden, lat: 40, lng: -3, hecha: false, ...(nombre !== undefined && { nombre }) })
const ruta = { id: 'r1', nombre: 'Ruta 5', paradas: [parada(2, ' Bar Pepe '), parada(1), parada(3, '  ')] } as unknown as Ruta
const horas = { inicio: 1000, fin: 5000 }

describe('buildJornada', () => {
  it('records a completed route with nothing left out', () => {
    const j = buildJornada(ruta, ['p1', 'p2', 'p3'], [], 'u1', horas)
    expect(j).toMatchObject({ rutaId: 'r1', rutaNombre: 'Ruta 5', autorUid: 'u1', iniciadaEn: 1000, terminadaEn: 5000, total: 3, sinRecoger: [], pendientes: [] })
    expect(recogidas(j)).toBe(3)
  })

  it('lists the stops not collected and the ones never marked, in order', () => {
    const j = buildJornada(ruta, ['p2'], ['p2'], 'u1', horas)
    expect(j.sinRecoger).toEqual([{ orden: 2, nombre: 'Bar Pepe' }])
    expect(j.pendientes).toEqual([{ orden: 1 }, { orden: 3 }])
    expect(recogidas(j)).toBe(0)
  })

  it('carries no position and ignores ids of stops that no longer exist', () => {
    const j = buildJornada(ruta, ['p1', 'gone'], ['gone'], 'u1', { inicio: 9000, fin: 100 })
    expect(JSON.stringify(j)).not.toMatch(/lat|lng/)
    expect(j.sinRecoger).toEqual([])
    expect(j.terminadaEn).toBe(9000)
  })
})
