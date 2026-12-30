# PulpoPick · rutas de recogida

Aplicación web instalable (PWA) para el conductor de un camión de recogida de residuos: graba una ruta con sus paradas, la guarda y otro día la sigue en el mapa, con guiado por voz.

**[Ver la demo](https://jaunty-papayawhip-cod-15.hostingersite.com/)**

| Correo | Contraseña |
|---|---|
| `demo@pulpopick.example` | `Demo-PulpoPick-2026` |

## Qué se puede hacer

- Crear rutas marcando paradas con el GPS o manteniendo el dedo en el mapa, y grabar el recorrido.
- Modo ruta: posición en vivo, siguiente parada y distancia, avisos de voz, detección de llegada y pantalla siempre encendida.
- Calendario de rutas por día, historial y parte en PDF.
- Incidencias por parada (cubo que no está, calle cortada…).
- Usar las rutas sin cobertura: lo guardado se sube al recuperarla.
- Copia de seguridad en un archivo y recuperación.

## Cómo probarla

1. Abre la demo, mejor en el móvil, y entra con la cuenta de arriba. No hay registro: las cuentas se crean a mano.
2. Abre la «Ruta de prueba» y pulsa para iniciarla.
3. Marca las paradas como hechas y mira el historial y el calendario.

La cuenta de prueba es compartida y solo ve sus propios datos. No escribas información personal.

## Tecnologías

React, TypeScript y Vite · `vite-plugin-pwa` · Leaflet y OpenStreetMap · Firebase Authentication y Cloud Firestore · Tailwind CSS · Vitest · GitHub Actions para probar, compilar y publicar en Hostinger.

## Seguridad

- Sin registro abierto: solo entran las cuentas autorizadas.
- Las [reglas de Firestore](firestore.rules) limitan cada usuario a sus datos y validan los campos que se escriben.
- La configuración de Firebase y las claves de publicación no están en el repositorio.

## Cómo se ha hecho

Desarrollada con [Claude Code](https://claude.com/claude-code). Las especificaciones están en [CLAUDE.md](CLAUDE.md) y los cambios de cada versión en [CHANGELOG.md](CHANGELOG.md).

## Puesta en marcha

1. `npm install`
2. Crea un proyecto de Firebase y activa **Authentication** (correo/contraseña) y **Firestore**.
3. Crea las cuentas a mano en Authentication > Usuarios.
4. En Firestore, crea la colección `usuariosPermitidos` con un documento por cuenta cuyo **id es su uid**.
5. Publica las reglas de `firestore.rules`. No uses el modo de prueba.
6. Copia `.env.example` a `.env.local` y pega la configuración web de Firebase.
7. `npm run dev`

Otros comandos: `npm test`, `npm run lint` y `npm run build` (genera `dist/`).

Para tener datos de ejemplo, recupera `demo/rutas-demo.json` desde la pantalla «Copia de seguridad» (`/#/copia`).

## Despliegue

Cada `push` a `main` lanza `.github/workflows/deploy.yml`, que pasa las pruebas, compila y sube `dist/` por FTPS. Necesita estos secretos del repositorio: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD` y las variables `VITE_FIREBASE_*` de `.env.example`. El dominio debe estar en los dominios autorizados de Firebase Authentication.
