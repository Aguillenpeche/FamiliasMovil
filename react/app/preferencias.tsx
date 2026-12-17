import { version } from '../package.json';
import { useEffect, useLayoutEffect, useState } from 'react';
import { alVolverDelPanel } from './navegacion.js';
import { Hoja } from './Hoja';
import { ADMIN, DEMO, get, set } from '../../almacen.js';
import { apple } from './fechas';
import { Presencia } from './transiciones';
import { temaInicial, temas } from './temas.js';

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

export function usePreferencias() {
  const [tema, elegirTema] = useState(() => temaInicial(get('tema')));
  const [tam, elegirTam] = useState(() =>
    [1, 2].includes(Number(get('letra'))) ? Number(get('letra')) : 0,
  );
  const [panel, abrir] = useState<Panel>(null);
  const [enInicio, instalar] = useState(instalada);
  const cerrar = () => abrir(null);
  const abierto = panel !== null;
  useLayoutEffect(() => {
    if (abierto) return alVolverDelPanel(() => abrir(null));
  }, [abierto]);
  useLayoutEffect(() => {
    const root = document.documentElement;
    for (const t of temas) root.classList.toggle(t.id, t === tema);
    const color = document.querySelector<HTMLMetaElement>('meta[name=theme-color]');
    if (color && color.content !== tema.color) color.content = tema.color;
    document.querySelector('meta[name=color-scheme]')?.setAttribute('content', tema.id === 'noche' ? 'dark' : 'light');
    set('tema', tema.id);
  }, [tema]);
  useLayoutEffect(() => {
    document.documentElement.dataset.tamano = String(tam);
    set('letra', String(tam));
  }, [tam]);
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
        <Hoja
          id="opciones"
          titulo={panel === 'aspecto' ? 'Aspecto' : 'Instalar en el móvil'}
          cerrar={cerrar}
        >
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
              <small className="version-app">Versión {version}</small>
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
