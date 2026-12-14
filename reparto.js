// Reparto automático de los niños en los coches de un viaje (día + ida «l» o vuelta «r»).
// Es el mismo código en la app y en los avisos de GitHub (avisar.yml y diario.yml), para que digan lo mismo.
//  c: datos.cole · kids: [{k:'fa.lu', f:'fa'}] en orden · fams: ids de familia en orden · k: 'AAAA-MM-DD' · s: 'l'|'r' · dw: 1..5
// Reglas: conducen las familias fijas de ese día (menos las que esa semana no pueden) y las que lo cubren esa semana.
// Cada familia lleva primero a sus hijos; luego los hermanos van juntos en el primer coche con sitio; si no caben juntos, se reparten.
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
  if (c && c.plz && c.plz[f]) return c.plz[f];
  var m = 0;
  Object.keys((c && c.fijo) || {}).forEach(function (s) {
    (c.fijo[s].c || []).forEach(function (x) {
      if (x.f === f) m = Math.max(m, x.p || 0);
    });
  });
  return m || 4;
}
function repartoCole(c, kids, fams, k, s, dw) {
  c = c || {};
  var key = k + s,
    ex = (c.exc && c.exc[key]) || {},
    no = ex.no || [],
    si = ex.si || [];
  var ok = function (f) {
    return fams.indexOf(f) >= 0 && no.indexOf(f) < 0;
  };
  var D = (condCole(c)[dw + s] || []).filter(ok);
  si.forEach(function (f) {
    if (ok(f) && D.indexOf(f) < 0) D.push(f);
  });
  var cap = {},
    car = {},
    va = {};
  D.forEach(function (f) {
    cap[f] = Math.max(1, plzCole(c, f));
    car[f] = [];
  });
  var fuera = ((c.nova && c.nova[key]) || []).filter(function (x) {
    return kids.some(function (y) {
      return y.k === x;
    });
  });
  var N = kids.filter(function (x) {
      return fuera.indexOf(x.k) < 0;
    }),
    pin = (c.mov && c.mov[key]) || {};
  var cabe = function (f, n) {
    return car[f] && car[f].length + n <= cap[f];
  };
  var pon = function (x, f) {
    car[f].push(x.k);
    va[x.k] = f;
  };
  N.forEach(function (x) {
    var f = pin[x.k];
    if (f && cabe(f, 1)) pon(x, f);
  });
  N.forEach(function (x) {
    if (!va[x.k] && car[x.f] && cabe(x.f, 1)) pon(x, x.f);
  });
  var G = [],
    gi = {};
  N.forEach(function (x) {
    if (va[x.k]) return;
    if (gi[x.f] == null) {
      gi[x.f] = G.length;
      G.push([]);
    }
    G[gi[x.f]].push(x);
  });
  G.forEach(function (g) {
    var f = D.filter(function (d) {
      return cabe(d, g.length);
    })[0];
    if (f)
      g.forEach(function (x) {
        pon(x, f);
      });
    else
      g.forEach(function (x) {
        var f2 = D.filter(function (d) {
          return cabe(d, 1);
        })[0];
        if (f2) pon(x, f2);
      });
  });
  return {
    D: D,
    cap: cap,
    car: car,
    va: va,
    sin: N.filter(function (x) {
      return !va[x.k];
    }).map(function (x) {
      return x.k;
    }),
    fuera: fuera,
    no: no.filter(function (f) {
      return fams.indexOf(f) >= 0;
    }),
    si: si,
  };
}

/* ----- Colegio sencillo: «Conduzco yo», «No puedo», «Lo cubro yo»; los niños los reparte la app ----- */
export { repartoCole, condCole, plzCole };
