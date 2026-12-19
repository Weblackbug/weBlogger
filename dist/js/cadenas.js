/* ==========================================================================
   weBlogger - cuadros de texto enlazados, como en Publisher e InDesign.

   Varios cuadros de texto forman una historia: el texto que no cabe en uno
   sigue en el siguiente, aunque este en otra pagina. Cada cuadro lleva
   data-story (la historia) y data-story-i (su orden). Un parrafo que no
   cabe entero se parte por la palabra exacta: lo que sigue va en una copia
   del parrafo marcada data-cont, que se vuelve a juntar con el suyo cada vez
   que se reparte, asi que la historia es siempre la misma, se edite en el
   cuadro que se edite.

   - Si el ultimo cuadro no da para todo, se marca (data-overflow) con el
     aviso rojo de texto desbordado, como en Publisher: no se pierde nada.
   - Opcional, como en los periodicos: «Sigue en la página N» al pie del
     cuadro y «Viene de la página N» arriba del siguiente.
   - Borrar un cuadro de la historia no borra su texto: pasa al anterior.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, P = WB.panels, h = P.h, U = P.ui, pub = WB.pub, Ed = WB.edition, F = WB.frames, MM = Ed.MM;

  function isPub() { return !!(E.idoc && Ed.isPub && Ed.isPub()); }
  function sidOf(fr) { return fr && fr.getAttribute && fr.getAttribute('data-story'); }
  function idx(fr) { return parseInt(fr.getAttribute('data-story-i'), 10) || 0; }
  function isText(fr) { return !!(fr && fr.matches && fr.matches('.pb-frame.pb-text, .pb-frame[data-wb-slot]') && !fr.matches('.pb-group')); }
  function own(fr) { return Array.prototype.filter.call(fr.children, function (c) { return !c.classList.contains('pb-wrap'); }); }
  function wraps(fr) { return Array.prototype.filter.call(fr.children, function (c) { return c.classList.contains('pb-wrap'); }); }
  function pageOf(i) { return i + 1; }

  function loose(body) {
    var d = document.implementation.createHTMLDocument('');
    d.body.innerHTML = body;
    return d;
  }

  /**
   * Los cuadros de una historia en todas las paginas, en su orden.
   * Devuelve { frames: [{ el, page, doc }], docs: {pagina: doc} }.
   */
  function chain(sid) {
    var out = [], docs = {};
    pub.pages.forEach(function (p, i) {
      var doc;
      if (i === pub.cur) doc = E.idoc;
      else if (String(p.body || '').indexOf('data-story="' + sid + '"') > -1) doc = loose(p.body);
      if (!doc) return;
      docs[i] = doc;
      doc.querySelectorAll('.pb-frame[data-story="' + sid + '"]').forEach(function (el) { out.push({ el: el, page: i, doc: doc }); });
    });
    out.sort(function (a, b) { return idx(a.el) - idx(b.el) || a.page - b.page; });
    return { frames: out, docs: docs };
  }

  function writeBack(docs) {
    Object.keys(docs).forEach(function (k) {
      var i = +k;
      if (i !== pub.cur) pub.pages[i].body = docs[k].body.innerHTML;
    });
  }

  /* ------------------------------------------ cursor (para escribir) -- */

  /** Donde esta el cursor, contado en letras desde el principio de la historia. */
  function caretSave(frames) {
    var sel = E.idoc.getSelection();
    if (!sel || !sel.rangeCount) return null;
    var r = sel.getRangeAt(0), n = 0, found = null;
    frames.some(function (f) {
      if (f.doc !== E.idoc) { n += f.el.textContent.length; return false; }
      if (!f.el.contains(r.startContainer)) { n += textLen(f.el); return false; }
      var pre = E.idoc.createRange();
      pre.selectNodeContents(f.el);
      pre.setEnd(r.startContainer, r.startOffset);
      found = n + textOf(pre);
      return true;
    });
    return found;
  }
  function textLen(el) { return own(el).reduce(function (s, c) { return s + (c.classList && c.classList.contains('pb-jump') ? 0 : c.textContent.length); }, 0); }
  function textOf(range) {
    var frag = range.cloneContents();
    frag.querySelectorAll('.pb-wrap, .pb-jump').forEach(function (n) { n.remove(); });
    return frag.textContent.length;
  }
  function caretRestore(frames, pos) {
    if (pos === null || pos === undefined) return;
    var n = 0;
    frames.some(function (f) {
      var len = textLen(f.el);
      if (pos > n + len || f.doc !== E.idoc) { n += len; return false; }
      var w = E.idoc.createTreeWalker(f.el, NodeFilter.SHOW_TEXT, { acceptNode: function (t) { return t.parentElement.closest('.pb-wrap, .pb-jump') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; } });
      var t, left = pos - n;
      while ((t = w.nextNode())) {
        if (left <= t.length) {
          var host = t.parentElement.closest('[contenteditable="true"]');
          if (host) host.focus({ preventScroll: true });
          var r = E.idoc.createRange();
          r.setStart(t, left); r.collapse(true);
          var s = E.idoc.getSelection(); s.removeAllRanges(); s.addRange(r);
          return true;
        }
        left -= t.length;
      }
      return true;
    });
  }

  /* ------------------------------------------------- partir parrafos -- */

  /** Junta etiquetas seguidas iguales que dejo un corte (<b>a</b><b>b</b>). */
  function tidy(el) {
    var c = el.firstChild;
    while (c) {
      var nx = c.nextSibling;
      if (nx && c.nodeType === 1 && nx.nodeType === 1 && c.tagName === nx.tagName && attrs(c) === attrs(nx) && !/^(BR|IMG)$/.test(c.tagName)) {
        while (nx.firstChild) c.appendChild(nx.firstChild);
        nx.remove();
        continue;
      }
      if (c.nodeType === 1) tidy(c);
      c = nx;
    }
    el.normalize();
  }
  function attrs(el) { return Array.prototype.map.call(el.attributes, function (a) { return a.name + '=' + a.value; }).sort().join('&'); }

  /** Posiciones (en letras) donde se puede partir: justo despues de cada espacio. */
  function cuts(el) {
    var out = [], n = 0, w = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT), t;
    while ((t = w.nextNode())) {
      var s = t.data;
      for (var i = 0; i < s.length; i++) if (/\s/.test(s[i]) && i + 1 < s.length && !/\s/.test(s[i + 1])) out.push(n + i + 1);
      n += s.length;
    }
    return out;
  }
  function pointAt(el, pos) {
    var w = el.ownerDocument.createTreeWalker(el, NodeFilter.SHOW_TEXT), t;
    while ((t = w.nextNode())) {
      if (pos <= t.length) return { node: t, off: pos };
      pos -= t.length;
    }
    return null;
  }
  function cutAt(el, pos) {
    var p = pointAt(el, pos);
    if (!p) return null;
    var r = el.ownerDocument.createRange();
    r.setStart(p.node, p.off);
    r.setEnd(el, el.childNodes.length);
    return r.extractContents();
  }

  /** Parte un parrafo que no cabe: devuelve la continuacion, o null si no cabe ni una linea. */
  function split(el, over) {
    var cs = cuts(el);
    if (!cs.length) return null;
    var lo = 0, hi = cs.length - 1, best = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1, tail = cutAt(el, cs[mid]);
      var ok = !over();
      el.appendChild(tail);
      if (ok) { best = mid; lo = mid + 1; } else hi = mid - 1;
    }
    tidy(el);
    if (best < 0) return null;
    var rest = cutAt(el, cs[best]);
    var c = el.cloneNode(false);
    c.removeAttribute('id');
    c.setAttribute('data-cont', '1');
    c.classList.remove('lead-dropcap', 'wb-cap');
    c.appendChild(rest);
    tidy(c);
    // un parrafo justificado que sigue en otro cuadro llena tambien su ultima linea
    if (getComputedStyle(el).textAlign === 'justify') el.setAttribute('data-split', '1');
    return c;
  }

  /* ---------------------------------------------------------- repartir -- */

  function jumpEl(doc, text) {
    var j = doc.createElement('p');
    j.className = 'pb-jump';
    j.setAttribute('data-auto', '1');
    j.setAttribute('contenteditable', 'false');
    j.textContent = text;
    return j;
  }

  var busy = false;

  /** Reparte el texto de una historia entre sus cuadros. */
  function fit(sid, keepCaret) {
    if (busy || !sid || !E.idoc) return;
    busy = true;
    try { doFit(sid, keepCaret); } finally { busy = false; }
  }

  function doFit(sid, keepCaret) {
    var c = chain(sid), frames = c.frames;
    if (!frames.length) return;
    var caret = keepCaret ? caretSave(frames) : null;
    var d = E.idoc, imported = false;
    var jumps = frames[0].el.getAttribute('data-jumps') === '1';

    // 1) la historia entera, con los trozos partidos vueltos a juntar
    var story = [];
    frames.forEach(function (f) {
      own(f.el).forEach(function (n) {
        if (n.classList.contains('pb-jump') && n.hasAttribute('data-auto')) { n.remove(); return; }
        // el parrafo vacio que se pone en un cuadro sin texto no es parte de la historia
        if (n.hasAttribute('data-empty')) { if (!n.textContent.trim() && !n.querySelector('img')) { n.remove(); return; } n.removeAttribute('data-empty'); }
        if (n.ownerDocument !== d) { n = d.adoptNode(n); imported = true; }
        n.removeAttribute('data-split');
        var prev = story[story.length - 1];
        if (n.hasAttribute && n.hasAttribute('data-cont') && prev && prev.tagName === n.tagName) {
          while (n.firstChild) prev.appendChild(n.firstChild);
          tidy(prev);
          return;
        }
        n.removeAttribute('data-cont');
        story.push(n);
      });
      if (f.el.parentNode) own(f.el).forEach(function (x) { x.remove(); });
    });

    // 2) cuadro a cuadro, lo que quepa
    var sheet = d.querySelector('.pb-sheet');
    frames.forEach(function (f, k) {
      var last = k === frames.length - 1, box = f.el, probe = null;
      if (f.doc !== d) {
        // un cuadro de otra pagina se mide aqui con una copia invisible
        probe = d.importNode(f.el, true);
        own(probe).forEach(function (x) { x.remove(); });
        probe.style.visibility = 'hidden';
        probe.style.pointerEvents = 'none';
        probe.setAttribute('aria-hidden', 'true');
        sheet.appendChild(probe);
        box = probe;
      }
      // los huecos de las imagenes, con todo su alto mientras se mide
      wraps(box).forEach(function (w) { var full = w.getAttribute('data-full'); if (full) w.style.height = full + 'px'; });
      box.removeAttribute('data-overflow');
      var over = function () { return box.scrollHeight > box.clientHeight + 1; };
      var prevF = frames[k - 1], nextF = frames[k + 1];
      if (jumps && prevF && prevF.page !== f.page) box.appendChild(jumpEl(d, '(Viene de la página ' + pageOf(prevF.page) + ')'));
      var tail = null;
      if (jumps && nextF && nextF.page !== f.page && story.length) { tail = jumpEl(d, '(Sigue en la página ' + pageOf(nextF.page) + ')'); box.appendChild(tail); }
      var put = function (n) { box.insertBefore(n, tail); };
      if (last) {
        story.forEach(put);
        story = [];
        if (over()) box.setAttribute('data-overflow', '1');
      } else {
        while (story.length) {
          var n = story[0];
          put(n);
          if (!over()) { story.shift(); continue; }
          var rest = null;
          if (/^(P|H[1-6]|LI|BLOCKQUOTE)$/.test(n.tagName) || (n.tagName === 'DIV' && !n.querySelector('img, figure, table'))) rest = split(n, over);
          else if (/^(UL|OL)$/.test(n.tagName) && n.children.length > 1) {
            // una lista: los puntos que no caben siguen en una copia
            var cont = n.cloneNode(false);
            cont.setAttribute('data-cont', '1');
            while (over() && n.children.length > 1) cont.insertBefore(n.lastElementChild, cont.firstChild);
            if (!over()) rest = cont; else while (cont.firstChild) n.appendChild(cont.firstChild);
          }
          if (rest) { story[0] = rest; }
          else {
            n.remove();
            // ni una linea cabe: si el cuadro esta vacio y es lo unico, que no se pierda
          }
          break;
        }
        if (!story.length && tail) tail.remove();
      }
      if (probe) {
        // lo medido pasa al cuadro de verdad de su pagina
        own(f.el).forEach(function (x) { x.remove(); });
        own(probe).forEach(function (x) { f.el.appendChild(f.doc.adoptNode(x)); });
        if (probe.hasAttribute('data-overflow')) f.el.setAttribute('data-overflow', '1'); else f.el.removeAttribute('data-overflow');
        probe.remove();
      }
      // un cuadro de texto nunca se queda sin nada donde escribir
      if (!own(f.el).length) { var p = f.doc.createElement('p'); p.setAttribute('data-empty', '1'); f.el.appendChild(p); }
    });

    writeBack(c.docs);
    if (imported && E.afterDom) E.afterDom();
    if (WB.wrap) WB.wrap.update(true);
    if (keepCaret) caretRestore(frames, caret);
  }
  WB.stories = { fit: fit, chain: chain };

  /* ------------------------------------------ cuando repartir de nuevo -- */

  var sigs = {};
  function signature(sid) {
    return Array.prototype.map.call(E.idoc.querySelectorAll('.pb-frame[data-story="' + sid + '"]'), function (f) {
      return (f.getAttribute('style') || '') + '|' + idx(f) + '|' + (f.getAttribute('data-jumps') || '');
    }).join('#');
  }
  function storiesHere() {
    var out = [];
    if (!E.idoc) return out;
    E.idoc.querySelectorAll('.pb-frame[data-story]').forEach(function (f) { var s = sidOf(f); if (out.indexOf(s) < 0) out.push(s); });
    return out;
  }
  function checkAll(force) {
    if (!isPub()) return;
    storiesHere().forEach(function (sid) {
      var sg = signature(sid);
      if (!force && sigs[sid] === sg) return;
      fit(sid, false);
      sigs[sid] = signature(sid);
    });
  }

  var baseRefresh = E.refresh;
  E.refresh = function () {
    try { if (!busy) checkAll(false); } catch (e) { console.error(e); }
    return baseRefresh.apply(this, arguments);
  };

  var typing = 0;
  var baseMount = E.mount;
  E.mount = function () {
    sigs = {};
    return baseMount.apply(this, arguments).then(function (r) {
      var d = E.idoc;
      if (d) {
        d.addEventListener('input', function (ev) {
          var t = ev.target && ev.target.nodeType === 1 ? ev.target : null;
          var fr = t && t.closest && t.closest('.pb-frame[data-story]');
          if (!fr) return;
          clearTimeout(typing);
          var sid = sidOf(fr);
          typing = setTimeout(function () { fit(sid, true); sigs[sid] = signature(sid); }, 250);
        });
        setTimeout(function () { checkAll(true); }, 80);
      }
      return r;
    });
  };

  /* ------------------------------------------------------ enlazar ---- */

  /** Un cuadro que crece con el texto pasa a tener alto fijo al enlazarlo. */
  function fix(fr) {
    if (fr.style.height && /mm$/.test(fr.style.height)) return;
    var hh = Math.max(15, Math.round(fr.offsetHeight / MM));
    fr.style.minHeight = '';
    fr.style.height = hh + 'mm';
  }

  /** Corre el orden de los cuadros de una historia desde «from» (en todas las paginas). */
  function shiftFrom(sid, from, by) {
    var c = chain(sid);
    c.frames.forEach(function (f) { var i = idx(f.el); if (i >= from) f.el.setAttribute('data-story-i', i + by); });
    writeBack(c.docs);
  }

  var pending = null;   // { sid, i } del cuadro desde el que se enlaza
  function endLinking() {
    pending = null;
    document.body.classList.remove('is-linking');
    if (E.idoc) E.idoc.documentElement.classList.remove('wb-linking');
  }

  function startLinking(fr) {
    if (!isText(fr)) return;
    if (!sidOf(fr)) { fr.setAttribute('data-story', 'h' + WB.uid()); fr.setAttribute('data-story-i', '0'); fix(fr); }
    pending = { sid: sidOf(fr), i: idx(fr) };
    document.body.classList.add('is-linking');
    E.idoc.documentElement.classList.add('wb-linking');
    WB.ui.status('enlazar: haz clic en el cuadro de texto donde debe seguir el texto (puedes cambiar de página antes) · Esc cancela');
  }

  function onPick(ev) {
    if (!pending || !isPub()) return;
    var t = ev.target.nodeType === 1 ? ev.target : ev.target.parentElement;
    var fr = t && t.closest && t.closest('.pb-frame');
    ev.preventDefault();
    ev.stopPropagation();
    var p = pending;
    endLinking();
    if (!fr || !isText(fr)) { WB.ui.status('enlace cancelado: hay que hacer clic en un cuadro de texto'); return; }
    // el cuadro de origen, este en la pagina que este
    var c = chain(p.sid), src = c.frames.filter(function (f) { return idx(f.el) === p.i; })[0];
    if (!src) return;
    if (src.el === fr || sidOf(fr) === p.sid) { WB.ui.status('ese cuadro ya está en esta historia'); return; }
    if (sidOf(fr)) { WB.dlg.toast('Ese cuadro ya está enlazado con otra historia', 'warn'); return; }
    shiftFrom(p.sid, p.i + 1, 1);
    // shiftFrom vuelve a leer las paginas: se toma el cuadro de origen de nuevo
    c = chain(p.sid);
    src = c.frames.filter(function (f) { return idx(f.el) === p.i; })[0];
    fr.setAttribute('data-story', p.sid);
    fr.setAttribute('data-story-i', String(p.i + 1));
    if (src.el.hasAttribute('data-jumps')) fr.setAttribute('data-jumps', src.el.getAttribute('data-jumps'));
    if (src.doc === E.idoc) fix(src.el);
    fix(fr);
    writeBack(c.docs);
    fit(p.sid, false);
    E.commit('cuadros enlazados: el texto sigue en este cuadro');
    E.select(fr, { force: true });
  }

  document.addEventListener('keydown', function (ev) { if (pending && ev.key === 'Escape') { endLinking(); WB.ui.status('enlace cancelado'); } }, true);
  var baseMount2 = E.mount;
  E.mount = function () {
    return baseMount2.apply(this, arguments).then(function (r) {
      if (E.idoc) {
        E.idoc.addEventListener('pointerdown', onPick, true);
        E.idoc.addEventListener('keydown', function (ev) { if (pending && ev.key === 'Escape') { endLinking(); WB.ui.status('enlace cancelado'); } }, true);
        if (pending) E.idoc.documentElement.classList.add('wb-linking');
      }
      return r;
    });
  };

  /** Rompe el enlace detras de este cuadro: su texto vuelve a la historia. */
  function unlinkAfter(fr) {
    var sid = sidOf(fr);
    if (!sid) return;
    var c = chain(sid), at = idx(fr);
    var keep = [];
    c.frames.forEach(function (f) {
      if (idx(f.el) <= at) return;
      // su texto vuelve al cuadro desde el que se rompe (quedara desbordado)
      own(f.el).forEach(function (n) {
        if (n.classList.contains('pb-jump')) { n.remove(); return; }
        fr.appendChild(fr.ownerDocument === f.doc ? n : fr.ownerDocument.adoptNode(n));
      });
      f.el.appendChild(f.doc.createElement('p'));
      f.el.removeAttribute('data-story'); f.el.removeAttribute('data-story-i'); f.el.removeAttribute('data-overflow'); f.el.removeAttribute('data-jumps');
      keep.push(f);
    });
    writeBack(c.docs);
    // solo, ya no es una historia
    if (at === 0) { fr.removeAttribute('data-story'); fr.removeAttribute('data-story-i'); fr.removeAttribute('data-overflow'); }
    else fit(sid, false);
    E.afterDom();
    E.commit('enlace roto: el texto vuelve a este cuadro');
    E.select(fr, { force: true });
  }

  function goTo(sid, i) {
    var c = chain(sid), f = c.frames.filter(function (x) { return idx(x.el) === i; })[0];
    if (!f) return;
    var show = function () {
      var el = E.idoc.querySelector('.pb-frame[data-story="' + sid + '"][data-story-i="' + i + '"]');
      if (el) E.select(el, { force: true, scroll: true });
    };
    if (f.page === pub.cur) show(); else pub.go(f.page).then(show);
  }

  /** Pagina nueva con un cuadro igual donde sigue el texto. */
  function continueOnNewPage(fr) {
    var sid = sidOf(fr);
    if (!sid) { sid = 'h' + WB.uid(); fr.setAttribute('data-story', sid); fr.setAttribute('data-story-i', '0'); }
    fix(fr);
    var at = idx(fr), geo = { left: fr.style.left, top: fr.style.top, width: fr.style.width, height: fr.style.height };
    var jumps = fr.getAttribute('data-jumps');
    shiftFrom(sid, at + 1, 1);
    return Ed.addBlank().then(function () {
      var nf = E.make('<div class="pb-frame pb-text" data-wb-slot><p></p></div>');
      Object.keys(geo).forEach(function (k) { nf.style[k] = geo[k]; });
      nf.setAttribute('data-story', sid);
      nf.setAttribute('data-story-i', String(at + 1));
      if (jumps) nf.setAttribute('data-jumps', jumps);
      E.idoc.querySelector('.pb-sheet').appendChild(nf);
      E.afterDom();
      fit(sid, false);
      E.commit('el texto sigue en la página ' + (pub.cur + 1));
      E.select(nf, { force: true });
    });
  }

  /* ------------------------- borrar o copiar un cuadro de la historia -- */

  var baseRemove = E.remove;
  E.remove = function (el) {
    el = el || E.sel;
    var fr = el && el.matches && el.matches('.pb-frame[data-story]') ? el : null;
    if (fr) {
      var sid = sidOf(fr), c = chain(sid), at = idx(fr);
      var to = c.frames.filter(function (f) { return f.el !== fr; });
      if (to.length) {
        // su texto pasa al cuadro de antes (o al de despues, si era el primero)
        var prev = to.filter(function (f) { return idx(f.el) < at; }).pop() || to[0];
        own(fr).forEach(function (n) { if (!n.classList.contains('pb-jump')) prev.el.appendChild(prev.doc === E.idoc ? n : prev.doc.adoptNode(n)); });
        writeBack(c.docs);
        shiftFrom(sid, at + 1, -1);
        var r = baseRemove.call(this, fr);
        fit(sid, false);
        if (to.length === 1) {
          var only = chain(sid).frames[0];
          if (only) { only.el.removeAttribute('data-story'); only.el.removeAttribute('data-story-i'); only.el.removeAttribute('data-overflow'); writeBack(chain(sid).docs); }
        }
        return r;
      }
    }
    return baseRemove.apply(this, arguments);
  };

  var baseDup = E.duplicate;
  E.duplicate = function () {
    var r = baseDup.apply(this, arguments);
    var c = E.sel;
    if (c && c.matches && c.matches('.pb-frame[data-story]') && E.idoc.querySelectorAll('.pb-frame[data-story="' + sidOf(c) + '"][data-story-i="' + idx(c) + '"]').length > 1) {
      // la copia es un cuadro suelto con el mismo texto
      c.removeAttribute('data-story'); c.removeAttribute('data-story-i'); c.removeAttribute('data-overflow');
      if (WB.hist.stack.length) WB.hist.stack[WB.hist.i] = WB.hist.snap();
    }
    return r;
  };

  /* ---------------------------------------------------- en el panel -- */

  function storyGroup(fr) {
    var sid = sidOf(fr), k = [];
    if (!sid) {
      k.push(U.note('Enlaza este cuadro con otro para que el texto que no cabe siga allí, como en Publisher: en la misma página o en otra.'));
      k.push(U.fBtns([['Enlazar con otro cuadro…', function () { startLinking(fr); }, 'btn-primary']]));
      k.push(U.fBtns([['Seguir en una página nueva', function () { continueOnNewPage(fr); }]]));
      return U.group('Cuadros enlazados', k, true);
    }
    var c = chain(sid), n = c.frames.length, at = idx(fr);
    var pos = c.frames.map(function (f) { return idx(f.el); }).indexOf(at);
    var over = c.frames.some(function (f) { return f.el.hasAttribute('data-overflow'); });
    k.push(U.note('Cuadro ' + (pos + 1) + ' de ' + n + ' de esta historia' + (over ? '. El texto no cabe: enlaza otro cuadro, agrándalos o reduce el texto.' : '.')));
    var prev = c.frames[pos - 1], next = c.frames[pos + 1];
    k.push(U.fBtns([
      prev ? ['◂ Anterior', function () { goTo(sid, idx(prev.el)); }, '', 'Ir al cuadro anterior' + (prev.page !== pub.cur ? ' (página ' + pageOf(prev.page) + ')' : '')] : null,
      next ? ['Siguiente ▸', function () { goTo(sid, idx(next.el)); }, '', 'Ir al cuadro siguiente' + (next.page !== pub.cur ? ' (página ' + pageOf(next.page) + ')' : '')] : null
    ]));
    k.push(U.fBtns([
      ['Enlazar otro detrás…', function () { startLinking(fr); }],
      next ? ['Romper el enlace', function () { unlinkAfter(fr); }, '', 'El texto de los cuadros de detrás vuelve a este'] : null
    ]));
    if (!next) k.push(U.fBtns([['Seguir en una página nueva', function () { continueOnNewPage(fr); }]]));
    var first = c.frames[0].el;
    k.push(U.fCheck('«Sigue en la página…» y «Viene de la página…»', first.getAttribute('data-jumps') === '1', function (on) {
      c = chain(sid);
      c.frames.forEach(function (f) { if (on) f.el.setAttribute('data-jumps', '1'); else f.el.removeAttribute('data-jumps'); });
      writeBack(c.docs);
      fit(sid, false);
      E.commit(on ? 'avisos de continuación puestos' : 'avisos de continuación quitados');
    }));
    return U.group('Cuadros enlazados', k, true);
  }

  var baseExtra = P.extra;
  P.extra = function (el, t) {
    var more = (baseExtra && baseExtra(el, t)) || [];
    if (isPub() && el && isText(el) && F.outer(el) === el) more = [storyGroup(el)].concat(more);
    return more;
  };

  WB.actions['story-link'] = function () { var fr = F.cur(); if (fr && isText(fr)) startLinking(fr); else WB.ui.status('selecciona antes un cuadro de texto'); };
  WB.actions['story-unlink'] = function () { var fr = F.cur(); if (fr && sidOf(fr)) unlinkAfter(fr); };
  WB.actions['story-newpage'] = function () { var fr = F.cur(); if (fr && isText(fr)) return continueOnNewPage(fr); WB.ui.status('selecciona antes un cuadro de texto'); };
})();
