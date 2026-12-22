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

- `npm run build` genera `dist/` (se sube a la raíz del sitio).
- `npm run lint` comprueba el código.

## Despliegue automático con GitHub Actions

El workflow `.github/workflows/deploy.yml` compila la app y la sube por FTP a la raíz del sitio en cada `push` a `main` (también se puede lanzar a mano desde la pestaña Actions).

Configura en GitHub > Settings > Secrets and variables > Actions > *New repository secret*:

| Secret | Valor |
|---|---|
| `FTP_SERVER` | servidor FTP de hPanel > Archivos > Cuentas FTP |
| `FTP_USERNAME` | usuario FTP |
| `FTP_PASSWORD` | contraseña FTP |
| `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` | los mismos valores de `.env.local`, sin comillas |

Si la subida falla por la ruta, revisa `server-dir` en el workflow. El valor correcto es `./` cuando el usuario FTP ya entra en la raíz del sitio, como en el caso de este proyecto. No uses `./public_html/`, porque crearía una carpeta `public_html` dentro de la raíz.

## Despliegue manual en Hostinger

1. Con `.env.local` rellenado, ejecuta `npm run build`. Las variables `VITE_FIREBASE_*` se incrustan en el build.
2. Sube **el contenido** de `dist/` (no la carpeta) a la raíz del sitio con el Administrador de archivos o FTP.
3. En Firebase > Authentication > Configuración > Dominios autorizados, añade el dominio donde se aloja la app (si no, el login falla).
4. Abre `https://TU-DOMINIO/` y comprueba: HTTPS, login, lectura y escritura de rutas.
5. Al subir una versión nueva, la app se actualiza sola la siguiente vez que se abre con conexión.

### Instalar en el móvil
- **Android (Chrome):** menú ⋮ > Instalar aplicación / Añadir a pantalla de inicio.
- **iPhone (Safari):** Compartir > Añadir a pantalla de inicio.

### Notas
- La interfaz carga sin conexión (service worker). Las rutas ya vistas en el móvil también, y lo que se guarda sin red se sube al recuperarla con la app abierta. El fondo del mapa necesita red.
- Las URLs llevan `#/` (por ejemplo `/#/ruta/nueva`): así no hace falta configurar redirecciones en el hosting.
- El GPS del navegador solo funciona por HTTPS.
