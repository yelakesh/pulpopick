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
