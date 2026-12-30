import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { AvisoButton } from '../avisos/AvisoButton'
import { AppVersion } from '../components/AppVersion'
import { BrandMark } from '../components/BrandMark'
import { Icon } from '../components/Icon'
import { Sheet } from '../components/Sheet'
import { useOnline } from '../components/useOnline'
import { useScreen } from '../components/useScreen'
import { recogidas } from '../historial/jornada'
import { subscribeToJornadas } from '../historial/jornadasService'
import { ExportarSheet } from '../incidencias/ExportarSheet'
import { isUnread, useIncidencias } from '../incidencias/useIncidencias'
import { clearProgress, loadRun } from '../modo-ruta/useRouteProgress'
import { AccountButton } from '../rutas/AccountButton'
import { SubidasFallidas } from '../rutas/SubidasFallidas'
import { subscribeToRutas } from '../rutas/rutasService'
import { useOwnerNames } from '../rutas/useOwnerNames'
import type { Jornada, NuevaPlanificada, Planificada, Ruta } from '../types'
import { addDays, dayKey, entradasPorDia, fromDayKey, weekOf } from './calendario'
import { DayPicker, type Vista } from './DayPicker'
import { PulpitoTriste } from './PulpitoTriste'
import { createPlan, deletePlan, planId, subscribeToPlanificadas } from './planificadasService'
import { RutaDiaCard } from './RutaDiaCard'
import { UltimasRutas } from './UltimasRutas'

const monthFormat = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' })
const dayFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const monthOnly = new Intl.DateTimeFormat('es-ES', { month: 'long' })
const VIEW_KEY = 'vista-calendario'

function savedView(): Vista {
  try {
    return localStorage.getItem(VIEW_KEY) === 'mes' ? 'mes' : 'semana'
  } catch {
    return 'semana'
  }
}

/** Today by the phone's clock. The home screen stays open overnight in an installed app. */
function useToday() {
  const [today, setToday] = useState(() => dayKey(new Date()))
  useEffect(() => {
    const check = () => setToday(dayKey(new Date()))
    document.addEventListener('visibilitychange', check)
    const timer = setInterval(check, 60_000)
    return () => {
      document.removeEventListener('visibilitychange', check)
      clearInterval(timer)
    }
  }, [])
  return today
}

export function CalendarioPage() {
  const uid = useAuth().user?.uid
  const profile = useProfile()
  const authorFilter = profile === null ? undefined : profile.isAdmin ? null : uid
  const heading = useScreen('Calendario')
  const online = useOnline()
  const [planes, setPlanes] = useState<Planificada[] | null>(null)
  const [jornadas, setJornadas] = useState<Jornada[]>([])
  const [allRutas, setRutas] = useState<Ruta[] | null>(null)
  const [fromCache, setFromCache] = useState(true)
  const [failed, setFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const today = useToday()
  // Null follows today, also when the date changes with the app open. It is in the address, so that coming
  // back from a route shows the same day.
  const [params, setParams] = useSearchParams()
  const inAddress = params.get('dia')
  const picked = inAddress && dayKey(fromDayKey(inAddress)) === inAddress ? inAddress : null
  const setPicked = (key: string | null) => setParams(key ? { dia: key } : {}, { replace: true })
  const selected = picked ?? today
  const select = (key: string) => setPicked(key === today ? null : key)
  // The route chosen for a day, until it is confirmed. It counts only while that day is on screen.
  const [chosen, setChosen] = useState<{ ruta: Ruta; fecha: string } | null>(null)
  const chosenCard = useRef<HTMLDivElement>(null)
  const [vista, setVista] = useState(savedView)
  const [adding, setAdding] = useState(false)
  const [exportKey, setExportKey] = useState<string | null>(null)
  const { loaded: incidents } = useIncidencias(profile)
  const unread = incidents?.incidencias.filter((i) => isUnread(i, uid)).length ?? 0
  const addHeading = useRef<HTMLHeadingElement>(null)
  // The last route taken off a day, to put it back.
  const [removed, setRemoved] = useState<NuevaPlanificada | null>(null)

  useEffect(() => {
    if (authorFilter === undefined) return
    const fail = () => setFailed(true)
    const stopPlans = subscribeToPlanificadas(authorFilter, setPlanes, fail)
    const stopRuns = subscribeToJornadas(authorFilter, setJornadas, fail)
    const stopRoutes = subscribeToRutas(
      authorFilter,
      (data, cached) => {
        setRutas(data)
        setFromCache(cached)
      },
      fail,
    )
    return () => {
      stopPlans()
      stopRuns()
      stopRoutes()
    }
  }, [authorFilter])

  // Only their own can be planned and started: each driver plans their own.
  const rutas = allRutas?.filter((r) => r.propietarioUid === uid) ?? null
  // An empty copy on the phone is not proof that there are no routes.
  const noRoutes = rutas !== null && rutas.length === 0 && !fromCache

  const days = entradasPorDia(planes ?? [], jornadas, today)
  // One's own first: it is what there is to do.
  const entries = [...(days.get(selected) ?? [])].sort((a, b) => Number(b.autorUid === uid) - Number(a.autorUid === uid))
  const names = useOwnerNames([...entries, ...jornadas].filter((e) => e.autorUid !== uid).map((e) => e.autorUid))
  const authorName = (author: string) => (author === uid ? (profile?.name ?? 'Conductor') : (names[author] ?? 'Otro conductor'))
  const planned = new Set((planes ?? []).map((p) => p.id))
  const exporting = entries.find((e) => e.key === exportKey)
  const preview = chosen?.fecha === selected ? chosen.ruta : null
  // Its card stands for the route while it is being confirmed.
  const shown = entries.filter((e) => !(preview && e.autorUid === uid && e.rutaId === preview.id))
  const week = weekOf(selected)
  const weekEntries = week.flatMap((d) => days.get(d) ?? []).filter((e) => e.autorUid === uid)
  const weekDone = weekEntries.filter((e) => e.estado === 'completa').length

  function step(by: -1 | 1) {
    if (vista === 'semana') return select(addDays(selected, by * 7))
    const from = fromDayKey(selected)
    const next = dayKey(new Date(from.getFullYear(), from.getMonth() + by, 1))
    select(next.slice(0, 7) === today.slice(0, 7) ? today : next)
  }

  function changeView(next: Vista) {
    setVista(next)
    try {
      localStorage.setItem(VIEW_KEY, next)
    } catch {
      // Storage blocked: it opens on the week next time.
    }
  }

  useEffect(() => {
    if (chosen) chosenCard.current?.scrollIntoView({ block: 'center' })
  }, [chosen])

  async function run(action: () => Promise<unknown>, message: string) {
    setError(null)
    try {
      await action()
    } catch {
      setError(message)
    }
  }

  const arrow = 'w-12 h-12 rounded-full bg-surface-container-low border border-outline inline-flex items-center justify-center shrink-0'
  const unit = vista === 'semana' ? 'Semana' : 'Mes'

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <header className="sticky top-0 z-20 bg-surface/90 backdrop-blur-lg border-b border-white/5 px-lg narrow:px-sm pb-sm pt-[calc(var(--spacing-sm)+var(--safe-top))] flex items-center justify-between gap-sm">
        <div className="flex items-end gap-md narrow:gap-sm min-w-0">
          <BrandMark className="h-12 narrow:h-10" />
          {/* Bottom-aligned with the logo: the greeting sits on the same baseline as the roads. */}
          <p translate={profile?.name ? undefined : 'no'} className="font-brand text-[26px] narrow:text-[20px] leading-[30px] pb-[2px] break-words min-w-0">{profile?.name ? `Hola ${profile.name}` : 'PulpoPick'}</p>
        </div>
        <div className="flex items-center gap-sm shrink-0">
          <AvisoButton screen="Calendario" />
          <AccountButton name={profile?.name} />
        </div>
      </header>

      <main className="flex-1 px-lg narrow:px-sm pt-md pb-[112px] flex flex-col gap-md">
        {failed && (
          <div role="alert" className="alert">
            <Icon name="error" className="text-[20px] shrink-0" />
            <span>No se ha podido cargar el calendario. Comprueba la conexión y vuelve a entrar.</span>
          </div>
        )}
        {error && (
          <div role="alert" className="alert">
            <Icon name="error" className="text-[20px] shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <SubidasFallidas />
        {profile?.readOnly && (
          <div role="status" className="rounded-md px-md py-sm border border-outline-variant bg-surface-container flex items-center gap-sm text-body-md">
            <Icon name="visibility" className="text-[22px] text-primary shrink-0" />
            <span>Modo invitado: puedes mirar y probar el modo ruta, pero no se guarda nada.</span>
          </div>
        )}
        {!online && (
          <div role="status" className="rounded-md px-md py-sm border border-outline-variant bg-surface-container flex items-center gap-sm text-body-md">
            <Icon name="cloud_off" className="text-[22px] text-primary shrink-0" />
            <span>Sin conexión. Puedes seguir: lo que guardes se subirá después.</span>
          </div>
        )}

        {/* Wider than the rest: seven days of at least 48 px each. */}
        <section aria-label="Calendario" className="-mx-sm flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm px-sm">
            <h1 ref={heading} tabIndex={-1} className="text-[28px] narrow:text-[22px] leading-[34px] tracking-tight first-letter:uppercase min-w-0" aria-live="polite">
              {(selected.slice(0, 4) === today.slice(0, 4) ? monthOnly : monthFormat).format(fromDayKey(selected))}
            </h1>
            <div role="group" aria-label="Vista" className="flex rounded-full bg-surface-container-low border border-outline p-[2px] shrink-0">
              {(['semana', 'mes'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => changeView(v)}
                  aria-pressed={vista === v}
                  className={`min-h-12 min-w-12 px-md narrow:px-sm rounded-full text-label-lg capitalize ${vista === v ? 'bg-surface-container-highest' : 'text-on-surface-variant'}`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>
          <DayPicker vista={vista} selected={selected} today={today} days={days} onSelect={select} onStep={step} />
          {/* The arrows frame the summary of the week, so neither takes a row of its own. */}
          <div className="flex items-center justify-between gap-md narrow:gap-sm">
            <button type="button" onClick={() => step(-1)} aria-label={`${unit} anterior`} className={arrow}>
              <Icon name="chevron_left" className="text-[24px]" />
            </button>
            <div className="flex-1 min-w-0 flex flex-col gap-xs text-center">
              <p className="text-label-sm text-on-surface-variant tabular-nums">
                {weekEntries.length === 0
                  ? `Sin rutas ${week.includes(today) ? 'esta' : 'esa'} semana`
                  : `${weekDone} de ${weekEntries.length} ${weekEntries.length === 1 ? 'completada' : 'completadas'} ${week.includes(today) ? 'esta' : 'esa'} semana`}
              </p>
              {/* One piece per route: filled when done, striped when it went wrong, hollow while pending. */}
              <div className="flex gap-xs h-2" aria-hidden="true">
                {weekEntries.map((e) => (
                  <span key={e.key} className={`flex-1 rounded-full week-${e.estado}`} />
                ))}
              </div>
            </div>
            <button type="button" onClick={() => step(1)} aria-label={`${unit} siguiente`} className={arrow}>
              <Icon name="chevron_right" className="text-[24px]" />
            </button>
          </div>
        </section>

        <section className="flex flex-col gap-md">
          <div className="flex items-center justify-between gap-sm min-h-12">
            <h2 className="text-title-lg first-letter:uppercase min-w-0">
              {selected === today ? `Hoy, ${dayFormat.format(fromDayKey(selected))}` : dayFormat.format(fromDayKey(selected))}
            </h2>
            {picked && (
              <button type="button" onClick={() => setPicked(null)} className="min-h-12 px-lg rounded-full border border-primary text-label-lg text-primary shrink-0">
                Ir a hoy
              </button>
            )}
          </div>
          {removed?.fecha === selected && !planned.has(planId(removed)) && (
            <div className="flex items-center justify-between gap-sm">
              <p role="status" className="text-label-lg min-w-0 break-words">{removed.rutaNombre} quitada de este día</p>
              <button
                type="button"
                onClick={() => {
                  setRemoved(null)
                  void run(() => createPlan(removed), 'No se ha podido guardar en el calendario. Inténtalo de nuevo.')
                }}
                className="min-h-12 px-md inline-flex items-center gap-xs text-label-lg text-primary shrink-0"
              >
                <Icon name="undo" className="text-[20px]" />
                Deshacer
              </button>
            </div>
          )}
          {planes === null && !failed && <p role="status" className="text-body-md text-on-surface-variant">Cargando…</p>}
          {planes !== null && entries.length === 0 && !preview && (
            selected < today ? (
              <p className="text-body-md text-on-surface-variant">No hubo ninguna ruta.</p>
            ) : (
              <div className="flex flex-col items-center text-center gap-sm py-sm">
                <PulpitoTriste
                  key={noRoutes ? 'sin-rutas' : 'sin-plan'}
                  sentences={[noRoutes ? 'Todavía no tenemos ninguna ruta.' : 'Este día no tenemos ninguna ruta.', 'Pulpito está triste.']}
                />
                <p className="text-body-md text-on-surface-variant max-w-[280px]">
                  {noRoutes
                    ? 'Anímale: pulsa «Crear ruta» y marca las paradas mientras conduces.'
                    : 'Anímale: pulsa «Añadir ruta», elige una y confírmala.'}
                </p>
              </div>
            )
          )}
          {preview && uid && (
            <div ref={chosenCard}>
              <ul>
                <RutaDiaCard key={preview.id} nombre={preview.nombre} estado="pendiente" enCurso={false} ruta={preview} preview>
                  <button
                    type="button"
                    onClick={() => {
                      setChosen(null)
                      const data = { rutaId: preview.id, rutaNombre: preview.nombre, autorUid: uid, fecha: selected }
                      void run(() => createPlan(data), 'No se ha podido guardar en el calendario. Inténtalo de nuevo.')
                    }}
                    className="btn-primary min-h-14"
                  >
                    <Icon name="check" className="text-[22px]" />
                    Confirmar
                  </button>
                  <button type="button" onClick={() => setChosen(null)} className="btn-secondary w-full">
                    <Icon name="close" className="text-[22px]" />
                    Quitar
                  </button>
                </RutaDiaCard>
              </ul>
            </div>
          )}
          <ul className="flex flex-col gap-md">
            {shown.map((e) => {
              const own = e.autorUid === uid
              const ruta = allRutas?.find((r) => r.id === e.rutaId)
              // Only one's own can be driven from here.
              const progress = own && ruta && selected === today && e.estado !== 'completa' ? loadRun(ruta) : null
              const enCurso = !!progress?.halfDone && !progress.stale
              return (
                <RutaDiaCard
                  key={e.key}
                  nombre={e.rutaNombre}
                  estado={e.estado}
                  enCurso={enCurso}
                  ruta={ruta}
                >
                  {e.jornada && <p className="text-body-md tabular-nums">{recogidas(e.jornada)} de {e.jornada.total} recogidas</p>}
                  {!own && <p className="text-label-sm text-secondary">De {authorName(e.autorUid)}</p>}
                  {e.plan?.sinSubir && <p className="text-label-sm text-primary">Pendiente de subir</p>}
                  {ruta && progress && ruta.paradas.length > 0 && (
                    <Link
                      to={`/ruta/${ruta.id}`}
                      // A finished run starts again, unless the trail it recorded is still to be saved.
                      onClick={() => {
                        if (progress.finished && !progress.unsavedTrail) clearProgress(ruta.id)
                      }}
                      className="btn-primary min-h-14"
                    >
                      <Icon name="navigation" className="text-[22px]" />
                      {enCurso ? 'Continuar ruta' : 'Iniciar ruta'}
                    </Link>
                  )}
                  {ruta && (
                    <Link to={`/ruta/${ruta.id}/ver`} aria-label={`Ver ${ruta.nombre}`} className="btn-secondary w-full">
                      <Icon name="map" className="text-[22px]" />
                      Ver ruta
                    </Link>
                  )}
                  {e.jornada && (
                    <button type="button" onClick={() => setExportKey(e.key)} disabled={!incidents} className="btn-secondary w-full disabled:opacity-60">
                      <Icon name="picture_as_pdf" className="text-[22px]" />
                      PDF del día
                    </button>
                  )}
                  {/* A route already done stays on its day, so there is nothing to take off. */}
                  {own && e.plan && !e.jornada && (
                    <button
                      type="button"
                      onClick={() => {
                        const { rutaId, rutaNombre, autorUid, fecha } = e.plan!
                        setRemoved({ rutaId, rutaNombre, autorUid, fecha })
                        void run(() => deletePlan(e.plan!.id), 'No se ha podido quitar del calendario. Inténtalo de nuevo.')
                      }}
                      aria-label={`Quitar ${e.rutaNombre} de este día`}
                      className="min-h-12 w-full inline-flex items-center justify-center gap-sm text-label-lg text-on-surface-variant underline underline-offset-4"
                    >
                      Quitar de este día
                    </button>
                  )}
                </RutaDiaCard>
              )
            })}
          </ul>
        </section>

        <UltimasRutas jornadas={jornadas} today={today} rutas={allRutas} otherName={(author) => (author === uid ? null : authorName(author))} />

        {/* The what's new screen is in the user menu. */}
        <AppVersion className="mt-auto pt-md" />
      </main>

      {/* Thumb zone: the incidents, with what is unread, and the main action of the day shown. */}
      <div className="fixed bottom-0 inset-x-0 z-20 max-w-[430px] mx-auto bg-surface/85 backdrop-blur-lg border-t border-white/5 px-lg narrow:px-sm pt-md pb-[max(12px,env(safe-area-inset-bottom))] flex gap-sm">
        <Link to="/incidencias" className={`btn-secondary relative shrink-0 ${unread > 0 ? 'border-error' : ''}`}>
          <Icon name="report" className={`text-[22px] shrink-0 narrow:hidden ${unread > 0 ? 'text-error' : ''}`} />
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
        {noRoutes ? (
          <Link to="/ruta/nueva" className="btn-primary flex-1">
            <Icon name="add_location_alt" className="text-[22px]" />
            Crear ruta
          </Link>
        ) : (
          // Nothing can be planned in the past: the button then adds to today.
          <button
            type="button"
            onClick={() => {
              if (selected < today) setPicked(null)
              setAdding(true)
            }}
            className="btn-primary flex-1"
          >
            <Icon name="add" className="text-[22px]" />
            Añadir ruta
          </button>
        )}
      </div>

      {adding && uid && (
        <Sheet labelledBy="add-plan-title" initialFocus={addHeading} onCancel={() => setAdding(false)}>
          <h2 ref={addHeading} id="add-plan-title" tabIndex={-1} className="text-title-lg">Añadir al {dayFormat.format(fromDayKey(selected))}</h2>
          {rutas?.length === 0 && <p className="text-body-md">Todavía no tienes rutas.</p>}
          <ul className="flex flex-col gap-sm">
            {rutas?.map((r) => {
              const data = { rutaId: r.id, rutaNombre: r.nombre, autorUid: uid, fecha: selected }
              const already = planned.has(planId(data))
              return (
                <li key={r.id}>
                  <button
                    type="button"
                    disabled={already}
                    onClick={() => {
                      setAdding(false)
                      setChosen({ ruta: r, fecha: selected })
                    }}
                    className="btn-secondary w-full justify-between min-h-14 uppercase disabled:opacity-60"
                  >
                    <span className="min-w-0 break-words text-left">{r.nombre}</span>
                    <Icon name={already ? 'check' : 'add'} className="text-[22px] shrink-0" />
                    {already && <span className="sr-only">Ya está en este día</span>}
                  </button>
                </li>
              )
            })}
          </ul>
          <Link to="/ruta/nueva" className="btn-secondary w-full">
            <Icon name="add_location_alt" className="text-[22px]" />
            Crear una ruta nueva
          </Link>
          <button type="button" onClick={() => setAdding(false)} className="btn-secondary w-full">Cancelar</button>
        </Sheet>
      )}

      {exporting?.jornada && (
        <ExportarSheet
          incidencias={(incidents?.incidencias ?? []).filter((i) => i.autorUid === exporting.autorUid && i.rutaId === exporting.rutaId && dayKey(i.ocurridaEn.toDate()) === exporting.fecha)}
          authorName={authorName}
          ruta={{
            nombre: exporting.rutaNombre,
            autorUid: exporting.autorUid,
            dia: fromDayKey(exporting.fecha),
            recogidas: `${recogidas(exporting.jornada)} de ${exporting.jornada.total}`,
          }}
          onClose={() => setExportKey(null)}
        />
      )}
    </div>
  )
}
