import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { firestoreErrorMessage } from '../firebase/errors'
import { Icon } from '../components/Icon'
import type { Ruta } from '../types'
import { RutaEditor } from './RutaEditor'
import { getRuta } from './rutasService'

// New route: straight to the editor. Existing route: load it first, then edit it.
export function RutaEditorPage() {
  const { id } = useParams()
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
      .catch((err) => !cancelled && setError(firestoreErrorMessage(err)))
    return () => {
      cancelled = true
    }
  }, [id])

  if (!id) return <RutaEditor />

  if (error) {
    return (
      <div className="min-h-dvh w-full max-w-[430px] mx-auto p-lg flex flex-col gap-lg">
        <div role="alert" className="alert">
          <Icon name="error" className="text-[18px] shrink-0" />
          <span>{error}</span>
        </div>
        <Link to="/" className="btn-secondary">Volver a las rutas</Link>
      </div>
    )
  }
  if (!ruta) return <p className="p-xl text-on-surface-variant" role="status">Cargando ruta…</p>

  return <RutaEditor key={ruta.id} rutaId={ruta.id} initialNombre={ruta.nombre} initialParadas={ruta.paradas} />
}
