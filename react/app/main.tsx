import { accesoTienda } from './Tienda';
import './borde-ios.js';
import { vigilarActualizaciones } from './actualizaciones.js';
import '../../base.css';
import '../../movil.css';
import './familias.css';
import './transiciones.css';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { ActivarFamilia } from './Claves';
import { ADMIN, DEMO, INDIVIDUAL } from '../../almacen.js';
import { configurarGestos } from '../../gestos.js';
import { iniciar } from './grupo.js';
import { apple } from './fechas';
import { alMostrar } from './transiciones';
import { prepararContenido } from './plantillas';
import { Aplicacion, type Pantalla } from './pantallas';
import './espaciado.css';
import './color-app.css';

const invitacion = INDIVIDUAL && !ADMIN && location.hash.startsWith('#invitacion=')
  ? location.hash.slice('#invitacion='.length) : '';
if (invitacion) history.replaceState(null, '', location.pathname);
const contenedor = document.getElementById('root')!;
const root = createRoot(contenedor);
configurarGestos(document);
const nombre = ADMIN ? 'Administración de familias' : 'Familias del grupo';

// Tras la pantalla de arranque del iPhone se muestra directamente la aplicación,
// sin una segunda pantalla con el logotipo.
function mostrarAplicacion() {
  document.getElementById('marca-inicial')?.remove();
  contenedor.inert = false;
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
if (import.meta.env.PROD && !DEMO && !accesoTienda && navigator.serviceWorker && window.isSecureContext) {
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
    .then((reg) => vigilarActualizaciones(reg, ADMIN ? 'Administración' : 'Familias'))
    .catch(() => {});
}
async function abrir() {
  // En WebKit el módulo puede ejecutarse mientras se descarga la hoja del body.
  // El camino habitual (estilos ya aplicados) no espera a ninguna otra descarga.
  if (import.meta.env.PROD) {
    const conEstilo = () => !!getComputedStyle(document.documentElement).getPropertyValue('--fu');
    if (!conEstilo() && document.readyState !== 'complete') {
      await new Promise<void>((listo) => {
        const hoja = document.querySelector<HTMLLinkElement>('link[rel="stylesheet"]');
        function terminar() {
          hoja?.removeEventListener('load', terminar);
          hoja?.removeEventListener('error', terminar);
          window.removeEventListener('load', terminar);
          listo();
        }
        hoja?.addEventListener('load', terminar);
        hoja?.addEventListener('error', terminar);
        window.addEventListener('load', terminar);
      });
    }
    // Una hoja sin reglas (p. ej. por un error de red) tampoco sirve.
    if (!conEstilo()) {
      document.getElementById('reintentar')?.classList.add('fallo');
      return;
    }
  }
  if (invitacion) {
    document.title = 'Crea tu contraseña · Familias';
    document.body.dataset.view = 'invitacion';
    document.body.classList.add('sin-tabs');
    flushSync(() => root.render(<ActivarFamilia invitacion={invitacion} />));
    mostrarAplicacion();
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
