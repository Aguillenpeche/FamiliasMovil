import { IC } from '../../iconos.js';
import { esc, fmtDia, parseLocal, ymd } from '../../utilidades.js';

const tipos = {
  cumples: { evento: 'c', titulo: 'Cumpleaños', icono: IC.tarta },
  bodas: { evento: 'b', titulo: 'Aniversarios de boda', icono: IC.anillo },
};
const delDia = (ev, dia, tipo) => (ev[dia] || []).filter((e) => e.t === tipos[tipo].evento);

function recuento(tipo, n) {
  if (tipo === 'cumples') {
    if (!n) return 'Hoy no hay cumpleaños';
    return n === 1 ? 'Hoy cumple años 1 persona' : 'Hoy cumplen años ' + n + ' personas';
  }
  if (!n) return 'Hoy no hay aniversarios';
  return n === 1 ? 'Hoy lo celebra 1 matrimonio' : 'Hoy lo celebran ' + n + ' matrimonios';
}

export function resumenCelebraciones(ev, hoy) {
  const filas = Object.entries(tipos).map(([tipo, { titulo, icono }]) => {
    const n = delDia(ev, hoy, tipo).length;
    return `<button type="button" class="celebrar ${tipo}${n ? ' con-fecha' : ''}" data-a="det" data-t="${tipo}">
      <span class="celebra-icono">${icono}</span>
      <span class="celebra-texto"><b>${titulo}</b><small>${recuento(tipo,n)}</small></span>
      ${IC.flecha}</button>`;
  });
  return '<section class="celebraciones" aria-label="Celebraciones del grupo">' + filas.join('') + '</section>';
}

function personas(tipo, eventos, esHoy) {
  const cumple = tipo === 'cumples';
  const filas = eventos.map(({ x }) => x).sort((a,b) =>
    a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }) ||
    (a.fam || '').localeCompare(b.fam || '', 'es'));
  return '<ol class="celebra-lista">' + filas.map((x) => {
    const edad = esHoy && cumple && Number.isInteger(x.cumple) && x.cumple > 0
      ? '<span class="celebra-edad">' + x.cumple + (x.cumple === 1 ? ' año' : ' años') + '</span>' : '';
    const icono = cumple ? esc(Array.from(x.nombre.trim())[0]?.toLocaleUpperCase('es')) : IC.anillo;
    return `<li><span class="celebra-icono" aria-hidden="true">${icono}</span>
      <span class="celebra-texto"><b>${esc(x.nombre)}</b>${cumple ? '<small>' + esc(x.fam) + '</small>' : ''}</span>
      ${edad}</li>`;
  }).join('') + '</ol>';
}

export function listaCelebracion(tipo, ev, hoy) {
  const hoyLista = delDia(ev,hoy,tipo);
  const t = parseLocal(hoy + 'T00:00');
  let h = `<section class="celebra-detalle ${tipo}">
    <div class="celebra-cab"><span class="celebra-icono">${tipos[tipo].icono}</span>
    <div><p>${fmtDia(t)}</p><h2>${recuento(tipo, hoyLista.length)}</h2></div></div>`;
  if (hoyLista.length) h += personas(tipo,hoyLista,true);
  else {
    const fin = ymd(new Date(t.getFullYear(),t.getMonth(),t.getDate()+30));
    const dias = Object.keys(ev).filter((k) => k > hoy && k <= fin && delDia(ev,k,tipo).length).sort();
    if (dias.length) {
      h += '<h2 class="lh">Próximos 30 días</h2>';
      for (const k of dias) {
        h += '<h3>' + fmtDia(parseLocal(k+'T00:00')) + '</h3>' + personas(tipo,delDia(ev,k,tipo),false);
      }
    } else h += '<p class="hint">Tampoco hay fechas en los próximos 30 días.</p>';
  }
  return h + '<p class="hint">' + (tipo === 'cumples'
    ? 'Aquí aparecen los cumpleaños de tu familia y los que otras familias comparten. Elige cuáles compartir en '
    : 'Puedes añadir la fecha de vuestra boda en ') +
    '<a href="#" data-a="ir" data-v="familia">Mi familia</a>.</p></section>';
}
