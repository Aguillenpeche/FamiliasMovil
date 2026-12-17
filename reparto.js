// El mismo cálculo se usa en Familias y en el servidor. «l» es ida y «r» vuelta.
// Cada hijo viaja con sus padres hasta la aceptación expresa de otra familia.
function condCole(c) {
  if (c && c.cond) return c.cond;
  var o = {};
  Object.keys((c && c.fijo) || {}).forEach(function (s) {
    o[s] = (c.fijo[s].c || [])
      .filter(function (x) {
        return x.k && x.k.length;
      })
      .map(function (x) {
        return x.f;
      });
  });
  return o;
}
function plzCole(c, f) {
  if (Number.isInteger(c?.plz?.[f])) return c.plz[f];
  var m = 0;
  Object.keys((c && c.fijo) || {}).forEach(function (s) {
    (c.fijo[s].c || []).forEach(function (x) {
      if (x.f === f) m = Math.max(m, x.p || 0);
    });
  });
  return m;
}
export { condCole, plzCole };
export const activa = (p) => p?.estado === 'pendiente' || p?.estado === 'aceptada';

export function repartoCole(c, kids, fams, k, s, dw, otras = {}) {
  const key = k + s, ex = c?.exc?.[key];
  const peticiones = c?.solicitudes?.[key] || {};
  const fuera = (c?.nova?.[key] || []).filter((id) => kids.some((x) => x.k === id));
  const cap = {}, ofrece = {}, car = {}, va = {}, propias = {}, reservadas = {}, libres = {};
  for (const f of fams) {
    cap[f] = plzCole(c, f);
    ofrece[f] = cap[f] > 0 && !ex?.no?.includes(f);
    car[f] = [];
    propias[f] = 0;
    reservadas[f] = 0;
  }
  for (const x of kids) {
    if (fuera.includes(x.k) || !Object.hasOwn(car, x.f)) continue;
    const p = peticiones[x.k];
    const pedido = p?.estado === 'aceptada' && Object.hasOwn(car, p.para) && p.para !== x.f;
    if (pedido) reservadas[p.para]++;
    else propias[x.f]++;
    va[x.k] = pedido ? p.para : x.f;
    car[va[x.k]].push(x.k);
  }
  for (const f of fams) {
    // De los viajes ajenos solo llega la variación neta del número de pasajeros.
    const ocupadas = Math.max(0, car[f].length + (otras[f] || 0));
    libres[f] = ofrece[f] ? Math.max(0, cap[f] - ocupadas) : 0;
  }
  return { cap, ofrece, car, va, propias, reservadas, libres, fuera };
}
