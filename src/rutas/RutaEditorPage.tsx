import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Delayed } from '../components/Delayed'
import { Icon } from '../components/Icon'
import { PulpoLoader } from '../components/PulpoLoader'
import { RutaEditor } from './RutaEditor'
import type { Ruta } from '../types'
import { clearDraft, loadDraft } from './draft'
import { useRuta } from './useRuta'

// A route left half done (app closed, battery empty) is offered back before starting another.
function NewRoute() {
  const navigate = useNavigate()
  const [draft] = useState(loadDraft)
  const [choice, setChoice] = useState<'recover' | 'discard' | null>(null)

  if (!draft || choice === 'discard') return <RutaEditor />
  if (choice === 'recover') {
    return <RutaEditor initialNombre={draft.nombre} initialParadas={draft.paradas} initialRastro={draft.rastro} recovered recoveredTrack />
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
      onCancel={() => navigate('/rutas')}
    />
  )
}

// The same for the changes of an existing route, for example after a reload or Android's back button.
function ExistingRoute({ ruta }: { ruta: Ruta }) {
  const navigate = useNavigate()
  const base = ruta.actualizadaEn?.toMillis() ?? null
  const [draft] = useState(() => loadDraft(ruta.id))
  const [choice, setChoice] = useState<'recover' | 'discard' | null>(null)
  const uid = useAuth().user?.uid
  const saved = { rutaId: ruta.id, base, canDelete: ruta.propietarioUid === uid }

  if (!draft || choice === 'discard') return <RutaEditor {...saved} initialNombre={ruta.nombre} initialParadas={ruta.paradas} initialRastro={ruta.rastro} />
  if (choice === 'recover') {
    return <RutaEditor {...saved} initialNombre={draft.nombre} initialParadas={draft.paradas} initialRastro={draft.rastro ?? ruta.rastro} recovered recoveredTrack={draft.rastro !== undefined} />
  }
  return (
    <ConfirmDialog
      tone="primary"
      title={`Tienes cambios sin guardar en ${ruta.nombre}`}
      message={
        draft.base === base
          ? '¿Quieres seguir con ellos?'
          : 'La ruta se ha guardado de nuevo después de esos cambios. Si los recuperas y guardas, sustituirán a la versión actual.'
      }
      confirmLabel="Recuperar los cambios"
      discardLabel="Descartarlos"
      onDiscard={() => {
        clearDraft(ruta.id)
        setChoice('discard')
      }}
      cancelLabel="Volver a las rutas"
      onConfirm={() => setChoice('recover')}
      onCancel={() => navigate('/rutas')}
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
      <div className="min-h-dvh w-full max-w-[430px] mx-auto p-lg pt-[calc(var(--spacing-lg)+var(--safe-top))] flex flex-col gap-lg">
        <div role="alert" className="alert">
          <Icon name="error" className="text-[18px] shrink-0" />
          <span>{error}</span>
        </div>
        <Link to="/rutas" className="btn-secondary">Volver a las rutas</Link>
      </div>
    )
  }
  if (!ruta) {
    return (
      <div className="min-h-dvh flex items-center justify-center">
        <Delayed>
          <PulpoLoader message="Cargando ruta…" />
        </Delayed>
      </div>
    )
  }

  return <ExistingRoute key={ruta.id} ruta={ruta} />
}
