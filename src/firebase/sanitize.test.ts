import { describe, expect, it } from 'vitest'
import { readJornadaData, readRutaData } from './sanitize'

const stop = { id: 'a', orden: 1, lat: 40.4, lng: -3.7, hecha: false, nombre: 'Portal' }

describe('readRutaData', () => {
  it('keeps a valid route as it is', () => {
    const data = { nombre: 'Ruta 5', paradas: [stop], rastro: [{ lat: 40.4, lng: -3.7 }] }
    expect(readRutaData(data)).toEqual(data)
  })

  it('drops stops and trail points that would break a screen', () => {
    const bad = [null, 3, 'x', [], {}, { id: 'b', lat: 'no', lng: 0 }, { lat: 1, lng: 1 }, { ...stop, nombre: 'repetida' }]
    const route = readRutaData({ paradas: [...bad, stop].reverse(), rastro: [null, { lat: 999, lng: 0 }] })
    expect(route.paradas.map((p) => p.id)).toEqual(['a'])
    expect(route.rastro).toEqual([])
  })

  it('drops texts that are not text', () => {
    const [parada] = readRutaData({ paradas: [{ ...stop, nombre: { x: 1 }, nota: 5 }] }).paradas
    expect(parada).toEqual({ id: 'a', orden: 1, lat: 40.4, lng: -3.7, hecha: false })
  })
})

describe('readJornadaData', () => {
  it('drops malformed stops', () => {
    const run = readJornadaData({ sinRecoger: [null, { orden: 2 }], pendientes: [{ orden: 'x' }] })
    expect(run.sinRecoger).toEqual([{ orden: 2 }])
    expect(run.pendientes).toEqual([])
  })
})
