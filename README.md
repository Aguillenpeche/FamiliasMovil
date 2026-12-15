# Familias Móvil

Dos aplicaciones instalables para el mismo grupo, con una única fuente de datos.

- [Familias](https://aguillenpeche.github.io/FamiliasMovil/) incluye el tablón, las encuestas, la agenda, los turnos de oración, las charlas, los planes y los viajes al colegio.
- [Administración](https://aguillenpeche.github.io/FamiliasMovil/admin.html) gestiona los avisos, las familias, la revisión de contenido, las copias y los ajustes.

## Instalar en el móvil

Abre en el teléfono la entrada que te corresponda. En Safari, pulsa **Compartir** y **Añadir a pantalla de inicio**. En Chrome para Android, abre el menú y elige **Instalar aplicación** o **Añadir a pantalla de inicio**. Si usas ambos perfiles, instala cada uno desde su enlace.

## Cambio a las claves individuales

Versión de integración. El despliegue de esta rama depende de la conexión del servidor con el repositorio de datos. El cambio no se activa al crear una rama. Las vistas de [Familias](https://aguillenpeche.github.io/FamiliasMovil/react/) y [Administración](https://aguillenpeche.github.io/FamiliasMovil/react/admin.html) usan el mismo grupo. El botón **Aa** conserva los ajustes de lectura.

### Antes de publicar

1. Desde el panel privado, instala la aplicación de GitHub solo en `familias-datos`. Comprueba con la clave anterior de Administración que se abren las fichas y revisa las copias disponibles. Conserva una copia protegida descargada y la clave anterior. Genera las claves de cada familia y de Administración.
2. Comprueba qué enlaces usan los móviles. La antigua web alojada en `familias-datos` es independiente de las entradas de este repositorio. Antes de retirar su publicación, comprueba los accesos actuales y las automatizaciones del grupo. Identifica el permiso compartido de la versión anterior y las notificaciones que habrá que renovar.
3. En el cambio coordinado, retira la publicación web de los archivos de datos, cambia el repositorio de datos a privado y retira el permiso compartido anterior. Mantén el sobre cifrado histórico para abrir las copias antiguas. Comprueba el acceso del servidor y los avisos. Revisa las suscripciones antiguas, que utilizan un formato diferente.
4. Activa el servicio de permisos con el registro inicial cerrado y el responsable ya vinculado. Comprueba el acceso desde el origen de las apps, el rechazo de solicitudes sin permisos y la disponibilidad de Administración antes de pasar la compilación probada a GitHub Pages. Verifica los iconos anteriores, la copia de seguridad y las automatizaciones. Evita restaurar datos ficticios en el grupo real.

Consulta las [instrucciones de uso y mantenimiento](react/README.md). Las dos vistas de demostración con `?demo` funcionan en local y usan datos ficticios. El servidor y sus secretos se despliegan por separado.

La fuente Manrope se sirve desde el propio repositorio. Su licencia se incluye en [licencias.txt](licencias.txt).
