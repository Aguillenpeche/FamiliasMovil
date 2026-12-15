# Familias para el móvil

- [Familias](https://aguillenpeche.github.io/FamiliasMovil/react/) abre el tablón, el calendario, la oración, las charlas, los planes y la ficha familiar.
- [Administración](https://aguillenpeche.github.io/FamiliasMovil/react/admin.html) gestiona el grupo, los avisos, las familias y los ajustes.

Ambas entradas se sirven desde GitHub Pages. Los enlaces anteriores siguen disponibles. En el teléfono se puede instalar cada entrada desde su propio enlace. Pulsa **Instalar en el móvil** para ver los pasos. El menú **Aa** permite ajustar el tamaño de letra y elegir entre **Blanco**, **Claro** (marfil) y **Noche**. Las instalaciones nuevas y las que usaban Azul pasan a Blanco. Se conservan las preferencias de quienes eligieron Claro o Noche. Las transiciones respetan la opción de reducir movimiento del dispositivo.

## Inicio y espaciado

Al abrir desde el icono, iOS elige una imagen estática de Familias sobre fondo blanco. La página lleva el mismo logotipo integrado para que aparezca incluso sin red y en tamaños de pantalla no previstos. La aplicación carga detrás y se muestra con un fundido que respeta la opción de reducir movimiento. Si el primer módulo tarda más de diez segundos, el enlace **Reintentar** permite volver a cargar la página.

Las imágenes de `app/public/arranque-blanco-*.png` llevan su tamaño en píxeles. Vite crea los enlaces de cada orientación a partir del ancho, alto y escala de `scripts/pantallas.json`. Por ejemplo, a 393 × 852 puntos y escala 3 le corresponden `arranque-blanco-1179x2556.png` y `arranque-blanco-2556x1179.png`. En los dispositivos de Apple, la app guarda estas dos imágenes para las siguientes aperturas. Si una imagen falla, la instalación de la aplicación puede continuar.

En `app/espaciado.css` las separaciones crecen con el tamaño de letra. Con letra normal se reservan 8 px entre la etiqueta y su control, 12 px entre elementos relacionados, 16 px entre campos y 24 px entre secciones. Al añadir un formulario, deja que la cuadrícula gestione los huecos entre filas, incluidos los campos opcionales.

## Actualizaciones

Cuando hay una versión nueva lista, al abrir la app o volver a ella puedes elegir **Actualizar ahora** o **Más tarde**. Si lo dejas para más tarde, seguirás usando la misma versión aunque cierres la app. Se te volverá a preguntar al abrirla. La primera instalación no muestra este aviso. Familias y Administración comparten la versión cuando se abren en el mismo navegador y comparten el almacenamiento. Los datos del grupo se sincronizan por separado.

## Desplegables

Toca el campo para abrir la lista. La opción actual lleva una marca. Si hay ocho opciones o más, puedes buscar sin escribir tildes. Las flechas mueven el foco, Intro confirma y Escape cierra la lista sin cambios.

El componente controlado `ListBox` de `app/ListBox.tsx` recibe las opciones, el valor actual y la función `alElegir`. `ListaFormulario` mantiene la compatibilidad con los borradores y los campos condicionales de las plantillas. El diálogo `Hoja` se comparte con los ajustes de aspecto.

## Charlas

En **Familias → Charlas** o en **Administración → Inicio**, pulsa **Nueva charla**. Con **Hombres y mujeres por separado**, elige el día y escribe un tema en cada grupo. Cada uno conserva su hora, ponente y lugar. Con **Todos juntos** se indica un único tema. **Para jóvenes** mantiene el requisito de indicar el adulto que da la charla.

Al editar una charla separada antigua, ambos campos muestran el tema que ya tenía. Puedes modificar uno y conservar el otro. La confirmación de asistencia sigue siendo por familia para el encuentro completo.

## Grupo y acceso

Se mantienen las claves habituales y el mismo grupo de `Aguillenpeche/familias-datos`. Cada entrada tiene su propia sesión. La primera vez hace falta conexión para entrar y elegir familia cuando corresponda. Si el dispositivo conserva la sesión, se puede consultar la última lectura sin conexión. Para guardar cambios se necesita internet.

La versión anterior y esta comparten los cambios del grupo. Si se activan los avisos en las dos versiones, pueden llegar por duplicado.

El repositorio de datos original es público. Las fichas familiares están cifradas. En el tablón, planes, intenciones y otros campos hay información que puede leerse fuera de la aplicación. Evita introducir datos personales o de salud en esos campos. Los permisos de escritura del grupo se rigen por la configuración original. Las claves de cada pantalla y la separación de sesiones en el dispositivo no garantizan permisos distintos en el servidor.

## Probar con datos ficticios

Abre [Familias con datos ficticios](https://aguillenpeche.github.io/FamiliasMovil/react/?demo) y [Administración con datos ficticios](https://aguillenpeche.github.io/FamiliasMovil/react/admin.html?demo) en el mismo navegador. Estas dos entradas comparten una demostración local aislada. Puedes crear un aviso en Administración, volver a abrir Familias, seleccionar una familia y comprobar que el aviso aparece. Los avisos del móvil y las operaciones sobre el grupo real se desactivan en esta modalidad.

## Desarrollo

Se necesita Node.js 22.12 o posterior y npm. Desde esta carpeta, ejecuta `npm ci` y `npm run dev`. Para probar la compilación instalable, ejecuta `npm run publicar` y sirve la raíz del repositorio en localhost. Abre `/react/` y `/react/admin.html` desde ese servidor.

- `npm test` comprueba los tipos, compila ambas entradas y ejecuta las pruebas de la aplicación y del servicio sin conexión. Las pruebas utilizan datos ficticios.
- `npm run publicar` también actualiza los archivos estáticos de esta carpeta y limpia los paquetes obsoletos. La publicación efectiva se realiza al actualizar la rama `gh-pages`.
- El código React y TypeScript está en `app/`. Las dos entradas usan la misma navegación y los mismos componentes. `grupo.js` comunica las acciones y el estado de cada pantalla con React. `plantillas.tsx` transforma las plantillas de los módulos compartidos en elementos de React.
- Se reutilizan los módulos de la raíz para el almacén, la sincronización, las sesiones, las fichas, el colegio, el calendario y los avisos. Si cambian esos módulos o la fuente Manrope, vuelve a compilar. El servicio sin conexión solo almacena archivos de interfaz y usa una caché identificada por la ruta y el contenido de la compilación.

## Copias de seguridad

En **Administración → Ajustes → Copias de seguridad** se consultan las fechas de las 12 últimas copias semanales disponibles. La tarea del repositorio del grupo está programada para los domingos. Las familias reciben una indicación en **Mi familia**. Las copias contienen los datos del grupo y las fichas cifradas. Las claves de acceso y las suscripciones a avisos quedan fuera.

**Crear copia ahora** guarda una copia cifrada en el dispositivo. **Descargar copia** y **Abrir archivo** permiten llevarla a otro dispositivo con acceso al mismo grupo. Las copias locales y los archivos nuevos dependen del permiso de GitHub vigente al crearlas. Si sustituyes ese permiso, crea otra copia tras el cambio. Se guardan 12 manuales y 3 previas a restaurar. Al borrar los datos del navegador puedes perder el historial local.

La restauración afecta a todo el grupo y requiere conexión y confirmación. Si hay cambios simultáneos, no se puede descifrar una ficha o falla la copia previa, la restauración se cancela. Para deshacerla, restaura la entrada **Antes de restaurar**. En la demostración todas las operaciones se hacen en local con datos ficticios.
