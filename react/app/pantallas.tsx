import { AbrirTienda, esBiblioteca, accesoTienda } from './Tienda';
import { admiteVia, elegirVia, viaAlternativa, viaPreparada, otraVia } from './acceso.js';
import { normalizar } from './opciones.js';
import { conectarEntrada } from './toque-acceso.js';
import { flushSync } from 'react-dom';
import { useLayoutEffect, useState, useRef, type ReactNode } from 'react';
import { Claves, MiContrasena } from './Claves';
import { ADMIN, DEMO, INDIVIDUAL } from '../../almacen.js';
import { IC } from '../../iconos.js';
import { entrar, copias } from './grupo.js';
import { Copias } from './Copias.jsx';
import { Pagina, AspectoPagina } from './Pagina';
import './copias.css';
import { Icono } from './plantillas';
import { usePreferencias } from './preferencias';

type Familia = { id: string; nombre: string };
type Pestana = { id: string; label: string; svg: string; count: number };
export type Pantalla = {
  view: string;
  title: string;
  inside: boolean;
  section: string;
  sub: string;
  group: string;
  day: string;
  families: Familia[];
  school: boolean;
  tabs: Pestana[];
  html: string;
  form: string | null;
  error: string;
  version: number;
};
const marca = (
  <svg
    viewBox="1 21 98 68"
    aria-hidden="true"
    className="barrio"
    fill="none"
    stroke="currentColor"
    strokeWidth="7.5"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M30 84H6V56l15-12 9 7.2M70 84h24V56L79 44l-9 7.2" />
    <path d="M30 84V44l20-18 20 18v40Z" />
    <g fill="var(--gold)" stroke="none">
      <rect x="16" y="62" width="10" height="10" rx="2" />
      <rect x="74" y="62" width="10" height="10" rx="2" />
      <path d="M43 84V68a7 7 0 0 1 14 0v16Z" />
    </g>
  </svg>
);

function Cabecera({
  m,
  formulario,
  aspecto,
}: {
  m: Pantalla;
  formulario: string;
  aspecto: () => void;
}) {
  const volver = !!formulario || m.view === 'detalle';
  const portada = !volver && (!m.inside || m.view === 'tablon');
  const texto = formulario || m.title;
  return (
    <header className="bar" id="barra">
      <div className={volver ? 'barra atras' : 'barra'}>
        <span className="back">
          {volver && (
            <button className="volver" data-a={formulario ? 'form-cerrar' : 'det-cerrar'}>
              {!formulario && (
                <svg className="trazo" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="m15 4-8 8 8 8" />
                </svg>
              )}
              {formulario ? 'Cancelar' : 'Volver'}
            </button>
          )}
        </span>
        {portada ? (
          <span className="bt marca">
            {marca}
            <span>Familias{m.inside && <small>{m.sub}</small>}</span>
          </span>
        ) : (
          <span className="bt dos" title={texto}>
            <span>{texto}</span>
            <small>{m.sub}</small>
          </span>
        )}
        <button
          className="aa"
          type="button"
          aria-label="Aspecto y tamaño de letra"
          aria-haspopup="dialog"
          onClick={aspecto}
        >
          Aa
        </button>
      </div>
    </header>
  );
}
function BarraInferior({ m }: { m: Pantalla }) {
  return (
    <nav
      className="tabs"
      aria-label="Secciones"
      style={{ gridTemplateColumns: `repeat(${m.tabs.length},minmax(0,1fr))` }}
    >
      {m.tabs.map((t) => (
        <a
          key={t.id}
          href="#"
          data-a="ir"
          data-v={t.id}
          aria-current={m.section === t.id ? 'page' : undefined}
          className={[m.section === t.id ? 'on' : '', t.count ? 'hay' : ''].join(' ').trim()}
        >
          <Icono svg={t.svg} />
          <span>{t.label}</span>
          <b className="nb">{t.count > 9 ? '9+' : t.count || ''}</b>
        </a>
      ))}
    </nav>
  );
}
function Acceso({ instalar, avisoInicial }: { instalar: ReactNode; avisoInicial: string }) {
  const [alternativa, marcarVia] = useState(viaAlternativa);
  const [visible, mostrar] = useState(false);
  const [ocupado, esperar] = useState(false);
  const [error, avisar] = useState(avisoInicial);
  const enviando = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (esBiblioteca) void viaPreparada.then(() => marcarVia(viaAlternativa()));
    if (input.current && boton.current)
      return conectarEntrada(input.current, boton.current, () => void enviar());
  }, []);
  async function enviar() {
    const campo = input.current;
    if (!campo || enviando.current) return;
    const clave = campo.value;
    if (!clave.trim()) {
      flushSync(() => avisar('Introduce tu contraseña.'));
      campo.focus({ preventScroll: true });
      campo.scrollIntoView({ block: 'center', behavior: 'instant' });
      return;
    }
    enviando.current = true;
    try {
      // Pintar la respuesta al toque antes de cerrar el teclado o pedir la sesión.
      flushSync(() => { esperar(true); avisar(''); });
      campo.blur();
      const aviso = await entrar(clave);
      if (esBiblioteca) marcarVia(viaAlternativa());
      if (aviso && campo.isConnected) avisar(aviso);
    } catch {
      if (campo.isConnected) avisar('No se ha podido abrir el grupo. Vuelve a intentarlo.');
    } finally {
      enviando.current = false;
      if (campo.isConnected) esperar(false);
    }
  }
  return (
    <section className="entrada" aria-labelledby="saludo">
      <div className="portico">
        <div className="panorama" aria-hidden="true" />
        <div className="interior">
          <p className="rotulo">{ADMIN ? 'Administración' : esBiblioteca ? 'Biblioteca de Familias' : accesoTienda ? 'Tienda de Familias' : 'Acceso al grupo'}</p>
          <h1 id="saludo">{ADMIN ? 'Panel del grupo' : accesoTienda && !esBiblioteca ? 'El Berrueco' : 'Bienvenidos'}</h1>
          <form data-f="entrar" method="post" noValidate aria-busy={ocupado}>
            <label htmlFor="clave">{ADMIN ? 'Contraseña de Administración' : INDIVIDUAL ? 'Contraseña de tu familia' : 'Clave del grupo'}</label>
            <div className="campo-clave">
              <svg viewBox="0 0 24 24" aria-hidden="true" className="trazo">
                <rect x="4" y="10" width="16" height="11" rx="3" />
                <path d="M7 10V7a5 5 0 0 1 10 0v3M12 14v3" />
              </svg>
              <input
                ref={input}
                type={visible ? 'text' : 'password'}
                id="clave"
                placeholder={INDIVIDUAL ? 'Escribe tu contraseña' : 'XXXX-XXXX'}
                required
                readOnly={ocupado}
                autoComplete={INDIVIDUAL ? "current-password" : "off"}
                spellCheck={false}
                autoCapitalize={INDIVIDUAL ? "none" : "characters"}
                autoCorrect="off"
                enterKeyHint="go"
                aria-describedby="ayuda error-clave"
                aria-invalid={!!error}
                onInput={(e) => {
                  if ((e.nativeEvent as InputEvent).inputType === 'insertText' && !enviando.current) avisar('');
                }}
              />
              <button
                type="button"
                disabled={ocupado}
                aria-label={visible ? 'Ocultar clave' : 'Mostrar clave'}
                aria-pressed={visible}
                onClick={() => mostrar(!visible)}
              >
                <svg viewBox="0 0 24 24" className="trazo" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {visible && <path d="m3 3 18 18" />}
                </svg>
              </button>
            </div>
            <p role="alert" id="error-clave" aria-atomic="true">
              {error}
            </p>
            <button ref={boton} type="button" className="btn entrar" disabled={ocupado}>
              <span aria-live="polite">{ocupado ? 'Entrando…' : 'Entrar'}</span>
              <svg className="trazo" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 12h16m-6-6 6 6-6 6" />
              </svg>
            </button>
            {INDIVIDUAL && admiteVia && (
              <button type="button" className="via-grupo" role="switch" aria-checked={alternativa}
                disabled={ocupado} onClick={() => {
                  elegirVia(!alternativa);
                  marcarVia(!alternativa);
                  avisar('');
                  const url = new URL(location.href);
                  if (url.searchParams.has('via')) {
                    url.searchParams.set('via', alternativa ? 'directa' : 'alternativa');
                    history.replaceState(history.state, '', url.href);
                  }
                }}>
                <span>Conexión alternativa</span><span className="interruptor-via" aria-hidden="true" />
              </button>
            )}
            <p id="ayuda">
              {INDIVIDUAL && ADMIN ? (
                <a className="recuperacion" href="https://familias-el-berrueco.pages.dev/panel#cuenta" target="_blank" rel="noopener noreferrer">
                  Recuperar acceso de Administración
                </a>
              ) : INDIVIDUAL ? 'Puedes usar tu clave actual. Si aún no tienes acceso, pide una invitación.' :
                ADMIN ? 'Utiliza la clave de administración habitual.' : 'Si no tienes la clave, pídela a quien organiza el grupo.'}
            </p>
          </form>
        </div>
      </div>
      {instalar}
    </section>
  );
}

function Elegir({ m }: { m: Pantalla }) {
  const [consulta, escribir] = useState('');
  const filtro = normalizar(consulta);
  const lista = m.families.filter((f) => normalizar(f.nombre).includes(filtro));
  return (
    <>
      <section className="eleccion">
        <p className="rotulo">{m.group}</p>
        <h1>¿Cuál es tu familia?</h1>
      </section>
      {m.families.length > 6 && (
        <label className="buscar">
          <svg className="trazo" aria-hidden="true" viewBox="0 0 24 24">
            <circle cx="10.5" cy="10.5" r="7" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            type="search"
            aria-label="Buscar familia"
            placeholder="Buscar familia"
            autoComplete="off"
            value={consulta}
            onChange={(e) => escribir(e.target.value)}
          />
        </label>
      )}
      {lista.length ? (
        <div className="list propia">
          {lista.map((f) => (
            <a key={f.id} className="row" href="#" data-a="mifam" data-id={f.id}>
              <span className="casa">
                <Icono svg={IC.casa} />
              </span>
              <span className="t">{f.nombre}</span>
              <span className="ch" />
            </a>
          ))}
        </div>
      ) : (
        <div className="empty" role="status">
          {m.families.length ? (
            <>
              <b>No hay coincidencias</b>
              <button type="button" className="btn sec" onClick={() => escribir('')}>
                Mostrar todas
              </button>
            </>
          ) : (
            <>
              <b>Aún no hay familias</b>
              <p>Pide a quien organiza el grupo que añada la tuya.</p>
            </>
          )}
        </div>
      )}
      <p className="foot">
        <a href="#" data-a="salir">
          Salir
        </a>
      </p>
    </>
  );
}

function Portada({ m }: { m: Pantalla }) {
  return (
    <section className="portada" aria-labelledby="grupo">
      <p>
        <Icono svg={IC.cal} />
        {m.day}
      </p>
      <h1 id="grupo">{m.group}</h1>
      <div className="rapidos">
        {ADMIN ? (
          <>
            <button data-a="form" data-v="aviso">
              <Icono svg={IC.mas} />
              Nuevo aviso
            </button>
            <button data-a="qr">
              <Icono svg={IC.qr} />
              Código QR
            </button>
          </>
        ) : (
          <>
            <button data-a="det" data-t="agenda">
              <Icono svg={IC.cal} />
              Calendario
            </button>
            {m.school ? (
              <button data-a="abrir-cole">
                <Icono svg={IC.coche} />
                Colegio
              </button>
            ) : (
              <button data-a="ir" data-v="charlas">
                <Icono svg={IC.charla} />
                Charlas
              </button>
            )}
          </>
        )}
      </div>
    </section>
  );
}
function CambiarConexion() {
  if (!INDIVIDUAL || !admiteVia) return null;
  return <a className="cambiar-via" href={otraVia()}>
    {viaAlternativa() ? 'Usar la conexión habitual' : 'Usar la conexión alternativa'}
  </a>;
}
function Cargando({ error }: { error: string }) {
  if (!error || error === 'reconectando')
    return (
      <p className="espera apertura" role="status">
        <span className={error ? undefined : 'espera-breve'}>
          {error ? 'Volviendo a conectar…' : 'Conectando…'}
        </span>
        {error && <CambiarConexion />}
      </p>
    );
  const mensajes: Record<string, string> = {
    permiso: 'El servidor no ha autorizado el acceso al grupo.',
    sinconexion: 'La aplicación volverá a intentarlo cuando recuperes la conexión.',
    incompleto: 'Los datos del grupo han llegado incompletos. Inténtalo de nuevo.',
    servidor: 'El servidor no ha podido atender la solicitud. Inténtalo en unos instantes.',
  };
  return (
    <section className="empty fallo-apertura" role="alert">
      <h1>
        {error === 'permiso'
          ? 'Revisa el acceso'
          : error === 'sinconexion' ? 'Sin conexión' : 'No se ha podido abrir el grupo'}
      </h1>
      <p>{mensajes[error] || 'No hemos podido conectar con el servidor. Inténtalo de nuevo.'}</p>
      <button className="btn" data-a="actualizar">
        Reintentar
      </button>
      {error !== 'permiso' && error !== 'sinconexion' && <CambiarConexion />}
      <button className="instalar" data-a="salir">
        Volver a entrar
      </button>
    </section>
  );
}
function CopiasDelGrupo() {
  const [abierto, abrir] = useState(false);
  return (
    <>
      <button type="button" className="card ver ver-copias" onClick={() => abrir(true)}>
        <span>Copias de seguridad
          <small>{DEMO ? 'Demostración en este dispositivo' : 'Cada domingo · Crear o restaurar por fecha'}</small>
        </span>
        <span aria-hidden="true">›</span>
      </button>
        {abierto && (
          <Pagina id="copias" titulo="Copias de seguridad" subtitulo="Administración" volver={() => abrir(false)}>
            <Copias servicio={copias} grupo contenido={DEMO
              ? 'Demostración con datos ficticios. Las copias y las restauraciones solo afectan a este dispositivo.'
              : 'Cada domingo se hace una copia del grupo y se conservan las 12 últimas. Las copias del dispositivo y los archivos se guardan cifrados. Las copias anteriores pueden pedir la antigua clave de Administración.'} />
          </Pagina>
        )}
    </>
  );
}

export function Aplicacion({
  m,
  formulario,
  contenido,
}: {
  m: Pantalla;
  formulario: string;
  contenido: ReactNode;
}) {
  const { mostrar, boton, modal } = usePreferencias();
  if (accesoTienda && (m.inside || (esBiblioteca && m.view === 'cargando'))) return <main id="contenido"><AbrirTienda /></main>;
  return (
    <>
      <AspectoPagina.Provider value={mostrar}>
      <div id="paginas" />
      <div className="zona-principal">
      <Cabecera m={m} formulario={formulario} aspecto={mostrar} />
      <div className="est" role="status" aria-live="polite" />
      <div className="ptr" aria-hidden="true" />
      <main id="contenido" key={formulario ? 'formulario' : m.view}>
        {DEMO && (
          <div className="demo">
            Demostración · Datos locales ·{' '}
            <a href={ADMIN ? './?demo' : './admin.html?demo'}>
              {ADMIN ? 'Ver Familias' : 'Ver Administración'}
            </a>
          </div>
        )}
        {m.inside && m.error === 'permiso' && (
          <div className="banner" role="alert">
            Ha caducado el permiso para guardar.{' '}
            {ADMIN ? (
              <a href="#" data-a="ir" data-v="ajustes">
                Renuévalo en Ajustes.
              </a>
            ) : (
              'Avisa a quien organiza el grupo.'
            )}
          </div>
        )}
        {m.view === 'acceso' && <Acceso instalar={boton} avisoInicial={m.error} />}
        {m.view === 'cargando' && <Cargando error={m.error} />}
        {m.view === 'elegir' && <Elegir m={m} />}
        {m.view === 'tablon' && !formulario && <Portada m={m} />}
        {INDIVIDUAL && m.inside && !formulario && m.view === (ADMIN ? 'ajustes' : 'familia') && <MiContrasena />}
        {INDIVIDUAL && ['familias','ajustes'].includes(m.view) && ADMIN && m.inside && !formulario && <Claves familias={m.families} />}
        {m.view === 'ajustes' && ADMIN && m.inside && !formulario && <CopiasDelGrupo />}
        {contenido}
        {m.view === 'familia' && !ADMIN && !DEMO && !formulario && (
          <section className="card info-copias">
            <h2>Copias de seguridad</h2>
            <p className="hint">Cada domingo se programa una copia de los datos del grupo. Si necesitas recuperar algo, avisa a quien lleva la administración.</p>
          </section>
        )}
        {!formulario && ['familia', 'ajustes'].includes(m.view) && boton}
      </main>
      {m.inside && <BarraInferior m={m} />}
      </div>
      </AspectoPagina.Provider>
      {modal}
    </>
  );
}
