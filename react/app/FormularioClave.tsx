import { useEffect, useRef, useState } from 'react';

type Opciones = {
  propia?: boolean;
  comprobar: (nueva: string) => Promise<boolean>;
  guardar: (nueva: string, actual: string) => Promise<void>;
  cancelar?: () => void;
};
type Estado = 'pendiente' | 'comprobando' | 'libre' | 'ocupada' | 'error';
const normal = (s: string) => s.normalize('NFC');
const mensaje = (e: unknown) =>
  (e as { aviso?: string })?.aviso || 'Comprueba la conexión y vuelve a intentarlo.';

function Campo({
  etiqueta,
  valor,
  cambiar,
  actual,
  salir,
  ocupado,
}: {
  etiqueta: string;
  valor: string;
  cambiar: (v: string) => void;
  actual?: boolean;
  salir?: () => void;
  ocupado: boolean;
}) {
  const [visible, mostrar] = useState(false);
  return (
    <div className="campo-nueva">
      <label>
        {etiqueta}
        <input
          required
          readOnly={ocupado}
          type={visible ? 'text' : 'password'}
          autoComplete={actual ? 'current-password' : 'new-password'}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={valor}
          onChange={(e) => cambiar(e.target.value)}
          onBlur={salir}
        />
      </label>
      <button
        type="button"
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

export function FormularioClave({ propia, comprobar, guardar, cancelar }: Opciones) {
  const [actual, anterior] = useState(''),
    [nueva, escribir] = useState(''),
    [repetida, repetir] = useState(''),
    [estado, cambiar] = useState<Estado>('pendiente'),
    [ocupado, esperar] = useState(false),
    [error, avisar] = useState('');
  const consulta = useRef(0);
  const tam = Array.from(normal(nueva)).length;
  const formato =
    tam < 15 || tam > 128
      ? 'Usa entre 15 y 128 caracteres.'
      : nueva !== nueva.trim()
        ? 'Quita los espacios del principio y del final.'
        : '';
  const coinciden = !!repetida && normal(repetida) === normal(nueva);
  const listo = (!propia || !!actual) && coinciden && estado === 'libre' && !ocupado;
  useEffect(
    () => () => {
      consulta.current++;
    },
    [],
  );
  async function revisar() {
    if (formato || ocupado || (estado !== 'pendiente' && estado !== 'error')) return;
    const turno = ++consulta.current;
    avisar('');
    cambiar('comprobando');
    try {
      const ok = await comprobar(nueva);
      if (turno === consulta.current) cambiar(ok ? 'libre' : 'ocupada');
    } catch (e) {
      if (turno !== consulta.current) return;
      avisar(mensaje(e));
      cambiar('error');
    }
  }
  // Al salir del campo o al completar las dos casillas con el gestor del teléfono.
  // Nunca se consulta cada prefijo de la contraseña.
  useEffect(() => {
    if (coinciden && estado === 'pendiente') void revisar();
  }, [coinciden, estado, nueva]);
  return (
    <form
      className="form-clave"
      onSubmit={async (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (!listo) return;
        esperar(true);
        avisar('');
        try {
          await guardar(nueva, actual);
          anterior('');
          escribir('');
          repetir('');
          cambiar('pendiente');
        } catch (err) {
          avisar(mensaje(err));
          cambiar('error');
        } finally {
          esperar(false);
        }
      }}
    >
      {propia && (
        <Campo
          etiqueta="Contraseña actual"
          valor={actual}
          actual
          ocupado={ocupado}
          cambiar={(v) => {
            anterior(v);
            if (estado === 'error') {
              cambiar('pendiente');
              avisar('');
            }
          }}
        />
      )}
      <div>
        <Campo
          etiqueta="Nueva contraseña"
          valor={nueva}
          ocupado={ocupado}
          cambiar={(v) => {
            consulta.current++;
            escribir(v);
            cambiar('pendiente');
            avisar('');
          }}
          salir={() => {
            if (estado === 'pendiente') void revisar();
          }}
        />
        <p aria-live="polite" className={'pista ' + estado}>
          {nueva && formato
            ? formato
            : estado === 'comprobando'
              ? 'Comprobando disponibilidad…'
              : estado === 'ocupada'
                ? 'Esa contraseña no está disponible. Elige otra.'
                : estado === 'libre'
                  ? 'Contraseña disponible.'
                  : 'De 15 a 128 caracteres. Puedes usar una frase con espacios.'}
        </p>
      </div>
      <div>
        <Campo
          etiqueta="Repite la contraseña"
          valor={repetida}
          ocupado={ocupado}
          cambiar={repetir}
        />
        {repetida && !coinciden && (
          <p className="pista" role="alert">
            Las contraseñas no coinciden.
          </p>
        )}
      </div>
      {!!error && <p role="alert">{error}</p>}
      {estado === 'error' ? (
        <button type="button" onClick={revisar}>
          Volver a comprobar
        </button>
      ) : (
        <button className="guardar-clave" type="submit" disabled={!listo}>
          {ocupado ? 'Guardando…' : 'Guardar contraseña'}
        </button>
      )}
      {cancelar && (
        <button className="cancelar-clave" type="button" disabled={ocupado} onClick={cancelar}>
          Cancelar
        </button>
      )}
    </form>
  );
}
