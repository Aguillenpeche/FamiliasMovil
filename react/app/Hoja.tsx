import { useLayoutEffect, useRef, type ReactNode } from 'react';

// Como en las apps nativas, el oscurecido cubre también la barra de estado (la hora y la batería).
// Según la versión, iOS pinta esa franja con theme-color o con el fondo de html y body (iOS 26).
// Se oscurecen los tres con el mismo tono que dialog::backdrop (#050e1d al 71 %) y se
// devuelven a su estado al cerrar.
const OSCURO = [5, 14, 29],
  OPACIDAD = 0xb5 / 255;
let abiertas = 0,
  original = '',
  ultimo = '',
  animacion = 0;
function rgb(hex: string) {
  const h = hex.replace('#', '');
  const n = parseInt(h.length === 3 ? h.replace(/./g, '$&$&') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mezcla(base: number[], t: number) {
  return '#' + base.map((c, i) => Math.round(c + (OSCURO[i] - c) * OPACIDAD * t).toString(16).padStart(2, '0')).join('');
}
function barraDeEstado(oscurecer: boolean) {
  const meta = document.querySelector<HTMLMetaElement>('meta[name=theme-color]');
  if (!meta) return;
  if (oscurecer && !original) original = meta.content;
  // Si se cambió el fondo en Aa con la hoja abierta, se vuelve al color nuevo.
  if (!oscurecer && ultimo && meta.content !== ultimo) original = meta.content;
  if (!/^#[\da-f]{3,6}$/i.test(original)) return;
  const base = rgb(original);
  cancelAnimationFrame(animacion);
  const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inicio = performance.now(),
    dura = reducir ? 0 : oscurecer ? 245 : 185;
  const paso = (ahora: number) => {
    const p = dura ? Math.min(1, (ahora - inicio) / dura) : 1;
    const color = mezcla(base, oscurecer ? p : 1 - p);
    meta.content = ultimo = color;
    document.documentElement.style.backgroundColor = color;
    document.body.style.backgroundColor = color;
    if (p < 1) animacion = requestAnimationFrame(paso);
    else if (!oscurecer) {
      meta.content = original;
      original = ultimo = '';
      document.documentElement.style.backgroundColor = '';
      document.body.style.backgroundColor = '';
    }
  };
  animacion = requestAnimationFrame(paso);
}

type Propiedades = {
  id: string;
  titulo: string;
  cerrar: () => void;
  clase?: string;
  children: ReactNode;
};

// El diálogo nativo se encarga de aislar el foco del formulario que queda detrás.
export function Hoja({ id, titulo, cerrar, clase, children }: Propiedades) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    const anterior = document.activeElement;
    d.showModal();
    if (abiertas++ === 0) barraDeEstado(true);
    d.querySelector<HTMLElement>('[role=listbox]')?.focus({ preventScroll: true });
    // Al abrir el teclado en iOS solo se reduce la parte visible del documento.
    const vv = window.visualViewport;
    function ajustar() {
      if (!vv) return;
      d.style.setProperty('--alto-visible', Math.floor(vv.height) + 'px');
      d.style.setProperty(
        '--teclado',
        Math.max(0, window.innerHeight - vv.offsetTop - vv.height) + 'px',
      );
    }
    ajustar();
    vv?.addEventListener('resize', ajustar);
    vv?.addEventListener('scroll', ajustar);
    return () => {
      vv?.removeEventListener('resize', ajustar);
      vv?.removeEventListener('scroll', ajustar);
      d.close();
      if (--abiertas === 0) barraDeEstado(false);
      if (anterior instanceof HTMLButtonElement && anterior.isConnected)
        anterior.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      id={id}
      className={clase}
      aria-labelledby={id + '-titulo'}
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        cerrar();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const r = e.currentTarget.getBoundingClientRect();
        if (e.clientY < r.top || e.clientY > r.bottom || e.clientX < r.left || e.clientX > r.right)
          cerrar();
      }}
    >
      <span className="color-estado-dialogo" aria-hidden="true" />
      <div className="titulo-panel">
        <h2 id={id + '-titulo'}>{titulo}</h2>
        <button aria-label="Cerrar" type="button" onClick={cerrar}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m6 6 12 12M6 18 18 6" />
          </svg>
        </button>
      </div>
      {children}
    </dialog>
  );
}
