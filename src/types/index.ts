import type { Timestamp } from 'firebase/firestore'

export interface Parada {
  id: string
  orden: number
  lat: number
  lng: number
  hecha: boolean
}

export interface Ruta {
  id: string
  nombre: string
  propietarioUid: string
  creadaEn: Timestamp
  actualizadaEn: Timestamp
  paradas: Parada[]
}
