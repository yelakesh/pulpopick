import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { firestoreErrorMessage } from '../firebase/errors'
import cuboPhoto from '../assets/photo-cubo.webp'
import { BrandMark } from '../components/BrandMark'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Icon'
import type { Ruta } from '../types'
import { RutaCard } from './RutaCard'
import { deleteRuta, subscribeToRutas } from './rutasService'

export function RutasPage() {
  const { logOut } = useAuth()
  const [rutas, setRutas] = useState<Ruta[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<Ruta | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(
    () =>
      subscribeToRutas(
        (data) => {
          setRutas(data)
          setError(null)
        },
        (err) => {
          setRutas([])
          setError(firestoreErrorMessage(err))
        },
      ),
    [],
  )

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteRuta(toDelete.id)
      setToDelete(null)
    } catch (err) {
      setError(firestoreErrorMessage(err))
      setToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const totalStops = rutas?.reduce((sum, r) => sum + r.paradas.length, 0) ?? 0

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <header className="sticky top-0 z-10 bg-surface border-b border-outline-variant px-lg pt-lg pb-md flex flex-col gap-md">
        <div className="flex items-center justify-between gap-sm">
          <div className="flex items-center gap-sm">
            <BrandMark />
            <span className="font-title text-title-md">PulpoPick</span>
          </div>
          <button
            type="button"
            onClick={logOut}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface-container-low border border-outline-variant"
          >
            <Icon name="logout" className="text-[20px]" />
          </button>
        </div>
        <div className="flex items-baseline justify-between gap-sm">
          <h1 className="text-headline-lg-mobile text-balance">Rutas guardadas</h1>
          {rutas && (
            <span className="font-mono text-[14px] text-primary tabular-nums">
              {rutas.length} {rutas.length === 1 ? 'ruta' : 'rutas'}
            </span>
          )}
        </div>
      </header>

      <main className="flex-1 px-lg pt-md pb-[108px] flex flex-col gap-md">
        {error && (
          <div role="alert" className="alert">
            <Icon name="error" className="text-[18px] shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {rutas === null && <p className="text-on-surface-variant" role="status">Cargando rutas…</p>}

        {rutas && rutas.length > 0 && (
          <>
            <section className="rounded-lg bg-surface-container-low border border-outline-variant p-lg flex items-center justify-between gap-md">
              <div className="flex flex-col gap-xs">
                <p className="font-mono text-mono-lg tabular-nums">{totalStops} paradas</p>
                <p className="text-body-md text-on-surface-variant">en {rutas.length} {rutas.length === 1 ? 'ruta guardada' : 'rutas guardadas'}</p>
              </div>
              <img src={cuboPhoto} alt="" width={72} height={72} className="w-[72px] h-[72px] rounded-md object-cover object-[50%_72%] border border-outline-variant shrink-0" />
            </section>
            <div className="grid grid-cols-1 gap-md">
              {rutas.map((ruta) => (
                <RutaCard key={ruta.id} ruta={ruta} onDelete={setToDelete} />
              ))}
            </div>
          </>
        )}

        {rutas && rutas.length === 0 && !error && (
          <div className="flex flex-col items-center gap-md text-center py-2xl">
            <img src={cuboPhoto} alt="" className="w-full max-w-[280px] h-[160px] rounded-lg object-cover object-[50%_70%] border border-outline-variant" />
            <h2 className="text-title-lg">Aún no hay rutas</h2>
            <p className="text-body-md text-on-surface-variant max-w-[280px]">
              Crea la primera y marca las paradas con el GPS mientras conduces.
            </p>
          </div>
        )}
      </main>

      <div className="fixed bottom-0 inset-x-0 z-20 max-w-[430px] mx-auto bg-surface-lowest border-t border-outline-variant px-lg py-md">
        <Link to="/ruta/nueva" className="btn-primary">
          <Icon name="add_location_alt" className="text-[22px]" />
          Nueva ruta
        </Link>
      </div>

      {toDelete && (
        <ConfirmDialog
          title={`¿Borrar ${toDelete.nombre}?`}
          message={`Se eliminará la ruta con sus ${toDelete.paradas.length} paradas. No se puede deshacer.`}
          confirmLabel="Borrar ruta"
          busy={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  )
}
