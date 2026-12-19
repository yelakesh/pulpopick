import { useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from './authContext'
import { authErrorMessage } from './authErrors'
import { isFirebaseConfigured } from '../firebase/config'
import heroPhoto from '../assets/hero-prohibido.webp'
import logoFull from '../assets/logo-full.webp'
import { Icon } from '../components/Icon'

export function LoginPage() {
  const { user, signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!email.trim() || !password) {
      setError('Introduce tu correo y contraseña.')
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      await signIn(email.trim(), password)
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="min-h-dvh w-full max-w-[430px] mx-auto flex flex-col">
      <header className="relative h-[200px] overflow-hidden shrink-0">
        <img src={heroPhoto} alt="" className="absolute inset-0 w-full h-full object-cover object-[72%_40%]" />
        {/* Fades the photo into the dark page so the logo card sits on a calm background. */}
        <div className="absolute inset-0 bg-linear-to-b from-black/55 via-black/25 to-surface" />
        <span role="status" className="absolute top-lg left-lg inline-flex items-center gap-xs px-md py-xs rounded-full bg-surface/80 border border-outline-variant text-secondary text-label-sm">
          <Icon name="lock" className="text-[16px]" />
          Acceso privado
        </span>
      </header>

      <main className="relative -mt-[90px] px-lg flex flex-col gap-xl pb-xl">
        <div className="mx-auto w-[176px] h-[176px] rounded-lg overflow-hidden bg-white border border-outline-variant shadow-[0_10px_30px_rgba(0,0,0,0.5)]">
          <img src={logoFull} alt="PulpoPick: grabación de rutas, ruta y recolección" width={176} height={176} className="w-full h-full object-cover" />
        </div>

        <div className="flex flex-col gap-xs">
          <h1 className="font-headline text-headline-lg-mobile text-balance">Iniciar sesión</h1>
          <p className="text-body-md text-on-surface-variant">
            Introduce tu correo y contraseña para acceder a tus rutas de recogida.
          </p>
        </div>

        <section className="w-full bg-surface-container-low rounded-lg p-xl border border-outline-variant flex flex-col gap-lg">
          <form onSubmit={handleSubmit} className="flex flex-col gap-lg" noValidate>
            <div className="flex flex-col gap-xs">
              <label htmlFor="email" className="text-label-lg">Correo electrónico</label>
              <div className="relative flex items-center">
                <Icon name="mail" className="text-[20px] text-on-surface-variant absolute left-md pointer-events-none" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="conductor@correo.es"
                  className="field pl-12"
                />
              </div>
            </div>

            <div className="flex flex-col gap-xs">
              <label htmlFor="password" className="text-label-lg">Contraseña</label>
              <div className="relative flex items-center">
                <Icon name="key" className="text-[20px] text-on-surface-variant absolute left-md pointer-events-none" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="field pl-12 pr-14"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  className="absolute right-xs w-12 h-12 rounded-full inline-flex items-center justify-center text-on-surface-variant"
                >
                  <Icon name={showPassword ? 'visibility_off' : 'visibility'} className="text-[20px]" />
                </button>
              </div>
            </div>

            {!isFirebaseConfigured && (
              <div role="alert" className="alert">
                <Icon name="settings" className="text-[18px] shrink-0" />
                <span>Falta la configuración de Firebase. Rellena <code>.env.local</code> (ver <code>.env.example</code>).</span>
              </div>
            )}

            {error && (
              <div role="alert" className="alert">
                <Icon name="error" className="text-[18px] shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button type="submit" disabled={submitting || !isFirebaseConfigured} className="btn-primary">
              <Icon name="login" className="text-[20px]" />
              {submitting ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
        </section>
      </main>

      <footer className="mt-auto px-lg pb-xl flex items-center justify-center gap-xs text-center">
        <Icon name="recycling" className="text-[16px] text-secondary shrink-0" />
        <p className="text-label-sm text-on-surface-variant">Cuentas creadas manualmente por el administrador</p>
      </footer>
    </div>
  )
}
