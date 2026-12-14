# Familias para el móvil

- [Familias](https://aguillenpeche.github.io/FamiliasMovil/react/) abre el tablón, el calendario, la oración, las charlas, los planes y la ficha familiar.
- [Administración](https://aguillenpeche.github.io/FamiliasMovil/react/admin.html) gestiona el grupo, los avisos, las familias y los ajustes.

Ambas entradas se sirven desde GitHub Pages. Los enlaces anteriores siguen disponibles. En el teléfono se puede instalar cada entrada desde su propio enlace. Pulsa **Instalar en el móvil** para ver los pasos. El menú **Aa** permite ajustar el fondo y el tamaño de letra. Las transiciones respetan la opción de reducir movimiento del dispositivo.

## Inicio y espaciado

En las dos entradas, la portada se mantiene al menos 1,6 segundos desde que se muestra. La carga de los datos transcurre en paralelo. Después, la marca y el fondo se desvanecen durante 0,9 segundos. Si se ha activado **Reducir movimiento** o hay un error, se muestra la pantalla en cuanto está lista.

Si la apertura tarda más de diez segundos, aparece **Reintentar**. La carga continúa hasta que la app está lista o decides reintentar. Si se detecta un fallo al descargar los estilos o la aplicación, el enlace aparece de inmediato.

El iPhone elige la imagen de arranque al abrir desde el icono. Cada entrada declara sus imágenes verticales y horizontales en el HTML y establece el fondo azul desde el principio. Cuando la aplicación toma el control, guarda las dos imágenes correspondientes al tamaño de la pantalla en la caché del navegador. La imagen que muestra iOS antes de entregar el control a la web depende del sistema.

Las imágenes de `app/public/inicio/` se toman de la propia portada. El nombre indica las dimensiones en puntos y la escala. Por ejemplo, `393x852@3x.png` mide 1179 × 2556 píxeles y su pareja horizontal es `852x393@3x.png`. Al compilar, Vite crea los enlaces para cada orientación.

En `app/espaciado.css` las separaciones crecen con el tamaño de letra. Con letra normal se reservan 8 px entre la etiqueta y su control, 12 px entre elementos relacionados, 16 px entre campos y 24 px entre secciones. Al añadir un formulario, deja que la cuadrícula gestione los huecos entre filas, incluidos los campos opcionales.

## Desplegables

Toca el campo para abrir la lista. La opción actual lleva una marca. Si hay ocho opciones o más, puedes buscar sin escribir tildes. Las flechas mueven el foco, Intro confirma y Escape cierra la lista sin cambios.

El componente controlado `ListBox` de `app/ListBox.tsx` recibe las opciones, el valor actual y la función `alElegir`. `ListaFormulario` mantiene la compatibilidad con los borradores y los campos condicionales de las plantillas. El diálogo `Hoja` se comparte con los ajustes de aspecto.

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
