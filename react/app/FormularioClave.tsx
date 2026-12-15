import { useEffect, useId, useImperativeHandle, useRef, useState, type RefObject } from 'react';

export type Cierre = (cerrar: () => void) => void;
type Opciones = {
  salida?: RefObject<Cierre | null>;
  propia?: boolean;
  comprobar: (nueva: string) => Promise<boolean>;
  guardar: (nueva: string, actual: string) => Promise<void>;
  cancelar?: () => void;
};
type CampoRef = RefObject<HTMLInputElement | null>;
type Consulta = { valor: string; resultado: Promise<boolean> };
type Pista = { tipo: 'pendiente' | 'comprobando' | 'libre' | 'ocupada'; texto: string };
const ayuda: Pista = {
  tipo: 'pendiente',
  texto: 'De 15 a 128 caracteres. Puedes usar una frase con espacios.',
};
const normal = (s: string) => s.normalize('NFC');
const mensaje = (e: unknown) =>
  (e as { aviso?: string })?.aviso || 'Comprueba tu conexión y vuelve a intentarlo.';

function formato(valor: string) {
  const longitud = Array.from(normal(valor)).length;
  if (!longitud) return 'Escribe la nueva contraseña.';
  if (valor.trim() !== valor) return 'Quita los espacios del principio y del final.';
  if (longitud < 15) return 'Llevas ' + longitud + ' de los 15 caracteres mínimos.';
  if (longitud > 128) return 'Usa como máximo 128 caracteres.';
  return '';
}

function Campo({
  etiqueta,
  campo,
  ocupado,
  cambio,
  salir,
  consultar,
  ayudaId,
  siguiente,
  guardar,
}: {
  etiqueta: string;
  campo: CampoRef;
  ocupado: boolean;
  cambio: () => void;
  salir?: () => void;
  consultar?: () => void;
  ayudaId?: string;
  siguiente?: CampoRef;
  guardar?: () => void;
}) {
  const [visible, mostrar] = useState(false);
  const campoId = useId();
  return (
    <div className="campo-nueva">
      <div className="fila-clave">
        <label htmlFor={campoId}>{etiqueta}</label>
        {consultar && (
          <button
            type="button"
            className="comprobar-clave"
            disabled={ocupado}
            aria-controls={ayudaId}
            onMouseDown={(e) => {
              // En el iPhone se conserva el teclado mientras se comprueba la contraseña.
              if (e.button === 0) e.preventDefault();
            }}
            onClick={consultar}
          >
            Comprobar
          </button>
        )}
      </div>
      <input
        id={campoId}
        ref={campo}
        required
        readOnly={ocupado}
        type={visible ? 'text' : 'password'}
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint={siguiente ? 'next' : 'go'}
        aria-describedby={ayudaId}
        onInput={cambio}
        onBlur={salir}
        onKeyDown={(e) => {
          if (e.key !== 'Enter' || e.nativeEvent.isComposing || e.repeat) return;
          e.preventDefault();
          e.stopPropagation();
          if (siguiente) siguiente.current?.focus();
          else guardar?.();
        }}
      />
      <button
        type="button"
        className="mostrar-clave"
        onMouseDown={(e) => {
          if (e.button === 0) e.preventDefault();
        }}
        aria-pressed={visible}
        aria-label={(visible ? 'Ocultar ' : 'Mostrar ') + etiqueta.toLowerCase()}
        onClick={() => mostrar(!visible)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
          <circle cx="12" cy="12" r="3" />
          {visible && <path d="m3 3 18 18" />}
        </svg>
      </button>
    </div>
  );
}

export function FormularioClave({ propia, comprobar, guardar, cancelar, salida }: Opciones) {
  // El autocompletado puede modificar el valor sin disparar un evento por cada casilla.
  // Los campos conservan su propio valor hasta que el usuario confirma la operación.
  const actual = useRef<HTMLInputElement>(null);
  const nueva = useRef<HTMLInputElement>(null);
  const repetida = useRef<HTMLInputElement>(null);
  const consulta = useRef<Consulta | null>(null);
  const enviando = useRef(false);
  const [pista, indicar] = useState<Pista>(ayuda);
  const [error, avisar] = useState('');
  const [ocupado, esperar] = useState(false);
  const id = useId();
  const [descartar, preguntar] = useState<(() => void) | null>(null);
  const opciones = useRef<HTMLDivElement>(null);

  function limpiar() {
    consulta.current = null;
    for (const campo of [actual, nueva, repetida]) if (campo.current) campo.current.value = '';
  }
  function pedirSalida(continuar: () => void) {
    if (enviando.current) return;
    if ([actual, nueva, repetida].some((campo) => campo.current?.value)) {
      preguntar(() => continuar);
    } else continuar();
  }
  useImperativeHandle(salida, () => pedirSalida);
  useEffect(() => {
    if (descartar) opciones.current?.scrollIntoView({ block: 'nearest' });
  }, [descartar]);
  useEffect(
    () => () => {
      consulta.current = null;
    },
    [],
  );

  function editarNueva() {
    consulta.current = null;
    avisar('');
    const valor = nueva.current?.value || '';
    const problema = formato(valor);
    indicar(valor && problema ? { tipo: 'pendiente', texto: problema } : ayuda);
  }

  // Reutiliza una comprobación en curso si se pulsa Guardar justo al salir del campo.
  async function revisar(valor: string) {
    if (formato(valor)) return false;
    let turno = consulta.current;
    if (!turno || turno.valor !== valor) {
      indicar({ tipo: 'comprobando', texto: 'Comprobando disponibilidad…' });
      turno = { valor, resultado: Promise.resolve().then(() => comprobar(valor)) };
      consulta.current = turno;
    }
    try {
      const libre = await turno.resultado;
      if (consulta.current !== turno || nueva.current?.value !== valor) return false;
      indicar(
        libre
          ? { tipo: 'libre', texto: 'Contraseña disponible.' }
          : { tipo: 'ocupada', texto: 'Esa contraseña no está disponible. Elige otra.' },
      );
      return libre;
    } catch (e) {
      if (consulta.current === turno && nueva.current?.value === valor) {
        consulta.current = null;
        indicar({ tipo: 'ocupada', texto: mensaje(e) });
      }
      return false;
    }
  }

  function consultar() {
    const valor = nueva.current?.value || '';
    const problema = formato(valor);
    avisar('');
    if (problema) {
      indicar({ tipo: 'ocupada', texto: problema });
      return;
    }
    void revisar(valor);
  }

  function confirmarTexto() {
    const valor = nueva.current?.value || '';
    const copia = repetida.current?.value || '';
    const diferentes = copia && normal(copia) !== normal(valor);
    avisar(diferentes ? 'Las contraseñas no coinciden.' : '');
    if (copia && !diferentes) void revisar(valor);
  }

  async function aceptar() {
    if (enviando.current || descartar) return;
    const previa = actual.current?.value || '';
    const valor = nueva.current?.value || '';
    const copia = repetida.current?.value || '';
    const problema = formato(valor);
    if (propia && !previa.trim()) return avisar('Escribe tu contraseña actual.');
    if (problema) {
      indicar({ tipo: 'ocupada', texto: problema });
      avisar('');
      nueva.current?.scrollIntoView({ block: 'center' });
      return;
    }
    if (!copia) return avisar('Repite la nueva contraseña para confirmarla.');
    if (normal(copia) !== normal(valor)) return avisar('Las contraseñas no coinciden.');
    enviando.current = true;
    esperar(true);
    avisar('');
    try {
      const libre = await revisar(valor);
      if (!nueva.current) return;
      if (
        valor !== nueva.current.value ||
        copia !== repetida.current?.value ||
        previa !== (actual.current?.value || '')
      ) {
        editarNueva();
        return avisar('Ha cambiado un campo. Revísalo y vuelve a guardar.');
      }
      if (!libre) {
        nueva.current.scrollIntoView({ block: 'center' });
        return;
      }
      await guardar(valor, previa);
      limpiar();
      indicar(ayuda);
    } catch (e) {
      consulta.current = null;
      indicar(ayuda);
      avisar(mensaje(e));
    } finally {
      enviando.current = false;
      esperar(false);
    }
  }

  return (
    <div
      className="form-clave"
      role="group"
      aria-label="Cambiar contraseña"
      aria-busy={ocupado}
      onInputCapture={() => {
        if (descartar) preguntar(null);
      }}
    >
      {propia && (
        <Campo
          etiqueta="Contraseña actual"
          campo={actual}
          ocupado={ocupado}
          cambio={() => avisar('')}
          siguiente={nueva}
        />
      )}
      <div>
        <Campo
          etiqueta="Nueva contraseña"
          campo={nueva}
          ocupado={ocupado}
          cambio={editarNueva}
          consultar={consultar}
          siguiente={repetida}
          ayudaId={id}
          salir={() => {
            if (!enviando.current) void revisar(nueva.current?.value || '');
          }}
        />
        <p id={id} aria-live="polite" className={'pista ' + pista.tipo}>
          {pista.texto}
        </p>
      </div>
      <Campo
        etiqueta="Repite la contraseña"
        campo={repetida}
        ocupado={ocupado}
        cambio={confirmarTexto}
        guardar={aceptar}
      />
      {!!error && <p role="alert">{error}</p>}
      {descartar ? (
        <div ref={opciones} className="salida-clave">
          <p role="status">¿Quieres descartar lo que has escrito?</p>
          <button type="button" className="guardar-clave" onClick={() => preguntar(null)}>
            Seguir editando
          </button>
          <button
            type="button"
            className="cancelar-clave"
            onClick={() => {
              limpiar();
              descartar();
            }}
          >
            Descartar cambios
          </button>
        </div>
      ) : (
        <>
          <button type="button" className="guardar-clave" disabled={ocupado} onClick={aceptar}>
            {ocupado ? 'Guardando…' : 'Guardar contraseña'}
          </button>
          {cancelar && (
            <button
              className="cancelar-clave"
              type="button"
              disabled={ocupado}
              onClick={() => pedirSalida(cancelar)}
            >
              Cancelar
            </button>
          )}
        </>
      )}
    </div>
  );
}
