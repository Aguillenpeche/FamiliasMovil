# Familias Móvil

Dos aplicaciones instalables para el mismo grupo, con una única fuente de datos.

- [Familias](https://aguillenpeche.github.io/FamiliasMovil/) incluye el tablón, las encuestas, la agenda, los turnos de oración, las charlas, los planes y los viajes al colegio.
- [Administración](https://aguillenpeche.github.io/FamiliasMovil/admin.html) gestiona los avisos, las familias, la revisión de contenido, las copias y los ajustes.

## Instalar en el móvil

Abre en el teléfono la entrada que te corresponda. En Safari, pulsa **Compartir** y **Añadir a pantalla de inicio**. En Chrome para Android, abre el menú y elige **Instalar aplicación** o **Añadir a pantalla de inicio**. Si usas ambos perfiles, instala cada uno desde su enlace.

Entra con tu clave habitual. La aplicación de las familias también te pedirá que elijas la tuya. El botón **Aa** permite ajustar el tamaño y el color. Los avisos se activan desde **Mi familia** o **Ajustes**. Si mantienes instalada la versión anterior con avisos activos, puedes recibir el mismo aviso dos veces.

## Dónde están los datos

La aplicación consulta y actualiza el grupo existente en `Aguillenpeche/familias-datos`. No crea otro grupo ni copia los registros a este repositorio. La pantalla de administración usa la misma configuración que la original. Cualquier cambio en el grupo real se refleja en ambas versiones.

**Privacidad.** El almacén original es público. Las fichas familiares se cifran, pero el tablón, los planes y otros campos pueden leerse en el repositorio de origen. Evita escribir información privada en ellos. Las claves de acceso permiten recuperar el permiso compartido de GitHub. Este modelo heredado no garantiza permisos separados en el servidor para cada familia y el administrador. No guardes claves ni permisos en el código.

La última lectura y el permiso se conservan localmente con AES-GCM e IndexedDB cuando el navegador lo permite. Otras aplicaciones del mismo origen web comparten su límite de confianza. Los borradores de algunos formularios y los ajustes se guardan en el dispositivo. Para cerrar la sesión, pulsa **Salir** en la entrada correspondiente. El primer acceso y guardar cambios requieren conexión. Sin red se puede consultar la última versión que se haya guardado en el dispositivo.

## Probar sin tocar el grupo

Abre [Familias de prueba](https://aguillenpeche.github.io/FamiliasMovil/?demo) y [Administración de prueba](https://aguillenpeche.github.io/FamiliasMovil/admin.html?demo) en el mismo navegador. Se crean datos ficticios locales separados de las sesiones normales. No uses nombres ni datos reales. Las pruebas no envían notificaciones ni hacen peticiones al grupo.

## Mantenimiento

Proyecto estático de HTML, CSS y módulos JavaScript, sin compilación. GitHub Pages sirve la raíz de la rama `gh-pages`. La rama `main` conserva el código fuente. No hay un servidor de aplicación adicional.

- Ejecuta `node --test pruebas.mjs` con Node 22.12 o posterior. Las pruebas no requieren claves ni conexión al grupo.
- Tras cambiar recursos, actualiza el identificador de versión y, si procede, el listado de archivos de `sw.js`. La caché se limita a los archivos estáticos de esta ruta.
- Antes de publicar comprueba que los cambios en el reparto de coches y en los formatos de fechas sigan siendo compatibles con las automatizaciones del repositorio original. Las tareas de avisos y copias siguen ejecutándose allí.

La fuente Manrope se sirve desde el propio repositorio. Su licencia se incluye en [licencias.txt](licencias.txt).
