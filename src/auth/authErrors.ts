import { FirebaseError } from 'firebase/app'

// Maps Firebase Auth error codes to clear Spanish messages.
export function authErrorMessage(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/invalid-credential':
      case 'auth/wrong-password':
      case 'auth/user-not-found':
      case 'auth/invalid-email':
        return 'Correo o contraseña incorrectos.'
      case 'auth/too-many-requests':
        return 'Demasiados intentos. Espera unos minutos y vuelve a probar.'
      case 'auth/network-request-failed':
        return 'Sin conexión. Comprueba tu red e inténtalo de nuevo.'
      case 'auth/user-disabled':
        return 'Esta cuenta está desactivada. Contacta con el administrador.'
    }
  }
  return 'No se ha podido iniciar sesión. Inténtalo de nuevo.'
}
