// Unsaved routes, trails, progress and reports hold the places the truck visits, so they must not stay on the
// phone for whoever uses it after logging out.
const PREFIXES = ['borrador:', 'rastro:', 'progreso:', 'progreso-fecha:', 'saltadas:', 'horas:', 'jornada:', 'pendiente:', 'aviso:']

export function clearDeviceData() {
  try {
    for (const key of Object.keys(localStorage)) {
      if (PREFIXES.some((prefix) => key.startsWith(prefix))) localStorage.removeItem(key)
    }
  } catch {
    // Storage blocked: nothing was kept.
  }
}
