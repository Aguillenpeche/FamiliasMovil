import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import './pagina.css';

export const AspectoPagina = createContext<() => void>(() => {});
type Props = {
  id: string;
  titulo: string;
  subtitulo?: string;
  clase?: string;
  volver: () => void;
  salida?: RefObject<((continuar: () => void) => void) | null>;
  children: ReactNode;
};

// Las páginas ocupan el documento. La anterior queda fuera de la vista, conservando
// borradores y posición. El historial solo guarda un identificador de navegación.
export function Pagina({ id, titulo, subtitulo, clase = '', volver, salida, children }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  const aspecto = useContext(AspectoPagina);
  const [origen] = useState(() => ({
    y: window.scrollY,
    foco: document.activeElement,
    nombre: document.title,
    marca: crypto.randomUUID(),
  }));
  function atras() {
    if (salida?.current) salida.current(volver);
    else volver();
  }
  const retroceder = useRef(atras);
  useLayoutEffect(() => {
    retroceder.current = atras;
  });
  useLayoutEffect(() => {
    const nodo = panel.current!;
    const modo = history.scrollRestoration;
    const anotar = () => {
      try {
        history.scrollRestoration = 'manual';
        history.pushState({ paginaFamilias: origen.marca }, '');
      } catch {
        /* En vistas sin historial sigue disponible Volver. */
      }
    };
    anotar();
    document.title = titulo + ' · Familias';
    window.scrollTo(0, 0);
    nodo.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    function retroceso() {
      if (nodo.nextElementSibling || history.state?.paginaFamilias === origen.marca) return;
      // Si hay texto, el editor debe poder rechazar el retroceso del navegador.
      if (salida?.current) anotar();
      retroceder.current();
    }
    window.addEventListener('popstate', retroceso);
    return () => {
      window.removeEventListener('popstate', retroceso);
      if (history.state?.paginaFamilias === origen.marca) history.back();
      history.scrollRestoration = modo;
      document.title = origen.nombre;
      requestAnimationFrame(() => {
        if (origen.foco instanceof HTMLElement && origen.foco.isConnected)
          origen.foco.focus({ preventScroll: true });
        window.scrollTo(0, origen.y);
      });
    };
  }, [origen, salida, titulo]);
  return createPortal(
    <div ref={panel} id={id} className={'pagina-grupo ' + clase}>
      <header className="bar">
        <div className="barra atras">
          <span className="back">
            <button type="button" className="volver" onClick={atras} aria-label="Volver">
              <svg className="trazo" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m15 4-8 8 8 8" />
              </svg>
              <span>Volver</span>
            </button>
          </span>
          <h1 className="bt dos" id={id + '-titulo'} tabIndex={-1}>
            <span>{titulo}</span>
            {subtitulo && <small>{subtitulo}</small>}
          </h1>
          <button
            type="button"
            className="aa"
            onClick={aspecto}
            aria-label="Aspecto y tamaño de letra"
            aria-haspopup="dialog"
          >
            Aa
          </button>
        </div>
      </header>
      <main className="pagina-contenido" aria-labelledby={id + '-titulo'}>
        {children}
      </main>
    </div>,
    document.getElementById('paginas')!,
  );
}
