import { useEffect, useState } from 'react';
import { Hoja } from './Hoja';
import { pedir } from './acceso.js';
type Fila = { nombre: string; id: string; activa: number; rev: number; fecha?: number };
function Gestion() {
  const [lista, filas] = useState<Fila[]>([]),
    [ocupado, trabajo] = useState(true),
    [error, informar] = useState(''),
    [dato, mostrar] = useState<{ nombre: string; codigo: string } | null>(null),
    [copiado, copia] = useState(false);
  async function cargar() {
    trabajo(true);
    try {
      filas((await pedir('cuentas')).cuentas.filter((f: Fila) => f.id !== 'A'));
      informar('');
    } catch {
      informar('No se pudieron leer los permisos. Comprueba la conexión.');
    } finally {
      trabajo(false);
    }
  }
  useEffect(() => {
    void cargar();
  }, []);
  useEffect(() => {
    if (!dato) return;
    const id = setTimeout(() => mostrar(null), 120000);
    return () => clearTimeout(id);
  }, [dato]);
  async function cambiar(f: Fila, anular = false) {
    if (ocupado) return;
    if (
      f.activa &&
      !confirm(
        (anular ? '¿Anular la clave de ' : '¿Cambiar la clave de ') +
          f.nombre +
          '? Se cerrarán las sesiones de esta familia.',
      )
    )
      return;
    trabajo(true);
    informar('');
    try {
      const r = await pedir(anular ? 'revocar' : 'generar', { id: f.id, rev: f.rev });
      filas(
        lista.map((x) =>
          x.id === f.id
            ? { ...x, rev: r.rev, activa: anular ? 0 : 1, fecha: Date.now() / 1000 }
            : x,
        ),
      );
      if (r.codigo) {
        copia(false);
        mostrar({ nombre: f.nombre, codigo: r.codigo });
      } else informar('Acceso anulado para ' + f.nombre + '.');
      if (r.aviso) informar(r.aviso);
    } catch {
      informar('No se pudo confirmar el cambio. Actualiza la lista antes de continuar.');
    } finally {
      trabajo(false);
    }
  }
  return (
    <div className="historial gestion-claves">
      {dato ? (
        <>
          <h3>{dato.nombre}</h3>
          <p>
            Guarda la clave ahora. Solo se muestra una vez. Entrégala en privado a esta familia.
          </p>
          <code>{dato.codigo}</code>
          <button
            className="hist-principal"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(dato.codigo);
                copia(true);
              } catch {
                informar('Mantén pulsada la clave para copiarla.');
              }
            }}
          >
            {copiado ? 'Clave copiada' : 'Copiar clave'}
          </button>
          <button onClick={() => mostrar(null)}>Ya la he guardado</button>
        </>
      ) : (
        <>
          <p>
            Cada clave permite entrar directamente en la familia correspondiente. Si se pierde, crea
            otra.
          </p>
          {ocupado && <p role="status">Comprobando permisos…</p>}
          {lista.map((f) => (
            <section key={f.id}>
              <h3>{f.nombre}</h3>
              <p>
                {f.activa ? 'Activa' : f.rev ? 'Anulada' : 'Sin clave'}
                {f.fecha ? ' · ' + new Date(f.fecha * 1000).toLocaleDateString('es-ES') : ''}
              </p>
              <div className="hist-archivos">
                <button disabled={ocupado} onClick={() => cambiar(f)}>
                  {f.activa ? 'Cambiar clave' : 'Crear clave'}
                </button>
                {!!f.activa && (
                  <button disabled={ocupado} onClick={() => cambiar(f, true)}>
                    Anular
                  </button>
                )}
              </div>
            </section>
          ))}
          <button disabled={ocupado} onClick={cargar}>
            Actualizar lista
          </button>
          <p>
            La clave de Administración se cambia desde el panel privado del responsable del grupo.
          </p>
        </>
      )}
      {error && <p role="status">{error}</p>}
    </div>
  );
}
export function Claves() {
  const [abierto, abrir] = useState(false);
  return (
    <>
      <button type="button" className="card ver ver-copias" onClick={() => abrir(true)}>
        <span>
          Claves de las familias<small>Crear, cambiar o anular un acceso</small>
        </span>
        <span className="ch" />
      </button>
      {abierto && (
        <Hoja id="claves" titulo="Claves de las familias" cerrar={() => abrir(false)}>
          <Gestion />
        </Hoja>
      )}
    </>
  );
}
