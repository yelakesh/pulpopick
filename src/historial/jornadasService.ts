import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, Timestamp, where, type Unsubscribe } from 'firebase/firestore'
import { db } from '../firebase/config'
import { dropCopy, saveOrQueue, settleOrQueue, type SaveResult } from '../firebase/pendingWrites'
import { readJornadaData } from '../firebase/sanitize'
import type { Jornada, NuevaJornada } from '../types'

const jornadasCollection = collection(db, 'jornadas')

export function newJornadaId(): string {
  return doc(jornadasCollection).id
}

export function createJornada(id: string, data: NuevaJornada): Promise<SaveResult> {
  return saveOrQueue({ kind: 'jornada', id, base: null, data }, () =>
    setDoc(doc(jornadasCollection, id), {
      ...data,
      iniciadaEn: Timestamp.fromMillis(data.iniciadaEn),
      terminadaEn: Timestamp.fromMillis(data.terminadaEn),
      creadaEn: serverTimestamp(),
    }),
  )
}

export async function deleteJornada(id: string): Promise<void> {
  dropCopy('jornada', id)
  await settleOrQueue(deleteDoc(doc(jornadasCollection, id)))
}

// Those of `autorUid`, or everyone's when null (administrator only), newest first. Sorted here for the
// same reason as the incidents: no index to create by hand.
export function subscribeToJornadas(
  autorUid: string | null,
  onData: (jornadas: Jornada[], fromCache: boolean) => void,
  onError: (error: unknown) => void,
): Unsubscribe {
  return onSnapshot(
    autorUid ? query(jornadasCollection, where('autorUid', '==', autorUid)) : jornadasCollection,
    { includeMetadataChanges: true },
    (snapshot) => {
      const jornadas = snapshot.docs.map((d) => ({
        ...readJornadaData(d.data()),
        id: d.id,
        sinSubir: d.metadata.hasPendingWrites,
      }))
      jornadas.sort((a, b) => b.terminadaEn.toMillis() - a.terminadaEn.toMillis())
      onData(jornadas, snapshot.metadata.fromCache)
    },
    onError,
  )
}
