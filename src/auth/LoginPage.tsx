import { useRef, useState, type FormEvent } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from './authContext'
import { authErrorMessage } from './authErrors'
import { isFirebaseConfigured } from '../firebase/config'
import logoFull from '../assets/logo-full.webp'
import heroPhoto from '../assets/photo-cubo.webp'
import { AppVersion } from '../components/AppVersion'
import { Icon } from '../components/Icon'
import { useScreen } from '../components/useScreen'

export function LoginPage() {
  const { user, signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [missing, setMissing] = useState<{ email: boolean; password: boolean }>({ email: false, password: false })
  const emailInput = useRef<HTMLInputElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)
  const heading = useScreen('Iniciar sesión')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to="/" replace />

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    const empty = { email: !email.trim(), password: !password }
    setMissing(empty)
    setError(null)
    if (empty.email || empty.password) {
      ;(empty.email ? emailInput : passwordInput).current?.focus()
      return
    }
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
    <div className="relative min-h-dvh w-full max-w-[430px] mx-auto overflow-hidden flex flex-col">
      {/* Full-bleed photo that dissolves into the navy page. */}
      <div className="absolute inset-x-0 top-0 h-[72%]" aria-hidden="true">
        <img src={heroPhoto} alt="" className="w-full h-full object-cover object-[50%_58%] brightness-[0.62] saturate-[0.8]" />
        <div className="absolute inset-0 bg-linear-to-b from-surface/70 via-surface/10 to-surface" />
        {/* Darker pool behind the logo so its dark outlines keep their contrast over the photo. */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_45%_at_50%_34%,rgba(10,17,24,0.85),transparent_75%)]" />
      </div>

      <main className="relative flex-1 flex flex-col px-xl pt-[max(env(safe-area-inset-top),40px)] pb-lg gap-2xl">
        <img
          src={logoFull}
          alt="PulpoPick: grabación de rutas"
          width={230}
          height={268}
          className="mx-auto w-[230px] h-auto drop-shadow-[0_14px_30px_rgba(0,0,0,0.6)]"
        />

        <section className="mt-auto w-full rounded-lg p-xl flex flex-col gap-lg bg-surface-container-low/95 border border-white/8 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.7)]">
          <div className="flex flex-col gap-xs">
            <h1 ref={heading} tabIndex={-1} className="text-headline-md">Iniciar sesión</h1>
            <p className="text-body-md text-on-surface-variant">Entra con la cuenta que te ha dado el administrador.</p>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-lg" noValidate>
            <div className="flex flex-col gap-xs">
              <label htmlFor="email" className="text-label-lg">Correo electrónico</label>
              <div className="relative flex items-center">
                <Icon name="mail" className="text-[20px] text-on-surface-variant absolute left-md pointer-events-none" />
                <input
                  ref={emailInput}
                  id="email"
                  aria-invalid={missing.email}
                  aria-describedby={missing.email ? 'email-error' : undefined}
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="conductor@correo.es"
                  className={`field pl-12 ${missing.email ? 'border-error' : ''}`}
                />
              </div>
              {missing.email && <p id="email-error" className="text-label-sm text-error">Escribe tu correo.</p>}
            </div>

            <div className="flex flex-col gap-xs">
              <label htmlFor="password" className="text-label-lg">Contraseña</label>
              <div className="relative flex items-center">
                <Icon name="key" className="text-[20px] text-on-surface-variant absolute left-md pointer-events-none" />
                <input
                  ref={passwordInput}
                  id="password"
                  aria-invalid={missing.password}
                  aria-describedby={missing.password ? 'password-error' : undefined}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className={`field pl-12 pr-14 ${missing.password ? 'border-error' : ''}`}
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
              {missing.password && <p id="password-error" className="text-label-sm text-error">Escribe tu contraseña.</p>}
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

            <button type="submit" disabled={submitting || !isFirebaseConfigured} className="btn-primary mt-xs">
              <Icon name="login" className="text-[20px]" />
              {submitting ? 'Entrando…' : 'Entrar'}
            </button>
          </form>
        </section>

        <footer className="flex flex-col items-center gap-xs">
          <p className="flex items-center justify-center gap-xs text-label-sm text-on-surface-variant">
            <Icon name="lock" className="text-[14px]" />
            Acceso privado. Sin registro abierto.
          </p>
          <AppVersion />
        </footer>
      </main>
    </div>
  )
}
