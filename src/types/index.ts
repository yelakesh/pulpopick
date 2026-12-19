import type { Timestamp } from 'firebase/firestore'

export interface Parada {
  id: string
  orden: number
  lat: number
  lng: number
  hecha: boolean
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
