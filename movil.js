import { configurarGestos } from './gestos.js';
import { get, set, ADMIN, DEMO } from './almacen.js';
import { IC } from './iconos.js';

configurarGestos(document);
const root = document.documentElement;
const simbolo = (contenido) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${contenido}</svg>`;
const ojos = [
  simbolo(
    '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  ),
  simbolo(
    '<path d="M3 3l18 18M9 5.5Q10 5 12 5c6.5 0 10 7 10 7s-1 2-3 3.8M6 6.8C3.4 8.8 2 12 2 12s3.5 7 10 7q2 0 4.5-1.1M9.8 9.8a3.1 3.1 0 0 0 4.4 4.4"/>',
  ),
];
const movil = simbolo(
  '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18.5h2"/>',
);
const flecha = simbolo('<path d="M4 12h16m-6-6 6 6-6 6"/>');
const cerrar = simbolo('<path d="m6 6 12 12M6 18 18 6"/>');
const llave = simbolo(
  '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7.5 10V7.5a4.5 4.5 0 0 1 9 0V10M12 14.5v2"/>',
);
const marca = simbolo(
  '<path d="M2 10.4 12 2l10 8.4M4.6 9v9a3 3 0 0 0 3 3h8.8a3 3 0 0 0 3-3V9"/><circle cx="12" cy="11.4" r="2.1"/><path d="M8.2 18c.4-2.1 1.8-3.1 3.8-3.1s3.4 1 3.8 3.1"/>',
);
const paso = simbolo('<path d="m10 6 6 6-6 6"/>');
const temas = {
  azul: ['Azul', '#13243A'],
  claro: ['Claro', '#f8f6f1'],
  noche: ['Noche', '#0c1420'],
};
const medidas = ['Normal', 'Grande', 'Muy grande'];
let instalada = false,
  ios = false,
  instalacion;
let tema = Object.hasOwn(temas, get('tema')) ? get('tema') : 'azul';
let tam = [0, 1, 2].includes(+get('letra')) ? +get('letra') : 0;
const panel = document.getElementById('opciones');

function aplicar() {
  for (const n of Object.keys(temas)) root.classList.toggle(n, n === tema);
  root.dataset.tamano = tam;
  document.querySelector('meta[name=theme-color]').content = temas[tema][1];
}
aplicar();
const instalar = () =>
  `<button class="instalar" type="button" data-ui="instalar" aria-haspopup="dialog">${movil}Instalar en el móvil${paso}</button>`;

export function acceso(enInicio) {
  return `<section class="entrada" aria-labelledby="saludo">
 <div class="portico">
 <div class="panorama" aria-hidden="true"></div>
 <div class="interior">
 <p class="rotulo">${ADMIN ? 'Administración' : 'Acceso al grupo'}</p>
 <h1 id="saludo">${ADMIN ? 'Panel del grupo' : 'Bienvenidos'}</h1>
 <form data-f="entrar" autocomplete="off">
 <label for="clave">${ADMIN ? 'Clave de administración' : 'Clave del grupo'}</label>
 <div class="campo-clave">${llave}<input type="password" id="clave" name="code" placeholder="XXXX-XXXX" required autocomplete="off" spellcheck="false" autocapitalize="characters" autocorrect="off" enterkeyhint="go" aria-describedby="ayuda error-clave">
 <button type="button" data-ui="ver" aria-label="Mostrar clave" aria-pressed="false">${ojos[0]}</button></div>
 <p role="alert" id="error-clave"></p>
 <button type="submit" class="btn entrar"><span>Entrar</span>${flecha}</button>
 <p id="ayuda">${ADMIN ? 'Utiliza la clave de administración habitual.' : 'Si no tienes la clave, pídela a quien organiza el grupo.'}</p>
 </form></div></div>
 ${enInicio ? '' : instalar()}</section>`;
}
export function cargando(error) {
  return error
    ? `<section class="empty"><h1>${error === 'permiso' ? 'Revisa el acceso' : 'No se ha podido abrir el grupo'}</h1><p>${error === 'permiso' ? 'El permiso de acceso ha caducado o ya no es válido.' : 'Comprueba que tienes conexión a internet e inténtalo de nuevo.'}</p><button class="btn" data-a="actualizar">Reintentar</button><button class="instalar" data-a="salir">Volver a entrar</button></section>`
    : '<p class="espera" role="status">Abriendo el grupo…</p>';
}
export function portada(fecha, grupo, cole) {
  const acciones = ADMIN
    ? `<button data-a="form" data-v="aviso">${IC.mas}Nuevo aviso</button><button data-a="qr">${IC.qr}Código QR</button>`
    : `<button data-a="det" data-t="agenda">${IC.cal}Calendario</button>${cole ? `<button data-a="abrir-cole">${IC.coche}Colegio</button>` : `<button data-a="ir" data-v="charlas">${IC.charla}Charlas</button>`}`;
  return `<section class="portada"><p>${fecha}</p><h1>${grupo}</h1><div class="rapidos">${acciones}</div></section>`;
}
export function ajustarBarra(bt, vista, detras) {
  const inicio = ['acceso', 'espera', 'cargando', 'elegir', 'tablon'].includes(
    vista,
  );
  document.body.dataset.view = vista;
  document.querySelector('.barra').classList.toggle('atras', detras);
  bt.classList.toggle('marca', inicio);
  if (inicio) {
    bt.classList.remove('dos');
    const detalle =
      vista === 'tablon' ? bt.querySelector('small')?.outerHTML : '';
    bt.innerHTML = marca + '<span>Familias' + (detalle || '') + '</span>';
  }
  if (vista === 'familia' || vista === 'ajustes') {
    const pie = document.querySelector('main #inst');
    if (pie && !instalada) pie.innerHTML = instalar();
  }
}
function abrir(titulo, contenido) {
  panel.innerHTML = `<div class="titulo-panel"><h2 id="nombre-panel">${titulo}</h2><button aria-label="Cerrar" data-ui="cerrar" autofocus>${cerrar}</button></div>${contenido}`;
  if (!panel.open) panel.showModal();
}
function marcar() {
  panel
    .querySelectorAll('[data-valor]')
    .forEach((b) =>
      b.setAttribute(
        'aria-pressed',
        String(
          b.dataset.valor === (b.dataset.ui === 'tema' ? tema : String(tam)),
        ),
      ),
    );
}
export function preferencias() {
  abrir(
    'Aspecto',
    `<fieldset><legend>Tamaño de letra</legend><div class="opciones">${medidas.map((x, i) => `<button data-ui="letra" data-valor="${i}"><strong>A</strong>${x}</button>`).join('')}</div></fieldset><fieldset><legend>Color de fondo</legend><div class="opciones">${Object.entries(
      temas,
    )
      .map(
        ([k, [nombre, color]]) =>
          `<button data-ui="tema" data-valor="${k}"><i style="background:${color}"></i>${nombre}</button>`,
      )
      .join('')}</div></fieldset>${instalada ? '' : instalar()}`,
  );
  marcar();
}
async function ayudaInstalar() {
  if (instalacion) {
    const event = instalacion;
    instalacion = null;
    await event.prompt();
    return;
  }
  const apple =
    '<ol><li>Abre esta página en <b>Safari</b>.</li><li>Pulsa <b>Compartir</b> en el menú del navegador.</li><li>Elige <b>Añadir a pantalla de inicio</b> y pulsa <b>Añadir</b>.</li></ol>';
  const android =
    '<ol><li>Abre esta página en <b>Chrome</b>.</li><li>Pulsa los <b>tres puntos</b> del navegador.</li><li>Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.</li></ol>';
  abrir(
    'Instalar en el móvil',
    `<p>Abre el enlace de ${ADMIN ? 'administración' : 'las familias'} desde tu teléfono.</p><details ${ios ? 'open' : ''}><summary>iPhone o iPad</summary>${apple}</details><details ${ios ? '' : 'open'}><summary>Android</summary>${android}</details>`,
  );
}
function evento(b) {
  if (!b) return;
  const { ui, valor } = b.dataset;
  if (ui === 'ver') {
    const campo = document.getElementById('clave');
    const visible = campo.type === 'password';
    campo.type = visible ? 'text' : 'password';
    b.setAttribute('aria-label', visible ? 'Ocultar clave' : 'Mostrar clave');
    b.setAttribute('aria-pressed', String(visible));
    b.innerHTML = ojos[+visible];
    return;
  }
  if (ui === 'cerrar') return panel.close();
  if (ui === 'instalar') return ayudaInstalar();
  if (ui === 'letra') {
    tam = +valor;
    set('letra', valor);
  }
  if (ui === 'tema') {
    tema = valor;
    set('tema', valor);
  }
  aplicar();
  marcar();
}

// El control nativo sigue recibiendo el toque. En iOS el texto visible se
// alinea aparte para que la fecha no quede pegada a la parte superior.
function escribirFecha(input) {
  const capa = input.closest('.fecha-movil')?.querySelector('span');
  if (!capa) return;
  capa.textContent =
    input.type === 'time'
      ? input.value.slice(0, 5) || '– – : – –'
      : input.value.split('-').reverse().join('/') || 'dd/mm/aaaa';
  capa.classList.toggle('sin-valor', !input.value);
}
export function prepararFechas(main) {
  if (!ios && !matchMedia('(pointer:coarse)').matches) return;
  main
    .querySelectorAll('input[type=date],input[type=time]')
    .forEach((input) => {
      if (!input.closest('.fecha-movil')) {
        const wrap = document.createElement('span');
        wrap.className = 'fecha-movil';
        wrap.innerHTML = '<span aria-hidden="true"></span>';
        input.before(wrap);
        wrap.append(input);
        if (!ios && input.showPicker)
          input.addEventListener('click', () => {
            try {
              input.showPicker();
            } catch {}
          });
      }
      escribirFecha(input);
    });
}
export function iniciarMovil(instaladaAhora, apple) {
  instalada = instaladaAhora;
  ios = apple;
  document.addEventListener('click', (e) =>
    evento(e.target.closest('[data-ui]')),
  );
  panel.addEventListener('click', (e) => {
    if (e.target === panel && e.clientY < panel.getBoundingClientRect().top)
      panel.close();
  });
  for (const nombre of ['input', 'change'])
    document.addEventListener(nombre, (e) => {
      if (e.target.type === 'date' || e.target.type === 'time')
        escribirFecha(e.target);
      if (e.target.id === 'clave')
        document.getElementById('error-clave').textContent = '';
    });
  document.addEventListener('reset', (e) =>
    requestAnimationFrame(() => prepararFechas(e.target)),
  );
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    instalacion = e;
  });
  window.addEventListener('appinstalled', () => {
    instalada = true;
    instalacion = null;
    document.querySelectorAll('.instalar[data-ui]').forEach((b) => b.remove());
  });
  if ('serviceWorker' in navigator && window.isSecureContext && !DEMO) {
    navigator.serviceWorker
      .register('./sw.js', { scope: './', updateViaCache: 'none' })
      .then((reg) => {
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible')
            reg.update().catch(() => {});
        });
      })
      .catch(() => {});
  }
}
