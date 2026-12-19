/* ==========================================================================
   weBlogger - reglas, guias e imán, como en Publisher.

   - Reglas en milimetros arriba y a la izquierda, con los margenes en gris
     y la posicion del raton marcada. Cuentan desde el borde del papel.
   - Guias: se sacan arrastrando desde una regla; se mueven arrastrandolas,
     se borran devolviendolas a la regla y con doble clic se escribe su
     posicion exacta. Ademas, guias de columnas y filas (Ver → Guías de
     columnas y filas…). Son de toda la publicacion, como las de la pagina
     maestra, y se guardan con ella.
   - Imán: al mover o estirar un marco se pega a las guias, a los margenes,
     al centro de la hoja y a los bordes y centros de los demas marcos, y
     se ve la linea a la que se ha pegado. Alt lo suelta.
   Solo en documentos y publicaciones (hojas); las guias y el imán, en
   publicaciones.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, P = WB.panels, h = P.h, pub = WB.pub, Ed = WB.edition, F = WB.frames, MM = Ed.MM;
  var stage = document.getElementById('stage');
  var pageFrame = document.getElementById('pageFrame');
  var overlay = document.getElementById('overlay');
  var RW = 18;   // grueso de las reglas, en px
  var SNAP_PX = 7;

  function opts() { if (!pub.docOpts) pub.docOpts = {}; return pub.docOpts; }
  function guides() {
    var o = opts();
    if (!o.guides || typeof o.guides !== 'object') o.guides = { v: [], h: [] };
    o.guides.v = o.guides.v || []; o.guides.h = o.guides.h || [];
    return o.guides;
  }
  function rulersOn() { return WB.cfg.get('Rulers', '1') !== '0'; }
  function guidesOn() { return !opts().hideGuides; }
  function snapOn() { return WB.cfg.get('Snap', '1') !== '0'; }
  function sheetKind() { return !!(E.idoc && Ed.isSheet && Ed.isSheet()); }
  function isPub() { return !!(E.idoc && Ed.isPub && Ed.isPub()); }
  function zoom() { return E.zoom || 1; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function fmt(v) { return String(Math.round(v * 10) / 10).replace('.', ','); }

  /* ------------------------------------------------- coordenadas ----- */

  /**
   * Donde esta el papel en el escenario: origen (borde del papel) en px del
   * escenario y px por mm con el zoom. m: margen del papel en mm.
   */
  function geo() {
    if (!sheetKind()) return null;
    var p = Ed.paper(), z = zoom(), k = MM * z;
    var el = E.idoc.querySelector('.pb-sheet') || E.idoc.querySelector('.wd-doc');
    if (!el) return null;
    var r = el.getBoundingClientRect(), f = pageFrame.getBoundingClientRect(), s = stage.getBoundingClientRect();
    return {
      k: k, m: p.m, w: p.mm[0], hgt: p.mm[1],
      x0: f.left - s.left,                       // el papel ocupa el marco entero a lo ancho
      y0: r.top + f.top - s.top - p.m * k,       // la hoja empieza en el margen de arriba
      fl: f.left - s.left, ft: f.top - s.top, fw: f.width, fh: f.height,
      sheet: el
    };
  }

  /* ---------------------------------------------------- dibujo ------- */

  var layer = h('div', { class: 'rl-layer', hidden: true });
  var top = h('canvas', { class: 'rl-ruler rl-top', title: 'Arrastra hacia la hoja para sacar una guía horizontal' });
  var left = h('canvas', { class: 'rl-ruler rl-left', title: 'Arrastra hacia la hoja para sacar una guía vertical' });
  var corner = h('div', { class: 'rl-corner', title: 'Reglas en milímetros desde el borde del papel' });
  var gl = h('div', { class: 'rl-guides' });
  var smart = h('div', { class: 'rl-smart' });
  var tip = h('div', { class: 'rl-tip', hidden: true });
  layer.appendChild(gl);
  layer.appendChild(smart);
  layer.appendChild(top);
  layer.appendChild(left);
  layer.appendChild(corner);
  layer.appendChild(tip);
  overlay.appendChild(layer);

  var mouse = null;   // donde esta el raton, en mm del papel
  var lastSig = '';

  function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

  function drawRuler(cv, horiz, g) {
    var dpr = window.devicePixelRatio || 1;
    var len = horiz ? stage.clientWidth : stage.clientHeight;
    var W = horiz ? len : RW, H = horiz ? RW : len;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) {
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.width = W + 'px'; cv.style.height = H + 'px';
    }
    var c = cv.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, W, H);
    var bg = css('--panel-solid') || '#1b1e24', txt = css('--txt-2') || '#aaa', line = css('--line-2') || '#555';
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    var o = horiz ? g.x0 : g.y0, k = g.k, size = horiz ? g.w : g.hgt;
    // en un documento de varias hojas, la regla vertical cuenta la hoja que se ve
    if (!horiz && !isPub()) {
      var ph = g.hgt * k;
      var n = Math.max(0, Math.floor((RW - o) / ph));
      o += n * ph;
    }
    // el papel en blanco y los margenes en gris
    c.fillStyle = css('--bg') || '#111';
    var a = o, b = o + size * k;
    if (horiz) c.fillRect(a, 3, b - a, H - 6); else c.fillRect(3, a, W - 6, b - a);
    c.fillStyle = '#ffffff22';
    var ma = o + g.m * k, mb = o + (size - g.m) * k;
    if (horiz) c.fillRect(ma, 3, mb - ma, H - 6); else c.fillRect(3, ma, W - 6, mb - ma);
    // marcas: cada mm, cada 5 y cada 10 con su numero
    var step = k < 1.5 ? 10 : k < 3 ? 5 : 1;
    var label = k < 0.9 ? 50 : k < 2 ? 20 : 10;
    c.strokeStyle = line; c.fillStyle = txt; c.lineWidth = 1;
    c.font = '9px ui-monospace, Consolas, monospace';
    c.textBaseline = 'top';
    var from = Math.floor(-o / k / step) * step, to = Math.ceil((len - o) / k / step) * step;
    c.beginPath();
    for (var mm = from; mm <= to; mm += step) {
      var p = Math.round(o + mm * k) + 0.5;
      var l = mm % label === 0 ? RW - 4 : mm % 5 === 0 ? 7 : 4;
      if (horiz) { c.moveTo(p, H); c.lineTo(p, H - l); } else { c.moveTo(W, p); c.lineTo(W - l, p); }
      if (mm % label === 0) {
        if (horiz) c.fillText(String(mm), p + 2, 2);
        else { c.save(); c.translate(2, p + 2); c.rotate(Math.PI / 2); c.fillText(String(mm), 0, -9); c.restore(); }
      }
    }
    c.stroke();
    c.strokeStyle = line; c.beginPath();
    if (horiz) { c.moveTo(0, H - 0.5); c.lineTo(W, H - 0.5); } else { c.moveTo(W - 0.5, 0); c.lineTo(W - 0.5, H); }
    c.stroke();
    // el raton
    if (mouse) {
      var mp = Math.round(o + (horiz ? mouse.x : mouse.y) * k) + 0.5;
      c.strokeStyle = css('--accent') || '#3b82f6';
      c.beginPath();
      if (horiz) { c.moveTo(mp, 0); c.lineTo(mp, H); } else { c.moveTo(0, mp); c.lineTo(W, mp); }
      c.stroke();
    }
  }

  function guideEl(axis, mm, i, kind) {
    var el = h('div', { class: 'rl-guide is-' + axis + (kind ? ' is-' + kind : ''), title: kind ? 'Guía de columnas' : 'Guía a ' + fmt(mm) + ' mm · arrástrala; devuélvela a la regla para quitarla; doble clic para escribir su posición' });
    el.dataset.axis = axis;
    el.dataset.i = i;
    if (kind) el.style.pointerEvents = 'none';
    return el;
  }

  /** Las guias de columnas y filas, en mm del papel. */
  function gridLines() {
    var gr = opts().grid, out = { v: [], h: [] };
    if (!gr) return out;
    var p = Ed.paper(), m = p.m, w = p.mm[0] - 2 * m, hh = p.mm[1] - 2 * m, gut = +gr.gutter || 0;
    var cols = Math.max(1, +gr.cols || 1), rows = Math.max(1, +gr.rows || 1);
    var cw = (w - gut * (cols - 1)) / cols, rh = (hh - gut * (rows - 1)) / rows;
    for (var i = 1; i < cols; i++) { out.v.push(m + i * cw + (i - 1) * gut); if (gut) out.v.push(m + i * cw + i * gut); }
    for (var j = 1; j < rows; j++) { out.h.push(m + j * rh + (j - 1) * gut); if (gut) out.h.push(m + j * rh + j * gut); }
    return out;
  }

  function draw(force) {
    var g = geo();
    var show = !!g && rulersOn();
    var sig = g ? [g.x0, g.y0, g.k, stage.clientWidth, stage.clientHeight, rulersOn(), guidesOn(), JSON.stringify(opts().guides || ''), JSON.stringify(opts().grid || ''), mouse ? mouse.x + ',' + mouse.y : '', isPub()].join('|') : 'no';
    if (!force && sig === lastSig) return;
    lastSig = sig;
    layer.hidden = !g;
    stage.classList.toggle('has-rulers', show);
    if (!g) return;
    top.hidden = left.hidden = corner.hidden = !show;
    if (show) { drawRuler(top, true, g); drawRuler(left, false, g); }
    // guias: solo en publicaciones
    gl.textContent = '';
    if (!isPub() || !guidesOn()) return;
    var gs = guides(), grid = gridLines();
    var place = function (el, axis, mm) {
      if (axis === 'v') { el.style.left = Math.round(g.x0 + mm * g.k) + 'px'; el.style.top = Math.max(0, g.ft) + 'px'; el.style.height = g.fh + 'px'; }
      else { el.style.top = Math.round(g.y0 + mm * g.k) + 'px'; el.style.left = Math.max(0, g.fl) + 'px'; el.style.width = g.fw + 'px'; }
      gl.appendChild(el);
    };
    grid.v.forEach(function (mm) { place(guideEl('v', mm, -1, 'grid'), 'v', mm); });
    grid.h.forEach(function (mm) { place(guideEl('h', mm, -1, 'grid'), 'h', mm); });
    gs.v.forEach(function (mm, i) { place(guideEl('v', mm, i), 'v', mm); });
    gs.h.forEach(function (mm, i) { place(guideEl('h', mm, i), 'h', mm); });
  }
  WB.rulers = { draw: draw, geo: geo };

  var baseRefresh = E.refresh;
  E.refresh = function () {
    var r = baseRefresh.apply(this, arguments);
    try { draw(false); } catch (e) { console.error(e); }
    return r;
  };
  window.addEventListener('resize', function () { draw(true); });
  setInterval(function () { if (E.idoc) draw(false); }, 300);

  /* -------------------------------------------- raton sobre la hoja --- */

  function toMm(clientX, clientY, g) {
    var s = stage.getBoundingClientRect();
    return { x: (clientX - s.left - g.x0) / g.k, y: (clientY - s.top - g.y0) / g.k };
  }

  var baseMount = E.mount;
  E.mount = function () {
    return baseMount.apply(this, arguments).then(function (r) {
      var d = E.idoc;
      if (d) {
        d.addEventListener('mousemove', function (ev) {
          var g = geo();
          if (!g || !rulersOn()) return;
          var f = pageFrame.getBoundingClientRect();
          // las coordenadas del raton dentro de la pagina ya van con el zoom
          mouse = toMm(ev.clientX + f.left, ev.clientY + f.top, g);
          draw(false);
        });
        d.addEventListener('scroll', function () { draw(false); }, { passive: true });
      }
      lastSig = '';
      setTimeout(function () { draw(true); }, 50);
      return r;
    });
  };

  /* --------------------------------- sacar, mover y quitar guias ------ */

  function dragGuide(ev, axis, index) {
    var g = geo();
    if (!g || !isPub()) return;
    ev.preventDefault();
    if (!guidesOn()) { opts().hideGuides = false; }
    var gs = guides(), list = gs[axis];
    var target = ev.target;
    try { target.setPointerCapture(ev.pointerId); } catch (e) {}
    var live = guideEl(axis, 0, -2);
    live.classList.add('is-live');
    gl.appendChild(live);
    var val = null;
    function at(e) {
      g = geo();
      var p = toMm(e.clientX, e.clientY, g), s = stage.getBoundingClientRect();
      var onRuler = axis === 'v' ? e.clientX - s.left < RW : e.clientY - s.top < RW;
      val = onRuler ? null : Math.round((axis === 'v' ? p.x : p.y) * 2) / 2;   // a medio milimetro
      live.hidden = val === null;
      if (val !== null) {
        if (axis === 'v') { live.style.left = Math.round(g.x0 + val * g.k) + 'px'; live.style.top = Math.max(0, g.ft) + 'px'; live.style.height = g.fh + 'px'; }
        else { live.style.top = Math.round(g.y0 + val * g.k) + 'px'; live.style.left = Math.max(0, g.fl) + 'px'; live.style.width = g.fw + 'px'; }
      }
      tip.hidden = false;
      tip.textContent = val === null ? (index >= 0 ? 'suelta para quitar la guía' : 'arrastra a la hoja') : fmt(val) + ' mm';
      tip.style.left = Math.round(e.clientX - s.left + 12) + 'px';
      tip.style.top = Math.round(e.clientY - s.top + 12) + 'px';
    }
    function mv(e) { at(e); }
    function up() {
      target.removeEventListener('pointermove', mv);
      target.removeEventListener('pointerup', up);
      target.removeEventListener('pointercancel', up);
      tip.hidden = true;
      live.remove();
      if (index >= 0) {
        if (val === null) { list.splice(index, 1); WB.ui.status('guía quitada'); }
        else list[index] = val;
      } else if (val !== null) {
        list.push(val);
        WB.ui.status('guía ' + (axis === 'v' ? 'vertical' : 'horizontal') + ' a ' + fmt(val) + ' mm del borde del papel');
      }
      WB.ui.markDirty(true);
      draw(true);
    }
    if (index >= 0) { var el = gl.querySelector('.rl-guide[data-axis="' + axis + '"][data-i="' + index + '"]:not(.is-grid)'); if (el) el.hidden = true; }
    target.addEventListener('pointermove', mv);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
    at(ev);
  }

  top.addEventListener('pointerdown', function (ev) { if (ev.button === 0) dragGuide(ev, 'h', -1); });
  left.addEventListener('pointerdown', function (ev) { if (ev.button === 0) dragGuide(ev, 'v', -1); });
  gl.addEventListener('pointerdown', function (ev) {
    var el = ev.target.closest('.rl-guide');
    if (!el || ev.button !== 0 || el.classList.contains('is-grid')) return;
    dragGuide(ev, el.dataset.axis, +el.dataset.i);
  });
  gl.addEventListener('dblclick', function (ev) {
    var el = ev.target.closest('.rl-guide');
    if (!el || el.classList.contains('is-grid')) return;
    var axis = el.dataset.axis, i = +el.dataset.i, list = guides()[axis];
    WB.dlg.prompt('Posición de la guía', 'Milímetros desde el borde ' + (axis === 'v' ? 'izquierdo' : 'de arriba') + ' del papel. Vacío la quita.', fmt(list[i]), 'Por ejemplo: 105').then(function (v) {
      if (v === null || v === undefined) return;
      v = String(v).trim().replace(',', '.');
      if (v === '') list.splice(i, 1);
      else if (!isNaN(parseFloat(v))) list[i] = r2(parseFloat(v));
      WB.ui.markDirty(true);
      draw(true);
    });
  });

  /* ----------------------------------------------------------- imán --- */

  /** Bordes y centros de un marco (lo que ocupa, girado o no), en mm de la hoja. */
  function box(fr) {
    var g = F.geom(fr), rot = F.rotOf(fr);
    if (!rot) return { l: g.l, t: g.t, r: g.l + g.w, b: g.t + g.h };
    var a = rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    var bw = g.w * c + g.h * s, bh = g.w * s + g.h * c, cx = g.l + g.w / 2, cy = g.t + g.h / 2;
    return { l: cx - bw / 2, t: cy - bh / 2, r: cx + bw / 2, b: cy + bh / 2 };
  }

  function targets(fr, skip) {
    var p = Ed.paper(), m = p.m, sw = p.mm[0] - 2 * m, sh = p.mm[1] - 2 * m;
    // en mm de la hoja (la hoja empieza en el margen)
    var X = [{ v: 0, k: 'margin' }, { v: sw / 2, k: 'center' }, { v: sw, k: 'margin' }, { v: -m, k: 'paper' }, { v: sw + m, k: 'paper' }];
    var Y = [{ v: 0, k: 'margin' }, { v: sh / 2, k: 'center' }, { v: sh, k: 'margin' }, { v: -m, k: 'paper' }, { v: sh + m, k: 'paper' }];
    if (guidesOn()) {
      var gs = guides(), grid = gridLines();
      gs.v.concat(grid.v).forEach(function (v) { X.push({ v: v - m, k: 'guide' }); });
      gs.h.concat(grid.h).forEach(function (v) { Y.push({ v: v - m, k: 'guide' }); });
    }
    var sheet = fr.parentElement;
    Array.prototype.forEach.call(sheet.children, function (o) {
      if (o === fr || !o.classList.contains('pb-frame') || skip.indexOf(o) > -1) return;
      var b = box(o);
      X.push({ v: b.l, k: 'obj' }, { v: (b.l + b.r) / 2, k: 'obj' }, { v: b.r, k: 'obj' });
      Y.push({ v: b.t, k: 'obj' }, { v: (b.t + b.b) / 2, k: 'obj' }, { v: b.b, k: 'obj' });
    });
    return { X: X, Y: Y };
  }

  function best(cands, list, thr) {
    var hit = null;
    cands.forEach(function (c) {
      list.forEach(function (t) {
        var d = t.v - c;
        if (Math.abs(d) <= thr && (!hit || Math.abs(d) < Math.abs(hit.d))) hit = { d: d, at: t.v, k: t.k };
      });
    });
    return hit;
  }

  function line(axis, mm, k, g) {
    var el = h('div', { class: 'rl-snap is-' + axis + ' is-' + k });
    if (axis === 'v') { el.style.left = Math.round(g.x0 + (mm + g.m) * g.k) + 'px'; el.style.top = Math.max(0, g.ft) + 'px'; el.style.height = g.fh + 'px'; }
    else { el.style.top = Math.round(g.y0 + (mm + g.m) * g.k) + 'px'; el.style.left = Math.max(0, g.fl) + 'px'; el.style.width = g.fw + 'px'; }
    smart.appendChild(el);
  }

  /** Lo llama documentos.js mientras se arrastra: pega el marco y dibuja la linea. */
  F.snap = function (fr, mode, skip) {
    smart.textContent = '';
    if (!snapOn() || !isPub() || fr.parentElement !== fr.closest('.pb-sheet')) return;
    var g = geo();
    if (!g) return;
    var thr = SNAP_PX / g.k, T = targets(fr, skip || []), b = box(fr), st = fr.style;
    var gm = F.geom(fr);
    if (mode === 'move') {
      var hx = best([b.l, (b.l + b.r) / 2, b.r], T.X, thr), hy = best([b.t, (b.t + b.b) / 2, b.b], T.Y, thr);
      if (hx) { st.left = r2(gm.l + hx.d) + 'mm'; line('v', hx.at, hx.k, g); }
      if (hy) { st.top = r2(gm.t + hy.d) + 'mm'; line('h', hy.at, hy.k, g); }
      return;
    }
    var hit;
    if (mode.indexOf('e') > -1 && (hit = best([gm.l + gm.w], T.X, thr))) { st.width = r2(gm.w + hit.d) + 'mm'; line('v', hit.at, hit.k, g); }
    if (mode.indexOf('w') > -1 && (hit = best([gm.l], T.X, thr))) { st.left = r2(gm.l + hit.d) + 'mm'; st.width = r2(gm.w - hit.d) + 'mm'; line('v', hit.at, hit.k, g); }
    if (F.fixedH(fr)) {
      if (mode.indexOf('s') > -1 && (hit = best([gm.t + gm.h], T.Y, thr))) { st.height = r2(gm.h + hit.d) + 'mm'; line('h', hit.at, hit.k, g); }
      if (mode.indexOf('n') > -1 && (hit = best([gm.t], T.Y, thr))) { st.top = r2(gm.t + hit.d) + 'mm'; st.height = r2(gm.h - hit.d) + 'mm'; line('h', hit.at, hit.k, g); }
    }
  };
  F.snapEnd = function () { smart.textContent = ''; };

  /* ------------------------------------------------- menu y dialogo --- */

  var X = WB.actions;
  X.rulers = function () { WB.cfg.set('Rulers', rulersOn() ? '0' : '1'); draw(true); WB.ui.status(rulersOn() ? 'reglas a la vista' : 'reglas ocultas'); };
  X.guides = function () { opts().hideGuides = guidesOn(); WB.ui.markDirty(true); draw(true); WB.ui.status(guidesOn() ? 'guías a la vista' : 'guías ocultas'); };
  X.snap = function () { WB.cfg.set('Snap', snapOn() ? '0' : '1'); WB.ui.status(snapOn() ? 'imán activado: los marcos se pegan a guías, márgenes y otros marcos (Alt lo suelta)' : 'imán desactivado'); };
  X['guides-clear'] = function () {
    var o = opts();
    o.guides = { v: [], h: [] };
    delete o.grid;
    WB.ui.markDirty(true);
    draw(true);
    WB.ui.status('guías quitadas');
  };
  WB.ui.checks.rulers = function () { return rulersOn(); };
  WB.ui.checks.guides = function () { return guidesOn(); };
  WB.ui.checks.snap = function () { return snapOn(); };

  /** Guias de columnas y filas, como las «Guías de diseño» de Publisher. */
  X['guides-grid'] = function () {
    if (!isPub()) { WB.ui.status('las guías de columnas son para las publicaciones'); return; }
    var gr = opts().grid || { cols: 3, rows: 1, gutter: 5 };
    var num = function (v, min, max) { var i = h('input', { type: 'number', class: 'input', min: min, max: max, step: min === 0 ? 0.5 : 1 }); i.value = v; return i; };
    var c = num(gr.cols || 1, 1, 24), r = num(gr.rows || 1, 1, 24), gu = num(gr.gutter || 0, 0, 30);
    var fld = function (label, ctl) { return h('label', { class: 'field' }, [h('span', { text: label }), ctl]); };
    var body = h('div', { class: 'wb-form2' }, [
      fld('Columnas', c), fld('Filas', r), fld('Separación entre ellas (mm)', gu),
      h('p', { class: 'pnote', text: 'Reparten la zona dentro de los márgenes. Los marcos se pegan a ellas con el imán, igual que a las guías normales.' })
    ]);
    return WB.dlg.show({
      kind: 'info', title: 'Guías de columnas y filas', body: body,
      buttons: [{ id: 'no', label: 'Cancelar', isCancel: true }, { id: 'off', label: 'Quitar' }, { id: 'ok', label: 'Aplicar', variant: 'primary', isDefault: true }]
    }).then(function (id) {
      if (id === 'off') delete opts().grid;
      else if (id === 'ok') opts().grid = { cols: Math.max(1, Math.min(24, parseInt(c.value, 10) || 1)), rows: Math.max(1, Math.min(24, parseInt(r.value, 10) || 1)), gutter: Math.max(0, Math.min(30, parseFloat(gu.value) || 0)) };
      else return;
      opts().hideGuides = false;
      WB.ui.markDirty(true);
      draw(true);
    });
  };
})();
