import '../../base.css';
import '../../movil.css';
import './familias.css';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ADMIN, DEMO } from '../../almacen.js';
import { configurarGestos } from '../../gestos.js';
import { iniciar } from './grupo.js';
import { alMostrar } from './transiciones';
import { prepararContenido } from './plantillas';
import { Aplicacion, type Pantalla } from './pantallas';
import './espaciado.css';

const root = createRoot(document.getElementById('root')!);
configurarGestos(document);
const nombre = ADMIN ? 'Administración de familias' : 'Familias del grupo';

// Mantener la portada hasta tener contenido o un error sobre el que actuar.
// El fundido se superpone a la pantalla lista y nunca bloquea los botones.
function retirarPortada() {
  const portada = document.getElementById('inicio');
  if (!portada || portada.inert) return;
  portada.inert = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !portada.animate) {
    portada.remove();
    return;
  }
  const salida = portada.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 210,
    easing: 'ease-out',
    fill: 'forwards',
  });
  salida.onfinish = salida.oncancel = () => portada.remove();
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
  if (anterior === 'carga' || anterior === 'cargando') {
    if (m.view !== 'cargando' || m.error) retirarPortada();
  } else {
    alMostrar(document.body.dataset.view, anterior);
  }
}
if (import.meta.env.PROD && !DEMO && navigator.serviceWorker && window.isSecureContext) {
  navigator.serviceWorker
    .register('./sw.js', { scope: './', updateViaCache: 'none' })
    .then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch(() => {});
}
iniciar(presentar).catch(() => {
  document.body.dataset.view = 'error';
  retirarPortada();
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
