import '../../base.css';
import '../../movil.css';
import './familias.css';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ADMIN, DEMO } from '../../almacen.js';
import { configurarGestos } from '../../gestos.js';
import { iniciar } from './grupo.js';
import { apple } from './fechas';
import { alMostrar } from './transiciones';
import { prepararContenido } from './plantillas';
import { Aplicacion, type Pantalla } from './pantallas';
import './espaciado.css';

const contenedor = document.getElementById('root')!;
const root = createRoot(contenedor);
configurarGestos(document);
const nombre = ADMIN ? 'Administración de familias' : 'Familias del grupo';

// En una apertura sin red React puede estar listo antes del primer dibujo.
// Si la descarga ha tardado, se descuenta el tiempo con el logotipo visible.
function mostrarAplicacion() {
  const marca = document.getElementById('marca-inicial');
  if (!marca) return;
  contenedor.inert = true;
  const terminar = () => {
    marca.remove();
    contenedor.inert = false;
  };
  requestAnimationFrame((ahora) => {
    const desde = performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? ahora;
    const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fundido = marca.animate([{ opacity: 1 }, { opacity: 0 }], {
      delay: Math.max(0, 1300 - (ahora - desde)),
      duration: reducir ? 0 : 450,
      easing: 'ease-in-out',
      fill: 'forwards',
    });
    fundido.finished.then(terminar, terminar);
  });
}

function presentar(m: Pantalla) {
  const { titulo, contenido } = prepararContenido(m.html, m.form, m.version);
  const anterior = document.body.dataset.view;
  document.body.dataset.view = titulo ? 'formulario' : m.view;
  document.body.classList.toggle('sin-tabs', !m.inside);
  document.body.classList.toggle('en-form', !!titulo);
  document.title = m.inside ? `${titulo || m.title} · ${nombre}` : nombre;
  // El controlador restaura el desplazamiento, los borradores y el foco tras cada cambio.
  flushSync(() => root.render(<Aplicacion m={m} formulario={titulo} contenido={contenido} />));
  if (anterior === 'carga') mostrarAplicacion();
  else if (anterior !== 'cargando') {
    alMostrar(document.body.dataset.view, anterior);
  }
}
if (import.meta.env.PROD && !DEMO && navigator.serviceWorker && window.isSecureContext) {
  // Preparar únicamente las dos orientaciones del dispositivo, también al actualizar.
  if (apple) {
    const prepararInicio = () => {
      if (!navigator.serviceWorker.controller) return;
      const width = screen.width * devicePixelRatio;
      const height = screen.height * devicePixelRatio;
      for (const tam of [`${width}x${height}`, `${height}x${width}`]) {
        const enlace = document.querySelector<HTMLLinkElement>(
          `link[rel="apple-touch-startup-image"][href="arranque-blanco-${tam}.png"]`,
        );
        if (enlace) fetch(enlace.href, { credentials: 'omit' }).catch(() => {});
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', prepararInicio);
    prepararInicio();
  }
  navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch(() => {});
}
async function abrir() {
  // En algunos navegadores, un CSS fallido también tiene una hoja vacía.
  if (import.meta.env.PROD && !getComputedStyle(document.documentElement).getPropertyValue('--fu')) {
    document.getElementById('reintentar')?.classList.add('fallo');
    return;
  }
  await iniciar(presentar);
}
abrir().catch(() => {
  document.getElementById('marca-inicial')?.remove();
  contenedor.inert = false;
  document.body.dataset.view = 'error';
  root.render(
    <main>
      <section className="empty" role="alert">
        <h1>No se ha podido abrir la aplicación.</h1>
        <p>Comprueba la conexión y vuelve a intentarlo.</p>
        <a className="btn" href="">
          Reintentar
        </a>
      </section>
    </main>,
  );
});
