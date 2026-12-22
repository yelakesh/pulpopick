import L from 'leaflet'

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

interface Pin {
  orden: number
  nombre?: string
  size: number
  className?: string
  /** Visible text, the stop number by default. */
  text?: string
  /** Spoken after the stop name, e.g. "siguiente". */
  state?: string
}

// Numbered pin. A bare number means nothing to a screen reader, so the full name goes in hidden text.
// This is raw HTML and both the name and the number come from the database: everything is escaped.
export function pinIcon({ orden, nombre, size, className = '', text = String(orden), state }: Pin): L.DivIcon {
  const label = [`Parada ${orden}`, nombre?.trim(), state].filter(Boolean).join(', ')
  return L.divIcon({
    className: '',
    html: `<div class="stop-pin ${className}"><span aria-hidden="true">${escapeHtml(text)}</span><span class="sr-only">${escapeHtml(label)}</span></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  })
}
