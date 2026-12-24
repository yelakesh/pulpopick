import { useEffect, useState } from 'react'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { useOnline } from '../components/useOnline'
import { useOwnerNames } from '../rutas/useOwnerNames'
import type { Jornada, ParadaJornada } from '../types'
import { recogidas } from './jornada'
import { deleteJornada, subscribeToJornadas } from './jornadasService'

const dayFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })
const PAGE_SIZE = 50

function Paradas({ title, paradas }: { title: string; paradas: ParadaJornada[] }) {
  if (paradas.length === 0) return null
  return (
    <details>
      <summary className="min-h-12 flex items-center gap-xs text-label-lg cursor-pointer">
        <Icon name="expand_more" className="text-[22px] shrink-0" />
        {title} ({paradas.length})
      </summary>
      <ul className="pl-lg text-body-md">
        {paradas.map((p) => (
          <li key={p.orden}>{p.nombre ? `Parada ${p.orden}, ${p.nombre}` : `Parada ${p.orden}`}</li>
        ))}
      </ul>
    </details>
  )
}

export function HistorialPage() {
  const uid = useAuth().user?.uid
  const profile = useProfile()
  const online = useOnline()
  // Which ones to ask for depends on the profile, so it waits for it.
  const authorFilter = profile === null ? undefined : profile.isAdmin ? null : uid
  const [loaded, setLoaded] = useState<{ jornadas: Jornada[]; fromCache: boolean } | null>(null)
  const [failed, setFailed] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [toDelete, setToDelete] = useState<Jornada | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (authorFilter === undefined) return
    return subscribeToJornadas(
      authorFilter,
      (jornadas, fromCache) => {
        setLoaded({ jornadas, fromCache })
        setFailed(false)
      },
      () => setFailed(true),
    )
  }, [authorFilter])

  const jornadas = loaded?.jornadas ?? []
  const names = useOwnerNames(jornadas.filter((j) => j.autorUid !== uid).map((j) => j.autorUid))

  const days: { day: string; items: Jornada[] }[] = []
  for (const item of jornadas.slice(0, visible)) {
    const day = dayFormat.format(item.terminadaEn.toDate())
    if (days.at(-1)?.day === day) days.at(-1)?.items.push(item)
    else days.push({ day, items: [item] })
  }

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    setError(null)
    try {
      await deleteJornada(toDelete.id)
    } catch {
      setError('No se ha podido borrar del historial. Inténtalo de nuevo.')
      window.scrollTo(0, 0)
    } finally {
      setDeleting(false)
      setToDelete(null)
    }
  }

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <PageHeader title="Historial" />
      <main className="flex-1 px-lg py-lg flex flex-col gap-xl">
        {error && (
          <div role="alert" className="alert">
            <Icon name="error" className="text-[20px] shrink-0" />
            <span>{error}</span>
          </div>
        )}
        {failed && (
          <div role="alert" className="alert">
            <Icon name="error" className="text-[20px] shrink-0" />
            <span>No se ha podido cargar el historial. Comprueba la conexión y vuelve a entrar.</span>
          </div>
        )}

        {!failed && jornadas.length === 0 &&
          // An empty copy on the phone is not proof that there are none.
          (loaded && !loaded.fromCache ? (
            <EmptyState title="Aún no hay nada" text="Cada ruta se apunta aquí al completarla, o al pulsar “Terminar jornada”." />
          ) : (
            <p role="status" className="text-body-md text-on-surface-variant">
              {online ? 'Cargando historial…' : 'Sin conexión: el historial se verá cuando haya cobertura.'}
            </p>
          ))}

        {days.map(({ day, items }) => (
          <section key={day} className="flex flex-col gap-sm">
            <h2 className="font-title text-title-md first-letter:uppercase">{day}</h2>
            <ul className="flex flex-col gap-sm">
              {items.map((j) => {
                const own = j.autorUid === uid
                const complete = j.pendientes.length === 0
                const from = timeFormat.format(j.iniciadaEn.toDate())
                const to = timeFormat.format(j.terminadaEn.toDate())
                return (
                  <li key={j.id} className="rounded-md p-md border border-outline-variant bg-surface-container-low flex flex-col gap-xs break-words">
                    <div className="flex items-start gap-sm">
                      <div className="flex-1 min-w-0 flex flex-col gap-xs">
                        <h3 className="font-title text-title-md uppercase">{j.rutaNombre}</h3>
                        <p className={`flex items-center gap-sm text-label-lg ${complete ? '' : 'text-error'}`}>
                          <Icon name={complete ? 'task_alt' : 'pending'} className={`text-[22px] shrink-0 ${complete ? 'text-primary' : ''}`} />
                          {complete ? 'Completa' : 'Incompleta'}
                        </p>
                        <p className="text-body-md tabular-nums">{recogidas(j)} de {j.total} recogidas</p>
                        <p className="text-label-sm font-normal text-on-surface-variant tabular-nums">{from === to ? `A las ${from}` : `De ${from} a ${to}`}</p>
                        {!own && <p className="text-label-sm text-secondary">De {names[j.autorUid] ?? 'otro conductor'}</p>}
                        {j.sinSubir && <p className="text-label-sm text-primary">Pendiente de subir</p>}
                      </div>
                      {own && (
                        <button
                          type="button"
                          onClick={() => setToDelete(j)}
                          aria-label={`Borrar del historial: ${j.rutaNombre}, ${day}, ${to}`}
                          className="w-12 h-12 rounded-full bg-surface-container-high text-error inline-flex items-center justify-center shrink-0"
                        >
                          <Icon name="delete" className="text-[20px]" />
                        </button>
                      )}
                    </div>
                    <Paradas title="Sin recoger" paradas={j.sinRecoger} />
                    <Paradas title="Sin marcar" paradas={j.pendientes} />
                  </li>
                )
              })}
            </ul>
          </section>
        ))}

        {jornadas.length > visible && (
          <button type="button" onClick={() => setVisible((v) => v + PAGE_SIZE)} className="btn-secondary w-full">Ver más antiguas</button>
        )}
      </main>

      {toDelete && (
        <ConfirmDialog
          title="¿Borrar del historial?"
          message={`Dejará de constar que se hizo ${toDelete.rutaNombre}. La ruta no se borra. No se puede deshacer.`}
          confirmLabel="Borrar del historial"
          busy={deleting}
          busyLabel="Borrando…"
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  )
}
