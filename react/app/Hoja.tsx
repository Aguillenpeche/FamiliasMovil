import { useLayoutEffect, useRef, type ReactNode } from 'react';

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
