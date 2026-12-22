import { useEffect, useRef, useState } from 'react'
import logoMin from '../assets/logo-min.webp'
import splashVideo from '../assets/splash.mp4'
import { AppVersion } from './AppVersion'

type Phase = 'video' | 'logo' | 'leaving' | 'done'

const SEEN_KEY = 'splash-seen'
// Timeline (ms): planet video, then the logo, then a quick fade out. About 3.3 s in total.
const VIDEO_MS = 2000
const LOGO_MS = 1300
const LEAVE_MS = 500
// If the video has not started by then (slow network, autoplay blocked), go straight to the logo.
const VIDEO_START_TIMEOUT_MS = 900

function shouldShow(): boolean {
  try {
    if (sessionStorage.getItem(SEEN_KEY)) return false
  } catch {
    // Storage blocked: show it anyway.
  }
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Short launch screen, once per app launch: a paper planet rolls over the recycling symbol,
// then the logo appears. Tapping skips it.
export function SplashScreen() {
  const [phase, setPhase] = useState<Phase>(() => (shouldShow() ? 'video' : 'done'))
  const videoStarted = useRef(false)

  useEffect(() => {
    if (phase === 'done') return
    const delay = phase === 'video' ? VIDEO_MS : phase === 'logo' ? LOGO_MS : LEAVE_MS
    const next: Phase = phase === 'video' ? 'logo' : phase === 'logo' ? 'leaving' : 'done'
    const timer = setTimeout(() => {
      if (next === 'done') {
        try {
          sessionStorage.setItem(SEEN_KEY, '1')
        } catch {
          // Not essential.
        }
      }
      setPhase(next)
    }, delay)
    return () => clearTimeout(timer)
  }, [phase])

  useEffect(() => {
    if (phase !== 'video') return
    const failsafe = setTimeout(() => {
      if (!videoStarted.current) setPhase('logo')
    }, VIDEO_START_TIMEOUT_MS)
    return () => clearTimeout(failsafe)
  }, [phase])

  if (phase === 'done') return null

  const showLogo = phase === 'logo' || phase === 'leaving'
  return (
    <div
      aria-hidden="true"
      onClick={() => setPhase('leaving')}
      className={`fixed inset-0 z-[5000] bg-surface flex items-center justify-center transition-opacity duration-500 ease-out ${
        phase === 'leaving' ? 'opacity-0' : 'opacity-100'
      }`}
    >
      <div className="relative w-[min(100vw,430px)] aspect-square">
        <video
          src={splashVideo}
          autoPlay
          muted
          playsInline
          preload="auto"
          onPlaying={() => {
            videoStarted.current = true
          }}
          onLoadedMetadata={(e) => {
            e.currentTarget.playbackRate = 1.2
          }}
          onError={() => setPhase('logo')}
          // Feathered edges: the video background is the page colour, this hides any tiny mismatch.
          className={`absolute inset-0 w-full h-full object-cover [mask-image:radial-gradient(circle,black_58%,transparent_74%)] transition-opacity duration-500 ${
            showLogo ? 'opacity-0' : 'opacity-100'
          }`}
        />
        <img
          src={logoMin}
          alt=""
          width={220}
          height={220}
          className={`absolute left-1/2 top-1/2 w-[220px] h-auto -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_14px_30px_rgba(0,0,0,0.6)] transition-all duration-700 ease-out ${
            showLogo ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
          }`}
        />
      </div>
      <AppVersion className="absolute inset-x-0 bottom-[max(24px,env(safe-area-inset-bottom))]" />
    </div>
  )
}
