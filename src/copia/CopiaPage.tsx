import { doc } from 'firebase/firestore'
import { useRef, useState } from 'react'
import { useAuth } from '../auth/authContext'
import { useProfile } from '../auth/useProfile'
import { Icon } from '../components/Icon'
import { LoadingOverlay } from '../components/LoadingOverlay'
import { PageHeader } from '../components/PageHeader'
import { db } from '../firebase/config'
import { createRuta, fetchRutas, isIdTaken, newRutaRef } from '../rutas/rutasService'
import { buildCopia, lastCopia, MAX_FILE_BYTES, parseCopia, saveFile, type RutaCopiada } from './copia'

const dateFormat = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })

type Candidate = RutaCopiada & { taken: boolean }

const count = (n: number) => `${n} ${n === 1 ? 'ruta' : 'rutas'}`

export function CopiaPage() {
  const uid = useAuth().user?.uid
  const profile = useProfile()
  const fileInput = useRef<HTMLInputElement>(null)
  const [last, setLast] = useState(lastCopia)
  const [busy, setBusy] = useState<'save' | 'read' | 'restore' | null>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  // Ready but not handed over yet: the iPhone only opens its share sheet right after a tap.
  const [ready, setReady] = useState<{ text: string; total: number } | null>(null)
  const [candidates, setCandidates] = useState<Candidate[] | null>(null)
  const [chosen, setChosen] = useState<number[]>([])

  async function prepare() {
    if (!uid || !profile) return
    setBusy('save')
    setMessage(null)
    try {
      const rutas = await fetchRutas(profile.isAdmin ? null : uid)
      if (rutas.length === 0) setMessage({ ok: false, text: 'Todavía no hay rutas que copiar.' })
      else setReady({ text: buildCopia(rutas), total: rutas.length })
    } catch {
      setMessage({ ok: false, text: 'No se han podido leer las rutas. Hace falta conexión para hacer la copia.' })
    } finally {
      setBusy(null)
    }
  }

  async function handOver() {
    if (!ready) return
    try {
      if (!(await saveFile(ready.text))) return
      setLast(lastCopia())
      setMessage({ ok: true, text: `Copia hecha con ${count(ready.total)}.` })
      setReady(null)
    } catch {
      setMessage({ ok: false, text: 'El móvil no ha podido guardar el archivo. Inténtalo de nuevo.' })
    }
  }

  async function readFile(file: File) {
    setBusy('read')
    setMessage(null)
    setCandidates(null)
    try {
      const parsed = file.size <= MAX_FILE_BYTES ? parseCopia(await file.text()) : null
      if (!parsed || parsed.rutas.length === 0) {
        setMessage({ ok: false, text: 'Ese archivo no es una copia de PulpoPick o está dañado.' })
        return
      }
      const found = await Promise.all(parsed.rutas.map(async (r) => ({ ...r, taken: r.id !== '' && (await isIdTaken(r.id)) })))
      setCandidates(found)
      setChosen(found.flatMap((r, i) => (r.taken ? [] : [i])))
      if (parsed.invalid > 0) setMessage({ ok: false, text: `${count(parsed.invalid)} del archivo no se ${parsed.invalid === 1 ? 'puede' : 'pueden'} leer.` })
    } catch {
      setMessage({ ok: false, text: 'No se ha podido comprobar la copia. Hace falta conexión para recuperar rutas.' })
    } finally {
      setBusy(null)
    }
  }

  async function restore() {
    if (!uid || !candidates) return
    setBusy('restore')
    setMessage(null)
    let done = 0
    try {
      for (const i of chosen) {
        const { id, nombre, paradas, rastro, taken } = candidates[i]
        // Never on top of a route that exists: it may have newer changes.
        const ref = taken || !id ? newRutaRef() : doc(db, 'rutas', id)
        await createRuta(ref, taken ? `${nombre.slice(0, 52)} (copia)` : nombre, uid, paradas, rastro)
        done++
      }
      setCandidates(null)
      setMessage({ ok: true, text: `${count(done)} de vuelta en tu lista.` })
    } catch {
      // Only what is left, so trying again does not duplicate the ones already restored.
      setChosen(chosen.slice(done))
      setMessage({ ok: false, text: `Se han recuperado ${done} de ${chosen.length}. Comprueba la conexión y vuelve a intentarlo.` })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <PageHeader title="Copia de seguridad" />
      {(busy === 'save' || busy === 'restore') && <LoadingOverlay message={busy === 'save' ? 'Preparando la copia…' : 'Recuperando rutas…'} />}
      <main className="flex-1 px-lg py-lg flex flex-col gap-2xl">
        {message && (
          <div role={message.ok ? 'status' : 'alert'} className={message.ok ? 'flex items-center gap-sm text-label-lg text-primary' : 'alert'}>
            <Icon name={message.ok ? 'check_circle' : 'error'} className="text-[20px] shrink-0" />
            <span>{message.text}</span>
          </div>
        )}

        <section className="flex flex-col gap-md">
          <h2 className="text-title-lg">Guardar una copia</h2>
          <p className="text-body-md text-on-surface-variant">
            Descarga un archivo con {profile?.isAdmin ? 'las rutas de todos los conductores' : 'todas tus rutas'}, sus paradas y sus recorridos.
            Contiene ubicaciones: guárdalo en un sitio privado y fuera de este móvil.
          </p>
          <p className="text-label-lg">{last ? `Última copia desde este móvil: ${dateFormat.format(last)}` : 'Aún no has hecho ninguna copia desde este móvil.'}</p>
          {ready ? (
            <button type="button" onClick={handOver} className="btn-primary">
              <Icon name="download" className="text-[22px]" />
              Descargar {count(ready.total)}
            </button>
          ) : (
            <button type="button" onClick={prepare} disabled={busy !== null || !profile} className="btn-primary">
              <Icon name="backup" className="text-[22px]" />
              {busy === 'save' ? 'Preparando…' : 'Preparar copia'}
            </button>
          )}
        </section>

        <section className="flex flex-col gap-md">
          <h2 className="text-title-lg">Recuperar rutas</h2>
          <p className="text-body-md text-on-surface-variant">Elige un archivo de copia y qué rutas quieres traer. Ninguna ruta actual se modifica, y las recuperadas quedan a tu nombre.</p>
          <input
            ref={fileInput}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0]
              // So choosing the same file again also counts as a change.
              e.target.value = ''
              if (file) void readFile(file)
            }}
          />
          <button type="button" onClick={() => fileInput.current?.click()} disabled={busy !== null} className="btn-secondary w-full disabled:opacity-60">
            <Icon name="upload_file" className="text-[22px]" />
            {busy === 'read' ? 'Leyendo…' : 'Elegir archivo'}
          </button>

          {candidates && (
            <>
              <ul className="flex flex-col gap-sm">
                {candidates.map((r, i) => (
                  <li key={i}>
                    <label className="min-h-14 p-md rounded-md border border-outline-variant bg-surface-container-low flex items-center gap-md">
                      <input
                        type="checkbox"
                        checked={chosen.includes(i)}
                        disabled={busy !== null}
                        onChange={(e) => setChosen((prev) => (e.target.checked ? [...prev, i] : prev.filter((x) => x !== i)))}
                        className="w-6 h-6 accent-primary shrink-0"
                      />
                      <span className="min-w-0 break-words text-label-lg">
                        {r.nombre}
                        <span className="block text-label-sm font-normal text-on-surface-variant">
                          {r.paradas.length} {r.paradas.length === 1 ? 'parada' : 'paradas'}. {r.taken ? 'Ya existe: se añadirá otra con “(copia)”' : 'Ya no está en la app'}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              <button type="button" onClick={restore} disabled={busy !== null || chosen.length === 0} className="btn-primary">
                <Icon name="settings_backup_restore" className="text-[22px]" />
                {busy === 'restore' ? 'Recuperando…' : `Recuperar ${count(chosen.length)}`}
              </button>
            </>
          )}
        </section>
      </main>
    </div>
  )
}
