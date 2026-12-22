import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthProvider'
import { LoginPage } from './auth/LoginPage'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { ModoRutaPage } from './modo-ruta/ModoRutaPage'
import { SplashScreen } from './components/SplashScreen'
import { CopiaPage } from './copia/CopiaPage'
import { IncidenciasPage } from './incidencias/IncidenciasPage'
import { NovedadesPage } from './novedades/NovedadesPage'
import { RutaEditorPage } from './rutas/RutaEditorPage'
import { RutasPage } from './rutas/RutasPage'

// HashRouter: the app lives in a subfolder of a shared host with no rewrite rules,
// so path-based routes would 404 on reload.
export default function App() {
  return (
    <AuthProvider>
      <SplashScreen />
      <HashRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<RutasPage />} />
            <Route path="/incidencias" element={<IncidenciasPage />} />
            <Route path="/novedades" element={<NovedadesPage />} />
            <Route path="/copia" element={<CopiaPage />} />
            <Route path="/ruta/nueva" element={<RutaEditorPage />} />
            <Route path="/ruta/:id" element={<ModoRutaPage />} />
            <Route path="/ruta/:id/editar" element={<RutaEditorPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  )
}
