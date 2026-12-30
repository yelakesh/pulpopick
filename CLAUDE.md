# CLAUDE.md - PulpoPick, app de rutas de recogida


## 0. Rol

Desarrollador web con 12 años de experiencia experto en ciberseguridad.

## 1. Contexto y objetivo

Aplicación web instalable (PWA) para que un conductor de camión de recogida de residuos cree, guarde y recorra rutas. Cada ruta es una lista ordenada de paradas (puntos donde hay que recoger un cubo). El conductor marca paradas con el GPS mientras conduce, guarda la ruta con un nombre (por ejemplo "Ruta 5") y otro día la carga para seguir las paradas en el mapa.

- Uso: 1 o 2 personas como máximo. No es una app pública.
- Sin fines comerciales en esta fase. Es un favor, aunque puede venderse más adelante (ver sección 10).
- Idioma de la interfaz: español de España. Código, comentarios y nombres de variables en inglés.
- Sin dominio propio. Se aloja en un hosting compartido con HTTPS.

## 2. Alcance

### Dentro del MVP
- Login con email y contraseña (Firebase Auth). Solo cuentas creadas manualmente por el administrador.
- Botón "Probar como invitado" en el login, para enseñar la app: entra con la cuenta de prueba de `VITE_DEMO_EMAIL` y `VITE_DEMO_PASSWORD`, que no es administradora y lleva `soloLectura: true` en `usuariosPermitidos` (no puede escribir nada). Sin esas variables no aparece.
- Lista de rutas guardadas, con nombre y número de paradas.
- Crear ruta nueva: nombre, marcar paradas con el GPS actual (botón "Marcar parada") o manteniendo el dedo en el mapa. Un toque suelto no añade nada.
- Numeración automática de paradas. Durante la grabación, en el orden en que se marcan; en una ruta con rastro, la parada nueva entra donde el rastro pasa por ella (al final si queda lejos). Se pueden mover una posición antes o después.
- Ajustar la posición de una parada arrastrando su marcador o tocando el mapa.
- Borrar una parada.
- Guardar, editar y borrar rutas.
- Modo ruta: cargar una ruta, mostrar la posición en vivo, resaltar la siguiente parada y mostrar la distancia hasta ella.
- Marcar una parada como hecha. Al completar todas, mostrar "Ruta completada".
- Mantener la pantalla encendida durante el modo ruta (Wake Lock API).
- Instalable en pantalla de inicio (Android y iPhone).
- Modo ruta guiado: sigue el rastro guardado, con avisos de voz de giros y paradas, y detecta la llegada a cada parada.
- Botón "Abrir en Maps" hacia la siguiente parada.
- Grabación del rastro GPS en el editor, o en modo ruta solo si la ruta aún no tiene rastro. No se guardan puntos con el camión parado. Se guarda un punto solo si está a 10 m o más del anterior (o a la mitad del radio de precisión, si es mayor) y con precisión menor de 30 m.
- Al grabar en el editor hay un solo botón, "Terminar y guardar", con confirmación. No hay pausa: la grabación sigue hasta que la ruta se guarda.
- Avisar de un fallo o idea desde cualquier pantalla (menos el login), en un panel que no corta la guía ni la grabación.
- Dibujar el rastro grabado como línea continua, diferenciada de las marcas de parada.
- Nota por parada (máximo 200 caracteres): se ve en modo ruta y la voz la lee al llegar.
- Incidencias durante la ruta (tipo, nota y si la parada queda sin recoger), con su historial en `/incidencias`. El botón de la pantalla principal muestra en rojo cuántas hay sin leer; se marcan como leídas una a una, varias o todas, y cada persona tiene su propia marca.
- Menú de usuario en la pantalla principal: Rutas guardadas, Historial, Copia de seguridad, Novedades y Cerrar sesión. Incidencias queda fuera, con su aviso.
- Historial en `/historial`: cada ruta completada se apunta sola; "Terminar jornada" apunta como incompleta una que queda a medias. Cada uno borra solo las suyas.
- La pantalla principal (`/`) es el calendario, en vista de semana o de mes. La lista de rutas está en `/rutas`. Debajo del calendario va el resumen de las últimas rutas hechas (tiempo entre la primera y la última parada, paradas y veces en la semana).
- Ver ruta en `/ruta/:id/ver`: mapa y lista de paradas sin poder cambiar nada; editar es un botón aparte.
- Calendario: cada conductor apunta qué rutas suyas va a hacer cada día. El estado (pendiente, completada, incompleta o no hecha) sale del historial, no se marca a mano. Cada ruta hecha tiene su PDF del día. Una ruta sin planificar se apunta sola al marcar su primera parada. Sin repetición semanal.
- Exportar las incidencias elegidas a un PDF, para compartirlo o descargarlo, con la plantilla de `design/imagenes`.
- Uso sin cobertura: las rutas se abren desde la copia del móvil y lo guardado se sube después.
- Copia de seguridad manual de las rutas en un archivo, y recuperación desde él, en `/copia`.

### Fuera del MVP (no implementar sin pedirlo)
- Registro abierto de usuarios.
- Notificaciones push.
- Mapas offline.
- Reordenar paradas con arrastre.
- Panel de administración, estadísticas u otras exportaciones (la copia de seguridad y el parte de incidencias en PDF no cuentan).
- Cálculo de la ruta por calles con un servicio externo (OSRM, OpenRouteService u otro). Se valorará después, como decisión abierta.

## 3. Stack (decisiones tomadas)

| Parte | Tecnología | Motivo |
|---|---|---|
| Framework | React + TypeScript + Vite | Build estático sencillo y buen soporte PWA |
| PWA | `vite-plugin-pwa` | Genera manifest y service worker |
| Mapa | Leaflet + react-leaflet + tiles de OpenStreetMap | Gratis, sin API key |
| Auth | Firebase Authentication (email/contraseña) | Gratis con este volumen |
| Base de datos | Cloud Firestore | Gratis con este volumen, sin pausa por inactividad |
| Estilos | Tailwind  | Sencillez |
| Hosting | Hostinger, raíz del sitio (`public_html`) por HTTPS | Ya contratado |

- Diseño de interfaz utilizando skill frontend-design basándote en el estilo que tienes en la carpeta "design"
- Diseño mobile-first, con referencia de 375 px de ancho.
- Botones de al menos 48 px para usarlos con una mano y con el móvil en un soporte.
- Alto contraste y textos grandes, porque se usará con luz de calle.
- Mapa a pantalla completa en modo ruta, y paneles inferiores para acciones.

## 4. Modelo de datos (Firestore)

Colección `rutas`. Un documento por ruta, con las paradas dentro como array:

```
rutas/{rutaId}
  nombre: string            // "Ruta 5"
  propietarioUid: string    // uid del creador
  creadaEn: timestamp
  actualizadaEn: timestamp
  paradas: [
    {
      id: string            // identificador local, p. ej. crypto.randomUUID()
      orden: number         // 1, 2, 3...
      lat: number
      lng: number
      hecha: boolean        // solo tiene sentido en modo ruta
      nombre?: string
      nota?: string         // instrucciones, máximo 200 caracteres
    }
  ]
    rastro: [
    {
      lat: number
      lng: number
    }
  ]
```
El rastro se guarda en el mismo documento, así que tiene que caber en el límite de 1 MiB por documento de Firestore. Con cerca de 60 bytes por punto, el límite de seguridad es de 10.000 puntos por ruta (ver sección 6).

Motivo: una ruta es siempre un único documento que se lee y escribe completo. Con 2 usuarios y decenas de paradas por ruta no hay problema de tamaño (límite de 1 MiB por documento). No crear subcolecciones sin motivo.

Colección `incidencias`. Un documento por incidencia, aparte de la ruta para que el historial no dependa de ella:

```
incidencias/{incidenciaId}
  rutaId, rutaNombre, paradaId, paradaOrden, paradaNombre?   // copiados de la ruta
  tipo: 'cubo-no-esta' | 'calle-cortada' | 'obstaculo' | 'cubo-roto' | 'otra'
  nota?: string             // máximo 200 caracteres
  sinRecoger: boolean
  autorUid: string
  ocurridaEn: timestamp     // reloj del móvil: sin cobertura se sube más tarde
  creadaEn: timestamp       // servidor
  leidaPor?: string[]       // uids de quienes la han marcado como leída
```

Colección `jornadas`. Un documento por ruta hecha un día. No se modifica nunca:

```
jornadas/{jornadaId}
  rutaId, rutaNombre        // copiados: el historial no depende de que la ruta exista
  autorUid: string
  iniciadaEn, terminadaEn   // reloj del móvil: primera y última parada marcada
  creadaEn: timestamp       // servidor
  total: number             // paradas de la ruta ese día
  sinRecoger: [{ orden, nombre? }]
  pendientes: [{ orden, nombre? }]   // vacía si se completó
```

Colección `planificadas`. Una ruta que un conductor piensa hacer un día. Se crea o se borra, no se modifica:

```
planificadas/{autorUid}_{fecha}_{rutaId}   // id fijo: no se puede apuntar dos veces
  rutaId, rutaNombre        // copiados: el calendario no depende de que la ruta exista
  autorUid: string
  fecha: string             // "2026-12-28", sin hora ni zona horaria
  creadaEn: timestamp       // servidor
```

Colección `usuariosPermitidos` (opcional, para la regla de seguridad): documentos cuyo id es el uid autorizado.

## 5. Seguridad

- Nunca escribir credenciales de Firebase ni contraseñas en el código. La configuración va en variables `VITE_FIREBASE_*` en `.env.local`, que está en `.gitignore`.
- Reglas de Firestore obligatorias desde el primer despliegue. No usar el modo de prueba (abierto).

Regla de referencia (ajustar al uid real):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function autorizado() {
      return request.auth != null
        && exists(/databases/$(database)/documents/usuariosPermitidos/$(request.auth.uid));
    }
    match /rutas/{rutaId} {
      allow read, write: if autorizado();
    }
    match /usuariosPermitidos/{uid} {
      allow get: if request.auth != null && request.auth.uid == uid;
      allow list: if false;
      allow write: if false;
    }
  }
}
```

- Las rutas son privadas: cada usuario ve, edita y borra solo las suyas. El administrador (`admin: true` en `usuariosPermitidos/{uid}`, puesto a mano en la consola) además ve y edita las de los demás, pero no puede borrarlas.
- Incidencias: cada autor ve, corrige y borra las suyas; el administrador ve todas, pero no las edita ni las borra. Ambos pueden marcarlas como leídas, y solo por sí mismos.
- Historial: cada autor ve y borra sus jornadas; el administrador ve todas, pero no las borra. Nadie las modifica.
- Calendario: cada autor añade y quita las suyas; el administrador las ve, pero no las cambia.
- El parte en PDF se crea en el móvil (`jspdf`), sin enviar datos a ningún servicio. Lleva nombres, rutas y paradas, pero no emails, uids ni posición.
- Al cerrar sesión se borran del móvil la copia local de Firestore y todos los datos sin subir, avisando antes si los hay.
- El archivo de la copia de seguridad contiene ubicaciones, pero no emails ni uids. Al recuperarlo se valida entero y no se sobrescribe ninguna ruta.
- Los avisos de fallos van al formulario de Google (`src/avisos/form.ts`) con tipo, pantalla, texto y versión, sin cookies. Nunca el usuario, la ruta ni la posición. La CSP solo permite enviar a esa dirección.
- La regla vigente es la de `firestore.rules`; la de arriba es solo la referencia inicial.
- Las cuentas se crean a mano en la consola de Firebase. No hay pantalla de registro.
- No registrar datos personales fuera de email, coordenadas de paradas, el nombre de pila para el saludo (campo `nombre` en `usuariosPermitidos/{uid}`), las incidencias (quién, cuándo y en qué parada, sin posición GPS) las jornadas (quién, cuándo y qué ruta, sin posición GPS) y las rutas planificadas (quién, qué día y qué ruta).

## 6. Comportamiento y criterios de aceptación

- El GPS pide permiso la primera vez. Si se deniega, mostrar un mensaje claro y ofrecer marcar manteniendo el dedo en el mapa.
- Precisión: mostrar el radio de precisión del GPS. Si es mayor de 30 m, avisar antes de marcar.
- Modo ruta: la siguiente parada se resalta en un color distinto. Al marcarla como hecha, pasa a la siguiente automáticamente.
- Parada pasada de largo (más de 60 m de rastro por detrás, en 3 lecturas seguidas): se avisa y se sigue guiando a la siguiente, pero queda pendiente. Nunca se da por hecha sola y la ruta no se completa sin resolverla. Necesita rastro.
- Progreso a medias de hace más de 12 horas: al abrir la ruta se pregunta si empezar de cero o seguir. Empezar de cero borra también el rastro sin guardar.
- Cambios sin guardar en el editor: borrador en el móvil por cada ruta, y aviso al salir también con el botón atrás.
- Llegada: se avisa a 25 m o menos (con precisión menor de 30 m) y la parada se da por hecha al alejarse más de 40 m. Se puede deshacer y sigue existiendo el botón manual.
- Fuera de ruta: aviso a más de 40 m del rastro en 3 lecturas seguidas. No se recalcula la ruta: para eso está el botón de Maps.
- Voz: cada frase usa `src/assets/voz/<id>.mp3` si existe y, si no, la voz del móvil. Los nombres de las paradas los lee siempre la voz del móvil.
- Sin conexión: la app carga su interfaz (service worker) y las rutas ya vistas en ese móvil (caché de Firestore); el fondo del mapa necesita red. Lo guardado queda marcado como pendiente y se sube con la app abierta y cobertura. Si el servidor lo rechaza después, se avisa en la lista y se puede reintentar (`src/firebase/pendingWrites.ts`).
- Historial: la jornada se apunta al completar la ruta, una sola vez aunque se recargue. Deshacer la borra y al completar de nuevo se vuelve a apuntar. Una ruta a medias que se reinicia sin "Terminar jornada" no queda apuntada. No entra en la copia de seguridad.
- Calendario: una ruta hecha sin apuntarla se apunta sola ese día (`src/calendario/useAutoPlan.ts`); también sale por su jornada. Borrar su jornada del historial le quita la marca de completada. El día es el del reloj del móvil. No entra en la copia de seguridad.
- Incidencias: entrar en la pantalla o exportarlas no las marca como leídas; solo el botón.
- Avisos de fallos: sin cobertura quedan en el móvil y se envían al volver la conexión o abrir la app. Google no deja leer su respuesta, así que la app solo sabe que el aviso salió. No recrear las preguntas del formulario: cambiarían sus identificadores y los avisos dejarían de llegar sin error.
- Errores de red o de Firestore: mensaje visible, nunca fallo silencioso. No perder las paradas ya marcadas en memoria si falla un guardado.
- Rastro GPS: el rastro guardado es la guía y el modo ruta no lo sustituye; para cambiarlo se graba de nuevo en el editor. Si la ruta no tiene rastro, se graba desde que se inicia hasta que se guarda o se cierra. Si la ruta supera 10.000 puntos, la grabación se detiene y se avisa al usuario. Las paradas se guardan igualmente.
- El rastro se muestra como línea continua y no sustituye a las marcas de parada.

## 7. Estructura de carpetas

```
src/
  auth/          login, contexto de sesión
  firebase/      inicialización y acceso a Firestore
  rutas/         listado, creación, edición y borrado de rutas
  mapa/          componentes Leaflet, marcadores, posición en vivo
  incidencias/   registro durante la ruta e historial
  historial/     jornadas: rutas hechas cada día
  calendario/    pantalla principal: rutas por día y PDF del día
  avisos/        avisar de un fallo o idea desde la app
  novedades/     pantalla con el contenido de CHANGELOG.md
  copia/         copia de seguridad y recuperación
  modo-ruta/     guiado, llegada automática, voz y Wake Lock
  components/    componentes genéricos
  types/         tipos compartidos (Ruta, Parada, Incidencia)
public/          iconos PWA y favicon
```

Los tipos `Ruta` y `Parada` van en `src/types/` y se usan en todo el proyecto. No duplicarlos.

## 8. Convenciones de trabajo

- TypeScript estricto. No usar `any` salvo que esté justificado con un comentario.
- Un commit por funcionalidad pequeña, con mensaje en español o inglés, siempre en el mismo idioma.
- Antes de dar algo por terminado: `npm test`, `npm run build` sin errores y `npm run lint` limpio. La lógica de la guía (`src/modo-ruta/`) tiene pruebas: al cambiarla, añadir su caso.
- Probar siempre el flujo completo en un móvil real (o en el modo móvil de las herramientas de desarrollo) con GPS simulado y, al menos una vez, en la calle.
- Explicar el porqué de las decisiones de código no obvias en un comentario breve.
- Versiones: los cambios mínimos suben el tercer número (1.5.1) y las funciones nuevas, el segundo (1.6.0). La app muestra los tres.
- Al subir de versión (`package.json`), añadir sus mejoras arriba en `CHANGELOG.md`, en lenguaje para el usuario: la pantalla `/novedades` muestra ese archivo.
- No añadir dependencias sin justificarlo en el mensaje del commit.

## 9. Despliegue

1. Es automático: cada `push` a `main` lanza `.github/workflows/deploy.yml`, que pasa las pruebas, compila y sube `dist/` por FTPS a la raíz del sitio en Hostinger. Los datos de FTP y las variables `VITE_FIREBASE_*` están en los secretos de GitHub.
2. La app se sirve desde la raíz (`base: '/'` en `vite.config.ts`). Las cabeceras de seguridad y la caché van en `public/.htaccess`.
3. Las reglas de Firestore no se despliegan solas: tras cambiar `firestore.rules`, copiarlas y publicarlas en la consola de Firebase.
4. Comprobar HTTPS, login, lectura y escritura en Firestore, instalación en Android (Chrome) y en iPhone (Safari, Compartir > Añadir a pantalla de inicio).

## 10. Decisiones abiertas

Preguntar al usuario antes de implementar cualquiera de estas:

- Si la app se vende más adelante: licencia, propiedad del código y mantenimiento se decidirán fuera de este repositorio.
- ¿Hace falta calcular la ruta por calles entre paradas con un servicio externo? (Por defecto: no. Solo se dibuja el rastro grabado.)

## 11. Cómo empezar

1. Crear el proyecto con `npm create vite@latest rutas-camion -- --template react-ts`.
2. Añadir `vite-plugin-pwa`, `leaflet`, `react-leaflet`, `firebase`.
3. Crear el proyecto de Firebase, activar Authentication (email/contraseña) y Firestore, y aplicar las reglas de la sección 5.
4. Implementar en este orden: login, lista de rutas, mapa con posición actual, marcar paradas, guardar y cargar ruta, modo ruta, PWA y despliegue.
5. Parar tras cada bloque para validarlo con el usuario antes de seguir.

## 12. Posibles mejoras futuras

Ideas anotadas, no aprobadas: no implementar sin que el usuario las pida. Antes, probar el modo ruta guiado en la calle y ver en qué se queda corto.

- Aviso al llegar a una parada, dentro de PulpoPick: "¿Ir a la siguiente con Maps?". Límites: Maps se abre como otra aplicación, la app web no puede mostrar nada encima de Maps y en segundo plano no sigue el GPS con fiabilidad, así que el conductor tendría que volver a mano en cada parada.
- Enviar varias paradas a Google Maps de una vez, para que pase solo de una a la siguiente. Límites: pocas paradas por tanda (9 como máximo, a veces 3), ruta calculada para coche y no para camión, y al volver habría que marcar a mano las paradas hechas.
- Probar la pantalla partida de Android, con PulpoPick y Maps a la vez (sin programar nada). Por comprobar: que las dos voces no se pisen y que el mapa se vea bien.
- Girar el mapa según el sentido de la marcha. Leaflet no lo trae: haría falta otra dependencia.
- Recuperar la contraseña desde el login ("¿Has olvidado la contraseña?"), con el correo de Firebase.
- Reducir la fuente de iconos (unos 760 KB) a los iconos que se usan, para que la primera carga sea más rápida.
- **Pendiente de seguridad (27/12/2026):** la subida por FTPS no comprueba el certificado del servidor, así que alguien en medio podría capturar la contraseña de FTP. Para arreglarlo: cambiar el secreto `FTP_SERVER` de la IP al nombre del servidor terminado en `.hstgr.io` (está en hPanel) y añadir `security: strict` en `deploy.yml`. Con la IP la publicación falla (`ERR_TLS_CERT_ALTNAME_INVALID`).
