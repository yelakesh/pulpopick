// Fixed voice prompts. To use a recorded voice, add src/assets/voz/<id>.mp3 (see the README there);
// any prompt without a file is read by the phone's own voice.
export const FRASES = {
  'voz-activada': 'Voz activada',
  inicio: 'Ruta iniciada',
  'giro-derecha-100': 'En cien metros, gira a la derecha',
  'giro-izquierda-100': 'En cien metros, gira a la izquierda',
  'cambio-sentido-100': 'En cien metros, cambia de sentido',
  'giro-derecha': 'Gira a la derecha',
  'giro-izquierda': 'Gira a la izquierda',
  'cambio-sentido': 'Cambia de sentido',
  'parada-100': 'Parada a cien metros',
  'parada-cerca': 'Parada muy cerca',
  'ultima-parada': 'Es la última parada',
  llegada: 'Has llegado a la parada',
  'parada-hecha': 'Parada hecha',
  'parada-sin-marcar': 'Has pasado una parada sin marcar',
  'fuera-ruta': 'Te has salido de la ruta',
  'vuelta-ruta': 'Has vuelto a la ruta',
  'ruta-completada': 'Ruta completada. Buen trabajo',
} as const

export type FraseId = keyof typeof FRASES
