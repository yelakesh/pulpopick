# Historial de versiones de PulpoPick

La versión más reciente va arriba. El número que muestra la app sale de `package.json`, y la pantalla de novedades, de este archivo: solo entiende líneas `##`, `###` y `-`, con negritas.

## 1.10.2 (30 de diciembre de 2026)

### Cambios
- **Invitado**: al completar una ruta ya no sale un error; se avisa de que no se guarda en el historial.

## 1.10.1 (30 de diciembre de 2026)

### Cambios
- **Invitado**: ahora solo puede mirar; nada de lo que haga se guarda.
- **Rutas con datos estropeados**: ya no impiden ver la lista; las paradas que no se entienden se omiten.
- **Si una pantalla falla**, sale un aviso en español con un botón para volver al inicio.

## 1.10.0 (30 de diciembre de 2026)

### Novedades
- **Probar como invitado**: un botón en la pantalla de entrada para ver la app sin escribir ninguna cuenta.

## 1.9.2 (29 de diciembre de 2026)

### Cambios
- **iPhone**: las cabeceras ya no quedan debajo de la hora ni de la muesca.
- **Recorrido grabado**: antes de descartarlo, con "Repetir ruta" o "Volver sin guardar", pide confirmación.
- **Botones**: se nota al tocarlos.
- **Calendario**: al volver de una ruta sigue el día que estabas mirando, y al quitar una ruta de un día puedes deshacerlo.
- **Nombre y nota de una parada**: ya no sale el teclado solo al abrirlo.
- **Retoques** para que las listas largas vayan más ligeras.

## 1.9.1 (28 de diciembre de 2026)

### Cambios
- **Al añadir una ruta a un día** se ve primero su recorrido, con los botones "Confirmar" y "Quitar". Para sacar una ya añadida hay un botón "Quitar de este día".
- **Día sin rutas**: Pulpito vuelca el cubo, ve que no hay nada y te lo cuenta, triste.
- **La cabecera** se queda fija al hacer scroll.
- **Separadores** sin el cubo de basura, que parecía un botón de borrar.

## 1.9.0 (28 de diciembre de 2026)

### Nuevo
- **El calendario es ahora la pantalla principal**, por semanas o por meses, con las rutas de cada día dibujadas y el botón para empezarlas.
- **Las rutas se apuntan solas**: si haces una que no habías planificado, aparece en ese día al marcar la primera parada.
- **Resumen de la semana**: cuántas rutas llevas completadas.
- **Últimas rutas**: bajando por la pantalla principal, cuánto duró cada una, las paradas recogidas y las veces que la has hecho esta semana.
- **Ver ruta**: el mapa y las paradas de una ruta, sin riesgo de cambiar nada. Editar es otro botón.

### Cambios
- **Rutas guardadas** está en el menú de usuario. Incidencias queda abajo, a mano.

## 1.8.0 (28 de diciembre de 2026)

### Nuevo
- **Calendario**, en el menú de usuario: apunta qué rutas vas a hacer cada día. Cada una sale como pendiente, completada, incompleta o no hecha.
- **PDF del día**: en cada ruta hecha, un informe con sus incidencias de ese día para compartirlo o descargarlo. Sale aunque no haya ninguna.

## 1.7.2 (28 de diciembre de 2026)

### Arreglos
- **En móviles pequeños** ya se ve el botón "Entrar", no se parten palabras ni títulos y "Parada hecha" no queda fuera de la pantalla.

## 1.7.1 (24 de diciembre de 2026)

### Cambios
- **Borrar una ruta** está ahora al final de la pantalla de editarla.

## 1.7.0 (24 de diciembre de 2026)

### Nuevo
- **Animación de inicio:** el pulpo sube a la carretera y lanza el pin, en lugar del vídeo del planeta. Se salta con un toque.
- **Ruta completada:** el pulpo lo celebra con confeti.
- **Inicio de sesión:** el pulpo se asoma al formulario y se tapa los ojos al escribir la contraseña.
- El pulpo saluda en la lista de rutas, en Historial y en Incidencias cuando están vacíos.

## 1.6.3 (24 de diciembre de 2026)

### Cambios
- Un **pulpo animado** acompaña las esperas: al cargar o guardar una ruta, al crear el PDF y al preparar o recuperar la copia. También saluda en la lista cuando aún no hay rutas.

## 1.6.2 (24 de diciembre de 2026)

### Arreglado
- **Cancelar** ya responde mientras se crea el PDF de incidencias.

## 1.6.1 (24 de diciembre de 2026)

### Cambios
- Las indicaciones de voz se leen con una voz grabada en lugar de la del móvil. Los nombres de las paradas siguen leyéndolos el móvil.

## 1.6.0 (23 de diciembre de 2026)

### Nuevo
- **Historial:** cada ruta completada se apunta sola, con el día y las horas. Se ve en el menú de usuario.
- **Terminar jornada:** guarda en el historial una ruta que queda a medias, con las paradas que faltaron.

### Cambios
- El botón de arriba abre un **menú de usuario** con Historial, Copia de seguridad, Novedades y Cerrar sesión.

## 1.5.1 (22 de diciembre de 2026)

### Nuevo
- **Aviso de incidencias:** el botón Incidencias muestra en rojo cuántas hay sin leer.
- **Marcar como leídas:** se eligen una, varias o todas. Cada persona tiene su propio aviso.
- **Parte en PDF:** las incidencias elegidas se exportan a un PDF para compartirlo o descargarlo.

## 1.5.0 (22 de diciembre de 2026)

### Nuevo
- **Avisar sin salir de la pantalla:** un icono en todas las pantallas abre un panel para contar un fallo o una idea. En ruta, la guía y la grabación siguen. Sin cobertura, el aviso se envía después.

### Cambios
- En el mapa, las paradas se añaden **manteniendo el dedo**. Un toque suelto ya no añade nada.
- El nombre de la ruta se ve como título, en mayúsculas, y se cambia con el icono del lápiz.
- Al grabar una ruta hay un solo botón, **Terminar y guardar**, que pide confirmación. Con el camión parado no se graba, así que no hace falta parar la grabación.
- El número de versión se ve completo.

## 1.4 (22 de diciembre de 2026)

### Nuevo
- **Paradas sin marcar:** si se pasa de largo una parada, la app avisa y sigue guiando a las siguientes. Queda pendiente hasta marcarla como hecha o apuntar una incidencia.
- **Orden de las paradas:** al añadir una parada a una ruta con recorrido grabado, se coloca sola en su sitio. También se puede mover una posición antes o después.
- **Rutas a medias de otro día:** al abrirlas, la app pregunta si empezar de cero o seguir.

### Cambios
- El nombre y la nota de cada parada se escriben en un panel propio, con botón Guardar.
- Al tocar una parada de la lista aparecen sus opciones con texto.
- En ruta, el tramo ya recorrido se ve en gris.
- Las rutas a medias salen las primeras de la lista.
- La voz ya no corta la nota de la parada para anunciar un giro.
- El formulario de incidencias ocupa menos.

### Arreglado
- El botón atrás del móvil ya no pierde los cambios de una ruta: avisa antes de salir. Si se cierra la app, los cambios se pueden recuperar.
- Una parada no detectada ya no bloquea los avisos de las siguientes.
- Al empezar una ruta de cero ya no se mezcla el recorrido nuevo con uno anterior sin guardar.
- Un doble toque en "Marcar parada" ya no crea dos paradas.
- Si se deniega el GPS, se puede reintentar sin cerrar la app.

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
