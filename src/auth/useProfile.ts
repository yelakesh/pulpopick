import { doc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase/config'
import { readDoc } from '../firebase/readDoc'
import { useAuth } from './authContext'

// Fields of the user's document in usuariosPermitidos, written by the administrator in the console.
export interface Profile {
  name: string | null
  /** Sees and edits everyone's routes. The security rules enforce it; this only shapes the screen. */
  isAdmin: boolean
  /** The demo account: nothing it does is saved. Also enforced by the rules. */
  readOnly: boolean
}

export async function readProfile(uid: string): Promise<Profile> {
  const data = (await readDoc(doc(db, 'usuariosPermitidos', uid))).data()
  const name: unknown = data?.nombre
  return { name: typeof name === 'string' && name.trim() ? name.trim() : null, isAdmin: data?.admin === true, readOnly: data?.soloLectura === true }
}

/** Null while loading. If it cannot be read, the user is treated as a normal one. */
export function useProfile(): Profile | null {
  const uid = useAuth().user?.uid
  const [found, setFound] = useState<{ uid: string; profile: Profile } | null>(null)

  useEffect(() => {
    if (!uid) return
    let cancelled = false
    readProfile(uid)
      .catch((): Profile => ({ name: null, isAdmin: false, readOnly: false }))
      .then((profile) => {
        if (!cancelled) setFound({ uid, profile })
      })
    return () => {
      cancelled = true
    }
  }, [uid])

  return found && found.uid === uid ? found.profile : null
}
