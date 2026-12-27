import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import type { Jornada } from '../types'
import { duracion, resumen } from './resumen'

const run = (id: string, rutaId: string, day: number, minutes: number, autorUid = 'a'): Jornada => ({
  id,
  rutaId,
  rutaNombre: rutaId,
  autorUid,
  iniciadaEn: Timestamp.fromDate(new Date(2026, 11, day, 8, 0)),
  terminadaEn: Timestamp.fromDate(new Date(2026, 11, day, 8, minutes)),
  total: 10,
  sinRecoger: [{ orden: 1 }],
  pendientes: [],
})

describe('duracion', () => {
  it('reads as hours and minutes', () => {
    expect(duracion(20_000)).toBeNull()
    expect(duracion(40 * 60_000)).toBe('40 min')
    expect(duracion(120 * 60_000)).toBe('2 h')
    expect(duracion(85 * 60_000)).toBe('1 h 25 min')
  })
})

describe('resumen', () => {
  // 28 December 2026 is a Monday.
  const jornadas = [run('1', 'x', 27, 50), run('2', 'x', 28, 30), run('3', 'x', 29, 40), run('4', 'y', 28, 10), run('5', 'x', 28, 20, 'b')]
  const result = resumen(jornadas, '2026-12-30', 2)

  it('keeps one per driver and route, the latest first', () => {
    // Route x of driver a (29th), then route x of driver b (28th, later than route y).
    expect(result.rutas.map((r) => r.ultima.id)).toEqual(['3', '5'])
    expect(result.rutas[0]).toMatchObject({ milisegundos: 40 * 60_000, vecesSemana: 2 })
  })

  it('adds up only the current week', () => {
    expect(result.semana).toEqual({ jornadas: 4, recogidas: 36, milisegundos: 100 * 60_000 })
  })
})
