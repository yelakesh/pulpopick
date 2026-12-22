import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, Timestamp, where, type Unsubscribe } from 'firebase/firestore'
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
      const incidencias = snapshot.docs.map((d) => ({ ...(d.data() as Omit<Incidencia, 'id'>), id: d.id, sinSubir: d.metadata.hasPendingWrites }))
      incidencias.sort((a, b) => b.ocurridaEn.toMillis() - a.ocurridaEn.toMillis())
      onData(incidencias, snapshot.metadata.fromCache)
    },
    onError,
  )
}
