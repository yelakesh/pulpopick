import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Icon'
import { RutaEditor } from './RutaEditor'
import { clearDraft, loadDraft } from './draft'
import { useRuta } from './useRuta'

// A route left half done (app closed, battery empty) is offered back before starting another.
function NewRoute() {
  const navigate = useNavigate()
  const [draft] = useState(loadDraft)
  const [choice, setChoice] = useState<'recover' | 'discard' | null>(null)

  if (!draft || choice === 'discard') return <RutaEditor />
  if (choice === 'recover') {
    return <RutaEditor initialNombre={draft.nombre} initialParadas={draft.paradas} initialRastro={draft.rastro} recovered />
  }
  const count = draft.paradas.length
  return (
    <ConfirmDialog
      tone="primary"
      title="Tienes una ruta sin guardar"
      message={`${draft.nombre.trim() || 'Ruta sin nombre'}, con ${count} ${count === 1 ? 'parada' : 'paradas'}. ¿Quieres seguir con ella?`}
      confirmLabel="Recuperar la ruta"
      discardLabel="Descartarla y empezar otra"
      onDiscard={() => {
        clearDraft()
        setChoice('discard')
      }}
      cancelLabel="Volver a las rutas"
      onConfirm={() => setChoice('recover')}
      onCancel={() => navigate('/')}
    />
  )
}

// New route: straight to the editor. Existing route: load it first, then edit it.
export function RutaEditorPage() {
  const { id } = useParams()
  const { ruta, error } = useRuta(id)

  if (!id) return <NewRoute />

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

  return <RutaEditor key={ruta.id} rutaId={ruta.id} initialNombre={ruta.nombre} initialParadas={ruta.paradas} initialRastro={ruta.rastro} base={ruta.actualizadaEn?.toMillis() ?? null} />
}
