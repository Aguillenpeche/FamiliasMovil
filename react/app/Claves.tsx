import { useEffect, useState } from 'react';
import { ADMIN } from '../../almacen.js';
import { Presencia } from './transiciones';
import { Hoja } from './Hoja';
import { FormularioClave } from './FormularioClave';
import { pedir } from './acceso.js';
import './contrasenas.css';

type Fila = {
  nombre: string;
  id: string;
  activa: number;
  rev: number;
  fecha?: number;
  invitada?: number;
};
const comprobar = async (nueva: string) =>
  (await pedir('disponible', { nueva })).disponible === true;
function fallo(e: unknown) {
  return (
    (e as { aviso?: string })?.aviso ||
    'No se ha podido confirmar. Comprueba la conexión e inténtalo de nuevo.'
  );
}

export function MiContrasena() {
  const [abierto, abrir] = useState(false),
    [mensaje, confirmar] = useState('');
  const titulo = ADMIN ? 'Contraseña de Administración' : 'Mi contraseña';
  const cerrar = () => abrir(false);
  return (
    <>
      <button
        type="button"
        className="card ver ver-copias mi-clave"
        onClick={() => {
          confirmar('');
          abrir(true);
        }}
      >
        <span>
          {titulo}
          <small>{ADMIN ? 'Cambiar mi contraseña' : 'Cambiar la contraseña de mi familia'}</small>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      <Presencia>
        {abierto && (
          <Hoja id="mi-clave" titulo={titulo} cerrar={cerrar}>
            <div className="historial gestion-claves">
              {mensaje ? (
                <>
                  <p role="status">{mensaje}</p>
                  <button className="hist-principal" onClick={cerrar}>
                    Aceptar
                  </button>
                </>
              ) : (
                <>
                  <p>
                    Este dispositivo seguirá conectado. En los demás tendrás que entrar con la nueva
                    contraseña.
                  </p>
                  <FormularioClave
                    propia
                    comprobar={comprobar}
                    guardar={async (nueva, actual) => {
                      const r = await pedir('contrasena', { nueva, actual });
                      if (!r.ok) throw Error();
                      confirmar(r.aviso || 'Contraseña guardada.');
                    }}
                    cancelar={cerrar}
                  />
                </>
              )}
            </div>
          </Hoja>
        )}
      </Presencia>
    </>
  );
}

function Gestion() {
  const [lista, filas] = useState<Fila[]>([]),
    [ocupado, trabajo] = useState(true),
    [mensaje, informar] = useState(''),
    [editar, elegir] = useState<Fila | null>(null),
    [dato, mostrar] = useState<{ nombre: string; enlace: string } | null>(null),
    [copiado, copia] = useState(false);
  async function cargar() {
    trabajo(true);
    informar('');
    try {
      filas((await pedir('cuentas')).cuentas.filter((f: Fila) => f.id !== 'A'));
    } catch (e) {
      informar(fallo(e));
    } finally {
      trabajo(false);
    }
  }
  useEffect(() => {
    void cargar();
  }, []);
  useEffect(() => {
    if (!dato) return;
    const id = setTimeout(() => {
      mostrar(null);
      informar('Por privacidad, el enlace se ha ocultado. Si lo necesitas, puedes renovarlo.');
    }, 300000);
    return () => clearTimeout(id);
  }, [dato]);
  // Los usuarios pueden elegir una familia al final de una lista larga.
  useEffect(() => {
    const hoja = document.getElementById('claves');
    if (hoja) hoja.scrollTop = 0;
  }, [editar, dato, mensaje]);
  const volver = () => {
    elegir(null);
    mostrar(null);
    informar('');
  };
  function actualizar(f: Fila, valores: Partial<Fila>) {
    filas((todas) => todas.map((x) => (x.id === f.id ? { ...x, ...valores } : x)));
  }
  async function operacion(f: Fila, accion: 'revocar' | 'invitar') {
    if (ocupado) return;
    if (
      accion === 'revocar' &&
      !confirm(
        '¿Anular el acceso de ' +
          f.nombre +
          '? Se cerrarán sus sesiones y se invalidará cualquier invitación pendiente.',
      )
    )
      return;
    if (
      accion === 'invitar' &&
      f.invitada &&
      !confirm('¿Crear otro enlace para ' + f.nombre + '? El anterior dejará de funcionar.')
    )
      return;
    trabajo(true);
    informar('');
    try {
      const r = await pedir(accion, { id: f.id, rev: f.rev });
      actualizar(f, {
        rev: r.rev,
        activa: 0,
        fecha: r.fecha || Date.now() / 1000,
        invitada: r.fin || 0,
      });
      if (accion === 'invitar') {
        const url = new URL('./invitacion.html', location.href);
        url.hash = 'invitacion=' + r.invitacion;
        copia(false);
        mostrar({ nombre: f.nombre, enlace: url.href });
      } else informar(r.aviso || 'Acceso anulado para ' + f.nombre + '.');
    } catch (e) {
      informar(fallo(e));
    } finally {
      trabajo(false);
    }
  }
  if (editar)
    return (
      <div className="historial gestion-claves">
        <h3>{editar.nombre}</h3>
        <p>
          {editar.activa
            ? 'Al guardar se cerrarán las sesiones de esta familia. Entrará con la nueva contraseña.'
            : editar.invitada
              ? 'Al guardar se anulará la invitación anterior.'
              : 'La familia podrá cambiarla después en Mi familia.'}
        </p>
        <FormularioClave
          comprobar={comprobar}
          cancelar={volver}
          guardar={async (nueva) => {
            const r = await pedir('contrasena', { nueva, id: editar.id, rev: editar.rev });
            if (!r.ok) throw Error();
            actualizar(editar, { activa: 1, fecha: r.fecha, rev: r.rev, invitada: 0 });
            elegir(null);
            informar(r.aviso || 'Contraseña guardada para ' + editar.nombre + '.');
          }}
        />
      </div>
    );
  return (
    <div className="historial gestion-claves">
      {dato ? (
        <>
          <h3>{dato.nombre}</h3>
          <p>
            Entrega este enlace en privado a la familia para que elija su contraseña. Sirve una sola
            vez y caduca en 24 horas.
          </p>
          <input
            className="enlace-privado"
            type="text"
            readOnly
            aria-label="Enlace de invitación"
            value={dato.enlace}
            onFocus={(e) => e.currentTarget.select()}
          />
          <button
            className="hist-principal"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(dato.enlace);
                copia(true);
                informar('');
              } catch {
                informar('Mantén pulsado el enlace para copiarlo.');
              }
            }}
          >
            {copiado ? 'Enlace copiado' : 'Copiar enlace'}
          </button>
          <button onClick={volver}>Volver a las familias</button>
          {mensaje && <p role="status">{mensaje}</p>}
        </>
      ) : (
        <>
          <p>Elige una contraseña o invita a una familia sin acceso para que cree la suya.</p>
          {ocupado && <p role="status">Comprobando accesos…</p>}
          {mensaje && <p role="status">{mensaje}</p>}
          {!ocupado && !mensaje && !lista.length && (
            <p>Añade una familia en la pestaña Familias para darle acceso.</p>
          )}
          {lista.map((f) => (
            <section key={f.id}>
              <h3>{f.nombre}</h3>
              <p>
                {f.activa
                  ? 'Activa'
                  : f.invitada
                    ? f.invitada > Date.now() / 1000
                      ? 'Invitación pendiente'
                      : 'Invitación caducada'
                    : f.rev
                      ? 'Anulada'
                      : 'Sin contraseña'}
                {f.fecha ? ' · ' + new Date(f.fecha * 1000).toLocaleDateString('es-ES') : ''}
              </p>
              <div className="hist-archivos">
                <button
                  disabled={ocupado}
                  onClick={() => {
                    elegir(f);
                    informar('');
                  }}
                >
                  {f.activa ? 'Cambiar contraseña' : 'Crear contraseña'}
                </button>
                {!f.activa && (
                  <button disabled={ocupado} onClick={() => operacion(f, 'invitar')}>
                    {f.invitada ? 'Renovar enlace' : 'Invitar'}
                  </button>
                )}
                {!!(f.activa || f.invitada) && (
                  <button disabled={ocupado} onClick={() => operacion(f, 'revocar')}>
                    Anular
                  </button>
                )}
              </div>
            </section>
          ))}
          <button disabled={ocupado} onClick={cargar}>
            Actualizar lista
          </button>
        </>
      )}
    </div>
  );
}

export function Claves() {
  const [abierto, abrir] = useState(false);
  return (
    <>
      <button type="button" className="card ver ver-copias" onClick={() => abrir(true)}>
        <span>
          Contraseñas de las familias<small>Crear, cambiar, invitar o anular</small>
        </span>
        <span aria-hidden="true">›</span>
      </button>
      <Presencia>
        {abierto && (
          <Hoja id="claves" titulo="Contraseñas de las familias" cerrar={() => abrir(false)}>
            <Gestion />
          </Hoja>
        )}
      </Presencia>
    </>
  );
}

export function ActivarFamilia({ invitacion }: { invitacion: string }) {
  const [estado, cambiar] = useState<'espera' | 'lista' | 'hecho' | 'error'>('espera'),
    [error, avisar] = useState('');
  async function revisar() {
    cambiar('espera');
    try {
      const r = await pedir('ver-invitacion', { invitacion }, null);
      if (!r.ok) throw Error();
      cambiar('lista');
    } catch (e) {
      avisar(fallo(e));
      cambiar('error');
    }
  }
  useEffect(() => {
    void revisar();
  }, []);
  return (
    <main className="alta-familia">
      <section className="card historial">
        <h1>Familias</h1>
        {estado === 'espera' && <p role="status">Comprobando tu invitación…</p>}
        {estado === 'lista' && (
          <>
            <h2>Crea tu contraseña</h2>
            <p>
              Usaréis esta contraseña para entrar en vuestra familia. Podréis cambiarla en Mi
              familia.
            </p>
            <FormularioClave
              comprobar={async (nueva) =>
                (await pedir('disponible', { invitacion, nueva }, null)).disponible === true
              }
              guardar={async (nueva) => {
                const r = await pedir('aceptar', { invitacion, nueva }, null);
                if (!r.ok) throw Error();
                cambiar('hecho');
              }}
            />
          </>
        )}
        {estado === 'hecho' && (
          <>
            <p role="status">Contraseña guardada. Ya podéis entrar en Familias con ella.</p>
            <p>
              Si el dispositivo ya tiene abierta otra familia, salid primero de esa cuenta en Mi
              familia.
            </p>
          </>
        )}
        {estado === 'error' && (
          <>
            <p role="alert">{error}</p>
            <button onClick={revisar}>Volver a comprobar</button>
          </>
        )}
        {(estado === 'hecho' || estado === 'error') && (
          <a className="btn" href="./">
            Abrir Familias
          </a>
        )}
      </section>
    </main>
  );
}
