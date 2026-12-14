import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { createPortal } from 'react-dom';
import { Hoja } from './Hoja';
import { Presencia } from './transiciones';
import { normalizar, filtrarOpciones, type Opcion } from './opciones.js';
import './ListBox.css';

export type { Opcion } from './opciones.js';
type Datos = { titulo: string; opciones: Opcion[]; valor: string; alElegir: (valor: string) => void };
type Campo = Datos & { etiqueta?: string; clase?: string; desactivado?: boolean };
type Panel = Datos & { id: string; cerrar: () => void };
function Opciones({ id, titulo, opciones, valor, alElegir, cerrar }: Panel) {
  const [consulta, escribir] = useState('');
  const [cursor, mover] = useState<string | null>(valor);
  const lista = useRef<HTMLDivElement>(null);
  const buscador = useRef<HTMLInputElement>(null);
  const conBusqueda = opciones.length >= 8;
  const { visibles, disponibles, activa, numeros } = filtrarOpciones(opciones, consulta, cursor);
  const idLista = id + '-lista';
  const idActivo = activa ? id + '-opcion-' + visibles.indexOf(activa) : undefined;

  // Desplazar únicamente las opciones para que la ficha de fondo no salte.
  useLayoutEffect(() => {
    const contenedor = lista.current!;
    const item = contenedor.querySelector<HTMLElement>('[data-activa=true]');
    if (!item) {
      contenedor.scrollTop = 0;
      return;
    }
    const ver = () => {
      const top = item.offsetTop;
      const fin = top + item.offsetHeight;
      if (top < contenedor.scrollTop || fin > contenedor.scrollTop + contenedor.clientHeight)
        contenedor.scrollTop = top - (contenedor.clientHeight - item.offsetHeight) / 2;
    };
    ver();
    const resize = new ResizeObserver(ver);
    resize.observe(contenedor);
    return () => resize.disconnect();
  }, [idActivo, consulta]);

  function elegir(o: Opcion) {
    if (o.desactivada) return;
    alElegir(o.valor);
    cerrar();
  }
  function teclado(e: KeyboardEvent) {
    if (e.nativeEvent.isComposing || e.altKey || e.ctrlKey || e.metaKey) return;
    const enCampo = e.target === buscador.current;
    if (e.key === 'Escape') {
      e.preventDefault();
      cerrar();
      return;
    }
    if (e.key === 'Enter' || (!enCampo && e.key === ' ')) {
      e.preventDefault();
      if (activa) elegir(activa);
      return;
    }
    const actual = activa ? disponibles.indexOf(activa) : -1;
    let pos = actual;
    if (e.key === 'ArrowDown') pos++;
    else if (e.key === 'ArrowUp') pos--;
    else if (!enCampo && e.key === 'Home') pos = 0;
    else if (!enCampo && e.key === 'End') pos = disponibles.length - 1;
    else if (!enCampo && e.key.length === 1) {
      const letra = normalizar(e.key);
      const orden = disponibles.slice(actual + 1).concat(disponibles.slice(0, actual + 1));
      const coincidencia = orden.find((o) => normalizar(o.texto).startsWith(letra));
      if (coincidencia) mover(coincidencia.valor);
      return;
    } else return;
    e.preventDefault();
    const siguiente = disponibles[Math.min(disponibles.length - 1, Math.max(0, pos))];
    if (siguiente) mover(siguiente.valor);
  }
  function buscar(s: string) {
    escribir(s);
    mover(s.trim() ? null : valor);
  }
  return (
    <Hoja id={id} clase={'lista-panel' + (conBusqueda ? ' larga' : '')} titulo={titulo} cerrar={cerrar}>
      {conBusqueda && (
        <div className="lista-buscar">
          <svg viewBox="0 0 24 24" className="trazo" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="7" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            ref={buscador}
            type="text"
            role="combobox"
            inputMode={numeros ? 'numeric' : 'search'}
            enterKeyHint="go"
            aria-autocomplete="list"
            aria-expanded="true"
            aria-controls={idLista}
            aria-activedescendant={idActivo}
            aria-label="Buscar opción"
            placeholder="Buscar…"
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            value={consulta}
            onChange={(e) => buscar(e.target.value)}
            onKeyDown={teclado}
          />
          {consulta && (
            <button
              type="button"
              aria-label="Borrar búsqueda"
              onClick={() => {
                buscar('');
                buscador.current?.focus({ preventScroll: true });
              }}
            >
              <svg className="trazo" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m6 6 12 12M6 18 18 6" />
              </svg>
            </button>
          )}
        </div>
      )}
      <div
        ref={lista}
        className="lista-opciones"
        role="listbox"
        id={idLista}
        tabIndex={0}
        aria-labelledby={id + '-titulo'}
        aria-activedescendant={idActivo}
        onKeyDown={teclado}
      >
        {visibles.map((o, i) => (
          <div
            key={o.valor}
            id={id + '-opcion-' + i}
            role="option"
            aria-selected={o.valor === valor}
            aria-disabled={o.desactivada || undefined}
            data-activa={o === activa}
            onClick={() => elegir(o)}
          >
            <span>{o.texto}</span>
            {o.valor === valor && (
              <svg className="trazo" viewBox="0 0 24 24" aria-hidden="true">
                <path d="m4.5 12.5 5 5 10-11" />
              </svg>
            )}
          </div>
        ))}
      </div>
      {visibles.length === 0 && (
        <p className="lista-vacia" role="status">
          No hay coincidencias
        </p>
      )}
    </Hoja>
  );
}

export function ListBox({ titulo, valor, opciones, alElegir, etiqueta, clase, desactivado }: Campo) {
  const id = useId();
  const [abierto, abrir] = useState(false);
  const actual = opciones.find((o) => o.valor === valor)?.texto || 'Elegir';
  const boton = (
    <button
      type="button"
      className="lista-campo"
      aria-label={titulo + ', ' + actual}
      aria-haspopup="dialog"
      aria-expanded={abierto}
      aria-controls={abierto ? id : undefined}
      disabled={desactivado}
      onClick={(e) => {
        e.currentTarget.focus({ preventScroll: true });
        abrir(true);
      }}
    >
      <span>{actual}</span>
      <svg className="trazo" viewBox="0 0 24 24" aria-hidden="true">
        <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
      </svg>
    </button>
  );
  return (
    <>
      {etiqueta ? (
        <label className={clase}>
          {etiqueta}
          {boton}
        </label>
      ) : (
        boton
      )}
      {createPortal(
        <Presencia>
          {abierto && (
            <Opciones
              id={id}
              titulo={titulo}
              valor={valor}
              opciones={opciones}
              alElegir={alElegir}
              cerrar={() => abrir(false)}
            />
          )}
        </Presencia>,
        document.body,
      )}
    </>
  );
}

// El control oculto mantiene el valor de FormData, los borradores, el reinicio
// del formulario y los campos condicionales que consultan option:checked.
type Adaptador = Omit<Campo, 'alElegir' | 'valor'> & { nombre: string; inicial: string };
export function ListaFormulario({ nombre, inicial, ...campo }: Adaptador) {
  const select = useRef<HTMLSelectElement>(null);
  const [valor, mostrar] = useState(inicial);
  useLayoutEffect(() => {
    const control = select.current!;
    const form = control.form;
    function actualizar() {
      mostrar(control.value);
    }
    function reiniciar() {
      queueMicrotask(actualizar);
    }
    control.addEventListener('change', actualizar);
    form?.addEventListener('reset', reiniciar);
    return () => {
      control.removeEventListener('change', actualizar);
      form?.removeEventListener('reset', reiniciar);
    };
  }, []);
  function elegir(nuevo: string) {
    const control = select.current!;
    if (control.value === nuevo) return;
    control.value = nuevo;
    control.dispatchEvent(new Event('input', { bubbles: true }));
    control.dispatchEvent(new Event('change', { bubbles: true }));
  }
  return (
    <>
      <ListBox {...campo} valor={valor} alElegir={elegir} />
      <select
        ref={select}
        name={nombre}
        defaultValue={inicial}
        hidden
        tabIndex={-1}
        aria-hidden="true"
        disabled={campo.desactivado}
      >
        {campo.opciones.map((o) => (
          <option key={o.valor} value={o.valor} disabled={o.desactivada}>
            {o.texto}
          </option>
        ))}
      </select>
    </>
  );
}
