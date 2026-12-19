// En una pantalla táctil el teclado puede cerrarse antes del clic sintetizado.
// Activar el botón al terminar un toque breve sin desplazamiento. Mantener el
// clic normal para ratón, teclado y tecnologías de asistencia.
export function escucharToque(boton, enviar) {
  let inicio = null;
  let ultimoToque = -Infinity;
  function empezar(e) {
    inicio = null;
    if (boton.disabled || e.touches.length !== 1) return;
    const t = e.touches[0];
    inicio = { id: t.identifier, x: t.clientX, y: t.clientY, tiempo: e.timeStamp };
  }
  function cancelar() { inicio = null; }
  function coincide(t) {
    return inicio && t && t.identifier === inicio.id &&
      Math.hypot(t.clientX - inicio.x, t.clientY - inicio.y) <= 12;
  }
  function mover(e) {
    if (e.touches.length !== 1 || !coincide(e.touches[0])) cancelar();
  }
  function terminar(e) {
    const t = e.changedTouches[0];
    const valido = !boton.disabled && !e.touches.length && coincide(t) &&
      e.timeStamp - inicio.tiempo < 850;
    cancelar();
    if (!valido) return;
    const r = boton.getBoundingClientRect();
    if (t.clientX < r.left || t.clientX > r.right || t.clientY < r.top || t.clientY > r.bottom) return;
    if (e.cancelable) e.preventDefault();
    ultimoToque = e.timeStamp;
    enviar();
  }
  function clic(e) {
    // Solo consumir el clic que el navegador genera tras este mismo toque.
    if (e.detail > 0 && e.timeStamp >= ultimoToque && e.timeStamp - ultimoToque < 600) {
      e.preventDefault();
      e.stopPropagation();
    }
  }
  boton.addEventListener('touchstart', empezar, { passive: true });
  boton.addEventListener('touchmove', mover, { passive: true });
  boton.addEventListener('touchcancel', cancelar);
  boton.addEventListener('touchend', terminar, { passive: false });
  boton.addEventListener('click', clic, true);
  return () => {
    boton.removeEventListener('touchstart', empezar);
    boton.removeEventListener('touchmove', mover);
    boton.removeEventListener('touchcancel', cancelar);
    boton.removeEventListener('touchend', terminar);
    boton.removeEventListener('click', clic, true);
  };
}
