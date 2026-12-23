/* ==========================================================================
   weBlogger - la hoja de papel: color y tipo (rayada, cuadriculada...) y el
   panel de paginas de la izquierda, como en Word y Publisher.
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )

   - Color y tipo de hoja: lisa, rayada, cuaderno con margen, cuadriculada,
     cuadricula de 5 mm, milimetrada, punteada, pentagramas e isometrica, con
     el paso y el color de la tinta. Se guarda en las opciones de la
     publicacion (docOpts.sheet) y su CSS va en el CSS propio de todas las
     paginas, asi que sale igual en el PDF, al imprimir y al exportar.
   - Panel de paginas: una miniatura numerada por hoja, con buscador (marca
     en amarillo lo encontrado en la pagina que se ve). Un clic lleva a la
     hoja; arrastrar una miniatura arriba o abajo cambia el orden de las
     paginas (en un documento, el de las secciones); el boton derecho la
     duplica, la mueve o la quita.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, D = WB.doc, P = WB.panels, h = P.h, U = P.ui, pub = WB.pub, Ed = WB.edition, MM = Ed.MM;
  var canvas = document.getElementById('canvas');
  var stage = document.getElementById('stage');

  function isSheet() { return !!(E.idoc && Ed.isSheet && Ed.isSheet()); }
  function zoomOf(d) { return (d && parseFloat(d.documentElement.style.zoom)) || 1; }

  /* =================================================== tipo de hoja ==== */

  var MA = '/* wb-hoja ', MB = '/* fin wb-hoja */';
  var KINDS = [
    ['none', 'Lisa'], ['lines', 'Rayada'], ['notebook', 'Rayada con margen (cuaderno)'], ['grid', 'Cuadriculada'],
    ['grid5', 'Cuadrícula de 5 mm'], ['mm', 'Milimetrada'], ['dots', 'Punteada'], ['music', 'Pentagramas'], ['iso', 'Isométrica']
  ];
  var STEP = { lines: 8, notebook: 8, grid: 5, grid5: 5, mm: 10, dots: 5, music: 16, iso: 6 };
  var INK = { lines: '#9cc3e6', notebook: '#9cc3e6', grid: '#b9c6d3', grid5: '#b9c6d3', mm: '#e8a37c', dots: '#9aa5b1', music: '#8a8f98', iso: '#b9c6d3' };

  function sheetOpts() { return Object.assign({ color: '', kind: 'none', step: 0, ink: '' }, (pub.docOpts && pub.docOpts.sheet) || {}); }

  function svgUrl(w, hh, inner) {
    var s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + 'mm" height="' + hh + 'mm" viewBox="0 0 ' + w + ' ' + hh + '">' + inner + '</svg>';
    return 'url("data:image/svg+xml,' + encodeURIComponent(s).replace(/'/g, '%27').replace(/"/g, '%22') + '")';
  }
  function ln(x1, y1, x2, y2, c, w) { return '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 + '" stroke="' + c + '" stroke-width="' + w + '"/>'; }

  /** El CSS de la hoja: color y dibujo. m: margen del papel en mm. */
  function sheetCss(o, m) {
    var k = o.kind || 'none', S = +o.step || STEP[k] || 8, c = o.ink || INK[k] || '#9cc3e6';
    var img = [], size = [], pos = [], rep = [];
    var r2 = function (v) { return Math.round(v * 1000) / 1000; };
    if (k === 'lines' || k === 'notebook') {
      img.push(svgUrl(10, S, ln(0, S - 0.12, 10, S - 0.12, c, 0.22))); size.push('10mm ' + S + 'mm'); pos.push('0 ' + m + 'mm'); rep.push('repeat');
      if (k === 'notebook') {
        var x = Math.max(6, m - 4);
        img.push('linear-gradient(to right, transparent ' + x + 'mm, #e59a9a ' + x + 'mm, #e59a9a ' + (x + 0.3) + 'mm, transparent ' + (x + 0.3) + 'mm)');
        size.push('100% 100%'); pos.push('0 0'); rep.push('no-repeat');
      }
    } else if (k === 'grid' || k === 'grid5') {
      img.push(svgUrl(S, S, ln(0, S - 0.1, S, S - 0.1, c, 0.18) + ln(S - 0.1, 0, S - 0.1, S, c, 0.18))); size.push(S + 'mm ' + S + 'mm'); pos.push(m + 'mm ' + m + 'mm'); rep.push('repeat');
    } else if (k === 'mm') {
      var g = '';
      for (var i = 1; i < 10; i++) g += ln(i, 0, i, 10, c, i === 5 ? 0.12 : 0.06) + ln(0, i, 10, i, c, i === 5 ? 0.12 : 0.06);
      g += ln(0, 0.1, 10, 0.1, c, 0.25) + ln(0.1, 0, 0.1, 10, c, 0.25);
      img.push(svgUrl(10, 10, g)); size.push('10mm 10mm'); pos.push(m + 'mm ' + m + 'mm'); rep.push('repeat');
    } else if (k === 'dots') {
      img.push(svgUrl(S, S, '<circle cx="' + S / 2 + '" cy="' + S / 2 + '" r="0.32" fill="' + c + '"/>')); size.push(S + 'mm ' + S + 'mm'); pos.push(r2(m - S / 2) + 'mm ' + r2(m - S / 2) + 'mm'); rep.push('repeat');
    } else if (k === 'music') {
      var st = '';
      for (var j = 0; j < 5; j++) st += ln(0, 4 + j * 1.8, 10, 4 + j * 1.8, c, 0.18);
      img.push(svgUrl(10, S, st)); size.push('10mm ' + S + 'mm'); pos.push('0 ' + m + 'mm'); rep.push('repeat');
    } else if (k === 'iso') {
      var w = r2(S * Math.sqrt(3));
      img.push(svgUrl(w, S, ln(0, 0, w, S, c, 0.16) + ln(0, S, w, 0, c, 0.16) + ln(0.08, 0, 0.08, S, c, 0.16) + ln(w / 2, 0, w / 2, S, c, 0.16)));
      size.push(w + 'mm ' + S + 'mm'); pos.push(m + 'mm ' + m + 'mm'); rep.push('repeat');
    }
    var rules = [];
    if (o.color) rules.push('background-color: ' + o.color + ' !important');
    if (img.length) {
      rules.push('background-image: ' + img.join(', ') + ' !important');
      rules.push('background-size: ' + size.join(', ') + ' !important');
      rules.push('background-position: ' + pos.join(', ') + ' !important');
      rules.push('background-repeat: ' + rep.join(', ') + ' !important');
    }
    if (!rules.length) return '';
    rules.push('-webkit-print-color-adjust: exact', 'print-color-adjust: exact');
    // el cuerpo es la hoja en el editor; al exportar, cada pagina va en un .wb-pg
    return 'html body, html body .wb-pg {\n  ' + rules.join(';\n  ') + ';\n}\n';
  }

  function strip(css) {
    css = css || '';
    var a = css.indexOf(MA), b = css.indexOf(MB);
    if (a < 0 || b < a) return css;
    return (css.slice(0, a) + css.slice(b + MB.length)).replace(/\n{3,}/g, '\n\n');
  }

  /** Escribe el CSS de la hoja en todas las paginas. */
  function applySheet() {
    var o = sheetOpts(), css = isSheet() || pub.medium === 'periodico' ? sheetCss(o, Ed.paper().m) : '';
    var block = css ? MA + JSON.stringify(o) + ' */\n' + css + MB + '\n' : '';
    var done = [];
    var put = function (s) { if (done.indexOf(s) > -1) return; done.push(s); s.customCss = strip(s.customCss).trim() + (block ? '\n\n' + block : ''); };
    pub.pages.forEach(function (p) { put(p.s); });
    if (D.s) put(D.s);
    E.applyVars();
  }
  WB.sheetStyle = { css: sheetCss, apply: applySheet, KINDS: KINDS };

  function sheetDialog() {
    if (!isSheet()) { WB.ui.status('el color y el tipo de hoja son para documentos y publicaciones'); return Promise.resolve(); }
    var o = sheetOpts(), was = JSON.stringify(o);
    var preview = h('div', { class: 'sh-preview' });
    var paint = function () {
      var css = sheetCss(o, 6).replace('html body, html body .wb-pg', '.sh-preview');
      var st = document.getElementById('shPrevCss') || document.head.appendChild(h('style', { id: 'shPrevCss' }));
      st.textContent = css + (o.color ? '' : '.sh-preview { background-color: #fff; }');
    };
    var cards = h('div', { class: 'sh-kinds' });
    var drawCards = function () {
      cards.textContent = '';
      KINDS.forEach(function (kd) {
        var sw = h('span', { class: 'sh-swatch' });
        var css = sheetCss({ kind: kd[0], color: o.color, ink: o.ink, step: 0 }, 2);
        sw.setAttribute('style', css.replace(/^[^{]+\{/, '').replace(/\}\s*$/, '').replace(/!important/g, ''));
        if (!o.color) sw.style.backgroundColor = '#fff';
        var b = h('button', { type: 'button', class: 'sh-kind' + (o.kind === kd[0] ? ' is-on' : ''), title: kd[1] }, [sw, h('span', { text: kd[1] })]);
        b.addEventListener('click', function () { o.kind = kd[0]; o.step = 0; o.ink = ''; stepIn.value = STEP[o.kind] || 8; inkIn.value = INK[o.kind] || '#9cc3e6'; drawCards(); paint(); });
        cards.appendChild(b);
      });
    };
    var colorIn = h('input', { type: 'color', class: 'input', value: o.color || '#ffffff' });
    var COLORS = ['#ffffff', '#fffdf5', '#fdf6e3', '#fff8dc', '#f5f5f0', '#eef6ff', '#f0fff4', '#fff0f5', '#f3f0ff', '#fef3c7', '#e8f5e9', '#e3f2fd', '#ececec', '#2b2b2b'];
    var swatches = h('div', { class: 'sh-colors' }, COLORS.map(function (c) {
      var b = h('button', { type: 'button', class: 'sh-color', title: c });
      b.style.background = c;
      b.addEventListener('click', function () { o.color = c === '#ffffff' ? '' : c; colorIn.value = c; drawCards(); paint(); });
      return b;
    }));
    colorIn.addEventListener('input', function () { o.color = colorIn.value === '#ffffff' ? '' : colorIn.value; drawCards(); paint(); });
    var stepIn = h('input', { type: 'number', class: 'input', min: 2, max: 40, step: 0.5, value: o.step || STEP[o.kind] || 8 });
    stepIn.addEventListener('input', function () { o.step = +stepIn.value || 0; paint(); });
    var inkIn = h('input', { type: 'color', class: 'input', value: o.ink || INK[o.kind] || '#9cc3e6' });
    inkIn.addEventListener('input', function () { o.ink = inkIn.value; drawCards(); paint(); });
    var fld = function (label, control) { return h('label', { class: 'field' }, [h('span', { text: label }), control]); };
    drawCards(); paint();
    var body = h('div', { class: 'sh-dlg' }, [
      h('div', { class: 'sh-side' }, [
        h('p', { class: 'press-help', text: 'Color del papel' }), swatches, fld('Otro color', colorIn),
        h('p', { class: 'press-help', text: 'Tipo de hoja' }), cards,
        h('div', { class: 'press-cols' }, [fld('Separación (mm)', stepIn), fld('Color de las líneas', inkIn)])
      ]),
      preview
    ]);
    return WB.dlg.show({
      kind: 'info', title: 'Color y tipo de hoja', wide: 760, body: body,
      buttons: [{ id: 'no', label: 'Cancelar', isCancel: true }, { id: 'ok', label: 'Aplicar', variant: 'primary', isDefault: true }]
    }).then(function (id) {
      if (id !== 'ok' || JSON.stringify(o) === was) return;
      pub.docOpts = Object.assign({}, pub.docOpts, { sheet: o });
      applySheet();
      E.commit('hoja: ' + KINDS.filter(function (kd) { return kd[0] === o.kind; })[0][1].toLowerCase() + (o.color ? ', de color ' + o.color : ''));
      thumbsStale(true);
    });
  }
  WB.actions['sheet-style'] = sheetDialog;

  // al cambiar el papel o el margen, el dibujo se recoloca
  var basePaper = WB.actions.paper;
  WB.actions.paper = function () { var r = basePaper.apply(this, arguments); if (sheetOpts().kind !== 'none' || sheetOpts().color) applySheet(); return r; };
  var baseSetup = WB.actions['page-setup'];
  WB.actions['page-setup'] = function () {
    return Promise.resolve(baseSetup.apply(this, arguments)).then(function () { if (sheetOpts().kind !== 'none' || sheetOpts().color) applySheet(); thumbsStale(true); });
  };

  /* ================================================ panel de paginas ==== */

  var count = h('span', { class: 'pn-count' });
  var search = h('input', { type: 'search', class: 'input pn-search', placeholder: 'Buscar en las páginas…', spellcheck: false, autocomplete: 'off' });
  var list = h('div', { class: 'pn-list' });
  var nav = h('aside', { id: 'pageNav', class: 'page-nav', hidden: true, 'aria-label': 'Páginas' }, [
    h('div', { class: 'pn-head' }, [
      h('b', { text: 'Páginas' }), count, h('span', { class: 'tool-spacer' }),
      h('button', { type: 'button', class: 'icon-btn mini', title: 'Color y tipo de hoja', 'data-action': 'sheet-style' }, [WB.ui.svgUse('ic-palette')]),
      h('button', { type: 'button', class: 'icon-btn mini', title: 'Añadir una hoja detrás de la que se ve', 'data-action': 'page-new' }, [WB.ui.svgUse('ic-plus')]),
      h('button', { type: 'button', class: 'icon-btn mini', title: 'Plegar el panel de páginas', 'data-action': 'page-nav-min' }, [WB.ui.svgUse('ic-dock-left')])
    ]),
    h('div', { class: 'pn-find' }, [search]),
    list
  ]);
  // plegado: una tira fina con el numero de la hoja; un clic lo despliega
  var railNum = h('b', { class: 'pn-rail-num' });
  var rail = h('button', { type: 'button', class: 'pn-rail', title: 'Desplegar el panel de páginas', 'data-action': 'page-nav-min' }, [
    WB.ui.svgUse('ic-dock-right'), h('span', { class: 'pn-rail-text', text: 'Páginas' }), railNum
  ]);
  nav.appendChild(rail);
  // el borde de la derecha se arrastra para cambiar el ancho
  var grip = h('div', { class: 'pn-grip', title: 'Arrastra para cambiar el ancho · doble clic: plegar' });
  nav.appendChild(grip);
  // el panel va a la izquierda de la hoja: el escenario y el panel, en fila
  var row = h('div', { class: 'canvas-row' });
  canvas.insertBefore(row, stage);
  row.appendChild(nav);
  row.appendChild(stage);

  function navOn() { return WB.cfg.get('PageNav', '1') !== '0'; }
  function navMin() { return WB.cfg.get('PageNav Min', '0') === '1'; }
  function navW() { return Math.max(130, Math.min(380, parseInt(WB.cfg.get('PageNav W', '178'), 10) || 178)); }
  function applyWidth() {
    nav.classList.toggle('is-min', navMin());
    nav.style.width = navMin() ? '' : navW() + 'px';
  }
  WB.actions['page-nav-min'] = function () {
    if (!navOn()) WB.cfg.set('PageNav', '1');
    WB.cfg.set('PageNav Min', navMin() ? '0' : '1');
    lastKey = '';
    render();
    setTimeout(function () { E.refresh(); if (WB.rulers) WB.rulers.draw(true); }, 60);
  };
  grip.addEventListener('dblclick', function () { WB.run('page-nav-min'); });
  grip.addEventListener('pointerdown', function (ev) {
    if (ev.button !== 0 || navMin()) return;
    ev.preventDefault();
    var sx = ev.clientX, w0 = nav.offsetWidth;
    try { grip.setPointerCapture(ev.pointerId); } catch (e) {}
    document.body.classList.add('is-framing');
    function mv(e) { nav.style.width = Math.max(130, Math.min(380, w0 + e.clientX - sx)) + 'px'; E.refresh(); }
    function up() {
      grip.removeEventListener('pointermove', mv);
      grip.removeEventListener('pointerup', up);
      document.body.classList.remove('is-framing');
      WB.cfg.set('PageNav W', String(parseInt(nav.style.width, 10) || 178));
      lastKey = '';
      render();
      if (WB.rulers) WB.rulers.draw(true);
    }
    grip.addEventListener('pointermove', mv);
    grip.addEventListener('pointerup', up);
  });
  WB.actions['page-nav'] = function () { WB.cfg.set('PageNav', navOn() ? '0' : '1'); render(); setTimeout(E.refresh, 50); };
  WB.ui.checks.pagenav = function () { return navOn(); };

  /** Donde empieza cada hoja del documento que se ve (px del documento, con zoom). */
  function sheetStarts() {
    var d = E.idoc, p = Ed.paper(), z = zoomOf(d), pad = p.m * MM * z;
    if (!d.defaultView) return { starts: [pad], pad: pad, z: z, end: pad };
    var starts = [pad];
    (Ed.cuts() || []).forEach(function (c) {
      var y = c.nominal;
      (c.segs || []).forEach(function (s) { if (s.y < y) y = s.y; });
      starts.push(y);
    });
    return { starts: starts, pad: pad, z: z, end: d.documentElement.scrollHeight - pad };
  }

  var items = [], io = null, stale = {}, lastKey = '';

  /** Lo que se ve en el panel: una entrada por hoja. */
  function build() {
    var out = [];
    if (Ed.isPub()) {
      pub.pages.forEach(function (pg, i) { out.push({ j: i, k: 0, label: pub.nameOf(i), page: true }); });
    } else {
      pub.pages.forEach(function (pg, j) {
        var n = j === pub.cur ? sheetStarts().starts.length : (pg._sheets || 1);
        if (j === pub.cur) pg._sheets = n;
        for (var k = 0; k < n; k++) out.push({ j: j, k: k, label: pub.pages.length > 1 ? pub.nameOf(j) + (n > 1 ? ' · hoja ' + (k + 1) : '') : 'Hoja ' + (k + 1), page: k === 0 });
      });
    }
    out.forEach(function (it, i) { it.num = i + 1; });
    return out;
  }

  /** HTML de una miniatura: la pagina con la cabecera del editor, sin lo que es solo del editor. */
  function docHtml(body) {
    var d = E.idoc, hd = d.head.cloneNode(true);
    hd.querySelectorAll('script').forEach(function (s) { s.remove(); });
    var ed = hd.querySelector('#wb-ed');
    if (ed) ed.textContent = '[contenteditable]:empty::before{content:none!important}';
    var attrs = Array.prototype.map.call(d.documentElement.attributes, function (a) {
      return a.name === 'style' ? '' : ' ' + a.name + '="' + WB.esc(a.value) + '"';
    }).join('');
    return '<!DOCTYPE html><html' + attrs + '><head><base href="' + WB.esc(d.baseURI) + '">' + hd.innerHTML +
      '<style>html{overflow:hidden!important;background:transparent!important}*{animation:none!important;transition:none!important;caret-color:transparent}.pb-frame{outline:none!important}.pb-sheet{outline:none!important}</style>' +
      '</head><body>' + body + '</body></html>';
  }

  function thumbOf(it) {
    var p = Ed.paper(), TW = Math.max(80, navW() - 46), s = TW / (p.mm[0] * MM), TH = Math.round(p.mm[1] * MM * s);
    var page = h('div', { class: 'pn-page' });
    page.style.width = TW + 'px';
    page.style.height = TH + 'px';
    var o = sheetOpts();
    if (o.color) page.style.backgroundColor = o.color;
    var card = h('div', { class: 'pn-card', 'data-num': it.num, title: it.label + ' · clic: ver · arrastra arriba o abajo para cambiar el orden · botón derecho: más opciones' }, [
      page, h('div', { class: 'pn-label' }, [h('b', { text: String(it.num) }), h('span', { text: it.label })])
    ]);
    card._it = it;
    page._fill = function () {
      page.textContent = '';
      var body = it.j === pub.cur ? E.idoc.body.innerHTML : pub.pages[it.j].body;
      var fr = h('iframe', { class: 'pn-frame', tabindex: '-1', 'aria-hidden': 'true' });
      fr.setAttribute('sandbox', 'allow-same-origin');
      fr.style.width = Math.round(p.mm[0] * MM) + 'px';
      fr.style.transform = 'scale(' + s + ')';
      if (Ed.isPub() || it.j !== pub.cur) {
        fr.style.height = Math.round(p.mm[1] * MM) + 'px';
        page.appendChild(fr);
      } else {
        // un trozo del documento: la hoja k, entre sus margenes
        var g = sheetStarts(), a = g.starts[it.k] / g.z, b = (g.starts[it.k + 1] !== undefined ? g.starts[it.k + 1] : g.end + g.pad) / g.z;
        var ch = Math.min((p.mm[1] - 2 * p.m) * MM, Math.max(0, b - a));
        var clip = h('div', { class: 'pn-clip' });
        clip.style.top = Math.round(p.m * MM * s) + 'px';
        clip.style.height = Math.round(ch * s) + 'px';
        fr.style.height = Math.round(a + ch + 4) + 'px';
        fr.style.top = Math.round(-a * s) + 'px';
        clip.appendChild(fr);
        page.appendChild(clip);
      }
      fr.srcdoc = docHtml(body);
    };
    return card;
  }

  function fill(card) { if (card && card.firstChild && card.firstChild._fill) { card.firstChild._fill(); card._done = true; } }

  function observe() {
    if (io) io.disconnect();
    io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting && !e.target._done) fill(e.target); });
    }, { root: list, rootMargin: '300px 0px' });
    list.querySelectorAll('.pn-card').forEach(function (c) { io.observe(c); });
  }

  function render() {
    var show = isSheet() && navOn() && document.getElementById('app').dataset.view !== 'library';
    nav.hidden = !show;
    if (!show) return;
    applyWidth();
    if (navMin()) {
      railNum.textContent = String(pub.cur + 1);
      return;
    }
    items = build();
    var p = Ed.paper();
    var key = items.map(function (it) { return it.j + ':' + it.k + ':' + it.label; }).join('|') + '#' + p.mm.join('x') + p.m + JSON.stringify(sheetOpts());
    if (key !== lastKey) {
      lastKey = key;
      list.textContent = '';
      items.forEach(function (it) { list.appendChild(thumbOf(it)); });
      observe();
      findText = null;
    }
    count.textContent = items.length + (items.length === 1 ? ' hoja' : ' hojas');
    mark();
    applyFind();
  }
  WB.pageNav = { render: function () { lastKey = ''; render(); } };

  /** Las miniaturas de la pagina que se ve se rehacen al escribir (con calma). */
  var staleT = 0;
  function thumbsStale(all) {
    clearTimeout(staleT);
    staleT = setTimeout(function () {
      if (nav.hidden) return;
      if (all) { lastKey = ''; render(); return; }
      list.querySelectorAll('.pn-card').forEach(function (c) {
        if (c._it.j !== pub.cur) return;
        c._done = false;
        var r = c.getBoundingClientRect(), lr = list.getBoundingClientRect();
        if (r.bottom > lr.top - 300 && r.top < lr.bottom + 300) fill(c);
      });
      findText = null;
      applyFind();
    }, all ? 50 : 1200);
  }

  /** La hoja que se ve, resaltada en el panel. */
  function mark() {
    if (nav.hidden) return;
    var k = 0;
    if (!Ed.isPub() && E.idoc && E.idoc.defaultView) {
      var g = sheetStarts(), y = E.idoc.defaultView.scrollY + stage.clientHeight / 3;
      g.starts.forEach(function (s, i) { if (s - g.pad <= y) k = i; });
    }
    railNum.textContent = String(Ed.isPub() ? pub.cur + 1 : k + 1);
    var active = null;
    list.querySelectorAll('.pn-card').forEach(function (c) {
      var on = c._it.j === pub.cur && (Ed.isPub() || c._it.k === k);
      c.classList.toggle('is-active', on);
      if (on) active = c;
    });
    if (active && !dragging) {
      var r = active.getBoundingClientRect(), lr = list.getBoundingClientRect();
      if (r.top < lr.top || r.bottom > lr.bottom) active.scrollIntoView({ block: 'nearest' });
    }
  }

  /** Ir a una hoja. */
  function go(it) {
    var then = function () {
      // si mientras tanto se ha pedido otra pagina, manda esa
      if (Ed.isPub() || !E.idoc || !E.idoc.defaultView || pub.cur !== it.j) return;
      var g = sheetStarts(), y = it.k ? g.starts[it.k] - g.pad : 0;
      E.idoc.defaultView.scrollTo(0, Math.max(0, y));
      E.refresh();
      mark();
    };
    if (it.j !== pub.cur) return pub.go(it.j).then(function () { setTimeout(then, 60); });
    then();
    return Promise.resolve();
  }

  /* ---- buscar ---- */

  var findText = null;
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
  function textsOf() {
    var out = items.map(function () { return ''; });
    items.forEach(function (it, i) {
      if (it.j !== pub.cur) {
        if (it.k === 0) { var t = document.createElement('template'); t.innerHTML = pub.pages[it.j].body; out[i] = t.content.textContent; }
      }
    });
    if (E.idoc) {
      var cur = items.map(function (it, i) { return it.j === pub.cur ? i : -1; }).filter(function (i) { return i > -1; });
      if (Ed.isPub()) { if (cur.length) out[cur[0]] = E.idoc.body.textContent; }
      else {
        var g = sheetStarts(), sy = E.idoc.defaultView.scrollY;
        E.idoc.body.querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, td, th, figcaption, cite, blockquote > p').forEach(function (el) {
          var y = el.getBoundingClientRect().top + sy, k = 0;
          g.starts.forEach(function (s, i) { if (s <= y + 2) k = i; });
          var idx = cur[Math.min(k, cur.length - 1)];
          if (idx !== undefined) out[idx] += ' ' + el.textContent;
        });
      }
    }
    return out.map(norm);
  }

  function highlight(q) {
    var d = E.idoc, w = d && d.defaultView;
    if (!w || !w.CSS || !w.CSS.highlights || !w.Highlight) return 0;
    w.CSS.highlights.delete('wb-find');
    if (!q) return 0;
    var ranges = [], walker = d.createTreeWalker(d.body, NodeFilter.SHOW_TEXT), n;
    while ((n = walker.nextNode())) {
      var t = norm(n.nodeValue), from = 0, at;
      if (t.length !== n.nodeValue.length) continue;
      while ((at = t.indexOf(q, from)) > -1) {
        var r = d.createRange();
        r.setStart(n, at); r.setEnd(n, at + q.length);
        ranges.push(r);
        from = at + q.length;
      }
    }
    if (ranges.length) {
      var hl = new w.Highlight();
      ranges.forEach(function (r) { hl.add(r); });
      w.CSS.highlights.set('wb-find', hl);
    }
    return ranges.length;
  }

  function applyFind() {
    var q = norm(search.value.trim());
    var hits = 0;
    if (!q) {
      list.querySelectorAll('.pn-card').forEach(function (c) { c.classList.remove('is-dim', 'is-hit'); });
      count.textContent = items.length + (items.length === 1 ? ' hoja' : ' hojas');
      highlight('');
      return;
    }
    if (!findText) findText = textsOf();
    list.querySelectorAll('.pn-card').forEach(function (c, i) {
      var hit = (findText[i] || '').indexOf(q) > -1;
      if (hit) hits++;
      c.classList.toggle('is-hit', hit);
      c.classList.toggle('is-dim', !hit);
    });
    var marks = highlight(q);
    count.textContent = hits + (hits === 1 ? ' hoja' : ' hojas') + (marks ? ' · ' + marks + ' en esta' : '');
  }
  search.addEventListener('input', function () { findText = null; applyFind(); });
  search.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape') { search.value = ''; applyFind(); return; }
    if (ev.key !== 'Enter') return;
    ev.preventDefault();
    // a la siguiente hoja con lo buscado
    var cards = Array.prototype.slice.call(list.querySelectorAll('.pn-card.is-hit'));
    if (!cards.length) { WB.ui.status('no está en ninguna hoja'); return; }
    var act = list.querySelector('.pn-card.is-active');
    var all = Array.prototype.slice.call(list.querySelectorAll('.pn-card'));
    var from = act ? all.indexOf(act) : -1;
    var next = cards.filter(function (c) { return all.indexOf(c) > from; })[0] || cards[0];
    go(next._it).then(function () { findText = null; applyFind(); });
  });

  /* ---- clic, arrastrar y menu ---- */

  var dragging = false;
  list.addEventListener('pointerdown', function (ev) {
    var card = ev.target.closest && ev.target.closest('.pn-card');
    if (!card || ev.button !== 0) return;
    var sx = ev.clientX, sy = ev.clientY, moved = false, line = null, target = null;
    var canMove = pub.pages.length > 1;
    function mv(e) {
      if (!moved && Math.abs(e.clientY - sy) + Math.abs(e.clientX - sx) < 6) return;
      if (!canMove) return;
      if (!moved) {
        moved = dragging = true;
        card.classList.add('is-dragging');
        line = list.appendChild(h('div', { class: 'pn-drop' }));
        try { card.setPointerCapture(e.pointerId); } catch (x) {}
      }
      // la pagina (o seccion) de delante de la que se suelta
      var cards = Array.prototype.slice.call(list.querySelectorAll('.pn-card')).filter(function (c) { return c._it.page; });
      var lr = list.getBoundingClientRect(), y = e.clientY;
      target = null;
      cards.forEach(function (c) { var r = c.getBoundingClientRect(); if (y > r.top + r.height / 2) target = c; });
      var ref = target ? lastOf(target._it.j) : null;
      var ry = ref ? ref.getBoundingClientRect().bottom + 3 : (cards[0] ? cards[0].getBoundingClientRect().top - 3 : lr.top);
      line.style.top = Math.round(ry - lr.top + list.scrollTop) + 'px';
      if (y < lr.top + 30) list.scrollTop -= 12;
      else if (y > lr.bottom - 30) list.scrollTop += 12;
    }
    function lastOf(j) {
      var cs = Array.prototype.slice.call(list.querySelectorAll('.pn-card')).filter(function (c) { return c._it.j === j; });
      return cs[cs.length - 1];
    }
    function up() {
      document.removeEventListener('pointermove', mv, true);
      document.removeEventListener('pointerup', up, true);
      card.classList.remove('is-dragging');
      if (line) line.remove();
      dragging = false;
      if (!moved) { go(card._it); return; }
      var from = card._it.j, to = target ? target._it.j + (target._it.j < from ? 1 : 0) : 0;
      if (to !== from) {
        pub.moveTo(from, to);
        lastKey = '';
        render();
        WB.ui.status((Ed.isPub() ? 'la página pasa a ser la ' : 'la sección pasa a ser la ') + (to + 1));
      }
    }
    document.addEventListener('pointermove', mv, true);
    document.addEventListener('pointerup', up, true);
  });

  list.addEventListener('contextmenu', function (ev) {
    var card = ev.target.closest && ev.target.closest('.pn-card');
    if (!card) return;
    ev.preventDefault();
    var j = card._it.j, n = pub.pages.length, what = Ed.isPub() ? 'página' : 'sección';
    WB.ui.popup([
      { icon: 'ic-eye', label: 'Ver esta hoja', action: 'pn-go:' + card._it.num },
      { icon: 'ic-plus', label: 'Añadir una ' + (Ed.isPub() ? 'hoja' : 'sección') + ' detrás', action: 'pn-add:' + j },
      { icon: 'ic-copy', label: 'Duplicar la ' + what, action: 'page-dup:' + j },
      { icon: 'ic-up', label: 'Subir la ' + what, action: 'page-move:' + j + ',-1', disabled: j === 0 },
      { icon: 'ic-down', label: 'Bajar la ' + what, action: 'page-move:' + j + ',1', disabled: j === n - 1 },
      { sep: true },
      { icon: 'ic-palette', label: 'Color y tipo de hoja…', action: 'sheet-style' },
      { sep: true },
      { icon: 'ic-trash', label: 'Quitar la ' + what, action: 'page-del:' + j, disabled: n < 2 }
    ], { getBoundingClientRect: function () { return { left: ev.clientX, right: ev.clientX, top: ev.clientY, bottom: ev.clientY, width: 0, height: 0 }; } });
  });
  WB.actions['pn-go'] = function (num) { var it = items[(+num || 1) - 1]; if (it) return go(it); };
  WB.actions['pn-add'] = function (j) {
    j = +j || 0;
    var add = function () { return Ed.addBlank(); };
    return j === pub.cur ? add() : pub.go(j).then(add);
  };

  /* ---- cuando cambia algo ---- */

  var baseMount = E.mount;
  E.mount = function () {
    return baseMount.apply(this, arguments).then(function (r) {
      setTimeout(function () { render(); thumbsStale(false); }, 80);
      var w = E.idoc && E.idoc.defaultView;
      if (w) w.addEventListener('scroll', function () { mark(); }, { passive: true });
      return r;
    });
  };
  var baseChanged = E.changed;
  E.changed = function () { var r = baseChanged.apply(this, arguments); thumbsStale(false); return r; };
  var baseCommit = E.commit;
  E.commit = function () { var r = baseCommit.apply(this, arguments); render(); thumbsStale(false); return r; };
  if (pub.render) {
    var baseRender = pub.render;
    pub.render = function () { var r = baseRender.apply(this, arguments); render(); return r; };
  }
  var baseView = Ed.applyView;
  Ed.applyView = function () { var r = baseView.apply(this, arguments); render(); return r; };
  // los cortes de hoja cambian al escribir: el numero de hojas tambien
  var nSheets = 0;
  setInterval(function () {
    if (nav.hidden || Ed.isPub() || !E.idoc) return;
    var n = Ed.cuts().length;
    if (n !== nSheets) { nSheets = n; render(); }
  }, 1500);
})();
