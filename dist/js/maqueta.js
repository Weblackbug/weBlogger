/* ==========================================================================
   weBlogger - el texto rodea las imagenes, como en Publisher y en Word.

   PUBLICACION (marcos libres en la hoja): un marco con «Ajuste del texto»
   aparta el texto de los cuadros que pisa. CSS no deja rodear un elemento
   posicionado, asi que en cada cuadro de texto se pone un flotante invisible
   (.pb-wrap) con shape-outside: un poligono con la silueta de lo que hay
   que esquivar, girado o no. Va dentro del documento: lo exportado y lo
   impreso salen igual que en pantalla.

     square     Cuadrado: el rectangulo que lo encierra
     tight      Estrecho: sigue la forma (girada, o la elipse)
     topbottom  Arriba y abajo: ninguna linea a sus lados
     behind     Detras del texto: al fondo, sin apartar nada
     (nada)     Delante del texto: encima, sin apartar nada

   DOCUMENTO Y PERIODICO (texto corrido): la imagen flota a un lado de la
   columna y el texto la rodea; girada, el hueco crece lo que haga falta.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, P = WB.panels, U = P.ui, pub = WB.pub, Ed = WB.edition;

  WB.WRAP_MODES = [
    ['square', 'Cuadrado'],
    ['tight', 'Estrecho (sigue la forma)'],
    ['topbottom', 'Arriba y abajo'],
    ['behind', 'Detrás del texto'],
    ['', 'Delante del texto']
  ];
  var MMPX = 96 / 25.4;
  var STEP = 2;   // alto de cada franja con la que se calcula la silueta, en px

  function rotOf(el) { return parseFloat(el.style.rotate) || 0; }
  function f2(v) { return Math.round(v * 100) / 100; }

  /* ------------------------------------------------- geometria ------ */

  /** Silueta de un marco en px de la hoja, con su distancia al texto. */
  function outline(fr) {
    var mode = fr.getAttribute('data-wrap');
    var gap = parseFloat(fr.getAttribute('data-wrap-gap'));
    gap = (isNaN(gap) ? 3 : gap) * MMPX;
    var w = fr.offsetWidth, hh = fr.offsetHeight;
    if (fr.getAttribute('data-shape') === 'line') hh = Math.max(hh, 2);
    var cx = fr.offsetLeft + w / 2, cy = fr.offsetTop + hh / 2;
    var a = rotOf(fr) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    var pts = [];
    var round = mode === 'tight' && (fr.getAttribute('data-shape') === 'ellipse' || /50%/.test(getComputedStyle(fr).borderRadius));
    if (round) {
      for (var i = 0; i < 36; i++) {
        var t = i / 36 * Math.PI * 2, ex = Math.cos(t) * (w / 2 + gap), ey = Math.sin(t) * (hh / 2 + gap);
        pts.push([cx + ex * cos - ey * sin, cy + ex * sin + ey * cos]);
      }
    } else {
      var hw = w / 2 + (mode === 'tight' ? gap : 0), hh2 = hh / 2 + (mode === 'tight' ? gap : 0);
      [[-hw, -hh2], [hw, -hh2], [hw, hh2], [-hw, hh2]].forEach(function (p) {
        pts.push([cx + p[0] * cos - p[1] * sin, cy + p[0] * sin + p[1] * cos]);
      });
    }
    if (mode !== 'tight') {
      // cuadrado y arriba-abajo: el rectangulo recto que lo encierra
      var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
      var x0 = Math.min.apply(null, xs) - gap, x1 = Math.max.apply(null, xs) + gap;
      var y0 = Math.min.apply(null, ys) - gap, y1 = Math.max.apply(null, ys) + gap;
      pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    }
    return { mode: mode, pts: pts };
  }

  /** Lo que ocupa a lo ancho un poligono entre las alturas ya e yb. */
  function spanIn(pts, ya, yb) {
    var lo = Infinity, hi = -Infinity;
    function take(x) { if (x < lo) lo = x; if (x > hi) hi = x; }
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i], q = pts[(i + 1) % pts.length];
      if (p[1] >= ya && p[1] <= yb) take(p[0]);
      [ya, yb].forEach(function (y) {
        if ((p[1] - y) * (q[1] - y) < 0) take(p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]));
      });
    }
    return lo <= hi ? [lo, hi] : null;
  }

  /** Puntos de un poligono escalonado: borde de la silueta franja a franja. */
  function stairs(edge, x0, h) {
    var pts = [[x0, 0]], last = null;
    edge.forEach(function (x, i) {
      var y = i * STEP;
      if (x !== last) { pts.push([x, y]); last = x; }
      pts.push([x, Math.min(h, y + STEP)]);
    });
    pts.push([x0, h]);
    // los puntos seguidos en la misma vertical sobran
    return pts.filter(function (p, i) {
      var a = pts[i - 1], b = pts[i + 1];
      return !(a && b && a[0] === p[0] && b[0] === p[0]);
    });
  }

  function spacer(tf, side) {
    var sp = tf.querySelector(':scope > .pb-wrap.is-' + side);
    if (!sp) {
      sp = tf.ownerDocument.createElement('div');
      sp.className = 'pb-wrap is-' + side;
      sp.setAttribute('contenteditable', 'false');
      sp.setAttribute('aria-hidden', 'true');
      tf.insertBefore(sp, side === 'l' ? tf.firstChild : (tf.querySelector(':scope > .pb-wrap.is-l') || { nextSibling: tf.firstChild }).nextSibling);
    }
    return sp;
  }

  /** Aparta el texto de un cuadro de los marcos con ajuste que lo pisan. */
  function wrapText(tf, objs) {
    var old = tf.querySelectorAll(':scope > .pb-wrap');
    var cs = getComputedStyle(tf);
    var pl = parseFloat(cs.paddingLeft) || 0, pr = parseFloat(cs.paddingRight) || 0, pt = parseFloat(cs.paddingTop) || 0;
    var bl = parseFloat(cs.borderLeftWidth) || 0, bt = parseFloat(cs.borderTopWidth) || 0;   // offsetLeft/Top cuentan desde el borde
    var x0 = tf.offsetLeft + bl + pl, y0 = tf.offsetTop + bt + pt;
    var W = tf.clientWidth - pl - pr;
    var hits = [];
    if (!rotOf(tf) && W > 10) objs.forEach(function (o) {
      if (o.el === tf || o.el.contains(tf) || tf.contains(o.el)) return;
      var pts = o.pts.map(function (p) { return [p[0] - x0, p[1] - y0]; });
      var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
      var minx = Math.min.apply(null, xs), maxx = Math.max.apply(null, xs), miny = Math.min.apply(null, ys), maxy = Math.max.apply(null, ys);
      if (maxx <= 0 || minx >= W || maxy <= 0) return;
      // el texto va al lado donde hay mas sitio, como «el lado mas ancho» de Word
      var side = o.mode === 'topbottom' ? 'all' : (W - maxx >= minx ? 'l' : 'r');
      hits.push({ pts: pts, side: side, miny: miny, maxy: maxy });
    });
    if (!hits.length) { old.forEach(function (n) { n.remove(); }); return; }

    // hasta donde llega el texto sin los flotantes: lo que haya debajo no
    // tiene que estirar el cuadro
    var bottom = Math.max.apply(null, hits.map(function (o) { return o.maxy; }));
    var n = Math.ceil(bottom / STEP), L = [], R = [];
    for (var i = 0; i < n; i++) {
      var ya = i * STEP, yb = ya + STEP, l = 0, r = W;
      hits.forEach(function (o) {
        if (yb <= o.miny || ya >= o.maxy) return;
        if (o.side === 'all') { l = W; return; }
        var sp = spanIn(o.pts, ya, yb);
        if (!sp) return;
        if (o.side === 'l') l = Math.max(l, Math.min(W, sp[1]));
        else r = Math.min(r, Math.max(0, sp[0]));
      });
      L.push(Math.round(Math.max(0, l))); R.push(Math.round(Math.min(W, r)));
    }
    var lw = Math.max.apply(null, L), rw = W - Math.min.apply(null, R);
    if (lw + rw > W) rw = Math.max(0, W - lw);
    var put = function (side, width, edge) {
      if (width < 1) { var o = tf.querySelector(':scope > .pb-wrap.is-' + side); if (o) o.remove(); return null; }
      var sp = spacer(tf, side), pts;
      if (side === 'l') pts = stairs(edge, 0, n * STEP);
      else pts = stairs(edge.map(function (x) { return x - (W - width); }), width, n * STEP);
      var poly = 'polygon(' + pts.map(function (p) { return f2(p[0]) + 'px ' + f2(p[1]) + 'px'; }).join(', ') + ')';
      var css = 'float:' + (side === 'l' ? 'left' : 'right') + ';width:' + f2(width) + 'px;height:' + (n * STEP) + 'px;shape-outside:' + poly + ';';
      if (sp.getAttribute('style') !== css) sp.setAttribute('style', css);
      sp.setAttribute('data-full', n * STEP);   // el alto sin recortar (js/cadenas.js lo usa al repartir)
      return sp;
    };
    var sl = put('l', lw, L), sr = put('r', rw, R.map(function (x) { return x; }));
    // los flotantes no pasan de la ultima linea de texto: si no, el cuadro
    // creceria hasta abajo de la imagen
    var last = 0;
    Array.prototype.forEach.call(tf.children, function (c) {
      if (!c.classList.contains('pb-wrap')) last = Math.max(last, c.offsetTop + c.offsetHeight - pt);
    });
    [sl, sr].forEach(function (sp) {
      if (sp && last < n * STEP) sp.style.height = Math.max(0, Math.ceil(last)) + 'px';
    });
  }

  /** Repasa una hoja entera. */
  function wrapSheet(sheet) {
    var frames = Array.prototype.filter.call(sheet.children, function (c) { return c.classList.contains('pb-frame'); });
    var objs = [];
    frames.forEach(function (fr) {
      if (/^(square|tight|topbottom)$/.test(fr.getAttribute('data-wrap') || '')) objs.push(Object.assign({ el: fr }, outline(fr)));
    });
    frames.forEach(function (fr) {
      if (fr.matches('.pb-text, [data-wb-slot]')) wrapText(fr, objs);
    });
  }

  /** Firma de lo que mueve el ajuste: si no cambia, no se recalcula. */
  function signature(sheet) {
    return Array.prototype.map.call(sheet.children, function (c) {
      return (c.getAttribute('style') || '') + '|' + (c.getAttribute('data-wrap') || '') + '|' + (c.getAttribute('data-wrap-gap') || '') + '|' + (c.getAttribute('data-shape') || '');
    }).join('#');
  }

  var sigs = new WeakMap();
  var W = WB.wrap = {};
  /** force: aunque nada se haya movido (se ha escrito en un cuadro). */
  W.update = function (force) {
    var d = E.idoc;
    if (!d || !Ed.isPub || !Ed.isPub()) return;
    d.querySelectorAll('.pb-sheet').forEach(function (sheet) {
      var sg = signature(sheet);
      if (!force && sigs.get(sheet) === sg) return;
      wrapSheet(sheet);
      sigs.set(sheet, signature(sheet));
    });
  };

  var baseRefresh = E.refresh;
  E.refresh = function () {
    try { W.update(false); } catch (e) { console.error(e); }
    return baseRefresh.apply(this, arguments);
  };

  var typingTimer = 0;
  var baseMount = E.mount;
  E.mount = function () {
    return baseMount.apply(this, arguments).then(function (r) {
      var d = E.idoc;
      if (d) {
        // al escribir el texto crece: el ajuste se repasa al poco
        d.addEventListener('input', function () {
          clearTimeout(typingTimer);
          typingTimer = setTimeout(function () { W.update(true); flowAll(); }, 120);
        });
        d.addEventListener('load', function (ev) {
          if (ev.target && ev.target.tagName === 'IMG') { W.update(true); flowAll(); }
        }, true);
        setTimeout(function () { W.update(true); flowAll(); }, 60);
      }
      return r;
    });
  };

  /* --------------------------------- documento y periodico (corrido) -- */

  var FLOW_MODES = [
    ['', 'En línea con el texto'],
    ['left', 'Cuadrado, a la izquierda'],
    ['right', 'Cuadrado, a la derecha'],
    ['left-tight', 'Estrecho, a la izquierda'],
    ['right-tight', 'Estrecho, a la derecha'],
    ['center', 'Arriba y abajo, centrada']
  ];

  /** La imagen (o su figura) que se coloca en el texto corrido. */
  function flowTarget(el) {
    if (!el || !el.matches || Ed.isPub()) return null;
    if (el.closest('.pb-frame, .hero, .hero-frame, .gallery-item, .np-between-fig')) return null;
    if (el.matches('figure')) return el;
    if (el.matches('img')) return el.closest('figure') || el;
    return null;
  }

  /** Aplica el ajuste y el giro guardados en data-wrap / data-rot. */
  function flow(el) {
    var mode = el.getAttribute('data-wrap') || '';
    var rot = parseFloat(el.getAttribute('data-rot')) || 0;
    var gap = parseFloat(el.getAttribute('data-wrap-gap'));
    gap = (isNaN(gap) ? 4 : gap) * MMPX;
    var st = el.style, side = mode.split('-')[0];
    st.float = side === 'left' || side === 'right' ? side : '';
    st.rotate = rot ? rot + 'deg' : '';
    st.shapeOutside = '';
    st.margin = '';
    if (!mode && !rot) { st.clear = ''; return; }
    var w = el.offsetWidth, hh = el.offsetHeight;
    // el hueco que ocupa girada
    var a = rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    var bw = w * c + hh * s, bh = w * s + hh * c;
    var mx = Math.max(0, (bw - w) / 2), my = Math.max(0, (bh - hh) / 2);
    var outer = side === 'left' || side === 'right' ? gap : 0;
    var top = my + (mode ? gap / 2 : 0), bot = my + (mode ? gap : 0);
    if (side === 'left') st.margin = f2(top) + 'px ' + f2(mx + gap) + 'px ' + f2(bot) + 'px ' + f2(mx) + 'px';
    else if (side === 'right') st.margin = f2(top) + 'px ' + f2(mx) + 'px ' + f2(bot) + 'px ' + f2(mx + gap) + 'px';
    else st.margin = f2(top) + 'px auto ' + f2(bot) + 'px';
    if (/tight$/.test(mode)) {
      // la silueta girada, en coordenadas de la caja con sus margenes
      var ml = side === 'left' ? mx : mx + outer, mt = top;
      var cx = ml + w / 2, cy = mt + hh / 2, cos = Math.cos(a), sin = Math.sin(a);
      var hw = w / 2 + gap / 2, hh2 = hh / 2 + gap / 2;
      var pts = [[-hw, -hh2], [hw, -hh2], [hw, hh2], [-hw, hh2]].map(function (p) {
        return f2(cx + p[0] * cos - p[1] * sin) + 'px ' + f2(cy + p[0] * sin + p[1] * cos) + 'px';
      });
      var round = /50%/.test(getComputedStyle(el).borderRadius) || (el.querySelector && el.querySelector('img') && /50%/.test(getComputedStyle(el.querySelector('img')).borderRadius));
      st.shapeOutside = round && !rot ? 'ellipse(' + f2(w / 2 + gap / 2) + 'px ' + f2(hh / 2 + gap / 2) + 'px at ' + f2(cx) + 'px ' + f2(cy) + 'px)' : 'polygon(' + pts.join(', ') + ')';
    }
  }
  function flowAll() {
    var d = E.idoc;
    if (!d || Ed.isPub()) return;
    d.querySelectorAll('[data-wrap], [data-rot]').forEach(function (el) { if (!el.closest('.pb-frame')) flow(el); });
  }
  W.flow = flow;
  W.flowAll = flowAll;

  function flowGroup(el) {
    var mode = el.getAttribute('data-wrap') || '';
    var redo = function () { flow(el); E.changed(); E.refresh(); };
    var setRot = function (v) {
      v = Math.round(((v % 360) + 540) % 360 - 180);
      if (v) el.setAttribute('data-rot', v); else el.removeAttribute('data-rot');
      redo();
    };
    var k = [
      U.fSelect('Ajuste del texto', FLOW_MODES, mode, function (v) {
        if (v) el.setAttribute('data-wrap', v); else el.removeAttribute('data-wrap');
        if (v && v !== 'center' && !el.style.width) el.style.width = '45%';
        flow(el);
        E.commit('ajuste del texto: ' + FLOW_MODES.filter(function (m) { return m[0] === v; })[0][1].toLowerCase());
        E.select(el, { force: true });
      }),
      U.fRange('Ancho', { min: 15, max: 100, value: parseInt(el.style.width, 10) || 100, unit: '%', on: function (v) { el.style.width = v >= 100 ? '' : v + '%'; redo(); } })
    ];
    if (mode) k.push(U.fRange('Distancia al texto', { min: 0, max: 15, step: 0.5, value: parseFloat(el.getAttribute('data-wrap-gap') || '4'), unit: ' mm', on: function (v) { el.setAttribute('data-wrap-gap', v); redo(); } }));
    var rot = parseFloat(el.getAttribute('data-rot')) || 0;
    k.push(U.fRange('Giro', { min: -180, max: 180, value: rot, unit: '°', on: setRot }));
    k.push(U.fBtns([
      ['↺ 90°', function () { setRot((parseFloat(el.getAttribute('data-rot')) || 0) - 90); E.commit('imagen girada'); }, '', 'Girar 90 grados a la izquierda'],
      ['↻ 90°', function () { setRot((parseFloat(el.getAttribute('data-rot')) || 0) + 90); E.commit('imagen girada'); }, '', 'Girar 90 grados a la derecha'],
      ['Recto', function () { setRot(0); E.commit('imagen recta'); }, '', 'Quitar el giro']
    ]));
    var img = el.matches('img') ? el : el.querySelector('img');
    if (img) {
      var flip = function (axis) {
        var sc = String(img.style.scale || '1 1').split(/\s+/).map(Number);
        if (sc.length < 2) sc[1] = sc[0];
        sc[axis] = -(sc[axis] || 1);
        img.style.scale = sc[0] === 1 && sc[1] === 1 ? '' : sc[0] + ' ' + sc[1];
        E.commit(axis ? 'volteada en vertical' : 'volteada en horizontal');
      };
      k.push(U.fBtns([
        ['⇋ Voltear', function () { flip(0); }, '', 'Voltear en horizontal (espejo)'],
        ['⇵ Voltear', function () { flip(1); }, '', 'Voltear en vertical']
      ]));
    }
    k.push(U.note('Como en Word: «Cuadrado» y «Estrecho» ponen la imagen a un lado de la columna y el texto la rodea; «Estrecho» sigue su silueta aunque esté girada.'));
    return U.group('Ajuste del texto y giro', k, true);
  }

  var baseExtra = P.extra;
  P.extra = function (el, t) {
    var more = (baseExtra && baseExtra(el, t)) || [];
    var tg = flowTarget(el);
    if (tg && tg === el) more = [flowGroup(tg)].concat(more);
    return more;
  };

  /* ------------------------------- menu Formato: lo mismo, a mano ------ */

  function current() {
    var s = E.sel;
    if (!s || !E.idoc) return null;
    if (Ed.isPub()) return s.closest && s.closest('.pb-frame');
    return flowTarget(s);
  }
  WB.actions['wrap-set'] = function (v) {
    var el = current();
    if (!el) { WB.ui.status('selecciona antes una imagen o un marco'); return; }
    v = v === 'none' ? '' : v;
    if (Ed.isPub()) {
      if (v) el.setAttribute('data-wrap', v); else el.removeAttribute('data-wrap');
      if (v === 'behind') el.parentElement.insertBefore(el, el.parentElement.firstChild);
      else if (!v) el.parentElement.appendChild(el);
    } else {
      var map = { square: 'left', tight: 'left-tight', topbottom: 'center', behind: '', '': '' };
      v = map[v] !== undefined ? map[v] : v;
      if (v) el.setAttribute('data-wrap', v); else el.removeAttribute('data-wrap');
      if (v && v !== 'center' && !el.style.width) el.style.width = '45%';
      flow(el);
    }
    E.commit('ajuste del texto cambiado');
    E.select(el, { force: true });
  };
  WB.actions['rot-by'] = function (d) {
    var el = current();
    if (!el) { WB.ui.status('selecciona antes una imagen o un marco'); return; }
    if (Ed.isPub()) WB.frames.setRot(el, WB.frames.rotOf(el) + (+d));
    else {
      var v = Math.round(((((parseFloat(el.getAttribute('data-rot')) || 0) + (+d)) % 360) + 540) % 360 - 180);
      if (v) el.setAttribute('data-rot', v); else el.removeAttribute('data-rot');
      flow(el);
    }
    E.commit('girado');
    E.select(el, { force: true });
  };
  WB.actions['rot-reset'] = function () {
    var el = current();
    if (!el) return;
    if (Ed.isPub()) WB.frames.setRot(el, 0); else { el.removeAttribute('data-rot'); flow(el); }
    E.commit('sin giro');
    E.select(el, { force: true });
  };

  /** Submenus «Ajuste del texto» y «Girar» para el menu Formato. */
  WB.wrapMenu = function () {
    return [
      { icon: 'ic-image', label: 'Ajuste del texto', sub: function () {
        return [
          { label: 'Cuadrado', action: 'wrap-set:square' },
          { label: 'Estrecho (sigue la forma)', action: 'wrap-set:tight' },
          { label: 'Arriba y abajo', action: 'wrap-set:topbottom' },
          { label: 'Detrás del texto', action: 'wrap-set:behind' },
          { label: 'Delante del texto', action: 'wrap-set:none' }
        ];
      } },
      { icon: 'ic-redo', label: 'Girar', sub: function () {
        return [
          { label: 'Girar 90° a la derecha', action: 'rot-by:90' },
          { label: 'Girar 90° a la izquierda', action: 'rot-by:-90' },
          { label: 'Girar 15° a la derecha', action: 'rot-by:15' },
          { label: 'Girar 15° a la izquierda', action: 'rot-by:-15' },
          { label: 'Quitar el giro', action: 'rot-reset' }
        ];
      } }
    ];
  };
})();
