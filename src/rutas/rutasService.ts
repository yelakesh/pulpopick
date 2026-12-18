import { collection, deleteDoc, doc, onSnapshot, type Unsubscribe } from 'firebase/firestore'
import { db } from '../firebase/config'
import type { Ruta } from '../types'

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
