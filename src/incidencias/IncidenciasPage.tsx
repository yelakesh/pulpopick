import { useState } from 'react'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { EmptyState } from '../components/EmptyState'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { useOnline } from '../components/useOnline'
import { useOwnerNames } from '../rutas/useOwnerNames'
import type { Incidencia } from '../types'
import { ExportarSheet } from './ExportarSheet'
import { deleteIncidencia, markAsRead } from './incidenciasService'
import { TIPOS } from './tipos'
import { isUnread, useIncidencias } from './useIncidencias'

const dayFormat = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const timeFormat = new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit' })
const PAGE_SIZE = 50

export function IncidenciasPage() {
  const uid = useAuth().user?.uid
  const profile = useProfile()
  const online = useOnline()
  const { loaded, failed } = useIncidencias(profile)
  const [error, setError] = useState<string | null>(null)
  const [chosenIds, setChosenIds] = useState<string[]>([])
  const [marking, setMarking] = useState(false)
  const [marked, setMarked] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [visible, setVisible] = useState(PAGE_SIZE)
  const [toDelete, setToDelete] = useState<Incidencia | null>(null)
  const [deleting, setDeleting] = useState(false)

  const incidencias = loaded?.incidencias ?? []
  const names = useOwnerNames(incidencias.filter((i) => i.autorUid !== uid).map((i) => i.autorUid))

  const authorName = (author: string) => (author === uid ? (profile?.name ?? 'Conductor') : (names[author] ?? 'Otro conductor'))

  // From the list and not from the ids: one deleted meanwhile is no longer chosen.
  const chosen = incidencias.filter((i) => chosenIds.includes(i.id))
  const chosenUnread = chosen.filter((i) => isUnread(i, uid))
  const allChosen = chosen.length === incidencias.length

  function choose(ids: string[]) {
    setMarked(null)
    setError(null)
    setChosenIds(ids)
  }

  async function markChosen() {
    if (!uid) return
    setMarking(true)
    setError(null)
    try {
      await markAsRead(chosenUnread.map((i) => i.id), uid)
      setMarked(chosenUnread.length === 1 ? '1 incidencia marcada como leída' : `${chosenUnread.length} incidencias marcadas como leídas`)
      setChosenIds([])
    } catch {
      setError('No se han podido marcar como leídas. Inténtalo de nuevo.')
      window.scrollTo(0, 0)
    } finally {
      setMarking(false)
    }
  }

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

        {failed && (
          <div role="alert" className="alert">
            <Icon name="error" className="text-[20px] shrink-0" />
            <span>No se han podido cargar las incidencias. Comprueba la conexión y vuelve a entrar.</span>
          </div>
        )}

        {incidencias.length > 0 && (
          <div className="flex flex-col gap-sm">
            <label className="min-h-12 px-md rounded-md border border-outline bg-surface-container flex items-center gap-md text-label-lg">
              <input type="checkbox" checked={allChosen} onChange={() => choose(allChosen ? [] : incidencias.map((i) => i.id))} className="w-6 h-6 accent-primary shrink-0" />
              Seleccionar todas ({incidencias.length})
            </label>
            {marked && (
              <p role="status" className="flex items-center gap-sm text-label-lg">
                <Icon name="check_circle" className="text-[24px] text-primary shrink-0" />
                {marked}
              </p>
            )}
          </div>
        )}

        {!failed && incidencias.length === 0 &&
          // An empty copy on the phone is not proof that there are none.
          (loaded && !loaded.fromCache ? (
            <EmptyState goodNews title="No hay ninguna incidencia" text="Se apuntan durante la ruta, con el botón “Incidencia” que hay junto a la siguiente parada." />
          ) : (
            <p role="status" className="text-body-md text-on-surface-variant">
              {online ? 'Cargando incidencias…' : 'Sin conexión: las incidencias se verán cuando haya cobertura.'}
            </p>
          ))}

        {days.map(({ day, items }) => (
          <section key={day} className="flex flex-col gap-sm">
            <h2 className="font-title text-title-md first-letter:uppercase">{day}</h2>
            <ul className="flex flex-col gap-sm">
              {items.map((i) => {
                const own = i.autorUid === uid
                const stop = i.paradaNombre ? `Parada ${i.paradaOrden}, ${i.paradaNombre}` : `Parada ${i.paradaOrden}`
                const isChosen = chosenIds.includes(i.id)
                return (
                  <li key={i.id} className={`rounded-md py-sm pr-sm border flex items-start ${isChosen ? 'border-primary bg-surface-container' : 'border-outline-variant bg-surface-container-low'}`}>
                    <label className="w-12 h-12 inline-flex items-center justify-center shrink-0">
                      <input
                        type="checkbox"
                        checked={isChosen}
                        onChange={() => choose(isChosen ? chosenIds.filter((id) => id !== i.id) : [...chosenIds, i.id])}
                        aria-label={`Seleccionar: ${TIPOS[i.tipo]?.label ?? 'Incidencia'}, ${stop}`}
                        className="w-6 h-6 accent-primary"
                      />
                    </label>
                    <div className="flex-1 min-w-0 pt-sm pr-sm flex flex-col gap-xs break-words">
                      {isUnread(i, uid) && (
                        <p className="flex items-center gap-xs text-label-sm text-error">
                          <span aria-hidden="true" className="w-3 h-3 rounded-full bg-error shrink-0" />
                          Nueva
                        </p>
                      )}
                      <h3 className="font-title text-label-lg flex items-start gap-sm">
                        <Icon name={TIPOS[i.tipo]?.icon ?? 'report'} className="text-[22px] text-primary shrink-0" />
                        <span className="min-w-0">{TIPOS[i.tipo]?.label ?? 'Incidencia'}</span>
                      </h3>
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

      {chosen.length > 0 && (
        <div className="sticky bottom-0 z-10 bg-surface-lowest border-t border-outline-variant px-lg pt-sm pb-[max(12px,env(safe-area-inset-bottom))] flex flex-col gap-sm">
          <p role="status" className="text-label-lg tabular-nums">{chosen.length} {chosen.length === 1 ? 'seleccionada' : 'seleccionadas'}</p>
          {/* Side by side where both fit in one line; one above the other on the narrowest phones. */}
          <div className="flex flex-wrap gap-sm">
            <button type="button" onClick={markChosen} disabled={marking || chosenUnread.length === 0} className="btn-secondary flex-auto px-sm whitespace-nowrap disabled:opacity-60">
              {marking ? 'Marcando…' : chosenUnread.length === 0 ? 'Ya leídas' : 'Marcar como leídas'}
            </button>
            <button type="button" onClick={() => setExporting(true)} disabled={marking} className="btn-primary w-auto flex-auto px-sm whitespace-nowrap">
              <Icon name="picture_as_pdf" className="text-[22px] shrink-0" />
              Exportar PDF
            </button>
          </div>
        </div>
      )}
      {exporting && <ExportarSheet incidencias={chosen} authorName={authorName} onClose={() => setExporting(false)} />}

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
