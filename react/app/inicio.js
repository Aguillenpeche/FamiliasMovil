// La descarga y la lectura de la sesión cuentan como tiempo de portada.
const permanencia = 1600;
const fundido = 900;
const desfase = 140;

/** @param {HTMLElement} app */
export function retirarPortada(app, error = false) {
  const portada = document.getElementById('inicio');
  if (!portada) return;
  const marca = portada.querySelector('div');
  const reducir = matchMedia('(prefers-reduced-motion: reduce)');
  if (error || reducir.matches || !portada.animate || !marca?.animate) {
    app.inert = false;
    portada.remove();
    return;
  }
  if (app.inert || portada.inert) return;
  const ahora = performance.now();
  const inicio =
    performance.getEntriesByName('first-contentful-paint', 'paint')[0]?.startTime ||
    performance.getEntriesByType('navigation')[0]?.domInteractive ||
    ahora;
  const espera = Math.max(0, permanencia - (ahora - inicio));

  // Primero se desvanece la marca para que no se mezcle con el texto de la app.
  const opacidad = [{ opacity: 1 }, { opacity: 0 }];
  const opciones = { easing: 'cubic-bezier(0.42, 0, 0.38, 1)', fill: 'both' };
  const logo = marca.animate(opacidad, { ...opciones, delay: espera, duration: 540 });
  const fondo = portada.animate(opacidad, {
    ...opciones,
    delay: espera + desfase,
    duration: fundido - desfase,
  });

  // Evitar pulsaciones en controles que todavía no se ven.
  app.inert = true;
  portada.querySelector('.ayuda-inicio')?.remove();
  function activar() {
    app.inert = false;
    portada.inert = true;
  }
  function terminar() {
    activar();
    portada.remove();
    reducir.removeEventListener('change', terminar);
  }
  logo.onfinish = activar;
  fondo.onfinish = fondo.oncancel = terminar;
  reducir.addEventListener('change', terminar);
}
