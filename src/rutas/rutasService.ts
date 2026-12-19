import { collection, deleteDoc, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc, type DocumentReference, type Unsubscribe } from 'firebase/firestore'
import { db } from '../firebase/config'
import type { Parada, PuntoRastro, Ruta } from '../types'

const rutasCollection = collection(db, 'rutas')

// Live list of every route (routes are shared between allowed users).
// Sorted on the client: with a handful of routes it avoids needing a Firestore index.
export function subscribeToRutas(
  onData: (rutas: Ruta[]) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    rutasCollection,
    (snapshot) => {
      const rutas = snapshot.docs.map((d) => ({ ...(d.data() as Omit<Ruta, 'id'>), id: d.id }))
      rutas.sort((a, b) => (b.actualizadaEn?.toMillis() ?? 0) - (a.actualizadaEn?.toMillis() ?? 0))
      onData(rutas)
    },
    onError,
  )
}

export function deleteRuta(id: string): Promise<void> {
  return deleteDoc(doc(db, 'rutas', id))
}

export async function getRuta(id: string): Promise<Ruta | null> {
  const snapshot = await getDoc(doc(db, 'rutas', id))
  return snapshot.exists() ? { ...(snapshot.data() as Omit<Ruta, 'id'>), id: snapshot.id } : null
}

// The id is generated before saving so that retrying a failed save rewrites the same
// document instead of creating a duplicate.
export function newRutaRef(): DocumentReference {
  return doc(rutasCollection)
}

export function createRuta(
  ref: DocumentReference,
  nombre: string,
  propietarioUid: string,
  paradas: Parada[],
  rastro: PuntoRastro[],
): Promise<void> {
  return setDoc(ref, { nombre, propietarioUid, creadaEn: serverTimestamp(), actualizadaEn: serverTimestamp(), paradas, rastro })
}

export function updateRuta(id: string, nombre: string, paradas: Parada[], rastro: PuntoRastro[]): Promise<void> {
  return updateDoc(doc(db, 'rutas', id), { nombre, paradas, rastro, actualizadaEn: serverTimestamp() })
}

// Route mode only touches the trail: stops and name stay as they were saved.
export function updateRastro(id: string, rastro: PuntoRastro[]): Promise<void> {
  return updateDoc(doc(db, 'rutas', id), { rastro, actualizadaEn: serverTimestamp() })
}

// Saves only the name, so a route can be named before any stop is marked.
export function updateNombre(id: string, nombre: string): Promise<void> {
  return updateDoc(doc(db, 'rutas', id), { nombre, actualizadaEn: serverTimestamp() })
}
