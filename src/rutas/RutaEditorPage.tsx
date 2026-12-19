import { Link, useParams } from 'react-router-dom'
import { Icon } from '../components/Icon'
import { RutaEditor } from './RutaEditor'
import { useRuta } from './useRuta'

// New route: straight to the editor. Existing route: load it first, then edit it.
export function RutaEditorPage() {
  const { id } = useParams()
  const { ruta, error } = useRuta(id)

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

  return <RutaEditor key={ruta.id} rutaId={ruta.id} initialNombre={ruta.nombre} initialParadas={ruta.paradas} initialRastro={ruta.rastro} />
}
