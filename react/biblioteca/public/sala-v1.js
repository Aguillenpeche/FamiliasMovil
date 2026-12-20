// Cabecera de Biblioteca y de su panel. Solo conserva preferencias visuales.
(() => {
  const html = document.documentElement;
  const panel = html.dataset.sala === 'panel';
  const base = panel ? 'biblioteca.panel.' : 'biblioteca.lectura.';
  const fondos = ['Auto', 'Blanco', 'Claro', 'Noche'];
  const letras = ['Normal', 'Grande', 'Muy grande'];
  const colores = { Blanco: '#ffffff', Claro: '#faf6ef', Noche: '#0e151f' };
  const medio = window.matchMedia('(prefers-color-scheme: dark)');
  function guardado(clave, opciones) {
    try {
      const eleccion = localStorage.getItem(base + clave);
      if (opciones.includes(eleccion)) return eleccion;
    } catch {}
    return opciones[0];
  }
  let tema = guardado('fondo', fondos);
  let letra = guardado('letra', letras);
  const barra = document.getElementById('barra-bib');
  barra.innerHTML = `<div class="barra-interior">
    <svg class="logo-sala" width="34" height="34" viewBox="50 42 76 94" aria-hidden="true"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M58 50h50a8 8 0 0 1 8 8v70H66a8 8 0 0 1-8-8z" stroke="var(--tinta)"/><path d="M58 120a8 8 0 0 0 8 8h50" stroke="var(--tinta)"/><path d="M96 50v34l8-7 8 7V50" fill="#e0ad55" stroke="#e0ad55" stroke-width="4"/></g></svg>
    <div class="nombre-sala">Biblioteca${panel ? '<small>Administración</small>' : ''}</div>
    <div id="acciones-barra"></div>
    <button class="aa" type="button" aria-label="Aspecto y tamaño de letra" aria-haspopup="dialog">Aa</button>
  </div>`;
  const opciones = document.createElement('dialog');
  opciones.className = 'aspecto';
  opciones.setAttribute('aria-labelledby', 'titulo-aspecto');
  opciones.innerHTML = `<div class="fila-aa"><h2 id="titulo-aspecto">Aspecto</h2>
    <button type="button" class="cerrar-aa" aria-label="Cerrar"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2"><path d="m6 6 12 12M6 18 18 6"/></svg></button></div>
    <fieldset><legend>Tamaño de letra</legend><div class="muestras">
    ${letras.map((n,i)=>`<button data-letra="${n}"><strong aria-hidden="true" style="font-size:${17+i*4}px">A</strong>${n}</button>`).join('')}</div></fieldset>
    <fieldset><legend>Color de fondo</legend><div class="muestras fondos">
    ${fondos.map(n=>`<button data-fondo="${n}"><i aria-hidden="true" style="background:${colores[n]||'linear-gradient(135deg,#fff 49%,#0e151f 51%) border-box no-repeat'}"></i>${n}</button>`).join('')}</div></fieldset>
    <p class="pista-aa">Auto sigue el modo claro u oscuro del dispositivo.</p>`;
  document.body.append(opciones);
  function aplicar() {
    const fondo = tema === 'Auto' ? (medio.matches ? 'Noche' : 'Blanco') : tema;
    html.dataset.fondo = fondo.toLowerCase();
    html.dataset.tamano = String(letras.indexOf(letra));
    document.querySelector('meta[name=theme-color]').content = colores[fondo];
    document.querySelector('meta[name=color-scheme]').content = fondo === 'Noche' ? 'dark' : 'light';
    for (const b of opciones.querySelectorAll('.muestras button')) {
      b.setAttribute('aria-pressed', String(b.dataset.fondo === tema || b.dataset.letra === letra));
    }
  }
  function volver() {
    if (document.hidden) return;
    aplicar();
  }
  aplicar();
  medio.addEventListener('change', volver);
  window.addEventListener('pageshow', volver);
  document.addEventListener('visibilitychange', volver);
  barra.querySelector('.aa').onclick = () => opciones.showModal();
  opciones.querySelector('.cerrar-aa').onclick = () => opciones.close();
  opciones.addEventListener('click', e => {
    const b = e.target.closest('.muestras button');
    if (!b) return;
    const nombre = b.dataset.letra ? 'letra' : 'fondo';
    if (nombre === 'letra') letra = b.dataset.letra;
    else tema = b.dataset.fondo;
    try { localStorage.setItem(base + nombre, b.dataset[nombre]); } catch {}
    aplicar();
  });
  document.addEventListener('click',e=>{
    if (!(e.target instanceof HTMLDialogElement) || !e.target.matches('.aspecto, .ayuda-panel')) return;
    const r=e.target.getBoundingClientRect();
    if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)e.target.close();
  });
  // Un dedo desplaza la página. Los campos conservan cursor, selección y pegado.
  const eventos = { passive:false, capture:true };
  function cancelar(e) { if (e.cancelable) e.preventDefault(); }
  for (const nombre of ['gesturestart','gesturechange']) document.addEventListener(nombre,cancelar,eventos);
  for (const nombre of ['touchstart','touchmove']) {
    document.addEventListener(nombre,e=>{if(e.touches.length>1)cancelar(e)},eventos);
  }
  document.addEventListener('selectstart',e=>{
    const origen=e.target.nodeType===3?e.target.parentElement:e.target;
    if(!origen?.closest?.('input,textarea,[contenteditable="true"],.telefono.copiable'))cancelar(e);
  },eventos);
  document.addEventListener('dragstart',e=>{if(e.target.closest?.('img,a'))cancelar(e)},eventos);
})();

// La pantalla de apertura queda fuera de las dos raíces de React.
document.body.insertAdjacentHTML('afterbegin', `<div id="apertura" hidden role="status" aria-label="Abriendo">
  <div class="identidad-inicial">
    <svg  viewBox="50 42 76 94" aria-hidden="true"><g fill="none" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"><path d="M58 50h50a8 8 0 0 1 8 8v70H66a8 8 0 0 1-8-8z" stroke="currentColor"/><path d="M58 120a8 8 0 0 0 8 8h50" stroke="currentColor"/><path d="M96 50v34l8-7 8 7V50" fill="#e0ad55" stroke="#e0ad55" stroke-width="4"/></g></svg>
    <div class="nombre-inicial">Biblioteca<small>Administración</small></div>
    <a hidden href="" class="reintento-inicial">Volver a intentar</a>
  </div>
</div>`);
(() => {
  const html = document.documentElement;
  const inicio = document.getElementById('apertura');
  if (!inicio) return;
  let tema;
  try { tema = localStorage.getItem((html.dataset.sala === 'panel' ? 'biblioteca.panel.' : 'biblioteca.lectura.') + 'fondo'); } catch {}
  const sistema = matchMedia('(prefers-color-scheme: dark)');
  const elegido = String(tema || 'auto').toLowerCase();
  function pintar() {
    const fondo = ['claro', 'blanco', 'noche'].includes(elegido)
      ? elegido : sistema.matches ? 'noche' : 'blanco';
    inicio.dataset.aspecto = fondo;
    const meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.content = fondo === 'noche' ? '#0e151f' : fondo === 'claro' ? '#faf6ef' : '#ffffff';
  }
  pintar();
  sistema.addEventListener('change', pintar);
  html.dataset.abriendo = '';
  inicio.hidden = false;
  let reloj, comienzo, preparada = false;
  const reintento = inicio.querySelector('a');
  const aviso = setTimeout(() => { reintento.hidden = false; }, 10000);
  const cambios = new MutationObserver(comprobar);
  cambios.observe(document.body, { childList: true, subtree: true });
  function terminar() {
    clearTimeout(reloj);
    clearTimeout(aviso);
    cambios.disconnect();
    sistema.removeEventListener('change', pintar);
    document.removeEventListener('visibilitychange', terminar);
    window.removeEventListener('keydown', terminar, true);
    inicio.remove();
    html.dataset.mostrando = '';
    delete html.dataset.abriendo;
    setTimeout(() => { delete html.dataset.mostrando; }, 250);
  }
  function revelar() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden) return terminar();
    inicio.addEventListener('transitionend', (e) => {
      if (e.target === inicio && e.propertyName === 'opacity') terminar();
    });
    inicio.classList.add('salida');
    reloj = setTimeout(terminar, 390);
  }
  // Esperar al primer contenido de la interfaz, nunca a los datos del usuario.
  function comprobar() {
    if (preparada || !document.querySelector('#biblioteca>:not(.inicio-biblioteca), #raiz>:not(.espera-panel)')) return;
    if (comienzo === undefined && !document.hidden) return;
    preparada = true;
    cambios.disconnect();
    clearTimeout(aviso);
    reintento.hidden = true;
    if (document.hidden) return terminar();
    inicio.addEventListener('click', terminar);
    window.addEventListener('keydown', terminar, true);
    document.addEventListener('visibilitychange', terminar);
    reloj = setTimeout(revelar, Math.max(0, 800 - (performance.now() - comienzo)));
  }
  requestAnimationFrame(() => {
    if (!inicio.isConnected) return;
    comienzo = performance.now();
    inicio.style.setProperty('--alto-inicial', inicio.clientHeight + 'px');
    comprobar();
  });
  comprobar();
})();
