import { doc, getDocFromServer } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { useAuth } from '../auth/authContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Icon'
import { db } from '../firebase/config'
import { dropCopy, findRejected, type PendingCopy } from '../firebase/pendingWrites'
import { createPlan } from '../calendario/planificadasService'
import { createJornada } from '../historial/jornadasService'
import { createIncidencia } from '../incidencias/incidenciasService'
import { createRuta, updateRuta } from './rutasService'

async function resend(copy: PendingCopy, uid: string) {
  if (copy.kind === 'incidencia') return createIncidencia(copy.id, copy.data)
  if (copy.kind === 'jornada') return createJornada(copy.id, copy.data)
  if (copy.kind === 'plan') return createPlan(copy.data)
  const { nombre, paradas, rastro } = copy.data
  const ref = doc(db, 'rutas', copy.id)
  // If its owner deleted it meanwhile, it comes back as a new route of whoever has the changes.
  if ((await getDocFromServer(ref)).exists()) return updateRuta(copy.id, nombre, paradas, rastro, copy.base)
  return createRuta(ref, nombre, uid, paradas, rastro)
}

function describe(copy: PendingCopy) {
  if (copy.kind === 'ruta') return `La ruta “${copy.data.nombre}”`
  if (copy.kind === 'plan') return `“${copy.data.rutaNombre}” en el calendario`
  if (copy.kind === 'jornada') return `El historial de “${copy.data.rutaNombre}”`
  return `Una incidencia de la parada ${copy.data.paradaOrden} de “${copy.data.rutaNombre}”`
}

// What was saved without network and the server did not accept later. Normally there is nothing here.
export function SubidasFallidas() {
  const uid = useAuth().user?.uid
  const [rejected, setRejected] = useState<PendingCopy[]>([])
  const [busyId, setBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [toDiscard, setToDiscard] = useState<PendingCopy | null>(null)

  useEffect(() => {
    let cancelled = false
    findRejected()
      .then((found) => {
        if (!cancelled) setRejected(found)
      })
      // No network after all: it is checked again the next time the list opens.
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [])

  const remove = (copy: PendingCopy) => setRejected((prev) => prev.filter((c) => c.id !== copy.id))

  async function retry(copy: PendingCopy) {
    if (!uid) return
    setBusyId(copy.id)
    setError(null)
    try {
      await resend(copy, uid)
      remove(copy)
    } catch {
      setError('Sigue sin poder subirse. Comprueba la conexión y, si no es eso, avisa al administrador.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <>
      {rejected.map((copy) => (
        <div key={copy.id} role="alert" className="rounded-md p-md bg-error-container text-on-error-container flex flex-col gap-sm">
          <p className="text-body-md break-words">{describe(copy)} no se ha podido subir. Está guardada solo en este móvil.</p>
          <div className="flex gap-sm">
            <button type="button" onClick={() => retry(copy)} disabled={busyId !== null} className="btn-secondary flex-1 px-sm text-on-surface">
              {busyId === copy.id ? 'Subiendo…' : 'Reintentar'}
            </button>
            <button type="button" onClick={() => setToDiscard(copy)} disabled={busyId !== null} className="min-h-12 px-md text-label-lg">Descartar</button>
          </div>
        </div>
      ))}
      {error && (
        <div role="alert" className="alert">
          <Icon name="error" className="text-[20px] shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {toDiscard && (
        <ConfirmDialog
          title="¿Descartar lo que no se ha subido?"
          message={`${describe(toDiscard)} se perderá. No se puede deshacer.`}
          confirmLabel="Descartar"
          onConfirm={() => {
            dropCopy(toDiscard.kind, toDiscard.id)
            remove(toDiscard)
            setToDiscard(null)
          }}
          onCancel={() => setToDiscard(null)}
        />
      )}
    </>
  )
}
