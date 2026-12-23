/* ==========================================================================
   weBlogger - varios marcos a la vez, como en Publisher.

   - Mayus+clic añade o quita un marco de la seleccion; arrastrar sobre la
     hoja vacia dibuja un recuadro que selecciona los marcos que quedan
     dentro. Los seleccionados se mueven juntos (raton y flechas) y Supr
     los borra.
   - Agrupar (Ctrl+G): los marcos pasan a un marco .pb-group y se guardan
     en % de el; asi el grupo se mueve, se estira y se gira entero.
     Desagrupar (Ctrl+Mayus+G) los devuelve a la hoja donde estaban, con el
     giro del grupo sumado al suyo.
   - Alinear (izquierda, centro, derecha, arriba, en medio, abajo) entre si
     o, con uno solo, con los margenes de la hoja; distribuir a lo ancho y a
     lo alto con el mismo espacio entre ellos.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, P = WB.panels, h = P.h, U = P.ui, Ed = WB.edition, F = WB.frames, MM = Ed.MM;
  var stage = document.getElementById('stage');
  var pageFrame = document.getElementById('pageFrame');
  var overlay = document.getElementById('overlay');

  var multi = [];
  var keep = false;

  function isPub() { return !!(E.idoc && Ed.isPub && Ed.isPub()); }
  function alive(el) { return !!(el && E.idoc && E.idoc.body.contains(el)); }
  function r2(v) { return Math.round(v * 100) / 100; }
  function list() { multi = multi.filter(alive); return multi; }
  F.selected = function () { var l = list(); if (l.length) return l.slice(); var c = F.cur(); return c ? [c] : []; };

  /** Los demas seleccionados, que se mueven con el que se arrastra. */
  F.mates = function (fr) {
    var l = list();
    if (l.length < 2 || l.indexOf(fr) < 0) return [];
    return l.filter(function (m) { return m !== fr; });
  };

  /* -------------------------------------------------- recuadros ----- */

  var boxes = h('div', { class: 'ov-multi-layer' });
  var marquee = h('div', { class: 'ov-marquee', hidden: true });
  overlay.appendChild(boxes);
  overlay.appendChild(marquee);

  function zoomOf() { return E.zoom || 1; }

  function drawMulti() {
    boxes.textContent = '';
    var l = list();
    if (l.length < 2) return;
    var f = pageFrame.getBoundingClientRect(), s = stage.getBoundingClientRect(), z = zoomOf();
    l.forEach(function (fr) {
      var r = fr.getBoundingClientRect(), w = fr.offsetWidth * z, hh = Math.max(2, fr.offsetHeight * z), rot = F.rotOf(fr);
      var cx = r.left + r.width / 2 + f.left - s.left, cy = r.top + r.height / 2 + f.top - s.top;
      var b = h('div', { class: 'ov-multi' });
      b.style.left = Math.round(cx - w / 2) + 'px';
      b.style.top = Math.round(cy - hh / 2) + 'px';
      b.style.width = Math.round(w) + 'px';
      b.style.height = Math.round(hh) + 'px';
      if (rot) b.style.transform = 'rotate(' + rot + 'deg)';
      boxes.appendChild(b);
    });
  }

  var baseRefresh = E.refresh;
  E.refresh = function () {
    var r = baseRefresh.apply(this, arguments);
    drawMulti();
    return r;
  };

  var baseSelect = E.select;
  E.select = function (el, o) {
    // lo de dentro de un grupo se elige con su grupo
    if (el && el.matches && el.matches('.pb-frame') && F.outer(el) !== el) el = F.outer(el);
    if (!keep && multi.length) {
      var fr = el && el.closest ? F.outer(el.closest('.pb-frame')) : null;
      if (!fr || multi.indexOf(fr) < 0) multi = [];
    }
    var r = baseSelect.call(this, el, o);
    drawMulti();
    return r;
  };

  function setMulti(l, primary) {
    multi = l.filter(alive);
    keep = true;
    try { E.select(primary || multi[multi.length - 1] || null, { force: true }); } finally { keep = false; }
    if (multi.length > 1) WB.ui.status(multi.length + ' marcos seleccionados · Ctrl+G los agrupa · Mayús+clic añade o quita');
    drawMulti();
  }

  /* --------------------------------------- Mayus+clic y recuadro ----- */

  F.onPointer = function (ev, fr, t) {
    if (!isPub()) return false;
    // en el cuadro donde se escribe, Mayus+clic amplia la seleccion del texto (js/seleccion.js)
    var act = fr && fr.ownerDocument.activeElement;
    if (ev.shiftKey && fr && act && act.isContentEditable && (fr === act || fr.contains(act)) && t && t.closest('[contenteditable="true"]')) return false;
    if (ev.shiftKey && fr) {
      ev.preventDefault();
      var l = list().slice();
      var cur = F.cur();
      if (!l.length && cur && cur !== fr) l = [cur];
      var i = l.indexOf(fr);
      if (i > -1) l.splice(i, 1); else l.push(fr);
      setMulti(l, l.length ? (i > -1 ? l[l.length - 1] : fr) : null);
      // el clic que sigue no puede elegir otra cosa
      var d = fr.ownerDocument, eat = function (k) { k.stopPropagation(); k.preventDefault(); d.removeEventListener('click', eat, true); };
      d.addEventListener('click', eat, true);
      setTimeout(function () { d.removeEventListener('click', eat, true); }, 600);
      return true;
    }
    if (!fr && t && t.closest && t.closest('.pb-sheet') && !t.closest('[contenteditable="true"]')) startMarquee(ev, t.closest('.pb-sheet'));
    return false;
  };

  function startMarquee(ev, sheet) {
    var d = sheet.ownerDocument, sx = ev.clientX, sy = ev.clientY, on = false;
    function rectOf(e) {
      return { l: Math.min(sx, e.clientX), t: Math.min(sy, e.clientY), r: Math.max(sx, e.clientX), b: Math.max(sy, e.clientY) };
    }
    function mv(e) {
      if (!on && Math.abs(e.clientX - sx) + Math.abs(e.clientY - sy) < 5) return;
      on = true;
      var q = rectOf(e), f = pageFrame.getBoundingClientRect(), s = stage.getBoundingClientRect();
      marquee.hidden = false;
      marquee.style.left = Math.round(q.l + f.left - s.left) + 'px';
      marquee.style.top = Math.round(q.t + f.top - s.top) + 'px';
      marquee.style.width = Math.round(q.r - q.l) + 'px';
      marquee.style.height = Math.round(q.b - q.t) + 'px';
      e.preventDefault();
    }
    function up(e) {
      d.removeEventListener('pointermove', mv, true);
      d.removeEventListener('pointerup', up, true);
      marquee.hidden = true;
      if (!on) return;
      var q = rectOf(e);
      var hit = Array.prototype.filter.call(sheet.children, function (fr) {
        if (!fr.classList.contains('pb-frame')) return false;
        var r = fr.getBoundingClientRect();
        return r.left >= q.l - 1 && r.right <= q.r + 1 && r.top >= q.t - 1 && r.bottom <= q.b + 1;
      });
      // el clic que acaba el recuadro no selecciona la hoja
      var eat = function (k) { k.stopPropagation(); k.preventDefault(); };
      d.addEventListener('click', eat, true);
      setTimeout(function () { d.removeEventListener('click', eat, true); }, 0);
      d.getSelection().removeAllRanges();
      if (hit.length) setMulti(hit);
      else { multi = []; E.select(null); }
    }
    d.addEventListener('pointermove', mv, true);
    d.addEventListener('pointerup', up, true);
  }

  /* ---------------------------------------------- medidas en mm ----- */

  /** Lo que ocupa un marco en la hoja (girado, lo que encierra). */
  function box(fr) {
    var g = F.geom(fr), rot = F.rotOf(fr);
    var a = rot * Math.PI / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
    var bw = g.w * c + g.h * s, bh = g.w * s + g.h * c, cx = g.l + g.w / 2, cy = g.t + g.h / 2;
    return { l: cx - bw / 2, t: cy - bh / 2, r: cx + bw / 2, b: cy + bh / 2, g: g };
  }
  function union(l) {
    var u = null;
    l.forEach(function (fr) {
      var b = box(fr);
      if (!u) u = { l: b.l, t: b.t, r: b.r, b: b.b };
      else { u.l = Math.min(u.l, b.l); u.t = Math.min(u.t, b.t); u.r = Math.max(u.r, b.r); u.b = Math.max(u.b, b.b); }
    });
    return u;
  }
  function shift(fr, dx, dy) {
    var g = F.geom(fr);
    if (dx) fr.style.left = r2(g.l + dx) + 'mm';
    if (dy) fr.style.top = r2(g.t + dy) + 'mm';
  }
  /** Medida de un hijo de grupo guardada en %: vuelve a mm del grupo. */
  function part(v, total, px) {
    var m = /^(-?[\d.]+)(%|mm)$/.exec(String(v || '').trim());
    if (!m) return px / MM;
    return m[2] === '%' ? parseFloat(m[1]) / 100 * total : parseFloat(m[1]);
  }

  /* ------------------------------------------------ agrupar ---------- */

  function group() {
    var l = list().filter(function (fr) { return fr.parentElement && fr.parentElement.matches('.pb-sheet'); });
    if (l.length < 2) { WB.ui.status('selecciona antes dos marcos o más (Mayús+clic, o arrastra un recuadro sobre la hoja)'); return; }
    var sheet = l[0].parentElement;
    l = l.filter(function (fr) { return fr.parentElement === sheet; });
    // en el orden de la hoja, para que lo de encima siga encima
    l.sort(function (a, b) { return a.compareDocumentPosition(b) & 4 ? -1 : 1; });
    var u = union(l), W = Math.max(1, u.r - u.l), H = Math.max(1, u.b - u.t);
    var g = E.idoc.createElement('div');
    g.className = 'pb-frame pb-group';
    g.style.left = r2(u.l) + 'mm'; g.style.top = r2(u.t) + 'mm';
    g.style.width = r2(W) + 'mm'; g.style.height = r2(H) + 'mm';
    sheet.insertBefore(g, l[l.length - 1].nextSibling);
    l.forEach(function (fr) {
      var m = F.geom(fr), st = fr.style;
      st.left = r2((m.l - u.l) / W * 100) + '%';
      st.top = r2((m.t - u.t) / H * 100) + '%';
      st.width = r2(m.w / W * 100) + '%';
      if (F.fixedH(fr) && fr.getAttribute('data-shape') !== 'line') st.height = r2(m.h / H * 100) + '%';
      g.appendChild(fr);
    });
    multi = [];
    E.commit(l.length + ' marcos agrupados');
    E.select(g, { force: true });
  }

  function ungroup() {
    var g = F.cur();
    if (!g || !g.matches('.pb-group')) { WB.ui.status('selecciona antes un grupo'); return; }
    var G = F.geom(g), rot = F.rotOf(g), a = rot * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
    var cx = G.l + G.w / 2, cy = G.t + G.h / 2, out = [];
    Array.prototype.slice.call(g.children).forEach(function (c) {
      if (!c.classList.contains('pb-frame')) { g.parentElement.insertBefore(c, g); return; }
      var st = c.style;
      var l = G.l + part(st.left, G.w, c.offsetLeft), t = G.t + part(st.top, G.h, c.offsetTop);
      var w = part(st.width, G.w, c.offsetWidth);
      var fixed = F.fixedH(c) && c.getAttribute('data-shape') !== 'line';
      var hh = fixed ? part(st.height, G.h, c.offsetHeight) : c.offsetHeight / MM;
      if (rot) {
        // el centro del marco gira con el grupo, y su giro se suma
        var px = l + w / 2 - cx, py = t + hh / 2 - cy;
        var nx = cx + px * cos - py * sin, ny = cy + px * sin + py * cos;
        l = nx - w / 2; t = ny - hh / 2;
        F.setRot(c, F.rotOf(c) + rot);
      }
      st.left = r2(l) + 'mm'; st.top = r2(t) + 'mm'; st.width = r2(w) + 'mm';
      if (fixed) st.height = r2(hh) + 'mm';
      g.parentElement.insertBefore(c, g);
      out.push(c);
    });
    g.remove();
    E.commit('grupo deshecho: ' + out.length + ' marcos');
    setMulti(out);
  }

  /* ------------------------------------------ alinear y distribuir ---- */

  function align(how) {
    var l = F.selected();
    if (!l.length) { WB.ui.status('selecciona antes uno o varios marcos'); return; }
    var ref;
    if (l.length > 1) ref = union(l);
    else {
      // uno solo: con los margenes de la hoja
      var p = Ed.paper(), sw = p.mm[0] - 2 * p.m, sh = p.mm[1] - 2 * p.m;
      ref = { l: 0, t: 0, r: sw, b: sh };
    }
    l.forEach(function (fr) {
      var b = box(fr);
      if (how === 'left') shift(fr, ref.l - b.l, 0);
      else if (how === 'center') shift(fr, (ref.l + ref.r) / 2 - (b.l + b.r) / 2, 0);
      else if (how === 'right') shift(fr, ref.r - b.r, 0);
      else if (how === 'top') shift(fr, 0, ref.t - b.t);
      else if (how === 'middle') shift(fr, 0, (ref.t + ref.b) / 2 - (b.t + b.b) / 2);
      else if (how === 'bottom') shift(fr, 0, ref.b - b.b);
    });
    E.commit(l.length > 1 ? 'marcos alineados' : 'marco alineado con los márgenes');
    E.refresh();
  }

  function distribute(axis) {
    var l = list();
    if (l.length < 3) { WB.ui.status('para distribuir hacen falta tres marcos o más'); return; }
    var bs = l.map(function (fr) { return { fr: fr, b: box(fr) }; });
    var A = axis === 'h' ? 'l' : 't', B = axis === 'h' ? 'r' : 'b';
    bs.sort(function (x, y) { return (x.b[A] + x.b[B]) - (y.b[A] + y.b[B]); });
    var first = bs[0].b[A], last = bs[bs.length - 1].b[B];
    var sizes = bs.reduce(function (s, x) { return s + x.b[B] - x.b[A]; }, 0);
    var gap = (last - first - sizes) / (bs.length - 1), at = first;
    bs.forEach(function (x) {
      var d = at - x.b[A];
      if (axis === 'h') shift(x.fr, d, 0); else shift(x.fr, 0, d);
      at += x.b[B] - x.b[A] + gap;
    });
    E.commit('marcos distribuidos ' + (axis === 'h' ? 'a lo ancho' : 'a lo alto'));
    E.refresh();
  }

  function removeAll() {
    var l = list();
    l.forEach(function (fr) { fr.remove(); });
    multi = [];
    E.select(null);
    E.commit(l.length + ' marcos borrados');
  }

  /* ---------------------------------------------------- ordenes ----- */

  var X = WB.actions;
  X.group = function () { if (isPub()) group(); else WB.ui.status('agrupar es para los marcos de una publicación'); };
  X.ungroup = function () { if (isPub()) ungroup(); };
  X.align = function (how) { if (isPub()) align(how); };
  X.distribute = function (axis) { if (isPub()) distribute(axis); };
  X['select-frames'] = function () {
    if (!isPub()) return;
    var sheet = E.idoc.querySelector('.pb-sheet');
    if (sheet) setMulti(Array.prototype.filter.call(sheet.children, function (c) { return c.classList.contains('pb-frame'); }));
  };

  var baseShortcut = WB.shortcut;
  WB.shortcut = function (ev) {
    var mod = ev.ctrlKey || ev.metaKey, k = (ev.key || '').toLowerCase();
    if (mod && !ev.altKey && k === 'g' && isPub()) {
      ev.preventDefault();
      if (document.getElementById('dialogLayer').hidden) WB.run(ev.shiftKey ? 'ungroup' : 'group');
      return true;
    }
    return baseShortcut(ev);
  };

  // Supr con varios seleccionados los borra todos
  function onDel(ev) {
    if ((ev.key !== 'Delete' && ev.key !== 'Backspace') || list().length < 2) return;
    var t = ev.target;
    if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || '') || (t.closest && t.closest('[contenteditable="true"]')))) return;
    ev.preventDefault();
    ev.stopPropagation();
    removeAll();
  }
  document.addEventListener('keydown', onDel, true);
  var baseMount = E.mount;
  E.mount = function () {
    multi = [];
    return baseMount.apply(this, arguments).then(function (r) {
      if (E.idoc) E.idoc.addEventListener('keydown', onDel, true);
      return r;
    });
  };

  /* -------------------------------------------------- en el panel ---- */

  var AL = [['left', '⇤ Izquierda'], ['center', '↔ Centro'], ['right', 'Derecha ⇥'], ['top', '⤒ Arriba'], ['middle', '↕ En medio'], ['bottom', 'Abajo ⤓']];

  function selGroup() {
    var l = list(), n = l.length, k = [];
    if (n > 1) {
      k.push(U.note(n + ' marcos seleccionados. Se mueven juntos con el ratón y las flechas; Supr los borra.'));
      k.push(U.fBtns([['Agrupar (Ctrl+G)', group, 'btn-primary']]));
    }
    var cur = F.cur();
    if (n < 2 && cur && cur.matches('.pb-group')) k.push(U.fBtns([['Desagrupar (Ctrl+Mayús+G)', ungroup]]));
    k.push(h('p', { class: 'pnote', text: n > 1 ? 'Alinear entre ellos:' : 'Alinear con los márgenes de la hoja:' }));
    k.push(U.fBtns(AL.slice(0, 3).map(function (a) { return [a[1], function () { align(a[0]); }]; })));
    k.push(U.fBtns(AL.slice(3).map(function (a) { return [a[1], function () { align(a[0]); }]; })));
    if (n > 2) k.push(U.fBtns([['Distribuir a lo ancho', function () { distribute('h'); }], ['Distribuir a lo alto', function () { distribute('v'); }]]));
    return U.group(n > 1 ? 'Selección de ' + n + ' marcos' : 'Organizar', k, true);
  }

  var baseExtra = P.extra;
  P.extra = function (el, t) {
    var more = (baseExtra && baseExtra(el, t)) || [];
    if (isPub() && el && el.matches && el.matches('.pb-frame')) more = [selGroup()].concat(more);
    return more;
  };

  /** Submenu «Organizar» del menu Editar. */
  WB.arrangeMenu = function () {
    return [
      { label: 'Agrupar', accel: 'Ctrl+G', action: 'group' },
      { label: 'Desagrupar', accel: 'Ctrl+Mayús+G', action: 'ungroup' },
      { label: 'Seleccionar todos los marcos', action: 'select-frames' },
      { sep: true },
      { group: 'Alinear' }
    ].concat(AL.map(function (a) { return { label: a[1], action: 'align:' + a[0] }; }), [
      { sep: true },
      { label: 'Distribuir a lo ancho', action: 'distribute:h' },
      { label: 'Distribuir a lo alto', action: 'distribute:v' }
    ]);
  };
})();
