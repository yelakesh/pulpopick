import { collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, setDoc, where, type Unsubscribe } from 'firebase/firestore'
import { db } from '../firebase/config'
import { dropCopy, saveOrQueue, settleOrQueue, type SaveResult } from '../firebase/pendingWrites'
import type { NuevaPlanificada, Planificada } from '../types'

const planificadasCollection = collection(db, 'planificadas')

// One per driver, day and route: the same route cannot be planned twice. The rules require this id.
export const planId = ({ autorUid, fecha, rutaId }: NuevaPlanificada) => `${autorUid}_${fecha}_${rutaId}`

export function createPlan(data: NuevaPlanificada): Promise<SaveResult> {
  const id = planId(data)
  return saveOrQueue({ kind: 'plan', id, base: null, data }, () => setDoc(doc(planificadasCollection, id), { ...data, creadaEn: serverTimestamp() }))
}

export async function deletePlan(id: string): Promise<void> {
  dropCopy('plan', id)
  await settleOrQueue(deleteDoc(doc(planificadasCollection, id)))
}

// Those of `autorUid`, or everyone's when null (administrator only).
export function subscribeToPlanificadas(autorUid: string | null, onData: (planes: Planificada[], fromCache: boolean) => void, onError: (error: unknown) => void): Unsubscribe {
  return onSnapshot(
    autorUid ? query(planificadasCollection, where('autorUid', '==', autorUid)) : planificadasCollection,
    { includeMetadataChanges: true },
    (snapshot) => {
      const planes = snapshot.docs.map((d) => ({ ...(d.data() as Omit<Planificada, 'id'>), id: d.id, sinSubir: d.metadata.hasPendingWrites }))
      onData(planes, snapshot.metadata.fromCache)
    },
    onError,
  )
}
