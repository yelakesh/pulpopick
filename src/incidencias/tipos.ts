import type { TipoIncidencia } from '../types'

// The same ids are listed in firestore.rules.
export const TIPOS: Record<TipoIncidencia, { label: string; icon: string }> = {
  'cubo-no-esta': { label: 'El cubo no está', icon: 'search_off' },
  'calle-cortada': { label: 'Calle cortada', icon: 'block' },
  obstaculo: { label: 'Coche u obstáculo delante', icon: 'directions_car' },
  'cubo-roto': { label: 'Cubo roto', icon: 'broken_image' },
  otra: { label: 'Otra cosa', icon: 'more_horiz' },
}

export const MAX_INCIDENT_NOTE_LENGTH = 200
