import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from './AuthContext'

export function ProtectedRoute() {
  const { user, loading } = useAuth()
  if (loading) {
    return <p className="p-xl text-on-surface-variant" role="status">Cargando…</p>
  }
  return user ? <Outlet /> : <Navigate to="/login" replace />
}
