function esc(x) {
  return String(x == null ? '' : x).replace(/[&<>"]/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
  });
}
function nid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/* ---------- utilidades de texto y fecha ---------- */
var MES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
var MESC = [
  'ENE',
  'FEB',
  'MAR',
  'ABR',
  'MAY',
  'JUN',
  'JUL',
  'AGO',
  'SEP',
  'OCT',
  'NOV',
  'DIC',
];
var DIA = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];
function hace(ms) {
  var d = Math.floor((Date.now() - ms) / 864e5);
  if (d <= 0) {
    var h = Math.floor((Date.now() - ms) / 36e5);
    return h < 1
      ? 'hace un momento'
      : 'hace ' + h + (h === 1 ? ' hora' : ' horas');
  }
  return d === 1 ? 'ayer' : 'hace ' + d + ' días';
}
function parseLocal(s) {
  var m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)/.exec(s || '');
  return m ? new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : null;
}
function hoyStr() {
  var t = new Date();
  return (
    t.getFullYear() +
    '-' +
    ('0' + (t.getMonth() + 1)).slice(-2) +
    '-' +
    ('0' + t.getDate()).slice(-2)
  );
}
function p2(n) {
  return ('0' + n).slice(-2);
}
function hhmm(t) {
  return p2(t.getHours()) + ':' + p2(t.getMinutes());
}
function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function fmtDia(t) {
  return cap(DIA[t.getDay()]) + ' ' + t.getDate() + ' de ' + MES[t.getMonth()];
}
function fmtRel(t) {
  var h = new Date(),
    a = new Date(h.getFullYear(), h.getMonth(), h.getDate()),
    b = new Date(t.getFullYear(), t.getMonth(), t.getDate()),
    d = Math.round((b - a) / 864e5);
  if (d === 0) return 'Hoy';
  if (d === 1) return 'Mañana';
  if (d === -1) return 'Ayer';
  if (d > 1 && d < 7) return 'Este ' + DIA[t.getDay()];
  if (d >= 7 && d < 14)
    return cap(DIA[t.getDay()]) + ' que viene, ' + t.getDate();
  return fmtDia(t);
}
function fmtDT(s) {
  var t = parseLocal(s);
  return t ? fmtRel(t) + ', ' + hhmm(t) : '';
}
function ymd(t) {
  return t.getFullYear() + '-' + p2(t.getMonth() + 1) + '-' + p2(t.getDate());
}
function fechaLarga() {
  var t = new Date();
  var s = DIA[t.getDay()] + ', ' + t.getDate() + ' de ' + MES[t.getMonth()];
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export {
  esc,
  nid,
  MES,
  MESC,
  DIA,
  hace,
  parseLocal,
  hoyStr,
  p2,
  hhmm,
  cap,
  fmtDia,
  fmtRel,
  fmtDT,
  ymd,
  fechaLarga,
};
