import { useEffect } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { sendPendingAvisos } from '../avisos/avisos'
import { useAuth } from './authContext'

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  const loggedIn = user !== null
  useEffect(() => {
    if (!loggedIn) return
    // Reports written without network go out on opening the app or when the network comes back.
    const send = () => void sendPendingAvisos()
    send()
    window.addEventListener('online', send)
    return () => window.removeEventListener('online', send)
  }, [loggedIn])

  if (loading) {
    return <p className="p-xl text-on-surface-variant" role="status">Cargando…</p>
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />
}
