import { useEffect, useRef, useState } from 'react';
import { pedir } from './acceso.js';
import { ADMIN, DEMO, INDIVIDUAL } from '../../almacen.js';

const tienda = 'https://tienda-el-berrueco.gracefulbookmark2.chatgpt.site/';
const pagina = location.pathname.endsWith('/tienda.html');
const reto = location.hash.slice(1);
export const accesoTienda = pagina && INDIVIDUAL && !ADMIN && !DEMO;
export function EnlaceTienda() {
  if (ADMIN || DEMO || !INDIVIDUAL) return null;
  return (
    <a className="card ver ver-copias" href={tienda+'#entrar'} rel="noreferrer">
      <span>Tienda<small>El Berrueco · Catálogo y pedidos</small></span>
      <span aria-hidden="true">›</span>
    </a>
  );
}

// El destino es fijo. El pase solo sirve una vez y requiere el secreto de la
// pestaña de la tienda. Ningún enlace contiene la contraseña ni la sesión del grupo.
export function AbrirTienda() {
  const [error, avisar] = useState('');
  const enviado = useRef(false);
  useEffect(() => {
    if (enviado.current || !accesoTienda) return;
    enviado.current = true;
    if (!/^[a-f0-9]{64}$/.test(reto)) {
      location.replace(tienda+'#entrar');
      return;
    }
    void pedir('tienda', { reto }).then(({pase}) => {
      if (typeof pase !== 'string' || !/^[a-f0-9]{64}$/.test(pase)) throw Error();
      location.replace(tienda+'#pase='+pase);
    }).catch(() => avisar('No se ha podido abrir la tienda. Comprueba la conexión e inténtalo de nuevo.'));
  }, []);
  return (
    <section className="empty" aria-live="polite">
      <h1>El Berrueco</h1>
      {error ? <><p role="alert">{error}</p><a className="btn" href={tienda+'#entrar'}>Reintentar</a></>
        : <p>Abriendo la tienda…</p>}
      <p><a href="./">Volver a Familias</a></p>
    </section>
  );
}
