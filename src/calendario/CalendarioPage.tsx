import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { Sheet } from '../components/Sheet'
import { subscribeToJornadas } from '../historial/jornadasService'
import { recogidas } from '../historial/jornada'
import { ExportarSheet } from '../incidencias/ExportarSheet'
import { useIncidencias } from '../incidencias/useIncidencias'
import { clearProgress, loadRun } from '../modo-ruta/useRouteProgress'
import { subscribeToRutas } from '../rutas/rutasService'
import { useOwnerNames } from '../rutas/useOwnerNames'
import type { Jornada, Planificada, Ruta } from '../types'
import { dayKey, entradasPorDia, fromDayKey, monthGrid, type Entrada, type Estado } from './calendario'
import { createPlan, deletePlan, planId, subscribeToPlanificadas } from './planificadasService'

const monthFormat = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' })
const dayFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })
const WEEKDAYS = ['L', 'M', 'X', 'J', 'V', 'S', 'D']

const ESTADOS: Record<Estado, { label: string; icon: string; color: string }> = {
  completa: { label: 'Completada', icon: 'task_alt', color: 'text-primary' },
  incompleta: { label: 'Incompleta', icon: 'pending', color: 'text-error' },
  pendiente: { label: 'Pendiente', icon: 'schedule', color: 'text-on-surface-variant' },
  'no-hecha': { label: 'No hecha', icon: 'event_busy', color: 'text-error' },
}

/** The mark under a day, the worst news first. */
function dayMark(entries: Entrada[]) {
  for (const estado of ['no-hecha', 'incompleta', 'pendiente', 'completa'] as const) {
    if (entries.some((e) => e.estado === estado)) return ESTADOS[estado]
  }
  return null
}

export function CalendarioPage() {
  const uid = useAuth().user?.uid
  const profile = useProfile()
  const authorFilter = profile === null ? undefined : profile.isAdmin ? null : uid
  const [planes, setPlanes] = useState<Planificada[] | null>(null)
  const [jornadas, setJornadas] = useState<Jornada[]>([])
  const [rutas, setRutas] = useState<Ruta[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Fixed on opening: the screen is not left open from one day to the next.
  const [today] = useState(() => dayKey(new Date()))
  const [selected, setSelected] = useState(today)
  const [month, setMonth] = useState(() => fromDayKey(today))
  const [adding, setAdding] = useState(false)
  const [exportKey, setExportKey] = useState<string | null>(null)
  const { loaded: incidents } = useIncidencias(profile)
  const addHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (authorFilter === undefined) return
    const fail = () => setFailed(true)
    const stopPlans = subscribeToPlanificadas(authorFilter, setPlanes, fail)
    const stopRuns = subscribeToJornadas(authorFilter, setJornadas, fail)
    return () => {
      stopPlans()
      stopRuns()
    }
  }, [authorFilter])

  // Only their own routes: each driver plans their own.
  useEffect(() => {
    if (!uid) return
    return subscribeToRutas(uid, setRutas, () => setFailed(true))
  }, [uid])

  const days = entradasPorDia(planes ?? [], jornadas, today)
  const entries = days.get(selected) ?? []
  const names = useOwnerNames(entries.filter((e) => e.autorUid !== uid).map((e) => e.autorUid))
  const authorName = (author: string) => (author === uid ? (profile?.name ?? 'Conductor') : (names[author] ?? 'Otro conductor'))
  const planned = new Set((planes ?? []).map((p) => p.id))
  const exporting = entries.find((e) => e.key === exportKey)

  const moveMonth = (step: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + step, 1)
    setMonth(next)
    setSelected(dayKey(next).slice(0, 7) === today.slice(0, 7) ? today : dayKey(next))
  }

  async function run(action: () => Promise<unknown>, message: string) {
    setError(null)
    try {
      await action()
    } catch {
      setError(message)
    }
  }

  const arrow = 'w-12 h-12 rounded-full bg-surface-container-low border border-outline inline-flex items-center justify-center shrink-0'

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <PageHeader title="Calendario" />
      <main className="flex-1 px-lg narrow:px-sm py-lg flex flex-col gap-lg">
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

        {/* Wider than the rest: seven days of at least 48 px each. */}
        <section aria-label="Mes" className="-mx-sm narrow:mx-0 flex flex-col gap-sm">
          <div className="flex items-center justify-between gap-sm">
            <button type="button" onClick={() => moveMonth(-1)} aria-label="Mes anterior" className={arrow}>
              <Icon name="chevron_left" className="text-[24px]" />
            </button>
            <h2 className="font-title text-title-md first-letter:uppercase" aria-live="polite">{monthFormat.format(month)}</h2>
            <button type="button" onClick={() => moveMonth(1)} aria-label="Mes siguiente" className={arrow}>
              <Icon name="chevron_right" className="text-[24px]" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-[2px] text-center">
            {WEEKDAYS.map((d) => (
              <span key={d} aria-hidden="true" className="text-label-sm text-on-surface-variant py-xs">{d}</span>
            ))}
            {monthGrid(month.getFullYear(), month.getMonth()).map((key, i) => {
              if (!key) return <span key={`gap-${i}`} />
              const found = days.get(key) ?? []
              const mark = dayMark(found)
              const isSelected = key === selected
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelected(key)}
                  aria-pressed={isSelected}
                  aria-current={key === today ? 'date' : undefined}
                  aria-label={`${dayFormat.format(fromDayKey(key))}${mark ? `: ${found.length} ${found.length === 1 ? 'ruta' : 'rutas'}, ${mark.label.toLowerCase()}` : ''}`}
                  className={`h-14 rounded-sm flex flex-col items-center justify-center text-label-lg tabular-nums border ${
                    isSelected ? 'bg-primary text-on-primary border-primary' : key === today ? 'border-primary' : 'border-transparent bg-surface-container-low'
                  }`}
                >
                  {Number(key.slice(8))}
                  {/* A different shape for each state, so it does not depend on the colour. */}
                  <span className="h-[18px] leading-none">{mark && <Icon name={mark.icon} className={`text-[18px] ${isSelected ? '' : mark.color}`} />}</span>
                </button>
              )
            })}
          </div>
        </section>

        <section className="flex flex-col gap-sm">
          <h2 className="font-title text-title-md first-letter:uppercase">{dayFormat.format(fromDayKey(selected))}</h2>
          {planes === null && !failed && <p role="status" className="text-body-md text-on-surface-variant">Cargando…</p>}
          {planes !== null && entries.length === 0 && (
            <p className="text-body-md text-on-surface-variant">{selected < today ? 'No hubo ninguna ruta.' : 'Ninguna ruta planificada.'}</p>
          )}
          <ul className="flex flex-col gap-sm">
            {entries.map((e) => {
              const own = e.autorUid === uid
              const ruta = own ? rutas?.find((r) => r.id === e.rutaId) : undefined
              const state = ESTADOS[e.estado]
              return (
                <li key={e.key} className="rounded-md p-md border border-outline-variant bg-surface-container-low flex flex-col gap-sm break-words">
                  <div className="flex items-start gap-sm">
                    <div className="flex-1 min-w-0 flex flex-col gap-xs">
                      <h3 className="font-title text-title-md uppercase">{e.rutaNombre}</h3>
                      <p className="flex items-center gap-sm text-label-lg">
                        <Icon name={state.icon} className={`text-[22px] shrink-0 ${state.color}`} />
                        {state.label}
                      </p>
                      {e.jornada && <p className="text-body-md tabular-nums">{recogidas(e.jornada)} de {e.jornada.total} recogidas</p>}
                      {!own && <p className="text-label-sm text-secondary">De {authorName(e.autorUid)}</p>}
                      {e.plan?.sinSubir && <p className="text-label-sm text-primary">Pendiente de subir</p>}
                    </div>
                    {own && e.plan && (
                      <button
                        type="button"
                        onClick={() => void run(() => deletePlan(e.plan!.id), 'No se ha podido quitar del calendario. Inténtalo de nuevo.')}
                        aria-label={`Quitar ${e.rutaNombre} de este día`}
                        className="w-12 h-12 rounded-full bg-surface-container-high inline-flex items-center justify-center shrink-0"
                      >
                        <Icon name="close" className="text-[22px]" />
                      </button>
                    )}
                  </div>
                  {ruta && selected === today && e.estado !== 'completa' && ruta.paradas.length > 0 && (
                    <Link
                      to={`/ruta/${ruta.id}`}
                      // A finished run starts again, unless the trail it recorded is still to be saved.
                      onClick={() => {
                        const { finished, unsavedTrail } = loadRun(ruta)
                        if (finished && !unsavedTrail) clearProgress(ruta.id)
                      }}
                      className="btn-primary"
                    >
                      <Icon name="navigation" className="text-[20px]" />
                      Iniciar ruta
                    </Link>
                  )}
                  {e.jornada && (
                    <button type="button" onClick={() => setExportKey(e.key)} disabled={!incidents} className="btn-secondary w-full disabled:opacity-60">
                      <Icon name="picture_as_pdf" className="text-[22px]" />
                      PDF del día
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
          {selected >= today && (
            <button type="button" onClick={() => setAdding(true)} className="btn-secondary w-full">
              <Icon name="add" className="text-[22px]" />
              Añadir ruta
            </button>
          )}
        </section>
      </main>

      {adding && uid && (
        <Sheet labelledBy="add-plan-title" initialFocus={addHeading} onCancel={() => setAdding(false)}>
          <h2 ref={addHeading} id="add-plan-title" tabIndex={-1} className="text-title-lg">Añadir al {dayFormat.format(fromDayKey(selected))}</h2>
          {rutas?.length === 0 && <p className="text-body-md">Todavía no tienes rutas. Crea una desde la pantalla principal.</p>}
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
                      void run(() => createPlan(data), 'No se ha podido guardar en el calendario. Inténtalo de nuevo.')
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
