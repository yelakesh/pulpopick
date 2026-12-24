import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { firestoreErrorMessage } from '../firebase/errors'
import headerPhoto from '../assets/photo-prohibido.webp'
import { BrandMark } from '../components/BrandMark'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Delayed } from '../components/Delayed'
import { Icon } from '../components/Icon'
import { Pulpo } from '../components/Pulpo'
import { PulpoLoader } from '../components/PulpoLoader'
import { AvisoButton } from '../avisos/AvisoButton'
import { hasPendingAvisos } from '../avisos/avisos'
import { isUnread, useIncidencias } from '../incidencias/useIncidencias'
import { useOnline } from '../components/useOnline'
import { useScreen } from '../components/useScreen'
import { lastCopia } from '../copia/copia'
import { hasUnsentData } from '../firebase/pendingWrites'
import { clearProgress, loadRun } from '../modo-ruta/useRouteProgress'
import type { Ruta } from '../types'
import { RutaCard } from './RutaCard'
import { SubidasFallidas } from './SubidasFallidas'
import { UserMenu } from './UserMenu'
import { clearDeviceData } from './deviceData'
import { clearDraft } from './draft'
import { deleteRuta, subscribeToRutas } from './rutasService'
import { useOwnerNames } from './useOwnerNames'

const COPY_REMINDER_DAYS = 30

function needsCopy(): boolean {
  const last = lastCopia()
  return !last || Date.now() - last.getTime() > COPY_REMINDER_DAYS * 24 * 60 * 60 * 1000
}

export function RutasPage() {
  const { user, logOut } = useAuth()
  const navigate = useNavigate()
  const profile = useProfile()
  const userName = profile?.name
  const uid = user?.uid
  // Which routes to ask for depends on the profile, so the list waits for it.
  const ownerFilter = profile === null ? undefined : profile.isAdmin ? null : uid
  const heading = useScreen('Rutas guardadas')
  const unread = useIncidencias(profile).loaded?.incidencias.filter((i) => isUnread(i, uid)).length ?? 0
  const [toRestart, setToRestart] = useState<Ruta | null>(null)
  const online = useOnline()
  const [menuOpen, setMenuOpen] = useState(false)
  const [confirmLogOut, setConfirmLogOut] = useState<{ unsent: boolean } | null>(null)
  const [rutas, setRutas] = useState<Ruta[] | null>(null)
  const [fromCache, setFromCache] = useState(true)
  const [copyIsOld] = useState(needsCopy)
  const [error, setError] = useState<string | null>(null)
  const [toDelete, setToDelete] = useState<Ruta | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (ownerFilter === undefined) return
    return subscribeToRutas(
      ownerFilter,
      (data, cached) => {
        setRutas(data)
        setFromCache(cached)
        setError(null)
      },
      (err) => {
        setRutas([])
        setFromCache(false)
        setError(firestoreErrorMessage(err))
      },
    )
  }, [ownerFilter])

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteRuta(toDelete.id)
      // Places visited must not stay on the phone without their route.
      clearProgress(toDelete.id)
      clearDraft(toDelete.id)
      setToDelete(null)
    } catch (err) {
      setError(firestoreErrorMessage(err))
      setToDelete(null)
    } finally {
      setDeleting(false)
    }
  }

  const othersUids = rutas?.filter((r) => r.propietarioUid !== uid).map((r) => r.propietarioUid) ?? []
  const ownerNames = useOwnerNames(othersUids)
  const unsent = rutas?.filter((r) => r.sinSubir).length ?? 0
  // An empty copy on the phone is not proof that there are no routes.
  const unknown = rutas === null || (rutas.length === 0 && fromCache)
  // What the driver was doing comes first.
  const sorted = rutas && [...rutas].sort((a, b) => Number(loadRun(b).halfDone) - Number(loadRun(a).halfDone))
  const totalStops = rutas?.reduce((sum, r) => sum + r.paradas.length, 0) ?? 0

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <header className="relative overflow-hidden">
        <img src={headerPhoto} alt="" className="absolute inset-0 w-full h-full object-cover object-[100%_50%] brightness-[0.6] saturate-[0.75]" />
        {/* Melts the photo into the page: dark on the left for the title, fully faded at the bottom. */}
        <div className="absolute inset-0 bg-linear-to-r from-surface from-25% via-surface/80 via-55% to-surface/5" />
        <div className="absolute inset-0 bg-linear-to-t from-surface via-surface/30 via-40% to-surface/50" />

        <div className="relative min-h-[210px] px-lg pt-lg pb-xl flex flex-col justify-between gap-2xl">
          <div className="flex items-center justify-between gap-sm">
            <div className="flex items-end gap-md min-w-0">
              <BrandMark className="h-12" />
              {/* Bottom-aligned with the logo: the greeting sits on the same baseline as the roads. */}
              <p className="font-brand text-[26px] leading-[30px] pb-[2px] break-words min-w-0">{userName ? `Hola ${userName}` : 'PulpoPick'}</p>
            </div>
            <div className="flex items-center gap-sm shrink-0">
              <AvisoButton screen="Lista de rutas" />
              <button
                type="button"
                onClick={() => setMenuOpen(true)}
                aria-label="Menú de usuario"
                aria-haspopup="dialog"
                title="Menú de usuario"
                className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface/80 border border-outline"
              >
                <Icon name="person" className="text-[24px]" />
              </button>
            </div>
          </div>
          <div className="flex flex-col gap-xs">
            <h1 ref={heading} tabIndex={-1} className="text-[30px] leading-[36px] tracking-tight text-balance">Rutas guardadas</h1>
            {rutas && rutas.length > 0 && (
              <p className="text-body-md text-on-surface-variant tabular-nums">
                {userName && (othersUids.length > 0 ? 'Hay ' : 'Tienes ')}
                {rutas.length} {rutas.length === 1 ? 'ruta' : 'rutas'} y {totalStops} {totalStops === 1 ? 'parada' : 'paradas'} en total
              </p>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 px-lg pb-[112px] flex flex-col gap-md">
        {error && (
          <div role="alert" className="alert">
            <Icon name="error" className="text-[18px] shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <SubidasFallidas />

        {(!online || unsent > 0) && (
          <div role="status" className="rounded-md px-md py-sm border border-outline-variant bg-surface-container flex items-center gap-sm text-body-md">
            <Icon name={online ? 'cloud_upload' : 'cloud_off'} className="text-[22px] text-primary shrink-0" />
            <span>
              {!online && 'Sin conexión. '}
              {unsent > 0
                ? `${unsent === 1 ? 'Hay 1 ruta que se subirá' : `Hay ${unsent} rutas que se subirán`} sola${unsent === 1 ? '' : 's'} con la app abierta y cobertura.`
                : 'Puedes seguir: lo que guardes se subirá después.'}
            </span>
          </div>
        )}

        <Link to="/incidencias" className={`btn-secondary relative w-full ${unread > 0 ? 'border-error' : ''}`}>
          <Icon name="report" className={`text-[20px] shrink-0 ${unread > 0 ? 'text-error' : ''}`} />
          Incidencias
          {unread > 0 && (
            <>
              <span aria-hidden="true" className="absolute -top-2 -right-1 min-w-7 h-7 px-xs rounded-full bg-error text-[#3b0608] border-2 border-surface inline-flex items-center justify-center text-[14px] leading-none font-bold tabular-nums">
                {unread > 9 ? '9+' : unread}
              </span>
              <span className="sr-only">, {unread} sin leer</span>
            </>
          )}
        </Link>
        {/* Only the administrator, whose copy has everyone's routes. */}
        {profile?.isAdmin && copyIsOld && rutas && rutas.length > 0 && (
          <Link to="/copia" className="min-h-12 inline-flex items-center text-body-md text-on-surface-variant underline underline-offset-4">
            Conviene hacer una copia de seguridad: no hay ninguna de los últimos {COPY_REMINDER_DAYS} días en este móvil.
          </Link>
        )}

        {unknown && !error && (
          online ? (
            <Delayed>
              <PulpoLoader message="Cargando rutas…" />
            </Delayed>
          ) : (
            <p className="text-on-surface-variant" role="status">Las rutas se verán cuando haya cobertura.</p>
          )
        )}

        {sorted && sorted.length > 0 && (
          <>
            <div className="grid grid-cols-1 gap-md">
              {sorted.map((ruta) => (
                <RutaCard
                  key={ruta.id}
                  ruta={ruta}
                  owner={ruta.propietarioUid === uid ? null : (ownerNames[ruta.propietarioUid] ?? 'otro conductor')}
                  onDelete={setToDelete}
                  onRestart={setToRestart}
                />
              ))}
            </div>
          </>
        )}

        {!unknown && rutas.length === 0 && !error && (
          <div className="flex flex-col items-center gap-md text-center py-lg">
            <div className="relative">
              <div className="absolute inset-0 rounded-full bg-primary/15 blur-3xl" aria-hidden="true" />
              <div className="relative w-[220px] my-lg">
                <Pulpo mood="greeting" />
              </div>
            </div>
            <h2 className="text-title-lg">Aún no hay rutas</h2>
            <p className="text-body-md text-on-surface-variant max-w-[280px]">
              Crea la primera y marca las paradas con el GPS mientras conduces.
            </p>
          </div>
        )}

        <AvisoButton screen="Lista de rutas" withText className="mt-auto" />
        <Link to="/novedades" className="self-center min-h-12 px-lg inline-flex items-center text-label-sm text-on-surface-variant underline underline-offset-4">
          Versión {__APP_VERSION__}: ver novedades
        </Link>
      </main>

      <div className="fixed bottom-0 inset-x-0 z-20 max-w-[430px] mx-auto bg-surface/85 backdrop-blur-lg border-t border-white/5 px-lg pt-md pb-[max(12px,env(safe-area-inset-bottom))]">
        <Link to="/ruta/nueva" className="btn-primary">
          <Icon name="add_location_alt" className="text-[22px]" />
          Nueva ruta
        </Link>
      </div>

      {menuOpen && (
        <UserMenu
          name={userName}
          onClose={() => setMenuOpen(false)}
          onLogOut={async () => {
            const unsent = (await hasUnsentData()) || hasPendingAvisos()
            // The menu goes first: two dialogs on top of each other would fight for the focus.
            setMenuOpen(false)
            setConfirmLogOut({ unsent })
          }}
        />
      )}
      {confirmLogOut && (
        <ConfirmDialog
          title="¿Cerrar sesión?"
          message={
            confirmLogOut.unsent
              ? 'Hay cambios que aún no se han subido y se perderán. Para conservarlos, espera a tener cobertura con la app abierta.'
              : 'Se borrarán de este móvil el progreso y las rutas sin guardar. Las rutas guardadas no se tocan.'
          }
          confirmLabel={confirmLogOut.unsent ? 'Cerrar sesión y perderlos' : 'Cerrar sesión'}
          onConfirm={() => {
            clearDeviceData()
            void logOut()
          }}
          onCancel={() => setConfirmLogOut(null)}
        />
      )}
      {toRestart && (
        <ConfirmDialog
          title={`¿Empezar ${toRestart.nombre} de cero?`}
          message={`Las paradas que ya has marcado como hechas volverán a estar pendientes.${loadRun(toRestart).unsavedTrail ? ' También se borrará lo que llevas grabado del recorrido.' : ''}`}
          confirmLabel="Empezar de cero"
          onConfirm={() => {
            clearProgress(toRestart.id)
            navigate(`/ruta/${toRestart.id}`)
          }}
          onCancel={() => setToRestart(null)}
        />
      )}
      {toDelete && (
        <ConfirmDialog
          title={`¿Borrar ${toDelete.nombre}?`}
          message={`Se eliminará la ruta y todas sus paradas. No se puede deshacer.`}
          confirmLabel="Borrar ruta"
          busy={deleting}
          busyLabel="Borrando…"
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  )
}
