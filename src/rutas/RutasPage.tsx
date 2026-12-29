import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { firestoreErrorMessage } from '../firebase/errors'
import headerPhoto from '../assets/photo-prohibido.webp'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Delayed } from '../components/Delayed'
import { Icon } from '../components/Icon'
import { Pulpo } from '../components/Pulpo'
import { PulpoLoader } from '../components/PulpoLoader'
import { AvisoButton } from '../avisos/AvisoButton'
import { useOnline } from '../components/useOnline'
import { useScreen } from '../components/useScreen'
import { lastCopia } from '../copia/copia'
import { clearProgress, loadRun } from '../modo-ruta/useRouteProgress'
import type { Ruta } from '../types'
import { RutaCard } from './RutaCard'
import { SubidasFallidas } from './SubidasFallidas'
import { subscribeToRutas } from './rutasService'
import { useOwnerNames } from './useOwnerNames'

const COPY_REMINDER_DAYS = 30

function needsCopy(): boolean {
  const last = lastCopia()
  return !last || Date.now() - last.getTime() > COPY_REMINDER_DAYS * 24 * 60 * 60 * 1000
}

export function RutasPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const profile = useProfile()
  const uid = user?.uid
  // Which routes to ask for depends on the profile, so the list waits for it.
  const ownerFilter = profile === null ? undefined : profile.isAdmin ? null : uid
  const heading = useScreen('Rutas guardadas')
  const [toRestart, setToRestart] = useState<Ruta | null>(null)
  const online = useOnline()
  const [rutas, setRutas] = useState<Ruta[] | null>(null)
  const [fromCache, setFromCache] = useState(true)
  const [copyIsOld] = useState(needsCopy)
  const [error, setError] = useState<string | null>(null)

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

  const othersUids = rutas?.filter((r) => r.propietarioUid !== uid).map((r) => r.propietarioUid) ?? []
  const ownerNames = useOwnerNames(othersUids)
  const unsent = rutas?.filter((r) => r.sinSubir).length ?? 0
  // An empty copy on the phone is not proof that there are no routes.
  const unknown = rutas === null || (rutas.length === 0 && fromCache)
  // What the driver was doing comes first.
  const sorted = rutas && [...rutas].sort((a, b) => Number(loadRun(b).halfDone) - Number(loadRun(a).halfDone))

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      {/* Stays at the top over the photo; the shade keeps it readable over the list. */}
      <div className="sticky top-0 z-20 -mb-[calc(72px+var(--safe-top))] h-[calc(72px+var(--safe-top))] pt-[var(--safe-top)] px-lg flex items-center justify-between gap-sm bg-linear-to-b from-surface from-70% to-transparent">
        <Link to="/" aria-label="Volver al calendario" className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-surface/80 border border-outline">
          <Icon name="arrow_back" className="text-[24px]" />
        </Link>
        <AvisoButton screen="Lista de rutas" />
      </div>
      <header className="relative overflow-hidden">
        <img src={headerPhoto} alt="" fetchPriority="high" className="absolute inset-0 w-full h-full object-cover object-[100%_50%] brightness-[0.6] saturate-[0.75]" />
        {/* Melts the photo into the page: dark on the left for the title, fully faded at the bottom. */}
        <div className="absolute inset-0 bg-linear-to-r from-surface from-25% via-surface/80 via-55% to-surface/5" />
        <div className="absolute inset-0 bg-linear-to-t from-surface via-surface/30 via-40% to-surface/50" />

        <div className="relative min-h-[190px] px-lg pt-lg pb-xl flex flex-col justify-end">
          <h1 ref={heading} tabIndex={-1} className="text-[30px] leading-[36px] tracking-tight text-balance">Rutas guardadas</h1>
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

        {/* Only the administrator, whose copy has everyone's routes. */}
        {profile?.isAdmin && copyIsOld && rutas && rutas.length > 0 && (
          <Link to="/copia" className="min-h-12 inline-flex items-center text-body-md text-on-surface-variant underline underline-offset-4">
            Conviene hacer una copia de seguridad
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
                <Pulpo mood="greeting" loops={2} className="pulpo-rests" />
              </div>
            </div>
            <h2 className="text-title-lg">Aún no hay rutas</h2>
            <p className="text-body-md text-on-surface-variant max-w-[280px]">
              Crea la primera y marca las paradas con el GPS mientras conduces.
            </p>
          </div>
        )}

      </main>

      <div className="fixed bottom-0 inset-x-0 z-20 max-w-[430px] mx-auto bg-surface/85 backdrop-blur-lg border-t border-white/5 px-lg pt-md pb-[max(12px,env(safe-area-inset-bottom))]">
        <Link to="/ruta/nueva" className="btn-primary">
          <Icon name="add_location_alt" className="text-[22px]" />
          Nueva ruta
        </Link>
      </div>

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
    </div>
  )
}
