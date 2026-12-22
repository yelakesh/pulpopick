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
