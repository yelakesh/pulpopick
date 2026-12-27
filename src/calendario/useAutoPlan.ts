import { useEffect, useRef, useState } from 'react'
import type { Ruta } from '../types'
import { dayKey } from './calendario'
import { createPlan, planId, subscribeToPlanificadas } from './planificadasService'

/**
 * Puts a route that is being done on that day of the calendar, if it was not there.
 * `lastStop` is when the latest stop was marked (ms), null with none marked.
 */
export function useAutoPlan(ruta: Ruta, uid: string | undefined, lastStop: number | null) {
  // Ids already on the calendar, null until it is safe to say what is missing.
  const [planned, setPlanned] = useState<Set<string> | null>(null)
  const asked = useRef(new Set<string>())
  const fecha = lastStop === null ? null : dayKey(new Date(lastStop))

  useEffect(() => {
    if (!uid) return
    return subscribeToPlanificadas(
      uid,
      (planes, fromCache) => {
        // With network, wait for the server: writing one that already exists is refused by the rules.
        if (!fromCache || !navigator.onLine) setPlanned(new Set(planes.map((p) => p.id)))
      },
      // The run still shows in the calendar once it is finished.
      () => {},
    )
  }, [uid])

  useEffect(() => {
    // Only today's: opening a run finished another day must not plan it again.
    if (!uid || !planned || !fecha || fecha !== dayKey(new Date())) return
    const data = { rutaId: ruta.id, rutaNombre: ruta.nombre, autorUid: uid, fecha }
    const id = planId(data)
    if (planned.has(id) || asked.current.has(id)) return
    asked.current.add(id)
    void createPlan(data).catch(() => asked.current.delete(id))
  }, [uid, planned, fecha, ruta.id, ruta.nombre])
}
