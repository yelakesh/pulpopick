import { useEffect, useState } from 'react'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { useOnline } from '../components/useOnline'
import { useOwnerNames } from '../rutas/useOwnerNames'
import type { Incidencia } from '../types'
import { deleteIncidencia, subscribeToIncidencias } from './incidenciasService'
import { TIPOS } from './tipos'

const dayFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })
const PAGE_SIZE = 50

export function IncidenciasPage() {
  const uid = useAuth().user?.uid
  const profile = useProfile()
  const online = useOnline()
  // Which ones to ask for depends on the profile, so the list waits for it.
  const authorFilter = profile === null ? undefined : profile.isAdmin ? null : uid
  const [loaded, setLoaded] = useState<{ incidencias: Incidencia[]; fromCache: boolean } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [toDelete, setToDelete] = useState<Incidencia | null>(null)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    if (authorFilter === undefined) return
    return subscribeToIncidencias(
      authorFilter,
      (incidencias, fromCache) => {
        setLoaded({ incidencias, fromCache })
        setError(null)
      },
      () => setError('No se han podido cargar las incidencias. Comprueba la conexión y vuelve a entrar.'),
    )
  }, [authorFilter])

  const incidencias = loaded?.incidencias ?? []
  const names = useOwnerNames(incidencias.filter((i) => i.autorUid !== uid).map((i) => i.autorUid))

  const days: { day: string; items: Incidencia[] }[] = []
  for (const item of incidencias.slice(0, visible)) {
    const day = dayFormat.format(item.ocurridaEn.toDate())
    if (days.at(-1)?.day === day) days.at(-1)?.items.push(item)
    else days.push({ day, items: [item] })
  }

  async function confirmDelete() {
    if (!toDelete) return
    setDeleting(true)
    try {
      await deleteIncidencia(toDelete.id)
    } catch {
      setError('No se ha podido borrar la incidencia. Inténtalo de nuevo.')
    } finally {
      setDeleting(false)
      setToDelete(null)
    }
  }

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <PageHeader title="Incidencias" />
      <main className="flex-1 px-lg py-lg flex flex-col gap-xl">
        {error && (
          <div role="alert" className="alert">
            <Icon name="error" className="text-[20px] shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!error && incidencias.length === 0 && (
          // An empty copy on the phone is not proof that there are none.
          <p role="status" className="text-body-md text-on-surface-variant">
            {loaded && !loaded.fromCache
              ? 'No hay ninguna incidencia. Se apuntan durante la ruta, con el botón “Incidencia” que hay junto a la siguiente parada.'
              : online
                ? 'Cargando incidencias…'
                : 'Sin conexión: las incidencias se verán cuando haya cobertura.'}
          </p>
        )}

        {days.map(({ day, items }) => (
          <section key={day} className="flex flex-col gap-sm">
            <h2 className="font-title text-title-md first-letter:uppercase">{day}</h2>
            <ul className="flex flex-col gap-sm">
              {items.map((i) => {
                const own = i.autorUid === uid
                const stop = i.paradaNombre ? `Parada ${i.paradaOrden}, ${i.paradaNombre}` : `Parada ${i.paradaOrden}`
                return (
                  <li key={i.id} className="rounded-md p-md border border-outline-variant bg-surface-container-low flex items-start gap-md">
                    <Icon name={TIPOS[i.tipo]?.icon ?? 'report'} className="text-[24px] text-primary shrink-0" />
                    <div className="flex-1 min-w-0 flex flex-col gap-xs break-words">
                      <h3 className="font-title text-label-lg">{TIPOS[i.tipo]?.label ?? 'Incidencia'}</h3>
                      <p className="text-body-md">{stop}</p>
                      {i.nota && <p className="text-body-md">“{i.nota}”</p>}
                      <p className="text-label-sm font-normal text-on-surface-variant tabular-nums">
                        {i.rutaNombre}, a las {timeFormat.format(i.ocurridaEn.toDate())}
                      </p>
                      {i.sinRecoger && <p className="text-label-sm text-error">Sin recoger</p>}
                      {!own && <p className="text-label-sm text-secondary">De {names[i.autorUid] ?? 'otro conductor'}</p>}
                      {i.sinSubir && <p className="text-label-sm text-primary">Pendiente de subir</p>}
                    </div>
                    {own && (
                      <button
                        type="button"
                        onClick={() => setToDelete(i)}
                        aria-label={`Borrar la incidencia: ${TIPOS[i.tipo]?.label ?? 'Incidencia'}, ${stop}`}
                        className="w-12 h-12 rounded-full bg-surface-container-high text-error inline-flex items-center justify-center shrink-0"
                      >
                        <Icon name="delete" className="text-[20px]" />
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}

        {incidencias.length > visible && (
          <button type="button" onClick={() => setVisible((v) => v + PAGE_SIZE)} className="btn-secondary w-full">Ver más antiguas</button>
        )}
      </main>

      {toDelete && (
        <ConfirmDialog
          title="¿Borrar esta incidencia?"
          message="Dejará de constar en el historial. No se puede deshacer."
          confirmLabel="Borrar incidencia"
          busy={deleting}
          busyLabel="Borrando…"
          onConfirm={confirmDelete}
          onCancel={() => setToDelete(null)}
        />
      )}
    </div>
  )
}
