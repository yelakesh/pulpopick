import { createHashRouter, Navigate, RouterProvider } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { LoginPage } from './auth/LoginPage'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { ModoRutaPage } from './modo-ruta/ModoRutaPage'
import { RouteError } from './components/RouteError'
import { SplashScreen } from './components/SplashScreen'
import { CalendarioPage } from './calendario/CalendarioPage'
import { CopiaPage } from './copia/CopiaPage'
import { HistorialPage } from './historial/HistorialPage'
import { IncidenciasPage } from './incidencias/IncidenciasPage'
import { NovedadesPage } from './novedades/NovedadesPage'
import { RutaEditorPage } from './rutas/RutaEditorPage'
import { RutaVerPage } from './rutas/RutaVerPage'
import { RutasPage } from './rutas/RutasPage'

// Hash routes: the shared host has no rewrite rules, so path-based ones would 404 on reload.
// A data router rather than <HashRouter>: only this kind can stop the back button (useLeaveGuard).
const router = createHashRouter([
  { path: '/login', element: <LoginPage />, errorElement: <RouteError /> },
  {
    element: <ProtectedRoute />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: <CalendarioPage /> },
      { path: '/rutas', element: <RutasPage /> },
      { path: '/historial', element: <HistorialPage /> },
      { path: '/incidencias', element: <IncidenciasPage /> },
      { path: '/novedades', element: <NovedadesPage /> },
      { path: '/copia', element: <CopiaPage /> },
      { path: '/ruta/nueva', element: <RutaEditorPage /> },
      { path: '/ruta/:id', element: <ModoRutaPage /> },
      { path: '/ruta/:id/ver', element: <RutaVerPage /> },
      { path: '/ruta/:id/editar', element: <RutaEditorPage /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
])

export default function App() {
  return (
    <AuthProvider>
      <SplashScreen />
      <RouterProvider router={router} />
    </AuthProvider>
  )
}
