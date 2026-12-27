import { Timestamp } from 'firebase/firestore'
import { describe, expect, it } from 'vitest'
import type { Jornada, Planificada } from '../types'
import { addDays, weekOf, dayKey, entradasPorDia, fromDayKey, monthGrid } from './calendario'

const plan = (fecha: string, rutaId = 'r1', autorUid = 'u1') => ({ id: `${autorUid}_${fecha}_${rutaId}`, autorUid, rutaId, rutaNombre: rutaId, fecha }) as Planificada
const jornada = (at: Date, pendientes = 0, rutaId = 'r1') =>
  ({ id: String(at.getTime()), autorUid: 'u1', rutaId, rutaNombre: rutaId, terminadaEn: Timestamp.fromDate(at), pendientes: Array.from({ length: pendientes }, (_, i) => ({ orden: i + 1 })) }) as Jornada

describe('dayKey', () => {
  it('uses the local day, also just after midnight', () => {
    expect(dayKey(new Date(2026, 11, 28, 0, 5))).toBe('2026-12-28')
    expect(dayKey(fromDayKey('2027-01-01'))).toBe('2027-01-01')
  })
})

describe('monthGrid', () => {
  it('starts the week on Monday', () => {
    // December 2026 starts on a Tuesday, February 2027 on a Monday.
    const december = monthGrid(2026, 11)
    expect(december.slice(0, 2)).toEqual([null, '2026-12-01'])
    expect(december.filter(Boolean)).toHaveLength(31)
    expect(monthGrid(2027, 1)[0]).toBe('2027-02-01')
  })
})

describe('entradasPorDia', () => {
  const today = '2026-12-28'
  const estados = (planes: Planificada[], jornadas: Jornada[], fecha: string) => entradasPorDia(planes, jornadas, today).get(fecha)?.map((e) => e.estado)

  it('tells pending from missed', () => {
    expect(estados([plan('2026-12-28')], [], '2026-12-28')).toEqual(['pendiente'])
    expect(estados([plan('2026-12-27')], [], '2026-12-27')).toEqual(['no-hecha'])
  })

  it('marks a planned route with what was done that day', () => {
    const at = new Date(2026, 11, 28, 9)
    expect(estados([plan('2026-12-28')], [jornada(at)], '2026-12-28')).toEqual(['completa'])
    expect(estados([plan('2026-12-28')], [jornada(at, 2)], '2026-12-28')).toEqual(['incompleta'])
    expect(estados([plan('2026-12-28')], [jornada(at), jornada(new Date(2026, 11, 28, 15), 2)], '2026-12-28')).toEqual(['completa'])
  })

  it('shows a route done without planning it', () => {
    expect(estados([], [jornada(new Date(2026, 11, 20, 9))], '2026-12-20')).toEqual(['completa'])
  })

  it('keeps each driver and route apart', () => {
    expect(estados([plan(today), plan(today, 'r2'), plan(today, 'r1', 'u2')], [], today)).toHaveLength(3)
  })
})

describe('weeks', () => {
  it('starts on Monday, also from a Sunday and across a year', () => {
    expect(weekOf('2027-01-03')).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
    expect(weekOf('2026-12-28')[0]).toBe('2026-12-28')
  })

  it('adds days across a clock change', () => {
    expect(addDays('2027-03-27', 1)).toBe('2027-03-28')
    expect(addDays('2027-03-28', 1)).toBe('2027-03-29')
    expect(addDays('2027-10-31', 1)).toBe('2027-11-01')
  })
})
