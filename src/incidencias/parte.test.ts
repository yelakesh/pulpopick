import { describe, expect, it } from 'vitest'
import type { Incidencia } from '../types'
import { buildParte, printable } from './parte'

const at = (day: number, hour: number) => {
  const date = new Date(2026, 11, day, hour, 5)
  return { toMillis: () => date.getTime(), toDate: () => date } as Incidencia['ocurridaEn']
}
const incidencia = (change: Partial<Incidencia> = {}): Incidencia => ({
  id: 'i', rutaId: 'r5', rutaNombre: 'Ruta 5', paradaId: 'p', paradaOrden: 3, tipo: 'cubo-roto', sinRecoger: true, autorUid: 'ruben', ocurridaEn: at(22, 9), ...change,
})
const names: Record<string, string> = { ruben: 'Rubén', david: 'David' }
const build = (list: Incidencia[], notes = '') => buildParte(list, (uid) => names[uid], notes, new Date(2026, 11, 22, 8, 7))

describe('PDF report', () => {
  it('has the data of one incident', () => {
    expect(build([incidencia({ paradaNombre: 'bar Pepe', nota: 'sin tapa' })], ' Llamar ')).toEqual({
      ref: 'INC-20261222-0807',
      fecha: '22/12/2026',
      autores: 'Rubén',
      ruta: 'Ruta 5',
      filas: [{ fecha: '22/12/2026', hora: '09:05', ruta: 'Ruta 5', tipo: 'Cubo roto', parada: 'Parada 3, bar Pepe', nota: 'sin tapa', estado: 'Sin recoger' }],
      observaciones: 'Llamar',
    })
  })
  it('goes from oldest to newest and names each driver once', () => {
    const parte = build([incidencia({ ocurridaEn: at(22, 12), autorUid: 'david' }), incidencia({ ocurridaEn: at(21, 7) }), incidencia({ ocurridaEn: at(22, 6), sinRecoger: false })])
    expect(parte.filas.map((f) => `${f.fecha} ${f.hora} ${f.estado}`)).toEqual(['21/12/2026 07:05 Sin recoger', '22/12/2026 06:05 Solo aviso', '22/12/2026 12:05 Sin recoger'])
    expect(parte.autores).toBe('David, Rubén')
  })
  it('counts routes by id, as two can have the same name', () => {
    expect(build([incidencia(), incidencia({ rutaId: 'other' })]).ruta).toBe('Varias (2)')
    expect(build([incidencia(), incidencia()]).ruta).toBe('Ruta 5')
  })
  it('leaves out what the PDF font cannot draw', () => {
    expect(printable('Portón 🚛 “verde”, 5 € …\n\n\n ñ\tÇ')).toBe('Portón “verde”, 5 € …\nñ Ç')
    expect(printable('n\u0303')).toBe('ñ')
  })
})

describe('report of one route on one day', () => {
  it('has its route, author and summary even without incidents', () => {
    const parte = buildParte([], () => 'Rubén', '', new Date(2026, 11, 28), { nombre: 'Ruta 5', autorUid: 'u1', dia: new Date(2026, 11, 21), recogidas: '10 de 12' })
    expect(parte).toMatchObject({ ruta: 'Ruta 5', autores: 'Rubén', filas: [], jornada: { fecha: '21/12/2026', recogidas: '10 de 12' } })
  })
})
