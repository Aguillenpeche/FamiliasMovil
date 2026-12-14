// La carga dinámica permite pintar la portada incluso si el CSS principal tarda.
import('./main').catch(() => {
  const portada = document.getElementById('inicio');
  if (!portada) return;
  portada.classList.add('fallo');
  portada.setAttribute('aria-label', 'No se ha podido abrir Familias');
  portada.querySelector('a')!.hidden = false;
});
