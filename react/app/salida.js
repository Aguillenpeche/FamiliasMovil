import { ADMIN } from '../../almacen.js';
import { alVolverDelPanel } from './navegacion.js';
import './salida.css';

// El cierre de sesión solo se inicia al pulsar Salir. Atrás, Escape y el
// fondo devuelven al mismo punto de la pantalla que abrió la pregunta.
export function confirmarSalida(origen, demo, salir) {
  if (document.getElementById('salida-app')) return;
  const panel = document.createElement('dialog');
  panel.id = 'salida-app';
  panel.setAttribute('aria-labelledby', 'salida-titulo');
  panel.setAttribute('aria-describedby', 'salida-texto');
  panel.innerHTML = `
    <span class="color-estado-dialogo" aria-hidden="true"></span>
    <h2 id="salida-titulo"></h2>
    <p id="salida-texto" role="status"></p>
    <div>
      <button type="button" class="btn sec" autofocus>Cancelar</button>
      <button type="button" class="btn">Salir</button>
    </div>`;
  const titulo = panel.querySelector('h2');
  const icono = ADMIN && document.querySelector('link[rel="icon"]');
  if (icono) {
    const imagen = new Image(104, 104);
    imagen.alt = '';
    imagen.draggable = false;
    imagen.onerror = () => imagen.remove();
    imagen.src = icono.href;
    titulo.before(imagen);
  }
  titulo.textContent = demo ? '¿Salir de la demostración?' : '¿Cerrar sesión?';
  const texto = panel.querySelector('p');
  texto.textContent = demo
    ? 'Se borrarán los datos de prueba de este dispositivo.'
    : 'Para volver a entrar en este dispositivo necesitarás tu contraseña.';
  const [cancelar, aceptar] = panel.querySelectorAll('button');
  let cerrando = false;
  function descartar() {
    if (!cerrando && panel.open) panel.close();
  }
  cancelar.onclick = descartar;
  panel.oncancel = (e) => { e.preventDefault(); descartar(); };
  panel.onclick = (e) => {
    if (e.target !== panel) return;
    const r = panel.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      descartar();
  };
  document.body.append(panel);
  panel.showModal();
  const soltar = alVolverDelPanel(descartar);
  panel.onclose = () => {
    soltar?.();
    panel.remove();
    if (origen.isConnected) origen.focus({ preventScroll: true });
  };
  aceptar.onclick = async () => {
    if (cerrando || !panel.open) return;
    cerrando = true;
    cancelar.disabled = aceptar.disabled = true;
    texto.textContent = 'Cerrando sesión…';
    // Al navegar, el diálogo se mantiene hasta que aparezca el acceso.
    // Cerrar antes haría competir el Atrás del panel con la redirección.
    if (!(await salir())) panel.close();
  };
}
