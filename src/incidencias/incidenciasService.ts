import { arrayUnion, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, Timestamp, updateDoc, where, type Unsubscribe } from 'firebase/firestore'
import { db } from '../firebase/config'
import { dropCopy, saveOrQueue, settleOrQueue, type SaveResult } from '../firebase/pendingWrites'
import type { Incidencia, NuevaIncidencia } from '../types'

const incidenciasCollection = collection(db, 'incidencias')

export function newIncidenciaId(): string {
  return doc(incidenciasCollection).id
}

// The id comes from outside so that retrying a failed save does not create a second incident.
export function createIncidencia(id: string, data: NuevaIncidencia): Promise<SaveResult> {
  return saveOrQueue({ kind: 'incidencia', id, base: null, data }, () =>
    setDoc(doc(incidenciasCollection, id), {
      ...data,
      // When it happened, by the phone's clock: without network the server only hears about it later.
      ocurridaEn: Timestamp.fromMillis(data.ocurridaEn),
      creadaEn: serverTimestamp(),
    }),
  )
}

export async function deleteIncidencia(id: string): Promise<void> {
  dropCopy('incidencia', id)
  await settleOrQueue(deleteDoc(doc(incidenciasCollection, id)))
}

/** 'queued' when it will be sent later. Rejects if the server refuses any of them. */
export function markAsRead(ids: string[], uid: string): Promise<SaveResult> {
  // One by one and not in a batch: one deleted meanwhile on another phone must not stop the rest.
  const writes = ids.map((id) =>
    updateDoc(doc(incidenciasCollection, id), { leidaPor: arrayUnion(uid) }).catch((err: { code?: string }) => {
      if (err.code !== 'not-found') throw err
    }),
  )
  return settleOrQueue(Promise.all(writes).then(() => {}))
}

// Those of `autorUid`, or everyone's when null (administrator only), newest first. Sorted here because
// filtering and sorting on the server would need an index created by hand.
export function subscribeToIncidencias(
  autorUid: string | null,
  onData: (incidencias: Incidencia[], fromCache: boolean) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    autorUid ? query(incidenciasCollection, where('autorUid', '==', autorUid)) : incidenciasCollection,
    { includeMetadataChanges: true },
    (snapshot) => {
      const incidencias = snapshot.docs.map((d) => ({
        ...(d.data() as Omit<Incidencia, 'id'>),
        id: d.id, 
        // Without its server date it has never been uploaded. A pending read mark does not count.
        sinSubir: d.metadata.hasPendingWrites && d.data().creadaEn === null,
      }))
      incidencias.sort((a, b) => b.ocurridaEn.toMillis() - a.ocurridaEn.toMillis())
      onData(incidencias, snapshot.metadata.fromCache)
    },
    onError,
  )
}
