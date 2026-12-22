import { cleanParadas, MAX_STOP_NAME_LENGTH, MAX_STOP_NOTE_LENGTH, renumber } from '../rutas/paradasUtils'
import type { Parada, PuntoRastro, Ruta } from '../types'
import { MAX_TRACK_POINTS } from '../mapa/useTrackRecorder'

const FORMAT = 'pulpopick-rutas'
const MAX_ROUTE_NAME_LENGTH = 60
const MAX_STOPS = 1000
/** Far more than any real backup; opening something bigger would only freeze the phone. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024

export interface RutaCopiada {
  id: string
  nombre: string
  paradas: Parada[]
  rastro: PuntoRastro[]
}

export function buildCopia(rutas: Ruta[]): string {
  return JSON.stringify({
    formato: FORMAT,
    version: 1,
    fecha: new Date().toISOString(),
    rutas: rutas.map(({ id, nombre, paradas, rastro }) => ({ id, nombre, paradas, rastro: rastro ?? [] })),
  })
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function readPoint(v: unknown): PuntoRastro | null {
  if (!isObject(v)) return null
  const { lat, lng } = v
  if (typeof lat !== 'number' || typeof lng !== 'number') return null
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null
}

const readText = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

function readRuta(v: unknown): RutaCopiada | null {
  if (!isObject(v) || !Array.isArray(v.paradas) || !Array.isArray(v.rastro)) return null
  const nombre = readText(v.nombre, MAX_ROUTE_NAME_LENGTH)
  if (!nombre || v.paradas.length > MAX_STOPS || v.rastro.length > MAX_TRACK_POINTS) return null
  const paradas: Parada[] = []
  for (const p of v.paradas as unknown[]) {
    const point = readPoint(p)
    if (!point || !isObject(p)) return null
    paradas.push({
      ...point,
      id: typeof p.id === 'string' && /^[\w-]{1,64}$/.test(p.id) ? p.id : crypto.randomUUID(),
      orden: 0,
      hecha: false,
      nombre: readText(p.nombre, MAX_STOP_NAME_LENGTH),
      nota: readText(p.nota, MAX_STOP_NOTE_LENGTH),
    })
  }
  // Two stops with the same id would be marked as done together.
  if (new Set(paradas.map((p) => p.id)).size !== paradas.length) return null
  const rastro = (v.rastro as unknown[]).map(readPoint)
  if (rastro.includes(null)) return null
  return {
    id: typeof v.id === 'string' && /^[A-Za-z0-9]{20}$/.test(v.id) ? v.id : '',
    nombre,
    paradas: renumber(cleanParadas(paradas)),
    rastro: rastro as PuntoRastro[],
  }
}

/** The file comes from outside, so only the known fields are taken, and only if they make sense. */
export function parseCopia(text: string): { rutas: RutaCopiada[]; invalid: number } | null {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return null
  }
  if (!isObject(data) || data.formato !== FORMAT || data.version !== 1 || !Array.isArray(data.rutas)) return null
  const rutas = (data.rutas as unknown[]).map(readRuta).filter((r) => r !== null)
  return { rutas, invalid: data.rutas.length - rutas.length }
}

const LAST_KEY = 'copia:ultima'

export function lastCopia(): Date | null {
  try {
    const date = new Date(localStorage.getItem(LAST_KEY) ?? '')
    return Number.isNaN(date.getTime()) ? null : date
  } catch {
    return null
  }
}

function rememberCopia() {
  try {
    localStorage.setItem(LAST_KEY, new Date().toISOString())
  } catch {
    // Storage blocked: the date is not shown.
  }
}

/** False if the user closed the iPhone's share sheet without choosing where to keep it. */
export async function saveFile(text: string): Promise<boolean> {
  const name = `pulpopick-rutas-${new Date().toLocaleDateString('sv-SE')}.json`
  const file = new File([text], name, { type: 'application/json' })
  // An installed app on iPhone cannot download files; the share sheet has "Guardar en Archivos".
  const isIos = /iPhone|iPad/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1)
  if (isIos && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
    } catch (err) {
      if ((err as DOMException).name === 'AbortError') return false
      throw err
    }
  } else {
    const url = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = url
    link.download = name
    link.click()
    // The download reads it after the click.
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
  rememberCopia()
  return true
}
