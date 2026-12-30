import { FirebaseError } from 'firebase/app'

// Maps Firestore errors to clear Spanish messages (never fail silently).
export function firestoreErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'permission-denied':
        return 'Tu cuenta no tiene permiso para ver las rutas. Pide al administrador que te autorice.'
      case 'unavailable':
        return 'Sin conexión con el servidor. Comprueba tu red e inténtalo de nuevo.'
      case 'unauthenticated':
        return 'La sesión ha caducado. Vuelve a iniciar sesión.'
    }
  }
  return 'Ha ocurrido un error con la base de datos. Inténtalo de nuevo.'
}

export function saveErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError && error.code === 'permission-denied') {
    return 'Esta cuenta no tiene permiso para guardar. Con la cuenta de invitado solo se puede mirar.'
  }
  return 'No se ha podido guardar la ruta. Tus paradas siguen aquí: revisa la conexión y vuelve a pulsar Guardar.'
}
