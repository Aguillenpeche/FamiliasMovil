# Familias para el móvil

- [Familias](https://aguillenpeche.github.io/FamiliasMovil/react/) abre el tablón, el calendario, la oración, las charlas, los planes y la ficha familiar.
- 
- [Administración](https://aguillenpeche.github.io/FamiliasMovil/react/admin.html) gestiona el grupo, los avisos, las familias y los ajustes.

Ambas entradas se sirven desde GitHub Pages. Los enlaces anteriores siguen disponibles. En el teléfono se puede instalar cada entrada desde su propio enlace. Pulsa **Instalar en el móvil** para ver los pasos.

En **Aa → Color de fondo**, elige **Auto** para que la aplicación siga el aspecto del dispositivo. Con el modo claro usa **Blanco** y con el oscuro usa **Noche**. También puedes dejar fijo **Blanco**, **Claro** (marfil) o **Noche**. Familias y Administración recuerdan por separado el fondo y el tamaño de letra en cada dispositivo. Las instalaciones nuevas y las que usaban Azul empiezan en Blanco. Al actualizar se conserva tu elección. Las transiciones respetan la opción de reducir movimiento del dispositivo.

## Inicio y espaciado

En la tarjeta de acceso y en la de Inicio se ve una familia de camino al pueblo en Familias y la plaza con el tablón de avisos en Administración. Con el fondo **Noche** aparecen las mismas escenas al anochecer. Las cuatro escenas se descargan juntas con la aplicación.

Desde la versión 2.1.3, si hay una sesión guardada, Familias y Administración empiezan a consultar el grupo antes de pintar la pantalla. Puedes abrir **Aa** o dejar el aviso de actualización en pantalla mientras se completa la carga.

Si se interrumpe la lectura, se agota el tiempo de espera o los datos llegan incompletos, la app vuelve a intentarlo hasta dos veces. Si el móvil está sin conexión, la carga se reanuda al recuperarla. Si el problema continúa, pulsa **Reintentar**. La aplicación conserva la comprobación de permisos y nunca reenvía contraseñas ni cambios por este motivo.

Al abrir desde el icono, iOS elige una imagen estática de Familias sobre fondo blanco. La página lleva el mismo logotipo integrado para que aparezca incluso sin red y en tamaños de pantalla no previstos. La aplicación carga detrás y se muestra con un fundido que respeta la opción de reducir movimiento. Si el primer módulo tarda más de diez segundos, el enlace **Reintentar** permite volver a cargar la página.

Las imágenes de `app/public/arranque-blanco-*.png` llevan su tamaño en píxeles. Vite crea los enlaces de cada orientación a partir del ancho, alto y escala de `scripts/pantallas.json`. Por ejemplo, a 393 × 852 puntos y escala 3 le corresponden `arranque-blanco-1179x2556.png` y `arranque-blanco-2556x1179.png`. En los dispositivos de Apple, la app guarda estas dos imágenes para las siguientes aperturas. Si una imagen falla, la instalación de la aplicación puede continuar.

En `app/espaciado.css` las separaciones crecen con el tamaño de letra. Con letra normal se reservan 8 px entre la etiqueta y su control, 12 px entre elementos relacionados, 16 px entre campos y 24 px entre secciones. Al añadir un formulario, deja que la cuadrícula gestione los huecos entre filas, incluidos los campos opcionales.

## Cumpleaños y aniversarios de boda

En **Inicio**, pulsa **Cumpleaños** o **Aniversarios de boda** para ver quién celebra hoy. Cuando no hay nadie, verás las próximas fechas de los siguientes 30 días. Los matrimonios se identifican con el nombre de la familia.

En **Mi familia → Ficha de la familia → Editar**, elige **Cumpleaños en el grupo** para cada persona y guarda la ficha. Todos empiezan en **Privado**. Si compartes el cumpleaños, las demás familias verán el primer nombre, la familia, el día y el mes en su agenda. La opción con edad la muestra solo el día del cumpleaños y permite deducir el año de nacimiento. Puedes volver a **Privado** en cualquier momento. Tu familia sigue viendo sus propios cumpleaños.

## Actualizaciones

Cuando hay una versión nueva lista, al abrir la app o volver a ella puedes elegir **Actualizar ahora** o **Más tarde**. Si lo dejas para más tarde, seguirás usando la misma versión aunque cierres la app. Se te volverá a preguntar al abrirla. La primera instalación no muestra este aviso. Familias y Administración comparten la versión cuando se abren en el mismo navegador y comparten el almacenamiento. Los datos del grupo se sincronizan por separado.

## Desplegables

Toca el campo para abrir la lista. La opción actual lleva una marca. Si hay ocho opciones o más, puedes buscar sin escribir tildes. Las flechas mueven el foco, Intro confirma y Escape cierra la lista sin cambios.

El componente controlado `ListBox` de `app/ListBox.tsx` recibe las opciones, el valor actual y la función `alElegir`. `ListaFormulario` mantiene la compatibilidad con los borradores y los campos condicionales de las plantillas. El diálogo `Hoja` se comparte con los ajustes de aspecto.

## Charlas

En **Familias → Charlas** o en **Administración → Inicio**, pulsa **Nueva charla**. En **Tipo de charla**, elige **Hombres**, **Mujeres**, **Todos juntos** o **Jóvenes**. Cada publicación tiene su propio tema, día, hora, lugar y asistencia. Cada grupo puede publicar cuando quiera, incluso si coinciden las fechas.

En cada charla marca **Voy** o **No voy**. Vuelve a pulsar la opción elegida para dejarla pendiente. En **Todos juntos** hay una sola fecha y dos respuestas, **Él** y **Ella**. Administración muestra los recuentos, los nombres de las familias y quién falta por responder en cada caso. **Jóvenes** conserva la confirmación familiar y requiere indicar quién da la charla.

Las convocatorias anteriores que ya reunían dos sesiones conservan las fechas, los temas y las respuestas de ambas al actualizar.

## Grupo y acceso

Desde la versión 2.7.5, el interruptor **Conexión alternativa** permite acceder a Familias y Administración cuando el teléfono no alcanza el servidor directamente. Las entradas [Familias](./entrar.html?via=alternativa) y [Administración](./entrar-admin.html?via=alternativa) lo activan desde la primera solicitud. Si prefieres volver a la conexión directa, desactívalo en la pantalla de acceso o abre la misma entrada con `?via=directa`. Se recuerda la elección de cada aplicación en ese navegador. Una instalación independiente puede tener sus propios ajustes.

Con la opción activa, las solicitudes se transmiten por HTTPS a `familias-acceso-agp.netlify.app/api/grupo` y de ahí al servidor habitual. El servidor de origen sigue comprobando las contraseñas y los permisos. El intermediario no lleva una base de datos ni registra el contenido de las solicitudes en el código de la función. Cada envío tiene un único destino y no se repiten automáticamente las contraseñas ni los cambios. Esta ruta necesita que el servicio de origen esté operativo.

Esta versión requiere la activación del servidor. Las direcciones de Familias y Administración se mantienen, incluidas las entradas de la raíz, que llevan a la aplicación React. El grupo sigue en `Aguillenpeche/familias-datos`. El servidor consulta el grupo, comprueba los permisos y conserva las fichas cifradas. La aplicación necesita conexión para abrir el grupo y guardar cambios. El dispositivo guarda una sesión cifrada con caducidad y los ajustes de pantalla.

- **Mi familia → Mi contraseña** permite cambiar la contraseña de la propia familia.
- **Administración → Ajustes → Contraseña de Administración** permite cambiar la del administrador.
- **Administración → Familias → Contraseñas de las familias** permite crear, cambiar o anular el acceso de cada familia. También está en **Ajustes**. Para una familia nueva, añade primero la familia y pulsa **Invitar** si prefieres que elijan su contraseña. Copia el enlace y entrégalo en privado. Caduca en 24 horas y solo sirve una vez.

Se entra con una única contraseña, sin nombre de usuario. Las claves actuales funcionan hasta que se sustituyen. Para crear una nueva, usa una frase de entre 15 y 128 caracteres, sin espacios en los extremos. Se distinguen mayúsculas y minúsculas. Pulsa **Comprobar** junto a **Nueva contraseña** para saber si está disponible sin cerrar el teclado. Repite la contraseña y pulsa **Guardar contraseña**. El cambio se confirma cuando la app muestra **Contraseña guardada**. Guardar la clave en el llavero del teléfono es opcional.

Al cambiar tu propia contraseña debes indicar la actual. Se mantiene la sesión de este dispositivo y se cierran las demás de la misma cuenta. Si Administración sustituye la contraseña de una familia, se cierran todas las sesiones de esa familia. Las demás conservan sus accesos. Las contraseñas guardadas no se pueden consultar. Si olvidas la de Administración, pulsa **Recuperar acceso de Administración** y entra en el panel privado con la cuenta del responsable.

El tablón, las intenciones, los planes y las actividades son compartidos dentro del grupo. Cada familia ve su ficha completa. Administración puede revisar todas las fichas. Para organizar los viajes al colegio, las demás familias reciben identificadores y etiquetas de los alumnos del cuadrante. Evita escribir información sensible en los textos compartidos.

## Días sin colegio

En **Administración → Ajustes → Días sin colegio**, indica la fecha inicial y, si son varios días, la final. Ambas se incluyen en el periodo. Al pulsar **Añadir**, el formulario se vacía cuando se confirma el guardado, siempre que no hayas empezado a escribir el periodo siguiente. Si no se puede guardar, puedes reintentarlo sin repetir los datos.

La app conserva las dos fechas y el motivo como borrador en la navegación cifrada de la sesión de Administración. El borrador se queda en el dispositivo y se descarta al cerrar sesión. Una confirmación pendiente o el fin del plazo de **Deshacer** respetan la edición en curso.

## Viajes al colegio

En **Planes → Colegio**, cada familia lleva a sus hijos de forma predeterminada. En **Mi coche** se indica la capacidad total para niños. Cada día muestra por separado las plazas libres de ida y vuelta. El guion indica falta de datos o un trayecto que ya ha pasado.

1. Elegid el día y pulsad **Pedir plaza** junto al hijo en el trayecto correspondiente.
2. Elegid una familia con plazas libres y pulsad **Solicitar**. Mientras esté pendiente, el niño sigue con sus padres.
3. La otra familia verá la petición en **Inicio** y en **Colegio**. Solo al aceptar cambian los dos coches. Si dos familias piden la última plaza, solo se puede confirmar una.
4. Si se cancela la plaza, vuelve a encargarse la familia del niño. Revisad el recuento antes de salir.

Las solicitudes identifican al menor por familia y número de hijo. El resto del grupo ve las plazas libres de cada coche. La aplicación y el servidor comparten la misma regla de ocupación en `reparto.js` y `cloudflare/permisos/reparto.mjs`.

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

**Crear copia ahora** guarda una copia cifrada en el dispositivo. **Descargar copia** y **Abrir archivo** permiten llevarla a otro dispositivo con acceso al mismo grupo. Las copias nuevas usan una clave estable del servidor, independiente de la sesión. Para recuperar un archivo anterior se pide la antigua clave de Administración en el dispositivo. Conserva el acceso histórico cifrado y una copia verificada durante la transición. Se guardan 12 manuales y 3 previas a restaurar. Al borrar los datos del navegador puedes perder el historial local.

La restauración afecta a todo el grupo y requiere conexión y confirmación. Si hay cambios simultáneos, no se puede descifrar una ficha o falla la copia previa, la restauración se cancela. Para deshacerla, restaura la entrada **Antes de restaurar**. En la demostración todas las operaciones se hacen en local con datos ficticios.

## Acceso desde El Berrueco

La biblioteca tiene su [propia dirección](https://aguillenpeche.github.io/FamiliasMovil/biblioteca/). Se abre directamente en el navegador. Mi familia y Administración no incluyen enlaces comerciales.

Las entradas biblioteca.html y tienda.html solo completan el inicio de sesión desde la web correspondiente. El pase se puede usar una sola vez durante 90 segundos y requiere la prueba de la pestaña que inició el acceso. El destino lo fija la aplicación. La contraseña y los permisos del grupo se quedan en Familias.
