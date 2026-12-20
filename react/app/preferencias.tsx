import { version } from '../package.json';
import { useEffect, useLayoutEffect, useState } from 'react';
import { alVolverDelPanel } from './navegacion.js';
import { Hoja } from './Hoja';
import { ADMIN, DEMO, get, set } from '../../almacen.js';
import { apple } from './fechas';
import { temaEfectivo, temaInicial, temas } from './temas.js';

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
  const [tema, elegirTema] = useState(() => temaInicial(get('tema') ?? 'auto'));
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
    const sistema = tema.id === 'auto' ? window.matchMedia?.('(prefers-color-scheme: dark)') : null;
    const color = document.querySelector<HTMLMetaElement>('meta[name=theme-color]');
    const esquema = document.querySelector<HTMLMetaElement>('meta[name=color-scheme]');
    function aplicar() {
      const fondo = temaEfectivo(tema, !!sistema?.matches);
      for (const t of temas) root.classList.toggle(t.id, t === fondo);
      if (color && color.content !== fondo.color) color.content = fondo.color;
      const modo = fondo.id === 'noche' ? 'dark' : 'light';
      if (esquema && esquema.content !== modo) esquema.content = modo;
    }
    aplicar();
    set('tema', tema.id);
    if (!sistema) return;
    // Al volver a una PWA suspendida, iOS puede haber cambiado de modo.
    sistema.addEventListener('change', aplicar);
    window.addEventListener('pageshow', aplicar);
    document.addEventListener('visibilitychange', aplicar);
    return () => {
      sistema.removeEventListener('change', aplicar);
      window.removeEventListener('pageshow', aplicar);
      document.removeEventListener('visibilitychange', aplicar);
    };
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
    <>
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
                <div className="opciones fondos">
                  {temas.map((t) => (
                    <button
                      type="button"
                      key={t.id}
                      aria-label={t.id === 'auto' ? 'Auto, según el modo claro u oscuro del dispositivo' : undefined}
                      aria-pressed={t === tema}
                      onClick={() => elegirTema(t)}
                    >
                      <i aria-hidden="true" style={{ background: t.color }} />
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
    </>
  );
  return { mostrar: () => abrir('aspecto'), boton, modal };
}
