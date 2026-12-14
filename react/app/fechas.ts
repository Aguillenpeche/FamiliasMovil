export const apple =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const tactil = apple || matchMedia('(pointer:coarse)').matches;

function mostrar(input: HTMLInputElement) {
  const texto = input.closest('.fecha-movil')?.querySelector('span');
  if (!texto) return;
  texto.textContent =
    input.type === 'time'
      ? input.value.slice(0, 5) || '– – : – –'
      : input.value.split('-').reverse().join('/') || 'dd/mm/aaaa';
  texto.classList.toggle('sin-valor', !input.value);
}
export function prepararFechas(main: HTMLElement) {
  main.querySelectorAll<HTMLInputElement>('.fecha-movil input').forEach(mostrar);
}
for (const evento of ['input', 'change'])
  document.addEventListener(evento, (e) => {
    if (e.target instanceof HTMLInputElement && ['date', 'time'].includes(e.target.type))
      mostrar(e.target);
  });
document.addEventListener('reset', (e) => {
  const form = e.target;
  if (form instanceof HTMLFormElement) requestAnimationFrame(() => prepararFechas(form));
});
