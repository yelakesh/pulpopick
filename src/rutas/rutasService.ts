import { collection, deleteDoc, doc, getDocFromServer, getDocsFromServer, onSnapshot, query, serverTimestamp, setDoc, updateDoc, where, type DocumentReference, type Unsubscribe } from 'firebase/firestore'
import { db } from '../firebase/config'
import { dropCopy, saveOrQueue, settleOrQueue, type SaveResult } from '../firebase/pendingWrites'
import { readDoc } from '../firebase/readDoc'
import { readRutaData } from '../firebase/sanitize'
import type { Parada, PuntoRastro, Ruta } from '../types'

const rutasCollection = collection(db, 'rutas')

// Live list of routes: those of `ownerUid`, or everyone's when null (administrator only). The security
// rules reject an unfiltered query from anyone else.
// Sorted on the client: with a handful of routes it avoids needing a Firestore index.
export function subscribeToRutas(
  ownerUid: string | null,
  onData: (rutas: Ruta[], fromCache: boolean) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    ownerUid ? query(rutasCollection, where('propietarioUid', '==', ownerUid)) : rutasCollection,
    // Also told when a route saved without network finally reaches the server.
    { includeMetadataChanges: true },
    (snapshot) => {
      const rutas = snapshot.docs.map((d) => ({ ...readRutaData(d.data()), id: d.id, sinSubir: d.metadata.hasPendingWrites }))
      // No date yet means just saved and not sent: those go first.
      const time = (r: Ruta) => r.actualizadaEn?.toMillis() ?? Number.MAX_SAFE_INTEGER
      rutas.sort((a, b) => time(b) - time(a))
      onData(rutas, snapshot.metadata.fromCache)
    },
    onError,
  )
}

export async function deleteRuta(id: string): Promise<void> {
  dropCopy('ruta', id)
  await settleOrQueue(deleteDoc(doc(db, 'rutas', id)))
}

export async function getRuta(id: string): Promise<Ruta | null> {
  const snapshot = await readDoc(doc(db, 'rutas', id))
  return snapshot.exists() ? { ...readRutaData(snapshot.data()), id: snapshot.id } : null
}

/** For the backup: straight from the server, never the possibly old copy on the phone. */
export async function fetchRutas(ownerUid: string | null): Promise<Ruta[]> {
  const snapshot = await getDocsFromServer(ownerUid ? query(rutasCollection, where('propietarioUid', '==', ownerUid)) : rutasCollection)
  return snapshot.docs.map((d) => ({ ...readRutaData(d.data()), id: d.id }))
}

export async function isIdTaken(id: string): Promise<boolean> {
  try {
    return (await getDocFromServer(doc(db, 'rutas', id))).exists()
  } catch (err) {
    // The rules let anyone ask for a route that does not exist: a refusal means it is someone else's.
    if ((err as { code?: string }).code === 'permission-denied') return true
    throw err
  }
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
): Promise<SaveResult> {
  return saveOrQueue({ kind: 'ruta', id: ref.id, base: null, data: { nombre, paradas, rastro } }, () =>
    setDoc(ref, { nombre, propietarioUid, creadaEn: serverTimestamp(), actualizadaEn: serverTimestamp(), paradas, rastro }),
  )
}

/** `base`: when the route was last updated (ms), as it was loaded. */
export function updateRuta(id: string, nombre: string, paradas: Parada[], rastro: PuntoRastro[], base: number | null): Promise<SaveResult> {
  return saveOrQueue({ kind: 'ruta', id, base, data: { nombre, paradas, rastro } }, () =>
    updateDoc(doc(db, 'rutas', id), { nombre, paradas, rastro, actualizadaEn: serverTimestamp() }),
  )
}

// Route mode only touches the trail: stops and name stay as they were saved.
export function updateRastro(ruta: Ruta, rastro: PuntoRastro[]): Promise<SaveResult> {
  const { id, nombre, paradas } = ruta
  return saveOrQueue({ kind: 'ruta', id, base: ruta.actualizadaEn?.toMillis() ?? null, data: { nombre, paradas, rastro } }, () =>
    updateDoc(doc(db, 'rutas', id), { rastro, actualizadaEn: serverTimestamp() }),
  )
}
