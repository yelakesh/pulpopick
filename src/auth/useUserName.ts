import { doc, getDoc } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase/config'
import { useAuth } from './authContext'

// The name to greet with is the `nombre` field of the user's own document in usuariosPermitidos,
// written by the administrator in the Firebase console.
export function useUserName(): string | null {
  const uid = useAuth().user?.uid
  const [found, setFound] = useState<{ uid: string; name: string } | null>(null)

  useEffect(() => {
    if (!uid) return
    let cancelled = false
    getDoc(doc(db, 'usuariosPermitidos', uid))
      .then((snapshot) => {
        const name: unknown = snapshot.data()?.nombre
        if (!cancelled && typeof name === 'string' && name.trim()) setFound({ uid, name: name.trim() })
      })
      // Only a greeting: without it the page shows its normal title.
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [uid])

  return found && found.uid === uid ? found.name : null
}
