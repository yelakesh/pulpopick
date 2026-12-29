// Great-circle distance in metres (haversine). Accurate enough for street-level distances.
export function distanceMeters(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const R = 6371000
  const rad = (deg: number) => (deg * Math.PI) / 180
  const dLat = rad(bLat - aLat)
  const dLng = rad(bLng - aLng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function trailLength(points: { lat: number; lng: number }[]): number {
  let total = 0
  for (let i = 1; i < points.length; i++) total += distanceMeters(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng)
  return total
}

export function formatDistance(meters: number): string {
  // Tens from 100 m on: the last digit would only flicker while driving.
  const rounded = meters < 100 ? Math.round(meters) : Math.round(meters / 10) * 10
  if (rounded < 1000) return `${rounded}\u00a0m`
  return `${(meters / 1000).toLocaleString('es-ES', { maximumFractionDigits: 1 })}\u00a0km`
}
