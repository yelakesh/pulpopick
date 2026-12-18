# PulpoPick · rutas de recogida

PWA para crear, guardar y recorrer rutas de recogida. Instrucciones completas en `CLAUDE.md`.

## Puesta en marcha

1. `npm install`
2. Crea el proyecto en la consola de Firebase y activa **Authentication** (correo/contraseña) y **Firestore**.
3. En Authentication > Usuarios, crea las cuentas a mano (no hay registro en la app).
4. En Firestore, crea la colección `usuariosPermitidos` con un documento por cuenta cuyo **id es el uid** del usuario.
5. Publica las reglas de `firestore.rules` (Firestore > Reglas). No uses el modo de prueba.
6. Copia `.env.example` a `.env.local` y pega la configuración web de Firebase.
7. `npm run dev`

## Comandos

- `npm run build` genera `dist/` (se sube a `public_html/rutas/`).
- `npm run lint` comprueba el código.
