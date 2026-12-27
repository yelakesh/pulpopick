import { doc, getDocFromServer, waitForPendingWrites } from 'firebase/firestore'
import type { NuevaIncidencia, NuevaJornada, NuevaPlanificada, Parada, PuntoRastro } from '../types'
import { db } from './config'

// Without network Firestore keeps each write on the phone and sends it later, but if the server then
// rejects it (account removed, route deleted by its owner) it just drops it. So a copy of what was
// saved stays here until the server has it, and what never got there can be sent again.

const WAIT_MS = 4000
const PREFIX = 'pendiente:'

export type SaveResult = 'saved' | 'queued'

export type PendingCopy =
  | {
      kind: 'ruta'
      id: string
      /** actualizadaEn (ms) before the change, null if the route was new. The server changes it on every save. */
      base: number | null
      data: { nombre: string; paradas: Parada[]; rastro: PuntoRastro[] }
    }
  | { kind: 'incidencia'; id: string; base: null; data: NuevaIncidencia }
  | { kind: 'jornada'; id: string; base: null; data: NuevaJornada }
  | { kind: 'plan'; id: string; base: null; data: NuevaPlanificada }

const COLLECTION = { ruta: 'rutas', incidencia: 'incidencias', jornada: 'jornadas', plan: 'planificadas' } as const

const keyOf = (kind: PendingCopy['kind'], id: string) => `${PREFIX}${kind}:${id}`

function readCopy(key: string): PendingCopy | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as PendingCopy) : null
  } catch {
    return null
  }
}

function writeCopy(copy: PendingCopy) {
  try {
    localStorage.setItem(keyOf(copy.kind, copy.id), JSON.stringify(copy))
  } catch {
    // Storage full or blocked: Firestore's own queue still has the write.
  }
}

export function dropCopy(kind: PendingCopy['kind'], id: string) {
  try {
    localStorage.removeItem(keyOf(kind, id))
  } catch {
    // Storage blocked: there was no copy.
  }
}

function allCopies(): PendingCopy[] {
  try {
    return Object.keys(localStorage)
      .filter((key) => key.startsWith(PREFIX))
      .map(readCopy)
      .filter((copy) => copy !== null)
  } catch {
    return []
  }
}

/** 'queued' when the server has not answered in time: the write is on the phone and goes out later. */
export function settleOrQueue(write: Promise<void>): Promise<SaveResult> {
  return Promise.race([
    write.then((): SaveResult => 'saved'),
    new Promise<SaveResult>((resolve) => setTimeout(() => resolve('queued'), navigator.onLine ? WAIT_MS : 0)),
  ])
}

/** Rejects only if the server refuses the write while the user is still waiting. */
export async function saveOrQueue(copy: PendingCopy, write: () => Promise<void>): Promise<SaveResult> {
  const previous = readCopy(keyOf(copy.kind, copy.id))
  // A second change before the first one is sent: what the server had is still the first base.
  const kept = previous?.kind === 'ruta' && copy.kind === 'ruta' ? { ...copy, base: previous.base } : copy
  writeCopy(kept)

  let queued = false
  const sent = write()
  sent.then(
    () => {
      // Unless a newer change took its place in the meantime.
      if (JSON.stringify(readCopy(keyOf(copy.kind, copy.id))) === JSON.stringify(kept)) dropCopy(copy.kind, copy.id)
    },
    () => {
      // Rejected while waiting: the screen still has the data and shows the error.
      if (queued) return
      if (previous) writeCopy(previous)
      else dropCopy(copy.kind, copy.id)
    },
  )
  const result = await settleOrQueue(sent)
  if (result === 'queued') {
    queued = true
    // Asks the browser not to delete this site's data when the phone runs out of space.
    void navigator.storage?.persist?.().catch(() => {})
  }
  return result
}

/** Waits until everything has been sent (only possible with network) and returns what the server does not have. */
export async function findRejected(): Promise<PendingCopy[]> {
  if (allCopies().length === 0) return []
  await waitForPendingWrites(db)
  const rejected: PendingCopy[] = []
  for (const copy of allCopies()) {
    if (await reachedServer(copy)) dropCopy(copy.kind, copy.id)
    else rejected.push(copy)
  }
  return rejected
}

async function reachedServer(copy: PendingCopy): Promise<boolean> {
  try {
    const snapshot = await getDocFromServer(doc(db, COLLECTION[copy.kind], copy.id))
    if (!snapshot.exists()) return false
    return copy.kind !== 'ruta' || snapshot.data().actualizadaEn?.toMillis() !== copy.base
  } catch (err) {
    // No permission means it was not accepted; anything else (no network) is decided another time.
    if ((err as { code?: string }).code === 'permission-denied') return false
    throw err
  }
}

/** True if logging out now would lose something. */
export async function hasUnsentData(): Promise<boolean> {
  if (allCopies().length > 0) return true
  return Promise.race([
    waitForPendingWrites(db).then(
      () => false,
      () => false,
    ),
    new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 500)),
  ])
}
