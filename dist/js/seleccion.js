/* ==========================================================================
   weBlogger - seleccionar varios parrafos a la vez, como en Word.
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )

   Cada parrafo es editable por separado y el navegador no deja que una
   seleccion salga de una zona editable. Mientras la seleccion (o el cursor
   con las flechas) pasa de un parrafo a otro, la zona editable es el cuadro
   entero que los contiene; al acabar vuelve a ser cada parrafo.

   - Arrastrar, Mayus+clic, Mayus+flechas y Ctrl+A dentro de un cuadro de
     texto o de una pagina. No sale del cuadro.
   - Escribir encima, borrar, cortar y pegar valen para todo lo marcado.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, SLOT = E.SLOT;
  var d = null, box = null;      // box: el cuadro editable entero, o null
  var start = null;              // arrastre: { host, node, off, x, y, force }

  function up(n) { return n && n.nodeType !== 1 ? n.parentElement : n; }

  /** Parrafo, titulo o punto de lista suelto en un cuadro o seccion. */
  function valid(el) {
    if (!el || el === box || el.getAttribute('contenteditable') !== 'true' || el.closest('table, .wb-art, .wb-embed')) return false;
    return el.tagName === 'LI' || (/^(P|H[1-4])$/.test(el.tagName) && !!el.parentElement && el.parentElement.matches(SLOT));
  }
  function hostOf(n) {
    n = up(n);
    var h = n && n.closest ? n.closest('p,h1,h2,h3,h4,li') : null;
    return valid(h) ? h : null;
  }
  function slotOf(h) { return h ? h.closest(SLOT) : null; }
  function hostsIn(slot) {
    return Array.prototype.filter.call(slot.querySelectorAll('[contenteditable="true"]'), function (h) { return valid(h) && slotOf(h) === slot; });
  }

  function place(an, ao, fn, fo) { d.getSelection().setBaseAndExtent(an, ao, fn, fo); }

  function enter(slot) {
    if (box === slot) return;
    if (box) leave();
    var s = d.getSelection(), k = s.rangeCount ? [s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset] : null;
    box = slot;
    slot.setAttribute('contenteditable', 'true');
    slot.focus({ preventScroll: true });
    if (k && slot.contains(k[0])) place(k[0], k[1], k[2], k[3]);
  }
  function leave() {
    if (!box) return;
    box.removeAttribute('contenteditable');
    box = null;
  }

  /** Cursor (o seleccion) dentro de un solo parrafo: ese vuelve a mandar. */
  function toHost(h, an, ao, fn, fo) {
    leave();
    h.focus({ preventScroll: true });
    place(an, ao, fn, fo);
    E.select(E.blockOf(h));
  }
  function settle() {
    if (!box || !d) return;
    var s = d.getSelection();
    if (!s.rangeCount) { leave(); return; }
    var a = hostOf(s.anchorNode), f = hostOf(s.focusNode);
    if (a && a === f) toHost(a, s.anchorNode, s.anchorOffset, s.focusNode, s.focusOffset);
    else if (s.isCollapsed) leave();
  }

  /** Los parrafos que toca la seleccion. */
  function selected() {
    var s = box && d.getSelection();
    if (!s || !s.rangeCount) return [];
    var r = s.getRangeAt(0);
    return hostsIn(box).filter(function (h) { return r.intersectsNode(h); });
  }

  /** Borra lo marcado. `keep`: sin juntar el primer parrafo con el ultimo. */
  function erase(keep) {
    var hs = selected(), r = d.getSelection().getRangeAt(0).cloneRange();
    if (!hs.length) { leave(); return null; }
    var first = hs[0], last = hs[hs.length - 1];
    if (!first.contains(r.startContainer)) r.setStart(first, 0);
    if (!last.contains(r.endContainer)) r.setEnd(last, last.childNodes.length);
    leave();
    r.deleteContents();
    var at = d.createTextNode('');
    if (first !== last) {
      if (!keep) {
        // dos espacios seguidos se verian (y se borrarian) como uno
        var head = first.textContent, tail = last.textContent;
        if (/ $/.test(head) && (!tail || /^ /.test(tail))) {
          var w = d.createTreeWalker(tail ? last : first, NodeFilter.SHOW_TEXT), n, t = null;
          while ((n = w.nextNode())) { if (n.nodeValue) { t = n; if (tail) break; } }
          if (t) t.nodeValue = tail ? '\u00a0' + t.nodeValue.slice(1) : t.nodeValue.slice(0, -1) + '\u00a0';
        }
        first.appendChild(at);
        while (last.firstChild) first.appendChild(last.firstChild);
        drop(last);
      }
      hs.slice(1, -1).forEach(drop);
    }
    var to = keep && first !== last ? last : first;
    if (!to.textContent && !to.querySelector('img,br')) to.innerHTML = '';
    if (!first.textContent && !first.querySelector('img,br')) first.innerHTML = '';
    E.commit();
    to.focus({ preventScroll: true });
    if (to === last && first !== last) place(to, 0, to, 0);
    else if (at.isConnected) place(at, 0, at, 0);
    else if (to.contains(r.startContainer)) place(r.startContainer, r.startOffset, r.startContainer, r.startOffset);
    else place(to, to.childNodes.length, to, to.childNodes.length);
    E.select(E.blockOf(to));
    return to;
  }
  function drop(h) {
    var list = h.tagName === 'LI' ? h.parentElement : null;
    h.remove();
    if (list && !list.children.length) list.remove();
  }

  function selectHosts(a, b) {
    enter(slotOf(a));
    place(a, 0, b, b.childNodes.length);
  }

  WB.multi = {
    on: function () { return !!box; },
    hosts: selected,
    leave: leave,
    /** fn a cada parrafo marcado (puede cambiarlo por otro); sigue marcado. */
    each: function (fn) {
      var out = selected();
      leave();
      out = out.map(function (h) { fn(h); return h.isConnected ? h : E.sel; }).filter(function (h) { return h && h.isConnected; });
      if (out.length > 1 && hostOf(out[0])) selectHosts(out[0], out[out.length - 1]);
    }
  };

  /* ============================================================ raton ==== */

  /** Punto del texto bajo el raton, siempre dentro del cuadro. */
  function pointAt(slot, x, y) {
    var r = d.caretRangeFromPoint(x, y), h = r && hostOf(r.startContainer);
    if (h && slotOf(h) === slot) return { host: h, node: r.startContainer, off: r.startOffset };
    var best = null, dist = Infinity;
    hostsIn(slot).forEach(function (k) {
      var b = k.getBoundingClientRect();
      var dy = y < b.top ? b.top - y : y > b.bottom ? y - b.bottom : 0, dx = x < b.left ? b.left - x : x > b.right ? x - b.right : 0;
      if (dy * 4 + dx < dist) { dist = dy * 4 + dx; best = k; }
    });
    if (!best) return null;
    var bb = best.getBoundingClientRect(), end = y > bb.bottom || (y >= bb.top && x > bb.right);
    return { host: best, node: best, off: end ? best.childNodes.length : 0 };
  }

  function onDown(ev) {
    if (ev.button !== 0) return;
    var t = up(ev.target);
    if (ev.shiftKey) {
      var s = d.getSelection(), a = s.rangeCount && hostOf(s.anchorNode), slot = slotOf(a);
      var p = slot && slot.contains(t) && pointAt(slot, ev.clientX, ev.clientY);
      if (p && (box || p.host !== a)) {
        ev.preventDefault();
        ev.stopImmediatePropagation();
        enter(slot);
        place(s.anchorNode, s.anchorOffset, p.node, p.off);
        settle();
      }
      return;
    }
    leave();
    start = null;
    var h = hostOf(t), sl = h ? slotOf(h) : null, force = false;
    // desde el blanco de un cuadro de texto (no su borde) o de la hoja
    if (!h && t && t.matches('.pb-text, .wd-body')) {
      var b = t.getBoundingClientRect(), m = t.matches('.pb-text') ? 7 : 0;
      if (ev.clientX > b.left + m && ev.clientX < b.right - m && ev.clientY > b.top + m && ev.clientY < b.bottom - m) { sl = t; force = true; }
    }
    var at = sl && pointAt(sl, ev.clientX, ev.clientY);
    if (at) start = { slot: sl, host: at.host, node: at.node, off: at.off, x: ev.clientX, y: ev.clientY, force: force };
  }

  function onMove(ev) {
    if (!start) return;
    if (!(ev.buttons & 1) || !start.host.isConnected) { start = null; settle(); return; }
    if (!box && Math.abs(ev.clientX - start.x) + Math.abs(ev.clientY - start.y) < 4) return;
    var p = pointAt(start.slot, ev.clientX, ev.clientY);
    if (!p || (!box && !start.force && p.host === start.host)) return;
    enter(start.slot);
    place(start.node, start.off, p.node, p.off);
  }

  function onUp() {
    if (!start) return;
    start = null;
    // el navegador da sus ultimos retoques a la seleccion despues de soltar
    setTimeout(settle, 0);
  }

  /* ========================================================== teclado ==== */

  function onKey(ev) {
    var k = ev.key, mod = ev.ctrlKey || ev.metaKey, altgr = ev.ctrlKey && ev.altKey;
    if (box) {
      if (k === 'Backspace' || k === 'Delete' || (k === 'Enter' && !mod)) {
        ev.preventDefault(); ev.stopImmediatePropagation();
        erase(k === 'Enter');
        return;
      }
      if (k === 'Tab') { ev.preventDefault(); ev.stopImmediatePropagation(); return; }
      if (k === 'Escape') {
        ev.preventDefault(); ev.stopImmediatePropagation();
        var h0 = selected()[0];
        leave();
        d.getSelection().removeAllRanges();
        if (h0) E.select(E.blockOf(h0));
        return;
      }
      // una letra (o el acento que la precede) sustituye a lo marcado
      if ((k.length === 1 && (!mod || altgr)) || k === 'Dead' || k === 'Process') { erase(); return; }
    }
    var h = hostOf(d.getSelection().anchorNode), slot = box || slotOf(h);
    if (!slot || (!box && !(up(ev.target).closest && up(ev.target).closest('[contenteditable="true"]')))) return;
    if (mod && !ev.altKey && !ev.shiftKey && k.toLowerCase() === 'a') {
      var hs = hostsIn(slot);
      if (hs.length < 2) return;
      ev.preventDefault(); ev.stopImmediatePropagation();
      selectHosts(hs[0], hs[hs.length - 1]);
      return;
    }
    if (ev.altKey || !(/^(Arrow|Page)/.test(k) || (mod && /^(Home|End)$/.test(k)))) return;
    if (!box && hostsIn(slot).length < 2) return;
    enter(slot);
    setTimeout(settle, 0);      // despues de que el navegador mueva el cursor
  }

  function onCut(ev) {
    if (!box) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    var s = d.getSelection(), div = d.createElement('div');
    div.appendChild(s.getRangeAt(0).cloneContents());
    div.querySelectorAll('[contenteditable]').forEach(function (n) { n.removeAttribute('contenteditable'); });
    ev.clipboardData.setData('text/plain', s.toString());
    ev.clipboardData.setData('text/html', div.innerHTML);
    erase();
  }

  /* ========================================================= montaje ==== */

  var baseMount = E.mount;
  E.mount = function () {
    box = null; start = null;
    return baseMount.apply(this, arguments).then(function (r) {
      d = E.idoc;
      d.addEventListener('pointerdown', function (ev) { if (ev.button === 0 && !ev.shiftKey) leave(); }, true);
      d.addEventListener('pointerdown', function () { WB.fmt.closeFx(); }, true);
      d.addEventListener('mousedown', onDown, true);
      d.addEventListener('mousemove', onMove);
      d.addEventListener('mouseup', onUp);
      d.addEventListener('keydown', onKey, true);
      d.addEventListener('cut', onCut, true);
      d.addEventListener('paste', function () { if (box) erase(); }, true);
      return r;
    });
  };

  // en el historial, el cuadro no va marcado como editable
  var H = WB.hist, baseSnap = H.snap, baseGo = H.go;
  H.snap = function () {
    if (box) box.removeAttribute('contenteditable');
    var s = baseSnap.call(H);
    if (box) box.setAttribute('contenteditable', 'true');
    return s;
  };
  // ni se le pone clave de traduccion: solo a cada texto
  var baseKeys = WB.doc.ensureKeys;
  WB.doc.ensureKeys = function () {
    if (box) box.removeAttribute('contenteditable');
    try { return baseKeys.apply(this, arguments); } finally { if (box) box.setAttribute('contenteditable', 'true'); }
  };
  H.go = function (step) { leave(); return baseGo.call(H, step); };
})();
