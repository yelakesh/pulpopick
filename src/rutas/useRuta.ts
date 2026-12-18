import { useEffect, useState } from 'react'
import { firestoreErrorMessage } from '../firebase/errors'
import type { Ruta } from '../types'
import { getRuta } from './rutasService'

// Loads one route by id. `error` is a ready-to-show Spanish message.
export function useRuta(id: string | undefined): { ruta: Ruta | null; error: string | null } {
  const [ruta, setRuta] = useState<Ruta | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return
    let cancelled = false
    getRuta(id)
      .then((found) => {
        if (cancelled) return
        if (found) setRuta(found)
        else setError('Esta ruta ya no existe. Puede que se haya borrado.')
      })
      .catch((err) => {
        if (!cancelled) setError(firestoreErrorMessage(err))
      })
    return () => {
      cancelled = true
    }
  }, [id])

  return { ruta, error }
}
