import type { Timestamp } from 'firebase/firestore'

export interface Parada {
  id: string
  orden: number
  lat: number
  lng: number
  hecha: boolean
  /** Optional label to recognise the stop, e.g. "cubos detrás del bar Pepe". */
  nombre?: string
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
}
