import { useEffect, useState } from 'react'
import { useAuth } from '../auth/authContext'
import type { Profile } from '../auth/useProfile'
import type { Incidencia } from '../types'
import { subscribeToIncidencias } from './incidenciasService'

/** Everyone's for the administrator, their own for the rest. `loaded` is null until the first answer. */
export function useIncidencias(profile: Profile | null) {
  const uid = useAuth().user?.uid
  // Which ones to ask for depends on the profile, so it waits for it.
  const authorFilter = profile === null ? undefined : profile.isAdmin ? null : uid
  const [loaded, setLoaded] = useState<{ incidencias: Incidencia[]; fromCache: boolean } | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (authorFilter === undefined) return
    return subscribeToIncidencias(
      authorFilter,
      (incidencias, fromCache) => {
        setLoaded({ incidencias, fromCache })
        setFailed(false)
      },
      () => setFailed(true),
    )
  }, [authorFilter])

  return { loaded, failed }
}

/** Each person has their own mark: the driver reading one does not hide it from the administrator. */
export const isUnread = (incidencia: Incidencia, uid: string | undefined) => uid !== undefined && !incidencia.leidaPor?.includes(uid)
