import type { GpsStatus } from './useGeolocation'

// Clear message per GPS problem; null when everything is fine.
export function gpsProblemMessage(status: GpsStatus): string | null {
  switch (status) {
    case 'denied':
      return 'Has denegado el permiso de ubicación. Actívalo en los ajustes del navegador para usar el GPS.'
    case 'unavailable':
      return 'No se puede obtener la posición GPS. Comprueba que la ubicación está activada y que tienes cobertura.'
    case 'unsupported':
      return 'Este dispositivo no tiene GPS disponible en el navegador.'
    default:
      return null
  }
}
