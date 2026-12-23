/* ==========================================================================
   weBlogger - ortografia por idiomas y guiones de fin de linea.
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )

   ORTOGRAFIA
     Las faltas se subrayan sin tocar el texto (CSS Custom Highlight): nada de
     esto se guarda en el articulo. Boton derecho: sugerencias, añadir,
     ignorar. F7: repasa todas las paginas, falta a falta. Mientras se escribe
     se corrige solo lo que no tiene duda: una palabra que no existe y que con
     una tilde es otra que si («tambien» -> «también»). Ctrl+Z lo deshace.
     Cada parrafo se revisa en su idioma: el de la pagina o el suyo (lang).
     Los diccionarios los lleva src-tauri/src/idiomas.rs.

   GUIONES
     En las columnas y en los cuadros de texto las palabras se parten con guion
     al final de la linea, como en un diario. Lo hace el navegador segun el
     idioma (hyphens: auto, en plantilla/estilos.css); el guion no es parte del
     texto: si la linea cambia, desaparece. Aqui se elige donde.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, D = WB.doc, A = WB.app, P = WB.panels, F = WB.fmt, pub = WB.pub, h = P.h;
  var S = WB.spell = {};

  var LANGS = [['es', 'Español'], ['ca', 'Català'], ['gl', 'Galego'], ['eu', 'Euskara'], ['en', 'English'], ['fr', 'Français'], ['it', 'Italiano'], ['pt', 'Português'], ['de', 'Deutsch']];
  function nameOf(l) { return (LANGS.filter(function (x) { return x[0] === l; })[0] || [l, l])[1]; }
  function short(l) { return String(l || 'es').toLowerCase().split(/[-_]/)[0]; }

  var K = { mark: 'Spell Mark', fix: 'Spell Fix' };
  function on(k) { return WB.cfg.get(k, 'true') !== 'false'; }

  /* ---------------------------------------------------- diccionarios -- */

  var ready = {}, failed = {};   // idioma -> promesa / motivo

  /** Deja el diccionario listo (la primera vez de un idioma, lo descarga). */
  function ensure(lang) {
    if (failed[lang]) return Promise.reject(new Error(failed[lang]));
    if (!ready[lang]) {
      var slow = setTimeout(function () { WB.ui.status('preparando el diccionario: ' + nameOf(lang) + '…'); }, 900);
      ready[lang] = WB.invoke('spell_get', { lang: lang }).then(function () { clearTimeout(slow); }, function (e) {
        clearTimeout(slow);
        ready[lang] = null;
        failed[lang] = String((e && e.message) || e);
        throw e;
      });
    }
    return ready[lang];
  }

  /* ---------------------------------------------- palabras de la pagina -- */

  var SKIP = 'pre, code, .wb-code, .wb-embed, .wb-art, [data-wb-noedit], .lang-switcher';
  var NOT = /(?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+|[#@][\p{L}\d_]+|[\p{L}\d-]+\.(?:com|es|org|net|cat|eus|gal|eu|info|pt|fr|it|de)(?![\p{L}])/giu;
  var WORD = /[\p{L}\p{M}\u00ad]+(?:['’·-][\p{L}\p{M}\u00ad]+)*/gu;
  var blank = function (m) { return ' '.repeat(m.length); };

  function hosts(d) {
    return Array.prototype.filter.call(d.querySelectorAll('[contenteditable="true"]'), function (el) {
      return !el.querySelector('[contenteditable="true"]') && !el.closest(SKIP);
    });
  }
  function langOf(el) { var l = el.closest('[lang]'); return short(l ? l.lang : D.s.editLang); }

  /** Texto seguido de un parrafo y de que nodo sale cada trozo. */
  function textOf(host) {
    var w = host.ownerDocument.createTreeWalker(host, 5), n, t = '', segs = [];
    while ((n = w.nextNode())) {
      if (n.nodeType === 3) { segs.push([n, t.length]); t += n.nodeValue; }
      else if (n.tagName === 'BR') t += '\n';
    }
    return { t: t, segs: segs };
  }
  function rangeOf(segs, a, b) {
    var r = segs[0][0].ownerDocument.createRange(), i;
    for (i = segs.length - 1; i > 0 && segs[i][1] > a; i--);
    r.setStart(segs[i][0], Math.min(a - segs[i][1], segs[i][0].length));
    for (i = segs.length - 1; i > 0 && segs[i][1] >= b; i--);
    r.setEnd(segs[i][0], Math.min(b - segs[i][1], segs[i][0].length));
    return r;
  }

  /** Lo que hay que mirar en la pagina: palabras y descuidos de escritura. */
  function gather(d) {
    var words = [], slips = [];
    hosts(d).forEach(function (host) {
      var x = textOf(host), lang = langOf(host), m;
      if (!x.segs.length || !x.t.trim()) return;
      var t = x.t.replace(NOT, blank);
      function add(list, a, b, o) { list.push(Object.assign({ host: host, segs: x.segs, a: a, b: b, lang: lang, raw: x.t.slice(a, b) }, o)); }
      WORD.lastIndex = 0;
      while ((m = WORD.exec(t))) {
        var w = m[0].replace(/\u00ad/g, '').normalize('NFC'), a = m.index, b = a + m[0].length;
        // siglas, letras sueltas y claves con cifras no son faltas
        if (w.length < 2 || (w.length <= 5 && w === w.toUpperCase()) || /\d/.test(t.charAt(a - 1) + t.charAt(b))) continue;
        add(words, a, b, { word: w });
      }
      // la misma palabra dos veces
      var rep = /(?<![\p{L}\d])(\p{L}{2,})[ \u00a0]+\1(?![\p{L}\d])/giu;
      while ((m = rep.exec(t))) add(slips, m.index, m.index + m[0].length, { word: m[0], kind: 'palabra repetida', sug: [m[1]] });
      // interrogacion o exclamacion sin abrir
      if (lang === 'es') {
        var q = /(^|[.!?…:]\s+|\n)([^.!?¿¡…:\n]*)([!?])/g;
        while ((m = q.exec(t))) {
          var lead = m[1].length + (m[2].length - m[2].replace(/^[\s—–«“"(-]+/, '').length), from = m.index + lead;
          var fw = /^[\p{L}\d]+/u.exec(t.slice(from));
          var sign = m[3] === '?' ? '¿' : '¡';
          if (fw && !/[¿¡]/.test(m[1])) add(slips, from, from + fw[0].length, { word: fw[0], kind: 'falta abrir «' + sign + '»', sug: [sign + fw[0]] });
        }
      }
    });
    return { words: words, slips: slips };
  }

  /* --------------------------------------------------------- comprobar -- */

  var known = {};                       // idioma -> Map palabra -> bien o mal
  var ignored = new Set(), once = [];   // «ignorar siempre» / «omitir» esta vez
  var marks = [], turn = 0;

  function check(lang, list) {
    var k = known[lang] || (known[lang] = new Map());
    var ask = list.filter(function (w, i) { return !k.has(w) && list.indexOf(w) === i; });
    if (!ask.length) return Promise.resolve();
    return ensure(lang).then(function () { return WB.invoke('spell_check', { lang: lang, words: ask }); }).then(function (bad) {
      ask.forEach(function (w) { k.set(w, true); });
      bad.forEach(function (w) { k.set(w, false); });
    });
  }

  function isOnce(m) { return once.some(function (o) { return o.host === m.host && o.a === m.a && o.word === m.word; }); }

  /** Revisa la pagina abierta. all: cuenta tambien la palabra que se escribe. */
  function scan(all) {
    var d = E.idoc, mine = ++turn;
    if (!d || !d.defaultView) { marks = []; return Promise.resolve(marks); }
    var g = gather(d), by = {};
    g.words.forEach(function (w) { (by[w.lang] || (by[w.lang] = [])).push(w.word); });
    return Promise.all(Object.keys(by).map(function (l) {
      return check(l, Array.from(new Set(by[l]))).catch(function () { /* se avisa en el estado */ });
    })).then(function () {
      if (mine !== turn || d !== E.idoc) return marks;
      marks = g.words.filter(function (w) { return known[w.lang] && known[w.lang].get(w.word) === false && !ignored.has(w.word); })
        .concat(g.slips.filter(function (s) { return !ignored.has(s.word + s.kind); }))
        .filter(function (m) { return m.segs.every(function (s) { return s[0].isConnected; }) && !isOnce(m); });
      marks.forEach(function (m) { m.range = rangeOf(m.segs, m.a, m.b); });
      marks.sort(function (a, b) { return a.range.compareBoundaryPoints(0, b.range); });
      if (!all) marks = marks.filter(function (m) { return !typing(m); });
      paint();
      return marks;
    });
  }

  var typed = 0;
  /** La palabra a medio escribir no se marca hasta salir de ella. */
  function typing(m) {
    var s = E.idoc.getSelection();
    return Date.now() - typed < 1500 && s.isCollapsed && s.anchorNode && m.host.contains(s.anchorNode) && m.range.isPointInRange(s.anchorNode, s.anchorOffset);
  }

  function paint() {
    var w = E.idoc && E.idoc.defaultView;
    if (!w || !w.CSS || !w.CSS.highlights) return;
    var show = on(K.mark);
    [['wb-spell', false], ['wb-slip', true]].forEach(function (x) {
      var list = show ? marks.filter(function (m) { return !!m.kind === x[1]; }) : [];
      if (!list.length) { w.CSS.highlights.delete(x[0]); return; }
      var hl = new w.Highlight();
      list.forEach(function (m) { hl.add(m.range); });
      w.CSS.highlights.set(x[0], hl);
    });
    count();
  }

  var timer = 0;
  function soon(ms) {
    clearTimeout(timer);
    timer = setTimeout(function () { if (on(K.mark) || panelOpen()) scan(); }, ms || 450);
  }
  S.scan = scan;

  /* ------------------------------------------------------------ cambiar -- */

  function replace(m, text) {
    var r = m.range, a = r.startContainer;
    if (a === r.endContainer && a.nodeType === 3) a.replaceData(r.startOffset, r.endOffset - r.startOffset, text);
    else { r.deleteContents(); r.insertNode(r.startContainer.ownerDocument.createTextNode(text)); m.host.normalize(); }
  }

  var sugs = {};
  function suggest(m) {
    if (m.sug) return Promise.resolve(m.sug);
    var k = m.lang + ':' + m.word;
    if (sugs[k]) return Promise.resolve(sugs[k]);
    return WB.invoke('spell_suggest', { lang: m.lang, word: m.word }).then(function (l) { return (sugs[k] = l); });
  }

  /* ------------------------------------------------- corregir al escribir -- */

  var COMMON = { es: { qeu: 'que', uqe: 'que', dle: 'del', apra: 'para', pro: null } };
  var noAuto = new Set(), last = null;

  function autofix(ev) {
    typed = Date.now();
    if (!on(K.fix) || ev.inputType !== 'insertText' || !/^[\s.,;:!?)»”]$/.test(ev.data || '')) return;
    var d = E.idoc, s = d.getSelection(), n = s.anchorNode;
    if (!s.isCollapsed || !n || n.nodeType !== 3 || n.parentElement.closest(SKIP)) return;
    var end = s.anchorOffset - 1, before = n.nodeValue.slice(0, end), m = /[\p{L}\p{M}]+$/u.exec(before);
    if (!m || m[0].length < 3 || noAuto.has(m[0]) || ignored.has(m[0])) return;
    if (m.index && /[\d'’·@#._/-]/.test(before.charAt(m.index - 1))) return;   // parte de algo mayor
    if (!m.index && n.previousSibling) return;
    // un nombre propio en mitad de la frase se deja como esta
    if (/^\p{Lu}/u.test(m[0]) && m.index && !/[.!?…¿¡«“"—]\s*$/.test(before.slice(0, m.index))) return;
    var word = m[0], at = m.index, lang = langOf(n.parentElement);
    var quick = COMMON[lang] && COMMON[lang][word];
    (quick ? Promise.resolve(quick) : ensure(lang).then(function () { return WB.invoke('spell_fix', { lang: lang, word: word }); })).then(function (good) {
      if (!good || good === word || !n.isConnected || n.nodeValue.substr(at, word.length) !== word) return;
      WB.hist.push();            // Ctrl+Z vuelve a lo que se habia escrito
      n.replaceData(at, word.length, good);
      E.changed();
      WB.hist.push();
      last = { word: word, at: Date.now() };
      WB.ui.status('corregido: «' + word + '» → «' + good + '» · Ctrl+Z lo deja como estaba');
    }).catch(function () { /* sin diccionario no se corrige */ });
  }

  /* ----------------------------------------------------- boton derecho -- */

  var ctx = null;
  function onContext(ev) {
    var m = marks.filter(function (x) {
      return on(K.mark) && x.range && Array.prototype.some.call(x.range.getClientRects(), function (r) {
        return ev.clientX >= r.left - 1 && ev.clientX <= r.right + 1 && ev.clientY >= r.top - 2 && ev.clientY <= r.bottom + 4;
      });
    })[0];
    if (!m) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
    var f = document.getElementById('pageFrame').getBoundingClientRect(), x = ev.clientX + f.left, y = ev.clientY + f.top;
    var b = E.blockOf(m.host);
    if (b) E.select(b);
    suggest(m).catch(function () { return []; }).then(function (list) {
      ctx = { m: m, list: list };
      var items = [{ group: m.kind || 'Ortografía · ' + nameOf(m.lang) }].concat(
        list.length ? list.map(function (s, i) { return { icon: 'ic-check', label: s, action: 'spell-use:' + i }; }) : [{ label: 'Sin sugerencias', disabled: true }],
        [{ sep: true }], m.kind ? [] : [{ icon: 'ic-plus', label: 'Añadir «' + m.word + '» al diccionario', action: 'spell-add' }],
        [{ label: 'Ignorar', action: 'spell-ignore' }, { icon: 'ic-check', label: 'Revisar todo…', accel: 'F7', action: 'spell' },
          { icon: 'ic-globe', label: 'Idioma de este párrafo', sub: paraLangItems }, { sep: true },
          { icon: 'ic-settings', label: 'Opciones del bloque', sub: WB.blockMenu }]);
      WB.ui.popup(items, { getBoundingClientRect: function () { return { left: x, right: x, top: y, bottom: y, width: 0, height: 0 }; } });
    });
  }

  function ignore(m) { ignored.add(m.kind ? m.word + m.kind : m.word); }
  function learn(m) {
    return WB.invoke('spell_add', { word: m.word }).then(function () {
      known = {};
      WB.ui.status('«' + m.word + '» añadida a tu diccionario');
    });
  }

  WB.actions['spell-use'] = function (i) {
    if (!ctx || !ctx.m.range.startContainer.isConnected) return;
    replace(ctx.m, ctx.list[+i]);
    E.commit('corregido: ' + ctx.list[+i]);
  };
  WB.actions['spell-ignore'] = function () { if (ctx) { ignore(ctx.m); return scan(); } };
  WB.actions['spell-add'] = function () { if (ctx) return learn(ctx.m).then(function () { return scan(); }); };

  /* ------------------------------------------------ revisar todo (F7) -- */

  var panel = null, seen = {}, fixes = 0, cur = null, busy = false;
  function panelOpen() { return !!panel && !panel.hidden; }
  function close() {
    if (panel) panel.hidden = true;
    var w = E.idoc && E.idoc.defaultView;
    if (w && w.CSS.highlights) w.CSS.highlights.delete('wb-spell-now');
  }
  S.close = close;

  function btn(text, cls, fn, title) { return h('button', { type: 'button', class: 'btn' + (cls ? ' ' + cls : ''), text: text, title: title || '', onclick: fn }); }

  function draw(kids) {
    if (!panel) {
      panel = h('aside', { class: 'norms spell', role: 'dialog', 'aria-label': 'Revisión ortográfica' });
      document.body.appendChild(panel);
    }
    panel.hidden = false;
    panel.textContent = '';
    panel.appendChild(h('header', { class: 'norms-head' }, [
      h('div', null, [h('h3', { text: 'Ortografía' }), h('p', { text: 'Página ' + (pub.cur + 1) + ' de ' + pub.pages.length + ' · ' + fixes + (fixes === 1 ? ' corrección' : ' correcciones') })]),
      btn('✕', 'btn-ghost', close, 'Cerrar (Esc)')
    ]));
    panel.appendChild(h('div', { class: 'norms-body' }, kids));
  }

  /** La siguiente falta de esta pagina o de la que toque. */
  function next() {
    if (busy) return;
    busy = true;
    return scan(true).then(function (list) {
      busy = false;
      if (!E.idoc) { close(); return; }
      if (list.length) { cur = list[0]; return show(cur); }
      var bad = Object.keys(failed);
      seen[pub.cur] = 1;
      for (var i = 0; i < pub.pages.length; i++) {
        if (!seen[i]) return pub.go(i).then(function () { return new Promise(function (r) { setTimeout(r, 150); }); }).then(next);
      }
      draw([h('p', { class: 'spell-end', text: bad.length ? 'No se ha podido revisar todo' : 'Revisión terminada' }),
        h('p', { class: 'norms-note', text: bad.length ? 'Falta el diccionario de ' + bad.map(nameOf).join(', ') + ': ' + failed[bad[0]] : 'No quedan faltas en la publicación.' }),
        h('div', { class: 'spell-acts' }, [bad.length ? btn('Volver a intentarlo', 'btn-primary', start) : null, btn('Diccionarios…', '', WB.actions['spell-dicts']), btn('Cerrar', bad.length ? '' : 'btn-primary', close)])]);
    }).catch(function (e) { busy = false; WB.ui.fail(e); });
  }

  function done(text) {
    fixes++;
    replace(cur, text);
    E.commit('corregido: ' + text);
    return next();
  }

  function show(m) {
    var w = E.idoc.defaultView, hl = new w.Highlight(m.range);
    hl.priority = 5;
    w.CSS.highlights.set('wb-spell-now', hl);
    var box = m.range.getBoundingClientRect();
    if (box.top < 40 || box.bottom > w.innerHeight - 40) w.scrollBy(0, box.top - w.innerHeight / 3);
    var x = textOf(m.host), pre = x.t.slice(Math.max(0, m.a - 60), m.a), post = x.t.slice(m.b, m.b + 60);
    var input = h('input', { type: 'text', class: 'input', spellcheck: false, value: m.word, 'aria-label': 'Cambiar por' });
    var listBox = h('div', { class: 'spell-list' }, [h('span', { class: 'norms-note', text: 'Buscando sugerencias…' })]);
    function change() { var v = input.value; if (v && v !== m.word) done(v); }
    function changeAll() {
      var v = input.value;
      if (!v || v === m.word) return;
      var same = marks.filter(function (o) { return o.word === m.word && !o.kind; });
      // de atras adelante, para no mover lo que falta por cambiar
      same.reverse().forEach(function (o) { replace(o, v); fixes++; });
      E.commit('corregido: ' + v + ' (' + same.length + ')');
      next();
    }
    input.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); change(); } });
    draw([
      h('h4', { text: m.kind || 'No está en el diccionario · ' + nameOf(m.lang) }),
      h('p', { class: 'spell-ctx' }, [h('span', { text: (m.a > 60 ? '…' : '') + pre }), h('mark', { text: m.raw }), h('span', { text: post + (m.b + 60 < x.t.length ? '…' : '') })]),
      h('h4', { text: 'Cambiar por' }), input, listBox,
      h('div', { class: 'spell-acts' }, [
        btn('Cambiar', 'btn-primary', change), m.kind ? null : btn('Cambiar todas', '', changeAll, 'Todas las de esta página'),
        btn('Omitir', '', function () { once.push({ host: m.host, a: m.a, word: m.word }); next(); }, 'Solo esta vez'),
        btn('Ignorar siempre', '', function () { ignore(m); next(); }, 'Hasta cerrar weBlogger'),
        m.kind ? null : btn('Añadir al diccionario', '', function () { learn(m).then(next).catch(WB.ui.fail); })
      ]),
      m.kind ? null : h('p', { class: 'norms-note' }, [h('span', { text: '¿Está en otro idioma? ' }), h('select', { class: 'input spell-lang', 'aria-label': 'Idioma de este párrafo', onchange: function () { setLang([m.host], this.value); next(); } },
        LANGS.map(function (l) { return h('option', { value: l[0], text: l[1], selected: l[0] === m.lang }); }))])
    ]);
    panel.querySelector('.spell-lang') && (panel.querySelector('.spell-lang').value = m.lang);
    return suggest(m).catch(function () { return []; }).then(function (list) {
      if (cur !== m) return;
      listBox.textContent = '';
      if (!list.length) listBox.appendChild(h('span', { class: 'norms-note', text: 'Sin sugerencias: escríbela tú.' }));
      else input.value = list[0];
      list.forEach(function (s) { listBox.appendChild(btn(s, 'spell-sug', function () { done(s); })); });
      input.select();
    });
  }

  function start() {
    if (!E.idoc) { WB.ui.status('abre antes un documento'); return; }
    if (WB.norms) WB.norms.close();
    failed = {}; seen = {}; fixes = 0; once = [];
    draw([h('p', { class: 'norms-note', text: 'Revisando…' })]);
    return next();
  }
  WB.actions.spell = start;

  /* ------------------------------------------------------------- idioma -- */

  function picked() {
    if (WB.multi && WB.multi.on()) return WB.multi.hosts();
    var d = E.idoc, n = d && d.getSelection().anchorNode;
    n = n && (n.nodeType === 1 ? n : n.parentElement);
    var el = n && n.closest('[contenteditable="true"]');
    if (el) return [el];
    return E.sel ? hosts(d).filter(function (x) { return E.sel.contains(x); }) : [];
  }
  function setLang(list, lang) {
    list.forEach(function (el) { if (lang === short(D.s.editLang)) el.removeAttribute('lang'); else el.lang = lang; });
    failed[lang] = null; delete failed[lang];
    E.commit('idioma: ' + nameOf(lang));
  }
  function paraLangItems() { return LANGS.map(function (l) { return { label: l[1], action: 'text-lang:' + l[0], check: 'textlang:' + l[0] }; }); }
  function docLangItems() { return LANGS.map(function (l) { return { label: l[1], action: 'doc-lang:' + l[0], check: 'doclang:' + l[0] }; }); }

  WB.actions['text-lang'] = function (lang) {
    var l = picked();
    if (!l.length) { WB.ui.status('haz clic antes en un párrafo'); return; }
    setLang(l, lang);
  };
  /** Idioma de toda la publicacion: manda en la ortografia y en los guiones. */
  WB.actions['doc-lang'] = function (lang) {
    if (!E.idoc) return;
    var s = D.s;
    if (s.langs.length > 1) {
      // articulo en varios idiomas: se pasa a escribir en ese, si lo tiene
      if (s.langs.indexOf(lang) > -1) return WB.run('edit-lang:' + lang);
      WB.ui.status('este artículo está en varios idiomas: añade ' + nameOf(lang) + ' en Página › Idiomas');
      return;
    }
    pub.pages.forEach(function (p) { if (p.s.langs.length < 2) { p.s.lang = p.s.editLang = lang; p.s.langs = [lang]; } });
    s.lang = s.editLang = lang; s.langs = [lang];
    E.idoc.documentElement.lang = lang;
    delete failed[lang];
    A.syncLangs();
    E.commit('idioma de la publicación: ' + nameOf(lang));
  };

  /* ------------------------------------------------------------ guiones -- */

  var MARK = '/* wb-guiones */';
  var MODES = {
    todo: MARK + ' p:not(#_), li:not(#_), dd:not(#_) { hyphens: auto; hyphenate-limit-chars: 5 2 3; }',
    no: MARK + ' p:not(#_), li:not(#_), dd:not(#_), blockquote:not(#_), td:not(#_) { hyphens: manual; }'
  };
  function mode() {
    var css = D.s ? String(D.s.customCss || '') : '';
    return css.indexOf(MODES.todo) > -1 ? 'todo' : css.indexOf(MODES.no) > -1 ? 'no' : 'auto';
  }
  WB.actions.hyphen = function (m) {
    if (!E.idoc) return;
    pub.pages.map(function (p) { return p.s; }).concat([D.s]).forEach(function (s) {
      var css = String(s.customCss || '').split('\n').filter(function (l) { return l.indexOf(MARK) !== 0; }).join('\n').trim();
      s.customCss = MODES[m] ? (css ? css + '\n' : '') + MODES[m] : css;
    });
    E.applyVars();
    E.commit({ auto: 'palabras partidas con guion en columnas y cuadros', todo: 'palabras partidas con guion en todo el texto', no: 'palabras sin partir' }[m]);
    if (WB.edition && WB.edition.applyView) WB.edition.applyView();
  };
  WB.actions['hyphen-para'] = function (v) { F.block({ hyphens: v === 'si' ? 'auto' : v === 'no' ? 'manual' : '' }); };

  /* ------------------------------------------------------- diccionarios -- */

  WB.actions['spell-dicts'] = function () {
    return Promise.all([WB.invoke('spell_langs'), WB.invoke('spell_words')]).then(function (r) {
      var rows = r[0].map(function (l) {
        var st = h('span', { class: 'spell-st', text: l.ready ? 'instalado' : 'sin descargar' });
        var b = l.ready ? null : btn('Descargar', '', function () {
          b.disabled = true; st.textContent = 'descargando…';
          delete failed[l.id];
          ensure(l.id).then(function () { st.textContent = 'instalado'; b.remove(); soon(); }, function (e) { st.textContent = String((e && e.message) || e); b.disabled = false; });
        });
        return h('div', { class: 'spell-row' }, [h('b', { text: nameOf(l.id) }), st, b]);
      });
      var mine = h('div', { class: 'spell-list' }, r[1].length ? r[1].map(function (w) {
        var b = btn(w + '  ✕', 'spell-sug', function () { WB.invoke('spell_remove', { word: w }).then(function () { b.remove(); known = {}; soon(); }).catch(WB.ui.fail); }, 'Quitarla de tu diccionario');
        return b;
      }) : [h('span', { class: 'norms-note', text: 'Todavía no has añadido ninguna.' })]);
      return WB.dlg.show({
        kind: 'info', title: 'Diccionarios',
        message: 'Cada idioma se descarga una vez (de 0,2 a 1,7 MB). Después la revisión funciona sin conexión y tu texto no sale del ordenador.',
        body: h('div', { class: 'spell-dicts' }, rows.concat([h('h4', { text: 'Mis palabras' }), mine])),
        buttons: [{ id: 'ok', label: 'Cerrar', variant: 'primary', isDefault: true, isCancel: true }]
      });
    });
  };

  /* -------------------------------------------------------------- menu -- */

  function toggle(k, a, b) { return function () { WB.cfg.set(k, on(k) ? 'false' : 'true'); WB.ui.status(on(k) ? a : b); scan(); }; }
  WB.actions['spell-mark'] = toggle(K.mark, 'las faltas se subrayan', 'las faltas no se subrayan');
  WB.actions['spell-auto'] = toggle(K.fix, 'se corrige al escribir', 'no se corrige al escribir');
  var ck = WB.ui.checks;
  ck.spellmark = function () { return on(K.mark); };
  ck.spellauto = function () { return on(K.fix); };
  ck.doclang = function (v) { return !!D.s && short(D.s.editLang) === v; };
  ck.textlang = function (v) { var l = E.idoc ? picked() : []; return !!l.length && langOf(l[0]) === v; };
  ck.hyphen = function (v) { return mode() === v; };

  WB.reviewMenu = function () {
    return [
      { icon: 'ic-check', label: 'Ortografía…', accel: 'F7', action: 'spell', need: 'doc' },
      { label: 'Subrayar las faltas', action: 'spell-mark', check: 'spellmark:1' },
      { label: 'Corregir al escribir', action: 'spell-auto', check: 'spellauto:1' },
      { sep: true },
      { icon: 'ic-globe', label: 'Idioma de la publicación', need: 'doc', sub: docLangItems },
      { icon: 'ic-globe', label: 'Idioma del párrafo', need: 'doc', sub: paraLangItems },
      { icon: 'ic-settings', label: 'Diccionarios…', action: 'spell-dicts', need: 'desk' },
      { sep: true },
      { icon: 'ic-divider', label: 'Partir palabras con guion', need: 'doc', sub: function () { return [
        { label: 'En columnas y cuadros de texto', action: 'hyphen:auto', check: 'hyphen:auto', need: 'doc' },
        { label: 'En todo el texto', action: 'hyphen:todo', check: 'hyphen:todo', need: 'doc' },
        { label: 'Nunca', action: 'hyphen:no', check: 'hyphen:no', need: 'doc' },
        { sep: true },
        { label: 'Solo en este párrafo', need: 'text', sub: function () { return [{ label: 'Partir', action: 'hyphen-para:si' }, { label: 'No partir', action: 'hyphen-para:no' }, { label: 'Como el resto', action: 'hyphen-para:' }]; } }
      ]; } },
      { sep: true },
      { icon: 'ic-check', label: 'Normas de edición e imprenta…', action: 'norms' }
    ];
  };

  /* --------------------------------------------------- barra de estado -- */

  var stLang = document.getElementById('statusLang');
  var stSpell = h('button', { type: 'button', class: 'status-cell spell-cell only-editor', title: 'Revisar la ortografía (F7)', onclick: function () { start(); } });
  stLang.parentNode.insertBefore(stSpell, stLang);
  stLang.style.cursor = 'pointer';
  stLang.title = 'Idioma de la publicación';
  stLang.addEventListener('click', function () { if (E.idoc) WB.ui.popup(docLangItems(), stLang); });
  function count() {
    var l = short(D.s && D.s.editLang), bad = failed[l];
    stSpell.hidden = !on(K.mark) || !WB.isDesktop && !!bad;
    stSpell.textContent = bad ? 'sin diccionario' : marks.length ? marks.length + (marks.length === 1 ? ' falta' : ' faltas') : 'ortografía ✓';
    stSpell.title = bad ? bad : 'Revisar la ortografía (F7)';
    stSpell.classList.toggle('is-bad', !bad && marks.length > 0);
  }

  /* --------------------------------------------------------- enganches -- */

  function bindDoc() {
    var d = E.idoc;
    if (!d || d.__wbSpell) return;
    d.__wbSpell = true;
    d.addEventListener('input', autofix);
    d.addEventListener('contextmenu', onContext, true);
    d.addEventListener('selectionchange', function () { if (typed) soon(); });
    marks = [];
    soon(300);
  }
  var baseMount = E.mount;
  E.mount = function () { return baseMount.apply(this, arguments).then(function (r) { bindDoc(); return r; }); };
  var baseUnmount = E.unmount;
  E.unmount = function () { close(); marks = []; return baseUnmount.apply(this, arguments); };
  var baseChanged = E.changed;
  E.changed = function () { var r = baseChanged.apply(this, arguments); soon(); return r; };
  var baseCommit = E.commit;
  E.commit = function () { var r = baseCommit.apply(this, arguments); soon(); return r; };
  var baseGo = WB.hist.go;
  WB.hist.go = function (step) {
    // deshacer una correccion automatica: esa palabra ya no se toca mas
    if (step < 0 && last && Date.now() - last.at < 15000) noAuto.add(last.word);
    last = null;
    var r = baseGo.apply(this, arguments);
    soon();
    return r;
  };
  var baseShortcut = WB.shortcut;
  WB.shortcut = function (ev) {
    if (ev.key === 'F7' && !ev.ctrlKey && !ev.altKey) { ev.preventDefault(); start(); return true; }
    return baseShortcut.apply(this, arguments);
  };
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && panelOpen() && document.getElementById('dialogLayer').hidden) close();
  });
})();
