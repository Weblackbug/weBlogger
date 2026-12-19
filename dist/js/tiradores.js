/* ==========================================================================
   weBlogger - tiradores como en Word para lo que va en el texto corrido.
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )

   - Imagenes (y su pie): ocho tiradores y el verde de girar. Las esquinas
     y los lados cambian el ancho (en % de la columna, para que se adapte a
     cualquier pantalla); arriba y abajo cambian el alto de la foto, que se
     recorta sin deformarse. Doble clic en un tirador: tamaño original.
   - Tablas: ancho de la tabla con los tiradores de los lados. Los bordes
     de las celdas se arrastran para cambiar el ancho de cada columna y el
     alto de cada fila. Tab pasa a la celda siguiente (en la ultima añade
     una fila), Mayus+Tab a la anterior. Con el boton derecho: insertar y
     eliminar filas y columnas, igualar columnas, ajustar al contenido.
   - Videos y HTML incrustado: el ancho.
   Con Alt el ancho va de decima en decima de %; sin ella, de 1 en 1.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, P = WB.panels, h = P.h, U = P.ui, Ed = WB.edition;
  var stage = document.getElementById('stage');
  var pageFrame = document.getElementById('pageFrame');
  var overlay = document.getElementById('overlay');

  function zoomOf(el) { return parseFloat(el.ownerDocument.documentElement.style.zoom) || 1; }
  function r1(v, fine) { return fine ? Math.round(v * 10) / 10 : Math.round(v); }
  function r2(v) { return Math.round(v * 100) / 100; }
  function isPub() { return !!(Ed.isPub && Ed.isPub()); }
  function alive(el) { return !!(el && E.idoc && E.idoc.body.contains(el)); }

  /* =========================================================== objeto == */

  var NOT_FLOW = '.pb-frame, .hero, .hero-frame, .gallery-item, .np-between-fig, .np-cover, .np-opinion, .wb-art';

  /** Lo que tiene tiradores: la imagen, la tabla o el video seleccionado. */
  function objOf(s) {
    if (!s || !s.closest || !alive(s)) return null;
    if (s.matches('img, figure.media-figure') && !s.closest(NOT_FLOW) && !isPub()) {
      var fig = s.matches('img') ? s.closest('figure.media-figure') || s : s;
      return { el: fig, kind: 'img', img: fig.matches('img') ? fig : fig.querySelector('img') };
    }
    var tw = s.closest('.wb-table-wrap');
    if (tw && !tw.closest('.pb-frame')) return { el: tw, kind: 'table' };
    if (s.matches('.wb-video, .wb-embed') && !s.closest('.pb-frame')) return { el: s, kind: 'media' };
    return null;
  }

  var box = h('div', { class: 'ov-frame ov-obj', hidden: true });
  var HANDLES = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
  HANDLES.forEach(function (k) {
    box.appendChild(h('i', { class: 'ov-h', 'data-h': k, title: 'Arrastra para cambiar el tamaño · doble clic: tamaño original' }));
  });
  box.appendChild(h('i', { class: 'ov-rot', 'data-h': 'rot', title: 'Arrastra para girar (con Mayúsculas, de 15 en 15 grados)' }));
  overlay.appendChild(box);

  var cur = null;   // { el, kind, img }

  function show(o) {
    var kind = o.kind;
    box.classList.toggle('is-table', kind === 'table');
    box.querySelectorAll('i').forEach(function (i) {
      var k = i.getAttribute('data-h');
      // la tabla y el video solo cambian de ancho; la imagen, todo
      i.hidden = kind !== 'img' && (k === 'n' || k === 's' || k === 'rot');
    });
  }

  function place() {
    var o = objOf(E.sel);
    // escribiendo seguido no se ve nada; con la tabla, si (se esta dentro)
    if (!o || (E.isTyping && E.isTyping()) || (o.kind !== 'table' && E.isEditing && E.isEditing())) { box.hidden = true; cur = null; return; }
    var el = o.el;
    var r = el.getBoundingClientRect(), f = pageFrame.getBoundingClientRect(), s = stage.getBoundingClientRect();
    var y = r.top + f.top - s.top;
    if (y + r.height < 0 || y > stage.clientHeight || !r.width) { box.hidden = true; cur = null; return; }
    cur = o;
    show(o);
    box.hidden = false;
    var z = zoomOf(el), w = el.offsetWidth * z, hh = el.offsetHeight * z, rot = parseFloat(el.getAttribute('data-rot')) || 0;
    if (o.kind !== 'img') rot = 0;
    var cx = r.left + r.width / 2 + f.left - s.left, cy = y + r.height / 2;
    box.style.left = Math.round(cx - w / 2) + 'px';
    box.style.top = Math.round(cy - hh / 2) + 'px';
    box.style.width = Math.round(w) + 'px';
    box.style.height = Math.round(hh) + 'px';
    box.style.transform = rot ? 'rotate(' + rot + 'deg)' : '';
    // la barra del bloque sube para no tapar el tirador de girar
    var bar = document.getElementById('ovBar');
    if (o.kind === 'img' && bar && !bar.hidden) {
      var hy = cy - (hh / 2 + 32) * Math.cos(rot * Math.PI / 180), ty = Math.min(y, hy - 8) - bar.offsetHeight - 3;
      if (ty >= 2) bar.style.top = Math.round(ty) + 'px';
    }
  }

  var baseRefresh = E.refresh;
  E.refresh = function () { var r = baseRefresh.apply(this, arguments); place(); return r; };

  /** Ancho util de lo que contiene al objeto, sin zoom. */
  function room(el) {
    var p = el.parentElement;
    if (!p) return el.offsetWidth || 1;
    var cs = p.ownerDocument.defaultView.getComputedStyle(p);
    return Math.max(1, p.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0));
  }

  /** Vuelve a colocar la imagen (ajuste del texto y giro, js/maqueta.js). */
  function reflow(el) {
    if (WB.wrap && WB.wrap.flow && (el.hasAttribute('data-wrap') || el.hasAttribute('data-rot'))) { WB.wrap.flow(el); return; }
    // sin ajuste ni giro: se quita lo que hubiera puesto el ajuste
    if (el.style.rotate || el.style.float || el.style.shapeOutside || /px/.test(el.style.margin)) {
      el.style.rotate = ''; el.style.float = ''; el.style.shapeOutside = ''; el.style.margin = '';
    }
    if (el.matches('figure, img')) el.style.marginInline = el.style.width ? 'auto' : '';
  }

  function setWidth(el, pct) {
    if (pct >= 99.95) el.style.width = '';
    else el.style.width = pct + '%';
    // sin ajuste del texto, una imagen estrecha va centrada como en Word
    if (el.matches('figure, img') && !el.getAttribute('data-wrap')) el.style.marginInline = pct >= 99.95 ? '' : 'auto';
    if (el.matches('.wb-table-wrap')) el.style.marginInline = pct >= 99.95 ? '' : 'auto';
  }

  function resize(ev, o, mode) {
    var el = o.el, img = o.img, z = zoomOf(el), sx = ev.clientX, sy = ev.clientY, moved = false;
    var w0 = el.offsetWidth, pw = room(el), h0 = img ? img.offsetHeight : el.offsetHeight;
    var fixedImgH = img && img.style.height ? parseFloat(img.style.height) : 0;
    var rot = o.kind === 'img' ? (parseFloat(el.getAttribute('data-rot')) || 0) : 0;
    var ra = rot * Math.PI / 180, cos = Math.cos(ra), sin = Math.sin(ra);
    var t = ev.target;
    ev.preventDefault(); ev.stopPropagation();
    try { t.setPointerCapture(ev.pointerId); } catch (e) {}
    function mv(e) {
      var px = e.clientX - sx, py = e.clientY - sy;
      if (!moved && Math.abs(px) + Math.abs(py) < 3) return;
      moved = true;
      document.body.classList.add('is-framing');
      if (mode === 'rot') {
        var fb = el.getBoundingClientRect(), pf = pageFrame.getBoundingClientRect();
        var deg = Math.atan2(e.clientY - (pf.top + fb.top + fb.height / 2), e.clientX - (pf.left + fb.left + fb.width / 2)) * 180 / Math.PI + 90;
        deg = e.shiftKey ? Math.round(deg / 15) * 15 : Math.round(deg);
        [0, 90, 180, 270, 360, -90, -180].forEach(function (q) { if (Math.abs(deg - q) < 3) deg = q; });
        deg = Math.round(((deg % 360) + 540) % 360 - 180);
        if (deg) el.setAttribute('data-rot', deg); else el.removeAttribute('data-rot');
        reflow(el);
        WB.ui.status('giro: ' + deg + '°');
        E.refresh();
        return;
      }
      var lx = (px * cos + py * sin) / z, ly = (-px * sin + py * cos) / z;
      var horiz = mode.indexOf('e') > -1 ? 1 : mode.indexOf('w') > -1 ? -1 : 0;
      var vert = mode.indexOf('s') > -1 ? 1 : mode.indexOf('n') > -1 ? -1 : 0;
      if (horiz) {
        // centrada, la imagen crece por los dos lados: el doble para seguir al raton
        var centered = el.style.marginInline === 'auto' && !el.getAttribute('data-wrap');
        var nw = Math.max(24, w0 + horiz * lx * (centered ? 2 : 1));
        var pct = Math.min(100, Math.max(5, r1(nw / pw * 100, e.altKey)));
        setWidth(el, pct);
        // con el alto fijado, la esquina lo cambia en proporcion
        if (fixedImgH && vert) img.style.height = Math.round(fixedImgH * (el.offsetWidth / w0)) + 'px';
        WB.ui.status('ancho: ' + pct + ' %' + (img ? ' · ' + Math.round(img.offsetWidth / WB.edition.MM) + ' × ' + Math.round(img.offsetHeight / WB.edition.MM) + ' mm' : ''));
      } else if (vert && img) {
        // arriba o abajo: el alto de la foto, que se recorta sin deformarse
        var nh = Math.max(20, Math.round(h0 + vert * ly));
        img.style.height = nh + 'px';
        img.style.objectFit = 'cover';
        WB.ui.status('alto: ' + Math.round(nh / WB.edition.MM) + ' mm · la foto se recorta (doble clic en el tirador: sin recorte)');
      }
      reflow(el);
      E.refresh();
    }
    function up() {
      t.removeEventListener('pointermove', mv);
      t.removeEventListener('pointerup', up);
      t.removeEventListener('pointercancel', up);
      try { t.releasePointerCapture(ev.pointerId); } catch (e) {}
      document.body.classList.remove('is-framing');
      if (!moved) return;
      E.commit(mode === 'rot' ? 'girada ' + (parseFloat(el.getAttribute('data-rot')) || 0) + '°' : 'tamaño cambiado');
      E.select(el, { force: true });
    }
    t.addEventListener('pointermove', mv);
    t.addEventListener('pointerup', up);
    t.addEventListener('pointercancel', up);
  }

  box.addEventListener('pointerdown', function (ev) {
    var t = ev.target, mode = t.getAttribute && t.getAttribute('data-h');
    if (!cur || ev.button !== 0 || !mode) return;
    resize(ev, cur, mode);
  });

  /** Doble clic en un tirador: el tamaño de siempre. */
  box.addEventListener('dblclick', function (ev) {
    var t = ev.target, mode = t.getAttribute && t.getAttribute('data-h');
    if (!cur || !mode) return;
    var el = cur.el;
    if (mode === 'rot') { el.removeAttribute('data-rot'); reflow(el); E.commit('giro quitado'); }
    else {
      if (cur.img) { cur.img.style.height = ''; cur.img.style.objectFit = ''; }
      if (!el.getAttribute('data-wrap')) setWidth(el, 100);
      reflow(el);
      E.commit('tamaño original');
    }
    E.select(el, { force: true });
  });

  /* ============================================================ tablas == */

  function cellOf(t) {
    if (t && t.nodeType !== 1) t = t.parentElement;
    var c = t && t.closest ? t.closest('td, th') : null;
    if (!c || c.closest('.wb-embed, .wb-art')) return null;
    return c;
  }
  function colsOf(table) {
    return Array.prototype.reduce.call(table.rows, function (m, r) { return Math.max(m, r.cells.length); }, 0);
  }
  /** Anchos de las columnas, sin zoom, segun se ven. */
  function widthsOf(table) {
    var row = Array.prototype.filter.call(table.rows, function (r) { return r.cells.length === colsOf(table); })[0] || table.rows[0];
    var z = zoomOf(table);
    return Array.prototype.map.call(row.cells, function (c) { return c.getBoundingClientRect().width / z; });
  }
  /** Fija los anchos (en % de la tabla) con un <colgroup>, como hace Word. */
  function setCols(table, ws) {
    var d = table.ownerDocument;
    var cg = table.querySelector(':scope > colgroup');
    if (!cg) cg = table.insertBefore(d.createElement('colgroup'), table.firstChild);
    while (cg.children.length < ws.length) cg.appendChild(d.createElement('col'));
    while (cg.children.length > ws.length) cg.removeChild(cg.lastElementChild);
    var sum = ws.reduce(function (a, b) { return a + b; }, 0) || 1;
    ws.forEach(function (w, i) { cg.children[i].style.width = r2(w / sum * 100) + '%'; });
    table.style.tableLayout = 'fixed';
  }
  function autofit(table) {
    var cg = table.querySelector(':scope > colgroup');
    if (cg) cg.remove();
    table.style.tableLayout = '';
    table.style.width = '';
    Array.prototype.forEach.call(table.rows, function (r) { r.style.height = ''; });
  }

  /** ¿Esta el puntero sobre el borde de una celda? */
  function edgeAt(ev) {
    var c = cellOf(ev.target);
    if (!c) return null;
    var table = c.closest('table'), tr = c.parentElement;
    var r = c.getBoundingClientRect(), x = ev.clientX, y = ev.clientY, T = 4;
    var n = colsOf(table), i = c.cellIndex;
    if (Math.abs(x - r.right) <= T) return { kind: 'col', table: table, i: i, last: i === tr.cells.length - 1 && tr.cells.length === n };
    if (Math.abs(x - r.left) <= T && i > 0) return { kind: 'col', table: table, i: i - 1, last: false };
    if (Math.abs(y - r.bottom) <= T) return { kind: 'row', table: table, tr: tr };
    if (Math.abs(y - r.top) <= T && tr.rowIndex > 0) return { kind: 'row', table: table, tr: table.rows[tr.rowIndex - 1] };
    return null;
  }

  function dragEdge(ev, g) {
    var d = g.table.ownerDocument, z = zoomOf(g.table), sx = ev.clientX, sy = ev.clientY, moved = false;
    var t = ev.target, ws0 = widthsOf(g.table), tw0 = g.table.getBoundingClientRect().width / z;
    var box2 = g.table.parentElement && g.table.parentElement.matches('.wb-table-wrap') ? g.table.parentElement : null;
    var pw = box2 ? room(box2) : room(g.table);
    if (box2) tw0 = box2.getBoundingClientRect().width / z;
    var h0 = g.tr ? g.tr.getBoundingClientRect().height / z : 0;
    ev.preventDefault(); ev.stopPropagation();
    try { t.setPointerCapture(ev.pointerId); } catch (e) {}
    function mv(e) {
      var dx = (e.clientX - sx) / z, dy = (e.clientY - sy) / z;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 2) return;
      moved = true;
      var MIN = 18, MM = WB.edition.MM;
      if (g.kind === 'row') {
        var nh = Math.max(12, Math.round(h0 + dy));
        g.tr.style.height = nh + 'px';
        WB.ui.status('alto de la fila: ' + r1(nh / MM, true) + ' mm');
      } else if (g.last) {
        // el ultimo borde: la tabla entera se hace mas ancha o mas estrecha
        var ws = ws0.slice();
        ws[g.i] = Math.max(MIN, ws0[g.i] + dx);
        var tw = Math.min(pw, tw0 - ws0[g.i] + ws[g.i]);
        ws[g.i] = tw - (tw0 - ws0[g.i]);
        setCols(g.table, ws);
        // con su caja (.wb-table-wrap) se estrecha la caja entera, borde incluido
        var pct = Math.min(100, r1(tw / pw * 100, e.altKey));
        if (box2) { setWidth(box2, pct); g.table.style.width = ''; }
        else g.table.style.width = pct >= 100 ? '' : pct + '%';
        WB.ui.status('ancho de la tabla: ' + Math.round(tw / pw * 100) + ' %');
      } else {
        // un borde de dentro: lo que gana una columna lo pierde la de al lado
        var a = ws0[g.i], b = ws0[g.i + 1], k = Math.max(MIN - a, Math.min(b - MIN, dx));
        var ws2 = ws0.slice();
        ws2[g.i] = a + k; ws2[g.i + 1] = b - k;
        setCols(g.table, ws2);
        WB.ui.status('columnas: ' + r1(ws2[g.i] / MM, true) + ' mm · ' + r1(ws2[g.i + 1] / MM, true) + ' mm');
      }
      E.refresh();
    }
    function up() {
      t.removeEventListener('pointermove', mv);
      t.removeEventListener('pointerup', up);
      t.removeEventListener('pointercancel', up);
      try { t.releasePointerCapture(ev.pointerId); } catch (e) {}
      d.documentElement.classList.remove('wb-rs-col', 'wb-rs-row');
      if (!moved) return;
      // el clic que acaba el arrastre no mueve el cursor
      var eat = function (k) { k.stopPropagation(); k.preventDefault(); };
      d.addEventListener('click', eat, true);
      setTimeout(function () { d.removeEventListener('click', eat, true); }, 0);
      E.commit(g.kind === 'row' ? 'alto de fila cambiado' : 'ancho de columna cambiado');
    }
    t.addEventListener('pointermove', mv);
    t.addEventListener('pointerup', up);
    t.addEventListener('pointercancel', up);
  }

  /* ---- filas y columnas ---- */

  function newCell(d, tag) { var c = d.createElement(tag); c.appendChild(d.createElement('br')); return c; }

  function addRow(cell, after) {
    var table = cell.closest('table'), tr = cell.parentElement, d = table.ownerDocument;
    var n = colsOf(table), sec = tr.parentElement, nt = d.createElement('tr');
    for (var i = 0; i < n; i++) nt.appendChild(newCell(d, 'td'));
    if (sec.tagName === 'THEAD') {
      // debajo de los titulos: la primera fila del cuerpo
      var body = table.tBodies[0] || table.appendChild(d.createElement('tbody'));
      body.insertBefore(nt, body.firstChild);
    } else sec.insertBefore(nt, after ? tr.nextSibling : tr);
    return nt;
  }
  function addCol(cell, after) {
    var table = cell.closest('table'), d = table.ownerDocument, i = cell.cellIndex + (after ? 1 : 0);
    var had = table.querySelector(':scope > colgroup') ? widthsOf(table) : null;
    Array.prototype.forEach.call(table.rows, function (r) {
      var c = newCell(d, r.parentElement.tagName === 'THEAD' ? 'th' : 'td');
      r.insertBefore(c, r.cells[i] || null);
    });
    if (had) {
      var avg = had.reduce(function (a, b) { return a + b; }, 0) / had.length;
      had.splice(i, 0, avg);
      setCols(table, had);
    }
  }
  function delRow(cell) {
    var table = cell.closest('table'), tr = cell.parentElement;
    if (tr.parentElement.tagName === 'THEAD') { table.deleteTHead(); return true; }
    var body = Array.prototype.filter.call(table.rows, function (r) { return r.parentElement.tagName !== 'THEAD'; });
    if (body.length < 2) { WB.ui.status('la tabla necesita al menos una fila'); return false; }
    tr.remove();
    return true;
  }
  function delCol(cell) {
    var table = cell.closest('table'), i = cell.cellIndex;
    if (colsOf(table) < 2) { WB.ui.status('la tabla necesita al menos una columna'); return false; }
    var had = table.querySelector(':scope > colgroup') ? widthsOf(table) : null;
    Array.prototype.forEach.call(table.rows, function (r) { if (r.cells[i]) r.deleteCell(i); });
    if (had) { had.splice(i, 1); setCols(table, had); }
    return true;
  }

  /** Pone el cursor dentro de una celda, con su texto seleccionado (como Word). */
  function enter(cell) {
    var d = cell.ownerDocument, s = d.getSelection(), rg = d.createRange();
    var host = cell.matches('[contenteditable="true"]') ? cell : cell.querySelector('[contenteditable="true"]') || cell;
    try { host.focus({ preventScroll: true }); } catch (e) { host.focus(); }
    rg.selectNodeContents(host);
    if (!host.textContent.trim()) rg.collapse(true);
    s.removeAllRanges();
    s.addRange(rg);
  }

  var ctxCell = null;
  function caretCell() {
    var d = E.idoc;
    if (!d) return null;
    var s = d.getSelection();
    return s && s.anchorNode ? cellOf(s.anchorNode) : null;
  }
  function cellNow() {
    var c = ctxCell && alive(ctxCell) ? ctxCell : caretCell();
    return c && alive(c) ? c : null;
  }

  WB.actions.tbl = function (op) {
    var c = cellNow();
    if (!c) { WB.ui.status('pon antes el cursor en una celda'); return; }
    var table = c.closest('table'), wrap = c.closest('.wb-table-wrap') || table, msg = '', go = null;
    switch (op) {
      case 'row-above': go = addRow(c, false).cells[c.cellIndex]; msg = 'fila insertada encima'; break;
      case 'row-below': go = addRow(c, true).cells[c.cellIndex]; msg = 'fila insertada debajo'; break;
      case 'col-left': addCol(c, false); msg = 'columna insertada a la izquierda'; break;
      case 'col-right': addCol(c, true); msg = 'columna insertada a la derecha'; break;
      case 'row-del': if (!delRow(c)) return; msg = 'fila eliminada'; break;
      case 'col-del': if (!delCol(c)) return; msg = 'columna eliminada'; break;
      case 'equal': setCols(table, widthsOf(table).map(function () { return 1; })); msg = 'columnas iguales'; break;
      case 'fit': autofit(table); msg = 'tabla ajustada al contenido'; break;
      case 'head':
        if (table.tHead) table.deleteTHead();
        else {
          var n = colsOf(table), hd = table.createTHead().insertRow();
          for (var i = 0; i < n; i++) hd.appendChild(table.ownerDocument.createElement('th')).textContent = 'Título';
        }
        msg = 'fila de títulos'; break;
      default: return;
    }
    ctxCell = null;
    E.commit(msg);
    if (go) enter(go);
    else E.select(wrap, { force: true });
  };

  var TBL_ITEMS = [
    { icon: 'ic-up', label: 'Insertar fila encima', action: 'tbl:row-above' },
    { icon: 'ic-down', label: 'Insertar fila debajo', action: 'tbl:row-below' },
    { icon: 'ic-columns', label: 'Insertar columna a la izquierda', action: 'tbl:col-left' },
    { icon: 'ic-columns', label: 'Insertar columna a la derecha', action: 'tbl:col-right' },
    { sep: true },
    { icon: 'ic-trash', label: 'Eliminar fila', action: 'tbl:row-del' },
    { icon: 'ic-trash', label: 'Eliminar columna', action: 'tbl:col-del' },
    { sep: true },
    { icon: 'ic-columns3', label: 'Igualar el ancho de las columnas', action: 'tbl:equal' },
    { icon: 'ic-table', label: 'Ajustar al contenido', action: 'tbl:fit' },
    { icon: 'ic-table', label: 'Fila de títulos sí / no', action: 'tbl:head' }
  ];
  WB.tableMenu = function () { return TBL_ITEMS; };

  var baseMenu = WB.blockMenu;
  WB.blockMenu = function () {
    var items = baseMenu ? baseMenu() : [];
    if (ctxCell && alive(ctxCell)) items = [{ group: 'Tabla' }].concat(TBL_ITEMS, [{ sep: true }], items);
    return items;
  };

  function bindDoc() {
    var d = E.idoc;
    if (!d || d.__wbHandles) return;
    d.__wbHandles = true;
    var html = d.documentElement;
    d.addEventListener('pointermove', function (ev) {
      if (ev.buttons) return;
      var g = edgeAt(ev);
      html.classList.toggle('wb-rs-col', !!g && g.kind === 'col');
      html.classList.toggle('wb-rs-row', !!g && g.kind === 'row');
    }, true);
    d.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0) return;
      ctxCell = null;
      var g = edgeAt(ev);
      if (g) dragEdge(ev, g);
    }, true);
    d.addEventListener('contextmenu', function (ev) { ctxCell = cellOf(ev.target); }, true);
    // Tab y Mayus+Tab: de celda en celda; en la ultima, una fila nueva
    d.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Tab' || ev.ctrlKey || ev.altKey || ev.metaKey) return;
      var c = cellOf(ev.target) || caretCell();
      if (!c) return;
      ev.preventDefault();
      ev.stopPropagation();
      var table = c.closest('table'), cells = Array.prototype.slice.call(table.querySelectorAll('td, th')).filter(function (x) { return x.closest('table') === table; });
      var i = cells.indexOf(c);
      if (ev.shiftKey) { if (i > 0) enter(cells[i - 1]); return; }
      if (i < cells.length - 1) { enter(cells[i + 1]); return; }
      ctxCell = c;
      var tr = addRow(c, true);
      ctxCell = null;
      E.commit('fila añadida');
      enter(tr.cells[0]);
    }, true);
  }
  var baseMount = E.mount;
  E.mount = function () {
    return baseMount.apply(this, arguments).then(function (r) { bindDoc(); return r; });
  };

  /* ===================================================== propiedades == */

  var baseExtra = P.extra;
  P.extra = function (el, t) {
    var more = (baseExtra && baseExtra(el, t)) || [];
    if (el && el.matches && el.matches('.wb-table-wrap')) {
      var table = el.querySelector('table');
      if (table) {
        var setCell = function (op) { return function () { ctxCell = caretCell() || table.querySelector('td, th'); WB.run('tbl:' + op); }; };
        more = [U.group('Columnas y filas', [
          U.fBtns([
            ['Igualar columnas', setCell('equal'), '', 'Todas las columnas con el mismo ancho'],
            ['Ajustar al contenido', setCell('fit'), '', 'Cada columna toma el ancho que pide su texto']
          ]),
          U.fRange('Ancho de la tabla', { min: 20, max: 100, value: parseFloat(el.style.width) || 100, unit: '%', on: function (v) { setWidth(el, v); E.changed(); E.refresh(); } }),
          U.note('Arrastra los bordes de las celdas para cambiar el ancho de una columna o el alto de una fila. Tab pasa a la celda siguiente y en la última añade una fila. Con el botón derecho sobre una celda: insertar y eliminar filas y columnas.')
        ], true)].concat(more);
      }
    }
    return more;
  };

  WB.handles = { place: place, setCols: setCols, widthsOf: widthsOf };
})();
