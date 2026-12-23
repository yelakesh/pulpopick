import type { NuevaJornada, Parada, ParadaJornada, Ruta } from '../types'

/** First and last stop marked (ms). */
export interface Horas {
  inicio: number
  fin: number
}

const stop = ({ orden, nombre }: Parada): ParadaJornada => (nombre?.trim() ? { orden, nombre: nombre.trim() } : { orden })

/** The record of a run: no positions, only which stops were left out. */
export function buildJornada(ruta: Ruta, doneIds: string[], skippedIds: string[], autorUid: string, horas: Horas): NuevaJornada {
  const paradas = [...ruta.paradas].sort((a, b) => a.orden - b.orden)
  return {
    rutaId: ruta.id,
    rutaNombre: ruta.nombre,
    autorUid,
    iniciadaEn: horas.inicio,
    // The phone's clock may have been set back in between.
    terminadaEn: Math.max(horas.inicio, horas.fin),
    total: paradas.length,
    sinRecoger: paradas.filter((p) => doneIds.includes(p.id) && skippedIds.includes(p.id)).map(stop),
    pendientes: paradas.filter((p) => !doneIds.includes(p.id)).map(stop),
  }
}

export const recogidas = (j: { total: number; sinRecoger: unknown[]; pendientes: unknown[] }) => j.total - j.sinRecoger.length - j.pendientes.length
