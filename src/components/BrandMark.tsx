import logoMark from '../assets/logo-mark.webp'

// Minimal logo, transparent, for headers.
// Decorative, the app name is written next to it.
export function BrandMark({ className = 'h-11' }: { className?: string }) {
  return <img src={logoMark} alt="" className={`${className} w-auto drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]`} />
}
