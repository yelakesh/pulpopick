import { useEffect, useRef, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signInWithEmailAndPassword, signOut, type User } from 'firebase/auth'
import { terminate } from 'firebase/firestore'
import { auth, db, isFirebaseConfigured } from '../firebase/config'
import { clearMarkedCache, forgetCacheMark, isCacheMarked, markCacheForRemoval } from '../firebase/localCache'
import { AuthContext, type AuthState } from './authContext'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(isFirebaseConfigured)
  const signedIn = useRef(false)

  useEffect(() => {
    if (!isFirebaseConfigured) return
    return onAuthStateChanged(auth, (next) => {
      // Logged out on purpose, here or in another tab: the reload deletes the routes kept on the phone.
      // A session closed by the server has no mark and keeps them, as there may be unsent changes.
      if (!next && signedIn.current && isCacheMarked()) {
        void terminate(db).finally(() => window.location.reload())
        return
      }
      signedIn.current = next !== null
      setUser(next)
      setLoading(false)
    })
  }, [])

  const value: AuthState = {
    user,
    loading,
    signIn: async (email, password) => {
      await clearMarkedCache(db)
      await signInWithEmailAndPassword(auth, email, password)
      forgetCacheMark()
    },
    logOut: () => {
      markCacheForRemoval()
      return signOut(auth)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
