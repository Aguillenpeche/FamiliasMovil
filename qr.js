/* QR sencillo (modo byte, corrección M, versiones 1-10), escrito para esta app. */
export const QR = (function () {
  var EC = [0, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26];
  var BL = [
    0,
    [[1, 16]],
    [[1, 28]],
    [[1, 44]],
    [[2, 32]],
    [[2, 43]],
    [[4, 27]],
    [[4, 31]],
    [
      [2, 38],
      [2, 39],
    ],
    [
      [3, 36],
      [2, 37],
    ],
    [
      [4, 43],
      [1, 44],
    ],
  ];
  var AL = [
    0,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
  ];
  var EXP = [],
    LOG = [];
  (function () {
    var x = 1;
    for (var i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 256) x ^= 0x11d;
    }
    for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();
  function mul(a, b) {
    return a && b ? EXP[LOG[a] + LOG[b]] : 0;
  }
  function gen(n) {
    var g = [1];
    for (var i = 0; i < n; i++) {
      var r = new Array(g.length + 1).fill(0);
      for (var j = 0; j < g.length; j++) {
        r[j] ^= g[j];
        r[j + 1] ^= mul(g[j], EXP[i]);
      }
      g = r;
    }
    return g;
  }
  function rs(data, n) {
    var g = gen(n),
      r = data.concat(new Array(n).fill(0));
    for (var i = 0; i < data.length; i++) {
      var c = r[i];
      if (c) for (var j = 0; j < g.length; j++) r[i + j] ^= mul(g[j], c);
    }
    return r.slice(data.length);
  }
  function utf8(s) {
    var b = [];
    s = unescape(encodeURIComponent(s));
    for (var i = 0; i < s.length; i++) b.push(s.charCodeAt(i));
    return b;
  }
  function cap(v) {
    var t = 0;
    BL[v].forEach(function (g) {
      t += g[0] * g[1];
    });
    return t;
  }
  function bch(v, poly, bits) {
    var d = v << bits,
      pl = poly.toString(2).length - 1;
    while (d.toString(2).length - 1 >= pl)
      d ^= poly << (d.toString(2).length - 1 - pl);
    return (v << bits) | d;
  }
  function make(text) {
    var bytes = utf8(text),
      v = 1;
    for (; v <= 10; v++) {
      var cc = v < 10 ? 8 : 16;
      if (4 + cc + 8 * bytes.length <= 8 * cap(v)) break;
    }
    if (v > 10) throw new Error('Texto demasiado largo para el QR');
    var bits = [],
      push = function (x, n) {
        for (var i = n - 1; i >= 0; i--) bits.push((x >>> i) & 1);
      };
    push(4, 4);
    push(bytes.length, v < 10 ? 8 : 16);
    bytes.forEach(function (b) {
      push(b, 8);
    });
    var tot = 8 * cap(v);
    push(0, Math.min(4, tot - bits.length));
    while (bits.length % 8) bits.push(0);
    var cw = [];
    for (var i = 0; i < bits.length; i += 8) {
      var x = 0;
      for (var j = 0; j < 8; j++) x = (x << 1) | bits[i + j];
      cw.push(x);
    }
    for (var p = 0; cw.length < cap(v); p++) cw.push(p % 2 ? 0x11 : 0xec);
    var blocks = [],
      k = 0;
    BL[v].forEach(function (g) {
      for (var i = 0; i < g[0]; i++) {
        var d = cw.slice(k, k + g[1]);
        k += g[1];
        blocks.push({ d: d, e: rs(d, EC[v]) });
      }
    });
    var fin = [],
      mx = Math.max.apply(
        null,
        blocks.map(function (b) {
          return b.d.length;
        }),
      );
    for (i = 0; i < mx; i++)
      blocks.forEach(function (b) {
        if (i < b.d.length) fin.push(b.d[i]);
      });
    for (i = 0; i < EC[v]; i++)
      blocks.forEach(function (b) {
        fin.push(b.e[i]);
      });
    var n = 17 + 4 * v,
      M = [],
      F = [];
    for (i = 0; i < n; i++) {
      M.push(new Array(n).fill(0));
      F.push(new Array(n).fill(0));
    }
    function set(r, c, val) {
      M[r][c] = val ? 1 : 0;
      F[r][c] = 1;
    }
    function finder(r, c) {
      for (var a = -1; a <= 7; a++)
        for (var b = -1; b <= 7; b++) {
          var rr = r + a,
            ccc = c + b;
          if (rr < 0 || ccc < 0 || rr >= n || ccc >= n) continue;
          var on =
            (a >= 0 && a <= 6 && (b === 0 || b === 6)) ||
            (b >= 0 && b <= 6 && (a === 0 || a === 6)) ||
            (a >= 2 && a <= 4 && b >= 2 && b <= 4);
          set(rr, ccc, on);
        }
    }
    finder(0, 0);
    finder(0, n - 7);
    finder(n - 7, 0);
    for (i = 8; i < n - 8; i++) {
      set(6, i, i % 2 === 0);
      set(i, 6, i % 2 === 0);
    }
    var al = AL[v],
      L = al.length - 1;
    al.forEach(function (r, ri) {
      al.forEach(function (c, ci) {
        if (
          (ri === 0 && ci === 0) ||
          (ri === 0 && ci === L) ||
          (ri === L && ci === 0)
        )
          return;
        for (var a = -2; a <= 2; a++)
          for (var b = -2; b <= 2; b++)
            set(r + a, c + b, Math.max(Math.abs(a), Math.abs(b)) !== 1);
      });
    });
    set(n - 8, 8, 1);
    for (i = 0; i < 9; i++) {
      F[8][i] = 1;
      F[i][8] = 1;
    }
    for (i = 0; i < 8; i++) {
      F[8][n - 1 - i] = 1;
      F[n - 1 - i][8] = 1;
    }
    if (v >= 7) {
      var vi = bch(v, 0x1f25, 12);
      for (i = 0; i < 18; i++) {
        var bit = (vi >> i) & 1,
          a = Math.floor(i / 3),
          b = i % 3;
        set(a, n - 11 + b, bit);
        set(n - 11 + b, a, bit);
      }
    }
    var dbits = [];
    fin.forEach(function (c) {
      for (var j = 7; j >= 0; j--) dbits.push((c >> j) & 1);
    });
    var idx = 0;
    for (var col = n - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      for (var t = 0; t < n; t++) {
        var up = ((n - 1 - col) >> 1) % 2 === 0 ? true : false;
        var row = up ? n - 1 - t : t;
        for (var d = 0; d < 2; d++) {
          var cc2 = col - d;
          if (F[row][cc2]) continue;
          M[row][cc2] = idx < dbits.length ? dbits[idx] : 0;
          idx++;
        }
      }
    }
    var MK = [
      function (r, c) {
        return (r + c) % 2 === 0;
      },
      function (r) {
        return r % 2 === 0;
      },
      function (r, c) {
        return c % 3 === 0;
      },
      function (r, c) {
        return (r + c) % 3 === 0;
      },
      function (r, c) {
        return (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
      },
      function (r, c) {
        return ((r * c) % 2) + ((r * c) % 3) === 0;
      },
      function (r, c) {
        return (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
      },
      function (r, c) {
        return (((r + c) % 2) + ((r * c) % 3)) % 2 === 0;
      },
    ];
    function conMascara(m) {
      var R = M.map(function (x) {
        return x.slice();
      });
      for (var r = 0; r < n; r++)
        for (var c = 0; c < n; c++) if (!F[r][c] && MK[m](r, c)) R[r][c] ^= 1;
      var fi = bch((0 << 3) | m, 0x537, 10) ^ 0x5412;
      for (var i = 0; i < 15; i++) {
        var b = (fi >> i) & 1;
        if (i < 6) R[i][8] = b;
        else if (i === 6) R[7][8] = b;
        else if (i === 7) R[8][8] = b;
        else if (i === 8) R[8][7] = b;
        else R[8][14 - i] = b;
        if (i < 8) R[8][n - 1 - i] = b;
        else R[n - 15 + i][8] = b;
      }
      return R;
    }
    function pen(R) {
      var s = 0,
        r,
        c;
      for (r = 0; r < n; r++) {
        var run = 1;
        for (c = 1; c < n; c++) {
          if (R[r][c] === R[r][c - 1]) {
            run++;
            if (run === 5) s += 3;
            else if (run > 5) s++;
          } else run = 1;
        }
      }
      for (c = 0; c < n; c++) {
        run = 1;
        for (r = 1; r < n; r++) {
          if (R[r][c] === R[r - 1][c]) {
            run++;
            if (run === 5) s += 3;
            else if (run > 5) s++;
          } else run = 1;
        }
      }
      for (r = 0; r < n - 1; r++)
        for (c = 0; c < n - 1; c++) {
          var q = R[r][c];
          if (q === R[r][c + 1] && q === R[r + 1][c] && q === R[r + 1][c + 1])
            s += 3;
        }
      var dark = 0;
      R.forEach(function (x) {
        x.forEach(function (y) {
          dark += y;
        });
      });
      s += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
      return s;
    }
    var best = null,
      bp = 1e9;
    for (var m = 0; m < 8; m++) {
      var R = conMascara(m),
        p2 = pen(R);
      if (p2 < bp) {
        bp = p2;
        best = R;
      }
    }
    return best;
  }
  function svg(text, color, bg) {
    var m = make(text),
      n = m.length,
      q = 4,
      s = n + 2 * q,
      d = '';
    for (var r = 0; r < n; r++)
      for (var c = 0; c < n; c++)
        if (m[r][c]) d += 'M' + (c + q) + ' ' + (r + q) + 'h1v1h-1z';
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' +
      s +
      ' ' +
      s +
      '" shape-rendering="crispEdges" role="img" aria-label="Código QR"><rect width="' +
      s +
      '" height="' +
      s +
      '" fill="' +
      (bg || '#fff') +
      '"/><path d="' +
      d +
      '" fill="' +
      (color || '#000') +
      '"/></svg>'
    );
  }
  return { make: make, svg: svg };
})();
