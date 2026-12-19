import logoMark from '../assets/logo-mark.webp'

// Emblem of the logo (truck + route) as a small brand mark.
export function BrandMark() {
  return (
    <img
      src={logoMark}
      alt="PulpoPick"
      width={40}
      height={40}
      className="w-10 h-10 rounded-md border border-outline-variant shrink-0 bg-white object-cover"
    />
  )
}
