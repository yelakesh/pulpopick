import logoEmblem from '../assets/logo-emblem.webp'

// Logo emblem (truck on the route), transparent, for headers.
export function BrandMark({ className = 'h-11' }: { className?: string }) {
  return <img src={logoEmblem} alt="PulpoPick" className={`${className} w-auto drop-shadow-[0_4px_10px_rgba(0,0,0,0.5)]`} />
}
