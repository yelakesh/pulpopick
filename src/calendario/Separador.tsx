/** A stretch of road with something on it, between two summaries. Purely decorative. */
export function Separador({ variant }: { variant: number }) {
  const Figure = [Truck, Bin, Octopus][variant % 3]
  return (
    <div className="separador" aria-hidden="true">
      <span className="separador-figure">
        <Figure />
      </span>
    </div>
  )
}

function Truck() {
  return (
    <svg width="64" height="36" viewBox="0 0 64 36">
      <rect x="2" y="4" width="38" height="23" rx="5" fill="var(--color-primary)" />
      <path d="M11 10v11M19 10v11M27 10v11" stroke="var(--color-on-primary)" strokeWidth="3" strokeLinecap="round" />
      <path d="M43 11h10a4 4 0 0 1 3.4 2l4 7c.4.7.6 1.4.6 2.2V27H43Z" fill="var(--color-on-surface)" />
      <path d="M47 15h6l3 6h-9Z" fill="var(--color-surface-container-highest)" />
      {[13, 30, 51].map((x) => (
        <circle key={x} cx={x} cy="29" r="5" fill="var(--color-surface-lowest)" stroke="var(--color-on-surface-variant)" strokeWidth="2.500" />
      ))}
    </svg>
  )
}

function Bin() {
  return (
    <svg width="30" height="36" viewBox="0 0 30 36">
      <rect x="10" y="1" width="10" height="5" rx="2" fill="var(--color-on-surface-variant)" />
      <rect x="1" y="5" width="28" height="6" rx="3" fill="var(--color-secondary)" />
      <path d="M4 13h22l-2.500 17a3 3 0 0 1-3 2.600h-11a3 3 0 0 1-3-2.600Z" fill="var(--color-secondary)" />
      <path d="M10 18v9M15 18v9M20 18v9" stroke="var(--color-secondary-container)" strokeWidth="2.500" strokeLinecap="round" />
      <circle cx="8" cy="33.500" r="2.500" fill="var(--color-on-surface-variant)" />
      <circle cx="22" cy="33.500" r="2.500" fill="var(--color-on-surface-variant)" />
    </svg>
  )
}

function Octopus() {
  return (
    <svg width="44" height="36" viewBox="0 0 44 36">
      <path d="M10 22c-1 6-4 8-8 7M17 25c0 5-1 8-5 9M27 25c0 5 1 8 5 9M34 22c1 6 4 8 8 7" fill="none" stroke="var(--color-primary)" strokeWidth="4.500" strokeLinecap="round" />
      <ellipse cx="22" cy="15" rx="15" ry="14" fill="var(--color-primary)" />
      <circle cx="16.500" cy="17" r="3.200" fill="var(--color-on-primary)" />
      <circle cx="27.500" cy="17" r="3.200" fill="var(--color-on-primary)" />
      <circle cx="17.500" cy="16" r="1.100" fill="#fff" />
      <circle cx="28.500" cy="16" r="1.100" fill="#fff" />
      <path d="M19 22.500q3 2.500 6 0" fill="none" stroke="var(--color-on-primary)" strokeWidth="1.800" strokeLinecap="round" />
    </svg>
  )
}
