import type { Incidencia } from '../types'
import { TIPOS } from './tipos'

// Contents of the PDF report, apart from how it is drawn (partePdf.ts).

export interface FilaParte {
  fecha: string
  hora: string
  ruta: string
  tipo: string
  parada: string
  nota: string
  estado: string
}

export interface Parte {
  ref: string
  fecha: string
  autores: string
  ruta: string
  filas: FilaParte[]
  observaciones: string
}

export const MAX_OBSERVACIONES_LENGTH = 600

const dateFormat = new Intl.DateTimeFormat('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })

// The fonts every PDF reader brings only have the Western European characters: anything else (emojis)
// would come out as garbage.
const NOT_IN_FONT = /[^\n\x20-\x7E\xA0-\xFF€‚„…†‡‰Š‹ŒŽ‘’“”•–—™š›œžŸ]/gu

export function printable(text: string): string {
  return text
    .normalize('NFC')
    .replace(/[^\S\n]+/g, ' ')
    .replace(NOT_IN_FONT, '')
    .replace(/ {2,}/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
}

const unique = (items: string[]) => [...new Set(items)]

export function buildParte(incidencias: Incidencia[], authorName: (uid: string) => string, observaciones: string, now = new Date()): Parte {
  const pad = (n: number) => String(n).padStart(2, '0')
  // By id: two drivers may each have their own "Ruta 5".
  const rutas = new Map(incidencias.map((i) => [i.rutaId, i.rutaNombre]))
  return {
    ref: `INC-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`,
    fecha: dateFormat.format(now),
    autores: printable(unique(incidencias.map((i) => authorName(i.autorUid))).join(', ')),
    ruta: rutas.size === 1 ? printable([...rutas.values()][0]) : `Varias (${rutas.size})`,
    filas: [...incidencias]
      .sort((a, b) => a.ocurridaEn.toMillis() - b.ocurridaEn.toMillis())
      .map((i) => {
        const at = i.ocurridaEn.toDate()
        return {
          fecha: dateFormat.format(at),
          hora: timeFormat.format(at),
          ruta: printable(i.rutaNombre),
          tipo: TIPOS[i.tipo]?.label ?? 'Incidencia',
          parada: printable(i.paradaNombre ? `Parada ${i.paradaOrden}, ${i.paradaNombre}` : `Parada ${i.paradaOrden}`),
          nota: printable(i.nota ?? ''),
          estado: i.sinRecoger ? 'Sin recoger' : 'Solo aviso',
        }
      }),
    observaciones: printable(observaciones),
  }
}
