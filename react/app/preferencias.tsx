import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ADMIN, DEMO, get, set } from '../../almacen.js';
import { apple } from './fechas';
import { Presencia } from './transiciones';

const temas = [
  { id: 'azul', nombre: 'Azul', color: '#13243a' },
  { id: 'claro', nombre: 'Claro', color: '#faf6ef' },
  { id: 'noche', nombre: 'Noche', color: '#0e151f' },
];
const tamanos = ['Normal', 'Grande', 'Muy grande'];
type Panel = 'aspecto' | 'instalar' | null;
type Oferta = Event & { prompt: () => Promise<void> };
let oferta: Oferta | undefined;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  oferta = e as Oferta;
});
const instalada = () =>
  matchMedia('(display-mode:standalone)').matches ||
  !!(navigator as Navigator & { standalone?: boolean }).standalone;

function Hoja({
  titulo,
  cerrar,
  children,
}: {
  titulo: string;
  cerrar: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const d = ref.current!;
    d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog
      id="opciones"
      aria-labelledby="nombre-panel"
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
      <div className="titulo-panel">
        <h2 id="nombre-panel">{titulo}</h2>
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

export function usePreferencias() {
  const [tema, elegirTema] = useState(() => temas.find((t) => t.id === get('tema')) || temas[0]);
  const [tam, elegirTam] = useState(() =>
    [1, 2].includes(Number(get('letra'))) ? Number(get('letra')) : 0,
  );
  const [panel, abrir] = useState<Panel>(null);
  const [enInicio, instalar] = useState(instalada);
  const cerrar = () => abrir(null);
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const t of temas) root.classList.toggle(t.id, t === tema);
    root.dataset.tamano = String(tam);
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', tema.color);
    set('tema', tema.id);
    set('letra', String(tam));
  }, [tam, tema]);
  useEffect(() => {
    function instaladaAhora() {
      instalar(true);
      oferta = undefined;
      abrir(null);
    }
    window.addEventListener('appinstalled', instaladaAhora);
    return () => window.removeEventListener('appinstalled', instaladaAhora);
  }, []);
  async function ayuda() {
    if (oferta) {
      const nativa = oferta;
      oferta = undefined;
      try {
        await nativa.prompt();
        return;
      } catch {
        /* Mostrar los pasos manuales. */
      }
    }
    abrir('instalar');
  }
  const boton = !enInicio && !DEMO && (
    <button type="button" className="instalar" onClick={ayuda}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
        <path d="M11 18.5h2" />
      </svg>
      Instalar en el móvil
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="m9 6 6 6-6 6" />
      </svg>
    </button>
  );
  const modal = (
    <Presencia>
      {panel && (
        <Hoja titulo={panel === 'aspecto' ? 'Aspecto' : 'Instalar en el móvil'} cerrar={cerrar}>
          {panel === 'aspecto' ? (
            <>
              <fieldset>
                <legend>Tamaño de letra</legend>
                <div className="opciones">
                  {tamanos.map((nombre, i) => (
                    <button
                      type="button"
                      key={nombre}
                      aria-pressed={i === tam}
                      onClick={() => elegirTam(i)}
                    >
                      <strong aria-hidden="true">A</strong>
                      {nombre}
                    </button>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Color de fondo</legend>
                <div className="opciones">
                  {temas.map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      aria-pressed={t === tema}
                      onClick={() => elegirTema(t)}
                    >
                      <i style={{ background: t.color }} />
                      {t.nombre}
                    </button>
                  ))}
                </div>
              </fieldset>
              {boton}
            </>
          ) : (
            <>
              <p>Abre el enlace de {ADMIN ? 'administración' : 'las familias'} en el móvil.</p>
              <details open={apple}>
                <summary>iPhone o iPad</summary>
                <ol>
                  <li>
                    Abre esta página en <b>Safari</b>.
                  </li>
                  <li>
                    Pulsa <b>Compartir</b>.
                  </li>
                  <li>
                    Elige <b>Añadir a pantalla de inicio</b> y pulsa <b>Añadir</b>.
                  </li>
                </ol>
              </details>
              <details open={!apple}>
                <summary>Android</summary>
                <ol>
                  <li>
                    Abre esta página en <b>Chrome</b>.
                  </li>
                  <li>
                    Pulsa los <b>tres puntos</b>.
                  </li>
                  <li>
                    Elige <b>Instalar aplicación</b> o <b>Añadir a pantalla de inicio</b>.
                  </li>
                </ol>
              </details>
            </>
          )}
        </Hoja>
      )}
    </Presencia>
  );
  return { mostrar: () => abrir('aspecto'), boton, modal };
}
