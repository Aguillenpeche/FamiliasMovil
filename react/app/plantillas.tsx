import { createElement, type ReactNode } from 'react';
import { ListaFormulario } from './ListBox';
import { apple, tactil } from './fechas';
import { DEMO } from '../../almacen.js';

// Las vistas de agenda, colegio y fichas comparten plantillas con la app clásica.
// Se leen fuera del DOM activo. Solo se trasladan a React sus elementos, atributos
// y acciones locales. No se monta el HTML de las fichas ni se copian eventos.
const permitidos = new Set(
  'a article b br button circle dd div dl dt em fieldset form h1 h2 h3 i input label legend li ol option p path rect section select small span svg table tbody td textarea tr'.split(
    ' ',
  ),
);
const atributos = new Set(
  'cx cy d fill height id max min name placeholder r role rows rx stroke type viewBox width x y'.split(
    ' ',
  ),
);
const equivalentes = new Map(
  Object.entries({
    class: 'className',
    'stroke-linecap': 'strokeLinecap',
    'stroke-linejoin': 'strokeLinejoin',
    'stroke-width': 'strokeWidth',
    maxlength: 'maxLength',
    autocapitalize: 'autoCapitalize',
    autocomplete: 'autoComplete',
    spellcheck: 'spellCheck',
    for: 'htmlFor',
  }),
);
function desplegable(campo: HTMLSelectElement, key: number) {
  const contenedor = campo.parentElement;
  const label = contenedor instanceof HTMLLabelElement ? contenedor : null;
  const etiqueta = label?.firstChild?.textContent?.trim();
  const tituloPorNombre: Record<string, string> = {
    emin: 'Edad mínima',
    emax: 'Edad máxima',
    modo: 'Tipo de charla',
    tramo: 'Duración del turno',
    n: 'Duración',
    dias: 'Duración',
    tipo: 'Tipo de aviso',
    h_casa: 'Lugar de la charla de hombres',
    m_casa: 'Lugar de la charla de mujeres',
    u_casa: 'Lugar de la charla',
  };
  const titulo =
    campo.getAttribute('aria-label') || tituloPorNombre[campo.name] || etiqueta || 'Elegir';
  return (
    <ListaFormulario
      key={key}
      nombre={campo.name}
      inicial={campo.value}
      titulo={titulo}
      etiqueta={etiqueta}
      clase={label?.className}
      desactivado={campo.disabled}
      opciones={Array.from(campo.options, (o) => ({
        valor: o.value,
        texto: o.label === '—' ? 'Sin elegir' : o.label,
        desactivada: o.disabled,
      }))}
    />
  );
}
function convertir(n: Node, i: number, version: number): ReactNode {
  if (n.nodeType === Node.TEXT_NODE) return n.textContent;
  if (!(n instanceof Element)) return null;
  const tag = n.localName;
  if (n instanceof HTMLSelectElement) return desplegable(n, i);
  if (
    n instanceof HTMLLabelElement &&
    n.childElementCount === 1 &&
    n.firstElementChild instanceof HTMLSelectElement
  )
    return desplegable(n.firstElementChild, i);
  if (!permitidos.has(tag) || n.id === 'inst') return null;
  // Las confirmaciones de otros cambios no deben desmontar los controles
  // de fecha ni cerrar el teclado mientras se escribe un periodo.
  const key = tag !== 'form' ? i : n.getAttribute('data-f') === 'libre'
    ? 'dias-sin-colegio' : `form-${i}-${version}`;
  const props: Record<string, unknown> = { key };
  for (const { name, value } of Array.from(n.attributes)) {
    if (atributos.has(name) || /^aria-[a-z-]+$|^data-(a|d|f|h|i|id|k|s|t|v|yo)$/.test(name))
      props[name] = value;
    else if (equivalentes.has(name)) props[equivalentes.get(name)!] = value;
    else if (name === 'href' && value === '#') props.href = '#';
    else if (['disabled', 'required', 'hidden', 'multiple', 'readonly'].includes(name))
      props[name === 'readonly' ? 'readOnly' : name] = true;
    else if (name === 'checked') props.defaultChecked = true;
    else if (name === 'value') props[tag === 'input' ? 'defaultValue' : 'value'] = value;
    else if (name === 'style' && n instanceof HTMLElement && /^\d+(\.\d+)?%$/.test(n.style.width))
      props.style = { width: n.style.width };
  }
  if (tag === 'br') return createElement(tag, props);
  if (n instanceof HTMLTextAreaElement) return createElement(tag, { ...props, defaultValue: n.value });
  if (n instanceof HTMLInputElement) {
    if (tactil && ['time', 'date'].includes(n.type)) {
      const { key, ...campo } = props;
      return (
        <span key={i} className="fecha-movil">
          <span aria-hidden="true" />
          <input
            {...campo}
            onClick={(e) => {
              if (!apple)
                try {
                  e.currentTarget.showPicker?.();
                } catch {
                  /* Selector nativo. */
                }
            }}
          />
        </span>
      );
    }
    return createElement(tag, props);
  }
  if (tag === 'svg') props['aria-hidden'] = true;
  return createElement(
    tag,
    props,
    Array.from(n.childNodes, (h, j) => convertir(h, j, version)),
  );
}
function fragmento(html: string) {
  const t = document.createElement('template');
  t.innerHTML = html;
  return t.content;
}
const iconos = new Map<string, ReactNode>();
export function Icono({ svg }: { svg: string }) {
  if (!iconos.has(svg)) iconos.set(svg, convertir(fragmento(svg).firstChild!, 0, 0));
  return iconos.get(svg);
}
const publicos = new Set(['intencion', 'charla', 'turnoor', 'plan', 'encuesta', 'aviso', 'familia']);
export function prepararContenido(html: string, form: string | null, version: number) {
  const root = fragmento(html);
  const horario = root.querySelector('.hor.horh');
  const rotulo = horario?.previousElementSibling;
  if (horario?.firstElementChild && rotulo?.matches('.k3')) {
    horario.firstElementChild.textContent = rotulo.textContent;
    rotulo.remove();
  }
  const nombre = form?.split(':')[0];
  const formularios = Array.from(root.querySelectorAll<HTMLFormElement>('form[data-f]'));
  const actual =
    nombre && formularios.find((f) => f.dataset.f === (nombre === 'fam' ? 'famed' : nombre));
  if (!DEMO)
    for (const f of formularios) {
      if (!publicos.has(f.dataset.f || '')) continue;
      const aviso = document.createElement('p');
      aviso.className = 'hint privacidad';
      aviso.textContent =
        'El grupo podrá leer este texto. Evita incluir datos privados.';
      const submit = f.querySelector('button[type=submit]');
      (submit?.closest('.acts') || submit)?.before(aviso);
    }
  if (actual) {
    const previo = actual.previousElementSibling;
    const titulo = actual.querySelector('h2') || (previo?.matches('h2') ? previo : null);
    actual.classList.add('fpant');
    return {
      titulo: titulo?.textContent?.trim() || 'Editar',
      contenido: convertir(actual, 0, version),
    };
  }
  return { titulo: '', contenido: Array.from(root.childNodes, (n, i) => convertir(n, i, version)) };
}
