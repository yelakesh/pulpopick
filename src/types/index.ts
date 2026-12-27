import type { Timestamp } from 'firebase/firestore'

export interface Parada {
  id: string
  orden: number
  lat: number
  lng: number
  hecha: boolean
  /** Optional label to recognise the stop, e.g. "cubos detrás del bar Pepe". */
  nombre?: string
  /** Optional instructions, shown and read aloud on arrival, e.g. "2 cubos, portón verde". */
  nota?: string
}

export interface PuntoRastro {
  lat: number
  lng: number
}

export interface Ruta {
  id: string
  nombre: string
  propietarioUid: string
  creadaEn: Timestamp
  actualizadaEn: Timestamp
  paradas: Parada[]
  /** Recorded GPS trail. Missing in routes saved before this feature existed. */
  rastro?: PuntoRastro[]
  /** Not a stored field: true while the last change is only on this phone. */
  sinSubir?: boolean
}

export type TipoIncidencia = 'cubo-no-esta' | 'calle-cortada' | 'obstaculo' | 'cubo-roto' | 'otra'

interface DatosIncidencia {
  /** Names and numbers are copied, so the record still makes sense if the route changes or is deleted. */
  rutaId: string
  rutaNombre: string
  paradaId: string
  paradaOrden: number
  paradaNombre?: string
  tipo: TipoIncidencia
  nota?: string
  /** The stop was left without being collected. */
  sinRecoger: boolean
  autorUid: string
}

/** What the screen sends; the moment goes in milliseconds. */
export interface NuevaIncidencia extends DatosIncidencia {
  ocurridaEn: number
}

export interface Incidencia extends DatosIncidencia {
  id: string
  ocurridaEn: Timestamp
  /** Uids of who has marked it as read. Missing until somebody does. */
  leidaPor?: string[]
  /** Not a stored field: true while it is only on this phone. */
  sinSubir?: boolean
}

/** A stop as it was that day, copied so the history does not depend on the route. */
export interface ParadaJornada {
  orden: number
  nombre?: string
}

interface DatosJornada {
  rutaId: string
  rutaNombre: string
  autorUid: string
  /** Stops of the route that day. */
  total: number
  sinRecoger: ParadaJornada[]
  /** Never marked. Empty when the route was completed. */
  pendientes: ParadaJornada[]
}

/** What the screen sends; the moments go in milliseconds. */
export interface NuevaJornada extends DatosJornada {
  iniciadaEn: number
  terminadaEn: number
}

/** A route done on a given day, complete or not. */
export interface Jornada extends DatosJornada {
  id: string
  iniciadaEn: Timestamp
  terminadaEn: Timestamp
  /** Not a stored field: true while it is only on this phone. */
  sinSubir?: boolean
}

/** What the screen sends. */
export interface NuevaPlanificada {
  rutaId: string
  /** Copied, so the calendar still makes sense if the route is deleted. */
  rutaNombre: string
  autorUid: string
  /** The day, as "2026-12-28": no time or time zone to shift it. */
  fecha: string
}

/** A route a driver intends to do on a day. Whether it was done comes from the history. */
export interface Planificada extends NuevaPlanificada {
  id: string
  creadaEn: Timestamp
  /** Not a stored field: true while it is only on this phone. */
  sinSubir?: boolean
}
