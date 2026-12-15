// Datos ficticios, solo para las URL con ?demo.
import { DM, DEMO } from './almacen.js';
export function semillaDemo(cifraFicha, ymd, parseLocal) {
  if (!DEMO) throw new Error();
  if (DM.db()['datos.json']) return Promise.resolve();
  var d = new Date(),
    f = function (dd, h) {
      var x = new Date(d.getFullYear(), d.getMonth(), d.getDate() + dd);
      return (
        x.getFullYear() +
        '-' +
        ('0' + (x.getMonth() + 1)).slice(-2) +
        '-' +
        ('0' + x.getDate()).slice(-2) +
        'T' +
        h
      );
    };
  var datos = {
    v: 1,
    grupo: 'Grupo de familias (demostración)',
    familias: [
      { id: 'fa', nombre: 'Familia A.', boda: f(5, '').slice(5, 10) },
      { id: 'fb', nombre: 'Familia B.', boda: f(0, '').slice(5, 10) },
      { id: 'fc', nombre: 'Familia C.', boda: f(40, '').slice(5, 10) },
    ],
    tablon: [
      {
        id: 't1',
        titulo: 'Encuentro de matrimonios',
        texto: 'Trae algo para cenar.',
        cuando: f(2, '21:00'),
        lugar: 'Casa de la Familia B.',
        asistencia: true,
        asis: { fb: { a: 2, n: 3 }, fc: { a: 2, n: 0 } },
        tareas: [
          { t: 'Cena', f: 'fb' },
          { t: 'Bebida', f: null },
          { t: 'Cuidar a los niños', f: 'fc' },
          { t: 'Preparar la oración', f: null },
        ],
        fijado: true,
        fecha: Date.now() - 36e5,
      },
      {
        id: 't2',
        titulo: 'Ensayo del coro',
        texto: 'Este sábado a las 11:00 en la parroquia.',
        fijado: false,
        fecha: Date.now() - 2 * 864e5,
      },
    ],
    encuestas: [
      {
        id: 'e1',
        preg: '¿Qué día hacemos la excursión de primavera?',
        ops: [
          'Sábado 13 de marzo',
          'Domingo 14 de marzo',
          'Sábado 20 de marzo',
        ],
        votos: { fb: 0, fc: 2 },
        familia: 'fb',
        autor: 'x1',
        fecha: Date.now() - 3 * 36e5,
        cerrada: false,
      },
    ],
    intenciones: [
      {
        id: 'i1',
        texto: 'Por la salud de un abuelo que está en el hospital.',
        familia: 'fb',
        autor: 'x1',
        fecha: Date.now() - 5 * 36e5,
        rezan: ['fa', 'fc'],
        cumplida: false,
        cadena: { desde: f(0, '').slice(0, 10), dias: 7, turnos: {} },
      },
      {
        id: 'i2',
        texto: 'Por un examen importante el lunes.',
        familia: null,
        autor: 'x2',
        fecha: Date.now() - 2 * 864e5,
        rezan: ['fb'],
        cumplida: false,
      },
    ],
    planes: [
      {
        id: 'p1',
        titulo: 'Tarde de juegos',
        que: 'Juegos de mesa y merienda.',
        donde: 'Casa de la Familia A.',
        inicio: f(3, '17:30'),
        fin: '20:00',
        adulto: 'Padres de la Familia A.',
        llevar: 'Merienda para compartir',
        edadMin: 8,
        edadMax: 12,
        familia: 'fa',
        autor: 'x1',
        apuntados: { fa: 2, fc: 1 },
        coches: { fa: 4 },
        plazas: 10,
        fecha: Date.now() - 864e5,
      },
    ],
  };
  var y = d.getFullYear(),
    fa = {
      m: [
        { n: 'Pablo', r: 'p', f: '1984-03-02', id: 'pa' },
        { n: 'Marta', r: 'p', f: '1986-' + f(1, '').slice(5, 10), id: 'ma' },
        {
          n: 'Lucía',
          r: 'h',
          f: y - 9 + '-' + f(12, '').slice(5, 10),
          id: 'lu',
          c: 'a',
        },
        { n: 'Jaime', r: 'h', f: y - 6 + '-05-20', id: 'ja', c: 'o' },
      ],
    },
    fb = {
      m: [
        { n: 'Andrés', r: 'p', f: '1980-11-30', id: 'an' },
        { n: 'Elena', r: 'p', f: '1982-07-14', id: 'el' },
        { n: 'Sofía', r: 'h', f: y - 13 + '-02-08', id: 'so', c: 'a' },
        { n: 'Mateo', r: 'h', f: y - 10 + '-09-01', id: 'mt', c: 'o' },
        {
          n: 'Irene',
          r: 'h',
          f: y - 4 + '-' + f(4, '').slice(5, 10),
          id: 'ir',
        },
      ],
    },
    fc = {
      m: [
        { n: 'Luis', r: 'p', f: '1983-04-11', id: 'li' },
        { n: 'Ana', r: 'p', f: '1985-10-03', id: 'aa' },
        { n: 'Pedro', r: 'h', f: y - 11 + '-06-15', id: 'pe', c: 'o' },
        { n: 'Carmen', r: 'h', f: y - 8 + '-01-22', id: 'ca', c: 'a' },
        { n: 'Tomás', r: 'h', f: y - 7 + '-03-09', id: 'to', c: 'o' },
      ],
    };
  var A = ['fa.lu', 'fa.ja'],
    B = ['fb.so', 'fb.mt'],
    C = ['fc.pe', 'fc.ca', 'fc.to'],
    car = function (fm, p, k) {
      return { f: fm, p: p, k: k };
    };
  datos.cole = {
    on: true,
    coles: [
      { id: 'a', n: 'Colegio de chicas' },
      { id: 'o', n: 'Colegio de chicos' },
    ],
    h: {
      1: ['08:45', '17:00'],
      2: ['08:45', '17:00'],
      3: ['08:45', '17:00'],
      4: ['08:45', '17:00'],
      5: ['08:45', '14:00'],
    },
    cond: {
      '1l': ['fa', 'fc'],
      '2l': ['fa', 'fc'],
      '3l': ['fb', 'fc'],
      '4l': ['fc', 'fb'],
      '5l': ['fc', 'fb'],
      '1r': ['fb', 'fc'],
      '2r': ['fb'],
      '3r': ['fa', 'fc'],
      '4r': ['fb', 'fc'],
      '5r': [],
    },
    plz: { fa: 5, fb: 5, fc: 4 },
    exc: {},
    nova: {},
    mov: {},
    lib: [],
  };
  var dz = [];
  for (var q = 2; dz.length < 1 && q < 9; q++) {
    var tq = new Date(d.getFullYear(), d.getMonth(), d.getDate() + q);
    if (tq.getDay() > 0 && tq.getDay() < 6) dz.push(ymd(tq));
  }
  var dd = function (n) {
    return ymd(new Date(d.getFullYear(), d.getMonth(), d.getDate() + n));
  };
  datos.charlas = [
    {
      id: 'ch1',
      titulo: 'Hombres · La oración en familia / Mujeres · El arte de escuchar',
      dia: dd(5),
      modo: 'sep',
      ses: [
        {
          g: 'h',
          tema: 'La oración en familia',
          hora: '21:30',
          casa: 'fa',
          lugar: '',
          da: 'Pablo',
        },
        {
          g: 'm',
          tema: 'El arte de escuchar',
          hora: '21:30',
          casa: '',
          lugar: '',
          da: 'Elena',
        },
      ],
      asis: { fb: 'si' },
      familia: null,
      autor: 'x1',
      fecha: Date.now() - 864e5,
    },
    {
      id: 'ch2',
      titulo: 'Educar en la libertad',
      dia: dd(19),
      modo: 'jun',
      ses: [{ g: 't', hora: '21:00', casa: 'fc', lugar: '', da: 'Luis' }],
      asis: {},
      familia: 'fc',
      autor: 'x2',
      fecha: Date.now() - 2 * 864e5,
    },
    {
      id: 'ch0',
      titulo: 'El sentido del Adviento',
      dia: dd(-20),
      modo: 'sep',
      ses: [
        { g: 'h', hora: '21:30', casa: 'fb', lugar: '', da: 'Andrés' },
        { g: 'm', hora: '21:30', casa: 'fc', lugar: '', da: 'Ana' },
      ],
      asis: {},
      familia: null,
      autor: 'x1',
      fecha: Date.now() - 30 * 864e5,
    },
  ];
  datos.turnosOr = [
    {
      id: 'to1',
      titulo: 'Adoración en la parroquia',
      lugar: 'Parroquia',
      intencion: 'por las familias del grupo',
      tipo: 'horas',
      dia: dd(3),
      desde: '20:00',
      hasta: '22:00',
      tramo: 60,
      rep: true,
      huecos: {},
      familia: null,
      autor: 'x1',
      fecha: Date.now() - 3 * 36e5,
    },
    {
      id: 'to2',
      titulo: 'Rosario por un abuelo enfermo',
      lugar: 'Cada uno en casa',
      intencion: '',
      tipo: 'dias',
      d0: dd(0),
      n: 7,
      huecos: {},
      familia: 'fb',
      autor: 'x2',
      fecha: Date.now() - 5 * 36e5,
    },
  ];
  datos.turnosOr[1].huecos[dd(0)] = ['fb'];
  datos.turnosOr[1].huecos[dd(1)] = ['fc'];
  var dwz = parseLocal(dz[0] + 'T00:00').getDay();
  datos.cole.cond[dwz + 'r'] = ['fb', 'fc'];
  datos.cole.exc[dz[0] + 'r'] = { no: ['fb'], si: [] };
  return Promise.all([
    cifraFicha(fa, 'demo'),
    cifraFicha(fb, 'demo'),
    cifraFicha(fc, 'demo'),
  ])
    .then(function (e) {
      datos.fichas = { fa: e[0], fb: e[1], fc: e[2] };
      return DM.escribir('acceso.json', JSON.stringify({ v: 1, demo: true }));
    })
    .then(function () {
      return DM.escribir('datos.json', JSON.stringify(datos));
    });
}
