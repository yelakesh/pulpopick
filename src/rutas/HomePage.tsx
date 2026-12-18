import { useAuth } from '../auth/AuthContext'

// Placeholder until block 2 (route list).
export function HomePage() {
  const { user, logOut } = useAuth()
  return (
    <main className="w-full max-w-[430px] mx-auto p-xl flex flex-col gap-lg">
      <h1 className="text-headline-md">Rutas guardadas</h1>
      <p className="text-on-surface-variant">Sesión iniciada como {user?.email}.</p>
      <button type="button" onClick={logOut} className="btn-secondary">Cerrar sesión</button>
    </main>
  )
}
