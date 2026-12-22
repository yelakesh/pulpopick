# Historial de versiones de PulpoPick

La versión más reciente va arriba. El número que muestra la app sale de `package.json`, y la pantalla de novedades, de este archivo: solo entiende líneas `##`, `###` y `-`, con negritas.

## 1.3 (22 de diciembre de 2026)

### Nuevo
- **Avisar de un fallo o idea:** un botón al final de la lista de rutas abre un formulario corto, con la versión ya puesta.

## 1.2 (22 de diciembre de 2026)

### Nuevo
- **Novedades:** al tocar el número de versión, al final de la lista de rutas, se ve qué ha cambiado en cada una.

## 1.1 (22 de diciembre de 2026)

### Nuevo
- **Notas por parada:** instrucciones como "2 cubos, portón verde", que se ven en ruta y la voz lee al llegar.
- **Incidencias:** durante la ruta se apunta qué ha pasado en una parada y si queda sin recoger. Hay un historial por días; cada conductor ve las suyas y el administrador, todas.
- **Uso sin cobertura:** las rutas ya vistas en el móvil se abren sin red. Lo que se guarda queda pendiente y se sube solo con la app abierta y cobertura. Si algo no se puede subir, la app avisa y deja reintentarlo.
- **Copia de seguridad:** descarga de las rutas en un archivo y recuperación desde él, sin sobrescribir ninguna ruta. El administrador recibe un recordatorio si pasan 30 días sin copia.

### Cambios
- Al cerrar sesión se avisa si hay cambios sin subir, y se borran las rutas guardadas en el móvil.
- El progreso distingue las paradas hechas de las que quedan sin recoger.

### Seguridad
- Nadie puede modificar ni borrar las incidencias de otro, tampoco el administrador.

## 1.0 (22 de diciembre de 2026)

Primera versión numerada. Reúne todo lo hecho desde el 18 de diciembre.

### Rutas
- Crear, editar y borrar rutas, marcando las paradas con el GPS o tocando el mapa.
- Nombre opcional en cada parada, aviso al añadirla y opción de deshacer.
- Grabación del recorrido mientras se conduce, con un punto cada 10 metros.
- Recuperación de una ruta nueva a medias si se cierra la app.

### Modo ruta
- Guía por el recorrido grabado, con avisos de voz de giros y paradas.
- Detección automática de la llegada a cada parada y aviso al salirse de la ruta.
- Botón para abrir la siguiente parada en Google Maps.
- La pantalla se mantiene encendida durante la ruta.

### Usuarios y seguridad
- Acceso con correo y contraseña, solo para cuentas creadas por el administrador.
- Rutas privadas de cada conductor. El administrador ve y edita todas, pero no borra las ajenas.
- Conexión siempre cifrada, cabeceras de seguridad y validación de los datos guardados.

### Aspecto
- Nombre PulpoPick, logo nuevo y saludo con el nombre del usuario.
- Diseño para usar con una mano, con botones grandes y alto contraste.
- Instalable en Android y iPhone.
