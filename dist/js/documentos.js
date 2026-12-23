/* ==========================================================================
   weBlogger - documentos y publicaciones en blanco.

   Dos clases de edicion que no salen de una ficha de prensa ni de una
   plantilla: empiezan con la hoja vacia.

   DOCUMENTO    al estilo de un procesador de textos. Un folio con sus
                margenes y texto corrido: titulos, parrafos, listas, tablas e
                imagenes. Las hojas se cortan solas (linea roja) y Ctrl+Intro
                pone un salto de pagina. El PDF sale numerado.
   PUBLICACION  al estilo de un programa de autoedicion. Cada pagina es una
                hoja de tamaño fijo y en ella se colocan marcos libres:
                cuadros de texto, imagenes y formas, que se mueven y se
                estiran con el raton. Cualquier elemento del catalogo que se
                suelte en la hoja queda dentro de un marco.

   Las dos se guardan en .weblog (manifest.clase) y comparten con el
   periodico la hoja, el papel y las exportaciones (js/edicion.js).
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, D = WB.doc, A = WB.app, P = WB.panels, pub = WB.pub, Ed = WB.edition;
  var h = P.h, U = P.ui, MM = Ed.MM;
  var stage = document.getElementById('stage');
  var pageFrame = document.getElementById('pageFrame');
  var overlay = document.getElementById('overlay');
  var IMG = WB.PLACEHOLDER;

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function r1(v, fine) { return fine ? Math.round(v * 10) / 10 : Math.round(v); }
  function stem(p) { return String(p || '').replace(/[\\/]+$/, '').split(/[\\/]/).pop().replace(/\.weblog$/i, ''); }

  /* =========================================================== catalogo === */

  // la imagen de un marco no se selecciona suelta: se selecciona su marco
  WB.TYPES.forEach(function (t) { if (t.sel.indexOf('img:not(') === 0) t.sel += ':not(.pb-img > img)'; });
  WB.TYPES.unshift(
    { sel: '.pb-sheet', name: 'Hoja', kind: 'fixed' },
    { sel: '.wd-body', name: 'Texto del documento', kind: 'fixed' },
    { sel: '.pb-frame.pb-img', name: 'Marco de imagen', kind: 'content', image: true },
    { sel: '.pb-frame.pb-shape', name: 'Forma', kind: 'content' },
    { sel: '.pb-frame', name: 'Cuadro de texto', kind: 'content' },
    { sel: '.wd-break', name: 'Salto de página', kind: 'content' }
  );
  WB.ALL_SEL = WB.TYPES.map(function (t) { return t.sel; }).join(',');

  WB.CATALOG.unshift({
    cat: 'Publicación', only: 'publisher', items: [
      { id: 'pb-text', name: 'Cuadro de texto', icon: 'ic-para', frame: true, html: function () { return '<div class="pb-frame pb-text" data-wb-slot style="width:80mm"><p></p></div>'; } },
      { id: 'pb-title', name: 'Cuadro de título', icon: 'ic-headline', frame: true, html: function () { return '<div class="pb-frame pb-text" data-wb-slot style="width:130mm"><h2></h2></div>'; } },
      { id: 'pb-img', name: 'Marco de imagen', icon: 'ic-image', frame: true, html: function () { return '<div class="pb-frame pb-img" data-wrap="square" style="width:80mm;height:55mm"><img src="' + IMG + '" alt="" /></div>'; } },
      { id: 'pb-rect', name: 'Rectángulo', icon: 'ic-box', frame: true, html: function () { return '<div class="pb-frame pb-shape" data-shape="rect" style="width:60mm;height:35mm"></div>'; } },
      { id: 'pb-ellipse', name: 'Elipse', icon: 'ic-moon', frame: true, html: function () { return '<div class="pb-frame pb-shape" data-shape="ellipse" style="width:45mm;height:45mm"></div>'; } },
      { id: 'pb-line', name: 'Línea', icon: 'ic-divider', frame: true, html: function () { return '<div class="pb-frame pb-shape" data-shape="line" style="width:90mm"></div>'; } }
    ]
  });
  WB.CATALOG.forEach(function (c) {
    if (c.cat === 'Estructura') c.items.push({ id: 'wd-break', name: 'Salto de página', icon: 'ic-divider', only: 'paper', html: function () { return '<div class="wd-break"></div>'; } });
  });
  if (P.buildBlocks) P.buildBlocks();

  /** ¿Sirve esta categoria del catalogo en la edicion abierta? */
  Ed.catVisible = function (c) { return !c.only || (c.only === 'publisher' && Ed.isPub()); };

  function syncCatalog() {
    var pane = document.getElementById('paneBlocks');
    if (!pane) return;
    pane.querySelectorAll('[data-only]').forEach(function (n) {
      var only = n.getAttribute('data-only');
      n.hidden = !!only && !(only === 'publisher' && Ed.isPub());
    });
  }

  /* ======================================================= hoja en blanco = */

  // papel blanco y tinta negra: lo que se espera de un folio
  var PAL = {
    accent2: '#2e75b6',
    light: { bgPrimary: '#ffffff', bgSecondary: '#f3f4f6', bgCard: '#ffffff', textPrimary: '#151515', textSecondary: '#1f1f1f', textMuted: '#6b7280', accent: '#1f4e79', accentHover: '#163a5a', border: '#cfd4da' },
    dark: { bgPrimary: '#101113', bgSecondary: '#17191c', bgCard: '#1e2024', textPrimary: '#f1f2f4', textSecondary: '#e3e5e8', textMuted: '#8b8f96', accent: '#7fb2e5', accentHover: '#a3c8ee', border: '#2d3036' }
  };

  /** Alto util de la hoja de una publicacion, en mm. Un milimetro menos que
      el hueco de la pagina, para que el redondeo no la parta en dos al imprimir. */
  function sheetH(p) {
    p = p || Ed.paper();
    return Math.max(20, Math.round((p.mm[1] - 2 * p.m - 1) * 10) / 10);
  }

  function docBody(title) {
    return '<main class="article-wrapper no-toc wd-doc"><article class="article-content">' +
      '<section class="article-section wd-body" id="texto-' + WB.uid() + '">' +
      '<p></p>' +   // en blanco de verdad: el titulo solo da nombre al archivo
      '</section></article></main>';
  }

  function docWrap(inner) {
    return '<main class="article-wrapper no-toc wd-doc"><article class="article-content">' +
      '<section class="article-section wd-body" id="texto-' + WB.uid() + '">' + inner + '</section></article></main>';
  }
  function pubSheet(inner, hmm) {
    return '<main class="article-wrapper no-toc pb-doc"><article class="article-content">' +
      '<section class="article-section pb-sheet" id="hoja-' + WB.uid() + '" style="height:' + hmm + 'mm">' + inner + '</section></article></main>';
  }

  function pubBody(title, hmm) {
    return '<main class="article-wrapper no-toc pb-doc"><article class="article-content">' +
      '<section class="article-section pb-sheet" id="hoja-' + WB.uid() + '" style="height:' + hmm + 'mm">' +
      '</section></article></main>';
  }

  /**
   * Edicion nueva con la hoja vacia.
   * kind: 'documento' | 'publisher' · o: { title, paper, orient }
   */
  Ed.newBlank = function (kind, o) {
    o = o || {};
    kind = kind === 'publisher' ? 'publisher' : 'documento';
    var name = String(o.title || '').trim();
    var title = name || o.untitled || (kind === 'publisher' ? 'Publicación sin título' : 'Documento sin título');
    var paperId = Ed.rawPaper(o.paper || 'a4').id, orient = o.orient === 'h' ? 'h' : 'v';
    var margin = o.margin !== undefined ? o.margin : (kind === 'publisher' ? 10 : null);
    var label = o.typeName || (kind === 'publisher' ? 'publicación en blanco' : 'documento en blanco');
    return A.confirmDiscard().then(function (ok) {
      if (!ok) return;
      return Ed.freeFile(D.slug(title)).then(function (path) {
        var s = D.blank();
        s.title = title;
        s.pageName = kind === 'publisher' ? 'Página 1' : 'Sección 1';
        s.key = stem(path);
        s.paletteId = '';
        s.palette = clone(PAL);
        s.fontDisplay = 'Inter';
        s.fontBody = 'Inter';
        s.radius = 'none';
        s.progress = false;
        var raw = Ed.rawPaper(paperId);
        var mm = orient === 'h' ? [raw.mm[1], raw.mm[0]] : raw.mm, m = margin === null ? raw.m : margin;
        var hmm = sheetH({ mm: mm, m: m });
        Ed.pending = { medium: 'periodico', kind: kind, paper: paperId, orient: orient, margin: margin, opts: o.opts || (kind === 'documento' ? { numbers: true, numPos: 'center', header: '' } : {}) };
        // un tipo trae sus paginas ya compuestas (js/tipos.js)
        var bodies = o.build ? o.build(name, { w: mm[0] - 2 * m, h: hmm, sheet: function (inner) { return pubSheet(inner, hmm); }, doc: docWrap }) : null;
        if (bodies && !bodies.length) bodies = null;
        return A.openDoc({ s: s, body: bodies ? bodies[0] : (kind === 'publisher' ? pubBody(name, hmm) : docBody(name)) }, path, true).then(function () {
          if (!bodies || bodies.length < 2) return;
          var first = pub.pages[0];
          bodies.slice(1).forEach(function (b, i) {
            var ps = clone(D.s);
            ps.key = first.s.key + '-p' + (i + 2) + WB.uid();
            ps.pageName = (o.pageNames && o.pageNames[i + 1]) || ((kind === 'publisher' ? 'Página ' : 'Sección ') + (i + 2));
            ps.i18n = {};
            pub.pages.push({ s: ps, body: b });
          });
          if (o.pageNames && o.pageNames[0]) { D.s.pageName = o.pageNames[0]; first.s = D.s; }
          if (pub.render) pub.render();
          WB.ui.markDirty(true);
        });
      }).then(function () {
        var d = E.idoc;
        var first = d && d.querySelector('.wd-body > p, .pb-frame h2');
        if (first && kind === 'documento') { E.select(first); first.focus(); }
        if (o.build) { WB.ui.status(label + ': cambia los textos de ejemplo por los tuyos · se guardará en ' + D.s.path); return; }
        WB.ui.status(kind === 'publisher'
          ? 'publicación en blanco: arrastra a la hoja cuadros de texto, imágenes y formas desde Elementos · se guardará en ' + D.s.path
          : 'documento en blanco: empieza a escribir · Ctrl+Intro pone un salto de página · se guardará en ' + D.s.path);
      });
    }).catch(WB.ui.fail);
  };

  WB.actions.blank = function (kind) {
    kind = kind === 'publisher' ? 'publisher' : 'documento';
    WB.ui.closeMenus();
    return WB.dlg.prompt(kind === 'publisher' ? 'Nueva publicación en blanco' : 'Nuevo documento en blanco',
      'Título. De él sale el nombre del archivo .weblog; puedes dejarlo vacío y ponerlo después.', '',
      kind === 'publisher' ? 'Por ejemplo: Cartel de la fiesta mayor' : 'Por ejemplo: Informe del tercer trimestre').then(function (name) {
      if (name === null || name === undefined) return;
      return Ed.newBlank(kind, { title: name });
    });
  };

  /* ------------------------------------------- fichas de «Nueva edicion» -- */

  function blankCard(kind, cls, icon, title, text, btn, getTitle) {
    var selPaper = h('select', { class: 'input' }, Ed.paperOptions(function (p) { return p.office || p.id === 'a3'; }).filter(function (g) { return g.label !== 'A medida'; }));
    selPaper.value = 'a4';
    var selOr = h('select', { class: 'input' }, [h('option', { value: 'v', text: 'Vertical' }), h('option', { value: 'h', text: 'Apaisado' })]);
    return h('section', { class: 'ed-card ed-compact ' + cls }, [
      h('div', { class: 'ed-row' }, [
        h('div', { class: 'ed-icon' }, [WB.ui.svgUse(icon)]),
        h('div', { class: 'ed-row-text' }, [h('h3', { text: title }), h('p', { text: text })])
      ]),
      h('div', { class: 'ed-opts' }, [
        h('label', { class: 'ed-opt' }, [h('span', { text: 'Papel' }), selPaper]),
        h('label', { class: 'ed-opt' }, [h('span', { text: 'Orientación' }), selOr]),
        h('button', { type: 'button', class: 'btn btn-primary', text: btn, onclick: function () {
          var t = getTitle();
          Ed.closeChooser();
          Ed.newBlank(kind, { title: t, paper: selPaper.value, orient: selOr.value });
        } })
      ])
    ]);
  }

  /** Las dos fichas de hoja en blanco de la pantalla «Nueva edicion». */
  Ed.blankCards = function (getTitle) {
    return h('div', { class: 'ed-cards ed-blanks' }, [
      blankCard('documento', 'ed-doc', 'ic-para', 'Documento en blanco',
        'Como en un procesador de textos: un folio con sus márgenes para escribir de corrido cartas, informes y trabajos. Las hojas se cortan solas, Ctrl+Intro pone un salto de página y el PDF sale numerado.',
        'Crear el documento', getTitle),
      blankCard('publisher', 'ed-pub', 'ic-cards', 'Publicación en blanco',
        'Como en un programa de autoedición: cada página es una hoja donde se colocan libremente cuadros de texto, imágenes y formas. Para carteles, folletos, boletines y tarjetas.',
        'Crear la publicación', getTitle)
    ]);
  };

  /* ====================================================== paginas nuevas == */

  /** Hoja o seccion en blanco detras de la actual, con la misma letra y colores. */
  Ed.addBlank = function () {
    if (!E.idoc || !Ed.isSheet()) return Promise.resolve();
    var cur = pub.pages[pub.cur];
    cur.s = D.s;
    cur.body = E.idoc.body.innerHTML;
    var n = pub.cur + 2, isPub = pub.kind === 'publisher';
    var s = clone(cur.s);
    s.key = pub.pages[0].s.key + '-p' + (pub.pages.length + 1) + WB.uid();
    s.pageName = (isPub ? 'Página ' : 'Sección ') + n;
    s.i18n = {};
    delete s.estado;
    pub.pages.splice(pub.cur + 1, 0, { s: s, body: isPub ? pubBody('', sheetH()) : docBody('') });
    WB.ui.markDirty(true);
    return pub.go(pub.cur + 1).then(function () {
      WB.ui.status(isPub ? 'hoja ' + n + ' añadida, en blanco' : 'sección ' + n + ' añadida: empieza en hoja nueva');
    });
  };

  var basePageNew = WB.actions['page-new'];
  WB.actions['page-new'] = function () {
    if (Ed.isSheet()) return Ed.addBlank();
    return basePageNew.apply(this, arguments);
  };

  var baseAddItems = pub.addItems;
  pub.addItems = function () {
    if (!Ed.isSheet()) return baseAddItems();
    return [
      { icon: 'ic-plus', label: pub.kind === 'publisher' ? 'Hoja en blanco' : 'Sección en blanco (empieza en hoja nueva)', action: 'page-new' },
      { icon: 'ic-copy', label: 'Copia de esta página', action: 'page-dup:' + pub.cur }
    ];
  };

  /* ====================================================== salto de pagina = */

  /** Pone un salto de pagina detras del bloque donde esta el cursor. */
  Ed.pageBreak = function (host) {
    var d = E.idoc;
    if (!d) return false;
    if (pub.medium !== 'periodico') { WB.ui.status('los saltos de página son para lo que se imprime: documentos, periódicos y revistas'); return false; }
    if (pub.kind === 'publisher') { WB.ui.status('en una publicación cada página es una hoja: añade una hoja nueva'); return false; }
    var ref = host || E.sel;
    var sec = ref && ref.closest ? ref.closest('.article-section') : null;
    if (!sec) {
      var all = d.querySelectorAll('.article-content > .article-section');
      sec = all[all.length - 1];
      ref = null;
    }
    if (!sec) { WB.ui.status('esta página no tiene cuerpo de texto donde poner el salto'); return false; }
    var br = E.make('<div class="wd-break"></div>');
    if (!ref || ref === sec) sec.appendChild(br);
    else {
      var n = ref;
      while (n.parentElement && n.parentElement !== sec) n = n.parentElement;
      n.after(br);
    }
    var next = br.nextElementSibling;
    if (!next || next.tagName !== 'P') { next = d.createElement('p'); br.after(next); }
    E.commit('salto de página: lo que sigue empieza en hoja nueva');
    E.select(next, { scroll: true });
    next.focus();
    return true;
  };
  WB.actions['page-break'] = function () { Ed.pageBreak(null); };

  /* ==================================================== imprimir en PDF === */

  function cssText(t) { return String(t || '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/[\r\n]+/g, ' '); }

  /** CSS que se añade al PDF del tamaño del papel: numeracion y encabezado. */
  Ed.printCss = function () {
    if (!Ed.isDoc()) return '';
    var o = pub.docOpts || {}, boxes = '';
    var css = '.wb-pg { overflow: visible !important; }\n';
    if (o.numbers) boxes += ' @bottom-' + (o.numPos === 'left' || o.numPos === 'right' ? o.numPos : 'center') + ' { content: counter(page); font: 9pt sans-serif; color: #555; }';
    if (o.header) boxes += ' @top-right { content: "' + cssText(o.header) + '"; font: 9pt sans-serif; color: #777; }';
    if (boxes) css += '@page {' + boxes + ' }\n';
    return css;
  };

  /* ==================================================== configurar pagina = */

  var MARGINS = [['25', 'Normal · 25 mm'], ['12.7', 'Estrecho · 12,7 mm'], ['19', 'Moderado · 19 mm'], ['32', 'Ancho · 32 mm'], ['0', 'Sin márgenes (a sangre)'], ['', 'Personalizado']];

  function syncSheets() {
    if (!Ed.isPub() || !E.idoc) return;
    var hh = sheetH() + 'mm';
    pub.each(function (p, i, doc) {
      doc.querySelectorAll('.pb-sheet').forEach(function (s) { s.style.height = hh; });
    });
  }

  Ed.pageSetup = function () {
    if (!E.idoc || !Ed.isSheet()) { WB.ui.status('configurar página es para documentos y publicaciones'); return Promise.resolve(); }
    var isDoc = pub.kind === 'documento', o = pub.docOpts || {}, now = Ed.paper();
    var selPaper = h('select', { class: 'input' }, Ed.paperOptions(function (p) { return p.office || p.id === 'a3' || p.id === pub.paper; }));
    selPaper.value = pub.paper;
    // a medida: ancho y alto en mm
    var cur0 = Ed.rawPaper(pub.paper);
    var inW = h('input', { type: 'number', class: 'input', min: 20, max: 2000, step: 1 }), inH = h('input', { type: 'number', class: 'input', min: 20, max: 2000, step: 1 });
    inW.value = cur0.mm[0]; inH.value = cur0.mm[1];
    var sizeRow = h('div', { class: 'press-cols' });
    var syncSize = function () {
      var c = selPaper.value === 'custom';
      sizeRow.hidden = !c;
      if (!c) { var rp = Ed.rawPaper(selPaper.value); inW.value = rp.mm[0]; inH.value = rp.mm[1]; }
    };
    selPaper.addEventListener('change', syncSize);
    var selOr = h('select', { class: 'input' }, [h('option', { value: 'v', text: 'Vertical' }), h('option', { value: 'h', text: 'Apaisado' })]);
    selOr.value = pub.orient === 'h' ? 'h' : 'v';
    var selMargin = h('select', { class: 'input' }, MARGINS.map(function (m) { return h('option', { value: m[0], text: m[1] }); }));
    var inMargin = h('input', { type: 'number', class: 'input', min: 0, max: 80, step: 0.5 });
    inMargin.value = now.m;
    selMargin.value = MARGINS.some(function (m) { return m[0] !== '' && +m[0] === now.m; }) ? String(now.m) : '';
    selMargin.addEventListener('change', function () { if (selMargin.value !== '') inMargin.value = selMargin.value; });
    inMargin.addEventListener('input', function () {
      var hit = MARGINS.filter(function (m) { return m[0] !== '' && +m[0] === +inMargin.value; })[0];
      selMargin.value = hit ? hit[0] : '';
    });
    var cNum = h('input', { type: 'checkbox' });
    cNum.checked = !!o.numbers;
    var selPos = h('select', { class: 'input' }, [h('option', { value: 'center', text: 'Abajo, en el centro' }), h('option', { value: 'right', text: 'Abajo, a la derecha' }), h('option', { value: 'left', text: 'Abajo, a la izquierda' })]);
    selPos.value = o.numPos || 'center';
    var inHeader = h('input', { type: 'text', class: 'input', spellcheck: false, autocomplete: 'off', placeholder: 'Por ejemplo: el título del documento' });
    inHeader.value = o.header || '';
    var fld = function (label, control) { return h('label', { class: 'field' }, [h('span', { text: label }), control]); };
    sizeRow.appendChild(fld('Ancho (mm)', inW));
    sizeRow.appendChild(fld('Alto (mm)', inH));
    syncSize();
    var kids = [
      h('div', { class: 'press-cols' }, [fld('Papel', selPaper), fld('Orientación', selOr)]),
      sizeRow,
      h('div', { class: 'press-cols' }, [fld('Márgenes', selMargin), fld('En milímetros', inMargin)])
    ];
    if (isDoc) {
      kids.push(
        h('label', { class: 'field check' }, [cNum, h('span', null, ['Numerar las páginas', h('small', { class: 'press-help', text: 'el número sale en el margen de abajo de cada hoja del PDF' })])]),
        fld('Dónde va el número', selPos),
        fld('Encabezado (arriba a la derecha de cada hoja)', inHeader),
        h('p', { class: 'pnote', text: 'La numeración y el encabezado se ven en el PDF del tamaño del papel (Exportar). Con márgenes de menos de 10 mm no caben.' })
      );
    } else {
      kids.push(h('p', { class: 'pnote', text: 'Los marcos se colocan dentro de los márgenes. Al cambiar de papel conservan su posición: los que queden fuera de la hoja nueva habrá que recolocarlos.' }));
    }
    return WB.dlg.show({
      kind: 'info', title: 'Configurar página', wide: 540, body: h('div', { class: 'press-form' }, kids),
      buttons: [{ id: 'no', label: 'Cancelar', isCancel: true }, { id: 'ok', label: 'Aplicar', variant: 'primary', isDefault: true }]
    }).then(function (id) {
      if (id !== 'ok') return;
      var m = parseFloat(String(inMargin.value).replace(',', '.'));
      if (selPaper.value === 'custom') {
        pub.docOpts = Object.assign({}, pub.docOpts, { size: [Math.max(20, Math.min(2000, +inW.value || 210)), Math.max(20, Math.min(2000, +inH.value || 297))] });
      }
      pub.paper = Ed.rawPaper(selPaper.value).id;
      pub.orient = selOr.value === 'h' ? 'h' : 'v';
      pub.margin = isFinite(m) ? Math.max(0, Math.min(80, m)) : null;
      // se conservan las demas opciones (guias, papel a medida, tipo de hoja...)
      if (isDoc) pub.docOpts = Object.assign({}, pub.docOpts, { numbers: cNum.checked, numPos: selPos.value, header: inHeader.value.trim() });
      syncSheets();
      WB.ui.markDirty(true);
      Ed.applyView();
      WB.ui.status('página: ' + Ed.paperName() + ' · márgenes de ' + Ed.paper().m + ' mm');
    });
  };
  WB.actions['page-setup'] = Ed.pageSetup;

  // el tamaño del papel tambien se cambia desde el menu
  var basePaper = WB.actions.paper;
  WB.actions.paper = function (id) {
    basePaper(id);
    syncSheets();
  };

  /** Lo llama Ed.applyView cada vez que se pone la vista. */
  Ed.onView = function () {
    syncCatalog();
    placeBox();
  };

  /* ============================================================ marcos ==== */
  // Un marco es un bloque con posicion absoluta dentro de la hoja. Sus medidas
  // van en milimetros, las mismas en pantalla y en el papel.

  var F = WB.frames = {};
  var MINW = 5, MINH = 2;

  /** Lo escrito en milimetros manda; si no, lo que mide en pantalla. */
  /** Zoom de la pagina: lo que se mide en pantalla va multiplicado por el. */
  function zoomOf(el) { return parseFloat(el.ownerDocument.documentElement.style.zoom) || 1; }
  function mmOf(v, px) {
    var m = /^(-?[\d.]+)mm$/.exec(String(v || '').trim());
    return m ? parseFloat(m[1]) : px / MM;
  }
  function geom(fr) {
    var st = fr.style;
    return {
      l: mmOf(st.left, fr.offsetLeft), t: mmOf(st.top, fr.offsetTop), w: mmOf(st.width, fr.offsetWidth),
      h: fixedH(fr) ? mmOf(st.height, fr.offsetHeight) : fr.offsetHeight / MM
    };
  }
  /** Imagenes y formas tienen alto fijo; un cuadro de texto crece con lo escrito. */
  // los cuadros enlazados (js/cadenas.js) y los grupos tambien: su alto lo pone quien maqueta
  function fixedH(fr) { return fr.matches('.pb-img, .pb-shape, .pb-group, [data-story]'); }
  F.geom = function (fr) { return geom(fr); };
  F.fixedH = fixedH;
  function setH(fr, mm) {
    if (fr.getAttribute('data-shape') === 'line') return;
    if (fixedH(fr)) fr.style.height = mm + 'mm';
    else { fr.style.height = ''; fr.style.minHeight = mm + 'mm'; }
  }
  /** El marco de mas fuera: lo que hay dentro de un grupo se mueve con el grupo. */
  function outer(fr) {
    var up = fr && fr.parentElement && fr.parentElement.closest('.pb-frame');
    while (up) { fr = up; up = fr.parentElement && fr.parentElement.closest('.pb-frame'); }
    return fr;
  }
  F.outer = outer;
  function curFrame() {
    var s = E.sel;
    if (!s || !E.idoc || !s.closest || !Ed.isPub()) return null;
    var fr = outer(s.closest('.pb-frame'));
    return fr && E.idoc.body.contains(fr) ? fr : null;
  }
  F.cur = curFrame;
  /** Giro del marco en grados (propiedad CSS rotate, alrededor del centro). */
  function rotOf(fr) { return parseFloat(fr.style.rotate) || 0; }
  F.rotOf = rotOf;
  F.setRot = function (fr, deg) {
    deg = Math.round(((deg % 360) + 540) % 360 - 180);
    if (deg === -180) deg = 180;
    fr.style.rotate = deg ? deg + 'deg' : '';
  };
  function sheetOf(el) { return (el && el.closest && el.closest('.pb-sheet')) || (E.idoc ? E.idoc.querySelector('.pb-sheet') : null); }

  /* ---- el recuadro con sus tiradores, encima de la pagina ---- */

  var box = h('div', { class: 'ov-frame', hidden: true });
  ['t', 'r', 'b', 'l'].forEach(function (e) { box.appendChild(h('i', { class: 'ov-edge', 'data-edge': e, title: 'Arrastra para mover el marco' })); });
  ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(function (k) { box.appendChild(h('i', { class: 'ov-h', 'data-h': k })); });
  // el tirador verde de girar, como en Publisher
  box.appendChild(h('i', { class: 'ov-rot', 'data-h': 'rot', title: 'Arrastra para girar (con Mayúsculas, de 15 en 15 grados)' }));
  overlay.appendChild(box);

  function placeBox() {
    var fr = curFrame();
    // un conector tiene sus propios tiradores, en los extremos (js/formas.js)
    if (!fr || fr.matches('.pb-conn')) { box.hidden = true; return; }
    var r = fr.getBoundingClientRect(), f = pageFrame.getBoundingClientRect(), s = stage.getBoundingClientRect();
    var y = r.top + f.top - s.top;
    if (y + r.height < 0 || y > stage.clientHeight) { box.hidden = true; return; }
    box.hidden = false;
    // escribiendo dentro del cuadro, como en Publisher, el marco sigue con
    // sus tiradores (en discontinuo): se estira y se mueve sin salir del texto
    box.classList.toggle('is-editing', !!(E.isEditing && E.isEditing()));
    box.classList.toggle('is-line', fr.getAttribute('data-shape') === 'line');
    // girado, el recuadro gira con el marco: se coloca por su centro (el
    // centro no se mueve al girar) con el tamaño sin girar
    var z = zoomOf(fr), w = fr.offsetWidth * z, hh = fr.offsetHeight * z, rot = rotOf(fr);
    var cx = r.left + r.width / 2 + f.left - s.left, cy = y + r.height / 2;
    box.style.left = Math.round(cx - w / 2) + 'px';
    box.style.top = Math.round(cy - hh / 2) + 'px';
    box.style.width = Math.round(w) + 'px';
    box.style.height = Math.round(hh) + 'px';
    box.style.transform = rot ? 'rotate(' + rot + 'deg)' : '';
    // la barra del bloque sube para no tapar el tirador de girar
    var bar = document.getElementById('ovBar');
    if (bar && !bar.hidden) {
      var hy = cy - (hh / 2 + 32) * Math.cos(rot * Math.PI / 180), ty = Math.min(y, hy - 8) - bar.offsetHeight - 3;
      if (ty >= 2) bar.style.top = Math.round(ty) + 'px';
    }
  }

  var baseRefresh = E.refresh;
  E.refresh = function () { baseRefresh.apply(this, arguments); placeBox(); };

  /**
   * Mueve o estira un marco siguiendo al puntero.
   * mode: 'move' o el tirador ('n', 'se'...). now: el arrastre empieza ya
   * (tiradores); si no, empieza al separarse unos pixeles (clic sobre el marco).
   * Con Alt se ajusta a decimas de milimetro; sin ella, a milimetros enteros.
   */
  function drag(ev, fr, mode, target, now) {
    var sx = ev.clientX, sy = ev.clientY, o = geom(fr), moved = false;
    // con varios marcos seleccionados (js/grupos.js) se mueven todos juntos
    var mates = mode === 'move' && F.mates ? F.mates(fr).map(function (m) { return { el: m, g: geom(m) }; }) : [];
    // con un clic simple no se captura el puntero: el clic tiene que llegar
    // a la imagen (para elegirla) o al texto; se captura al empezar a mover
    if (now) { ev.preventDefault(); ev.stopPropagation(); capture(); }
    function capture() { try { target.setPointerCapture(ev.pointerId); } catch (e) {} }

    var rot = rotOf(fr), ra = rot * Math.PI / 180, cos = Math.cos(ra), sin = Math.sin(ra);
    // el punto que no se mueve al estirar un marco girado: el lado o la
    // esquina de enfrente del tirador
    function anchor(g) {
      var ax = mode.indexOf('e') > -1 ? -g.w / 2 : mode.indexOf('w') > -1 ? g.w / 2 : 0;
      var ay = mode.indexOf('s') > -1 ? -g.h / 2 : mode.indexOf('n') > -1 ? g.h / 2 : 0;
      return { x: g.l + g.w / 2 + cos * ax - sin * ay, y: g.t + g.h / 2 + sin * ax + cos * ay };
    }
    function mv(e) {
      var px = e.clientX - sx, py = e.clientY - sy;
      if (!moved) {
        if (Math.abs(px) + Math.abs(py) < 4) return;
        moved = true;
        if (!now) capture();
        document.body.classList.add('is-framing');
        if (E.sel !== fr && !fr.contains(E.sel)) E.select(fr);
      }
      var zm = zoomOf(fr), fine = e.altKey, st = fr.style;
      if (mode === 'rot') {
        // el angulo del puntero visto desde el centro del marco
        var fb = fr.getBoundingClientRect(), pf = pageFrame.getBoundingClientRect();
        var deg = Math.atan2(e.clientY - (pf.top + fb.top + fb.height / 2), e.clientX - (pf.left + fb.left + fb.width / 2)) * 180 / Math.PI + 90;
        deg = e.shiftKey ? Math.round(deg / 15) * 15 : Math.round(deg);
        // se pega a recto y a los cuartos de vuelta
        [0, 90, 180, 270, 360, -90, -180].forEach(function (q) { if (Math.abs(deg - q) < 3) deg = q; });
        F.setRot(fr, deg);
        WB.ui.status('giro: ' + (rotOf(fr) || 0) + '°');
        E.refresh();
        return;
      }
      // girado, se estira en los ejes del propio marco
      var lx = mode === 'move' ? px : px * cos + py * sin, ly = mode === 'move' ? py : -px * sin + py * cos;
      var dx = lx / MM / zm, dy = ly / MM / zm;
      if (mode === 'move') {
        st.left = r1(o.l + dx, fine) + 'mm';
        st.top = r1(o.t + dy, fine) + 'mm';
        // imán: guias, margenes y los demas marcos (js/reglas.js); Alt lo suelta
        if (F.snap && !fine) F.snap(fr, mode, mates.map(function (m) { return m.el; }));
        var ml = parseFloat(st.left) - o.l, mt = parseFloat(st.top) - o.t;
        mates.forEach(function (m) {
          m.el.style.left = r1(m.g.l + ml, true) + 'mm';
          m.el.style.top = r1(m.g.t + mt, true) + 'mm';
        });
      } else {
        var right = o.l + o.w, bottom = o.t + o.h;
        if (mode.indexOf('e') > -1) st.width = Math.max(MINW, r1(o.w + dx, fine)) + 'mm';
        if (mode.indexOf('w') > -1) {
          var l = Math.min(right - MINW, r1(o.l + dx, fine));
          st.left = l + 'mm';
          st.width = r1(right - l, true) + 'mm';
        }
        if (mode.indexOf('s') > -1) setH(fr, Math.max(MINH, r1(o.h + dy, fine)));
        if (mode.indexOf('n') > -1) {
          var t = Math.min(bottom - MINH, r1(o.t + dy, fine));
          st.top = t + 'mm';
          setH(fr, r1(bottom - t, true));
        }
        if (!rot && F.snap && !fine) F.snap(fr, mode, []);
        if (rot) {
          var a0 = anchor(o), g1 = geom(fr), a1 = anchor(g1);
          st.left = r1(g1.l + a0.x - a1.x, true) + 'mm';
          st.top = r1(g1.t + a0.y - a1.y, true) + 'mm';
        }
      }
      E.refresh();
    }
    function up() {
      target.removeEventListener('pointermove', mv);
      target.removeEventListener('pointerup', up);
      target.removeEventListener('pointercancel', up);
      try { target.releasePointerCapture(ev.pointerId); } catch (e) {}
      document.body.classList.remove('is-framing');
      if (F.snapEnd) F.snapEnd();
      if (!moved) return;
      // el clic que cierra un arrastre no abre el selector de imagen
      var d = fr.ownerDocument, eat = function (e) { e.stopPropagation(); e.preventDefault(); };
      d.addEventListener('click', eat, true);
      setTimeout(function () { d.removeEventListener('click', eat, true); }, 0);
      E.commit(mode === 'move' ? 'marco movido' : mode === 'rot' ? 'marco girado ' + (rotOf(fr) || 0) + '°' : 'marco redimensionado');
      // si se estaba escribiendo, se sigue escribiendo donde estaba el cursor
      if (E.isEditing && E.isEditing()) E.refresh();
      else E.select(fr, { force: true });
    }
    target.addEventListener('pointermove', mv);
    target.addEventListener('pointerup', up);
    target.addEventListener('pointercancel', up);
  }

  box.addEventListener('pointerdown', function (ev) {
    var fr = curFrame(), t = ev.target;
    if (!fr || ev.button !== 0 || !t.getAttribute) return;
    var mode = t.getAttribute('data-h') || (t.hasAttribute('data-edge') ? 'move' : '');
    if (!mode) return;
    if (mode === 'move' && E.sel !== fr && !fr.contains(E.sel)) E.select(fr);
    drag(ev, fr, mode, t, true);
  });

  /** El tirador de la barra del bloque: un marco se mueve por la hoja. */
  F.grab = function (ev, el) {
    if (!Ed.isPub() || !el.matches('.pb-frame')) return false;
    drag(ev, el, 'move', ev.currentTarget || ev.target, true);
    return true;
  };

  function inField(t) { return !!t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ''); }

  /** Flechas: mueven el marco seleccionado 1 mm (5 mm con Mayusculas). */
  function nudge(ev) {
    if (!/^Arrow(Up|Down|Left|Right)$/.test(ev.key) || ev.ctrlKey || ev.metaKey || ev.altKey || !Ed.isPub()) return;
    var fr = E.sel;
    if (!fr || !fr.matches || !fr.matches('.pb-frame') || inField(ev.target)) return;
    var act = E.idoc.activeElement;
    if (act && act.closest && act.closest('[contenteditable="true"]')) return;   // se esta escribiendo
    var step = ev.shiftKey ? 5 : 1;
    [fr].concat(F.mates ? F.mates(fr) : []).forEach(function (m) {
      var g = geom(m);
      if (ev.key === 'ArrowLeft') m.style.left = r1(g.l - step, true) + 'mm';
      else if (ev.key === 'ArrowRight') m.style.left = r1(g.l + step, true) + 'mm';
      else if (ev.key === 'ArrowUp') m.style.top = r1(g.t - step, true) + 'mm';
      else m.style.top = r1(g.t + step, true) + 'mm';
    });
    ev.preventDefault();
    E.changed();
    E.refresh();
  }
  document.addEventListener('keydown', nudge);

  /** Cursor al final de un texto editable de la hoja, con el teclado en la
      hoja (no en el menu o el panel desde el que se llego). */
  function caretIn(el) {
    var d = el.ownerDocument, w = d.defaultView;
    if (!w) return;   // la hoja se cambio por otra mientras tanto
    try { w.focus(); } catch (e) { /* nada */ }
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    var r = d.createRange();
    r.selectNodeContents(el);
    r.collapse(false);
    var s = d.getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }

  function bindDoc() {
    var d = E.idoc;
    if (!d) return;
    // imagenes, formas y el borde de un cuadro se arrastran directamente
    d.addEventListener('pointerdown', function (ev) {
      if (ev.button !== 0 || !Ed.isPub()) return;
      var t = ev.target.nodeType === 1 ? ev.target : ev.target.parentElement;
      var fr = t && t.closest ? outer(t.closest('.pb-frame')) : null;
      // Mayus+clic y el recuadro de seleccion (js/grupos.js)
      if (F.onPointer && F.onPointer(ev, fr, t)) return;
      if (!fr || t.closest('[contenteditable="true"]')) return;
      // dentro de un cuadro de texto, lejos del borde: se escribe, como en Word
      // (el cuadro se mueve cogiendolo por el borde)
      if (fr.matches('.pb-text') && !fr.matches('.pb-svgshape')) {
        var rb = fr.getBoundingClientRect(), m = 7;
        var inside = ev.clientX > rb.left + m && ev.clientX < rb.right - m && ev.clientY > rb.top + m && ev.clientY < rb.bottom - m;
        var eds = fr.querySelectorAll('[contenteditable="true"]');
        if (inside && eds.length) {
          // el parrafo mas cercano al clic, o el ultimo
          var best = eds[eds.length - 1];
          for (var i = 0; i < eds.length; i++) { if (eds[i].getBoundingClientRect().bottom >= ev.clientY) { best = eds[i]; break; } }
          ev.preventDefault();
          if (E.sel !== fr && !fr.contains(E.sel)) E.select(fr);
          caretIn(best);
          return;
        }
      }
      drag(ev, fr, 'move', fr, false);
    });
    d.addEventListener('dragstart', function (ev) {
      if (ev.target && ev.target.closest && ev.target.closest('.pb-frame')) ev.preventDefault();
    });
    d.addEventListener('keydown', nudge);
  }
  var baseMount = E.mount;
  E.mount = function () {
    return baseMount.apply(this, arguments).then(function (r) { bindDoc(); return r; });
  };

  /* ---- poner cosas en la hoja ---- */

  /** Coloca un marco nuevo: donde se ha soltado, o en cascada desde la esquina. */
  function position(fr, sheet, pt) {
    var sw = sheet.clientWidth / MM, sh = sheet.clientHeight / MM;
    var w = parseFloat(fr.style.width) || 80;
    if (/%$/.test(fr.style.width)) w = sw * w / 100;
    var hgt = parseFloat(fr.style.height) || 20;
    var l, t;
    if (pt) {
      var r = sheet.getBoundingClientRect(), zp = zoomOf(sheet);
      l = (pt.x - r.left) / MM / zp - w / 2;
      t = (pt.y - r.top) / MM / zp - Math.min(hgt, 20) / 2;
    } else {
      var n = sheet.querySelectorAll(':scope > .pb-frame').length % 8;
      // a la vista: a la altura de lo que se esta mirando
      var top = Math.max(0, -sheet.getBoundingClientRect().top / MM / zoomOf(sheet));
      l = 10 + n * 6;
      t = top + 10 + n * 6;
    }
    if (w > sw) { w = sw; fr.style.width = r1(w) + 'mm'; }
    fr.style.left = r1(Math.max(0, Math.min(sw - w, l))) + 'mm';
    fr.style.top = r1(Math.max(0, Math.min(sh - Math.min(hgt, sh), t))) + 'mm';
  }

  var baseInsert = E.insert;
  E.insert = function (id, place) {
    var item = WB.catalogItem(id), d = E.idoc;
    if (!item || !d) return null;
    if (item.frame && !Ed.isPub()) { WB.ui.status('los marcos libres son para las publicaciones en blanco'); return null; }
    if (item.only === 'paper' && pub.medium !== 'periodico') { WB.ui.status('eso es para lo que se imprime: documentos, periódicos y revistas'); return null; }
    if (id === 'wd-break' && !place) { Ed.pageBreak(null); return d.querySelector('.wd-break'); }
    if (!Ed.isPub()) return baseInsert.call(E, id, place);

    if (id === 'wd-break') { WB.ui.status('en una publicación cada página es una hoja: añade una hoja nueva'); return null; }
    if ((item.kind || 'content') === 'section') { WB.ui.status('en una publicación cada página es una hoja: añade una hoja nueva con «＋ Página»'); return null; }
    // dentro de un cuadro de texto, lo que no es un marco entra como siempre
    if (!item.frame) {
      var into = place ? place.container : (E.sel && E.sel.closest ? E.sel.closest('.pb-frame[data-wb-slot]') : null);
      if (into && !into.matches('.pb-sheet')) return baseInsert.call(E, id, place);
    }
    var sheet = sheetOf(place ? place.container : E.sel);
    if (!sheet) { WB.ui.fail('esta página no tiene hoja donde ponerlo'); return null; }
    var el = E.make(item.html(WB.uid()));
    var fr = el;
    if (!item.frame) {
      // cualquier elemento del catalogo vale: queda dentro de un cuadro
      fr = E.make('<div class="pb-frame pb-text" data-wb-slot style="width:90mm"></div>');
      fr.appendChild(el);
    }
    position(fr, sheet, place && place.pt);
    sheet.appendChild(fr);
    E.commit(item.name + ' añadido');
    E.select(fr, { scroll: !(place && place.dropped) });
    // un cuadro de texto nuevo esta vacio, con el cursor dentro: se escribe ya
    var first = fr.matches('.pb-text') ? fr.querySelector('[contenteditable="true"]') : null;
    if (first && !first.textContent.trim()) {
      caretIn(first);
      // el menu o el panel desde el que se inserto pueden quedarse el teclado
      requestAnimationFrame(function () { if (first.isConnected && (!first.ownerDocument.hasFocus() || first.ownerDocument.activeElement !== first)) caretIn(first); });
    }
    return el;
  };

  // la copia de un marco no puede quedar justo encima del original
  var baseDup = E.duplicate;
  E.duplicate = function (el) {
    var src = el || E.sel;
    baseDup.apply(this, arguments);
    var c = E.sel;
    if (!Ed.isPub() || !c || c === src || !c.matches || !c.matches('.pb-frame')) return;
    var g = geom(c);
    c.style.left = r1(g.l + 5, true) + 'mm';
    c.style.top = r1(g.t + 5, true) + 'mm';
    // es el mismo paso de «deshacer» que el duplicado
    if (WB.hist.stack.length) WB.hist.stack[WB.hist.i] = WB.hist.snap();
    E.refresh();
  };

  /* ---- propiedades del marco ---- */

  function frameGroup(fr) {
    var sheet = sheetOf(fr), g = geom(fr);
    var sw = Math.round(sheet.clientWidth / MM), sh = Math.round(sheet.clientHeight / MM);
    var chg = function () { E.changed(); E.refresh(); };
    var shape = fr.getAttribute('data-shape');
    var k = [
      U.fRange('Desde la izquierda', { min: -20, max: sw, value: r1(g.l), unit: ' mm', on: function (v) { fr.style.left = v + 'mm'; chg(); } }),
      U.fRange('Desde arriba', { min: -20, max: sh, value: r1(g.t), unit: ' mm', on: function (v) { fr.style.top = v + 'mm'; chg(); } }),
      U.fRange('Ancho', { min: MINW, max: sw + 20, value: r1(g.w), unit: ' mm', on: function (v) { fr.style.width = v + 'mm'; chg(); } })
    ];
    if (shape !== 'line') {
      k.push(U.fRange(fixedH(fr) ? 'Alto' : 'Alto mínimo', { min: MINH, max: sh + 20, value: r1(g.h), unit: ' mm', on: function (v) { setH(fr, v); chg(); } }));
    }
    if (shape && !fr.matches('.pb-svgshape')) {
      k.push(U.fSelect('Forma', [['rect', 'Rectángulo'], ['ellipse', 'Elipse'], ['line', 'Línea']], shape, function (v) {
        fr.setAttribute('data-shape', v);
        if (v === 'line') { fr.style.height = ''; fr.style.minHeight = ''; }
        else if (!fr.style.height) fr.style.height = '30mm';
        E.commit('forma: ' + v);
        E.select(fr, { force: true });
      }));
      if (shape === 'line') {
        k.push(U.fRange('Grosor', { min: 1, max: 20, value: parseInt(fr.style.borderTopWidth, 10) || 2, unit: ' px', on: function (v) { fr.style.borderTopWidth = v + 'px'; chg(); } }));
        k.push(U.fColor('Color', { value: fr.style.borderTopColor, fallback: '#151515', none: false, on: function (v) { fr.style.borderTopColor = v; chg(); } }));
      } else {
        k.push(U.fColor('Relleno', { value: fr.style.backgroundColor || 'var(--accent)', fallback: '#1f4e79', noneLabel: 'sin relleno', on: function (v) { fr.style.backgroundColor = v || 'transparent'; chg(); } }));
      }
    }
    if (fr.matches('.pb-img')) {
      var img = fr.querySelector('img');
      k.push(U.fSelect('La imagen', [['cover', 'Llena el marco (se recorta)'], ['contain', 'Entera (deja márgenes)'], ['fill', 'Estirada']], (img && img.style.objectFit) || 'cover', function (v) { if (img) img.style.objectFit = v; chg(); }));
    }
    // giro y volteo, como en Publisher
    k.push(U.fRange('Giro', { min: -180, max: 180, value: rotOf(fr), unit: '°', on: function (v) { F.setRot(fr, v); chg(); } }));
    var turn = function (d) { F.setRot(fr, rotOf(fr) + d); E.commit('marco girado ' + (rotOf(fr) || 0) + '°'); E.select(fr, { force: true }); };
    k.push(U.fBtns([
      ['↺ 90°', function () { turn(-90); }, '', 'Girar 90 grados a la izquierda'],
      ['↻ 90°', function () { turn(90); }, '', 'Girar 90 grados a la derecha'],
      ['Recto', function () { F.setRot(fr, 0); E.commit('marco recto'); E.select(fr, { force: true }); }, '', 'Quitar el giro']
    ]));
    if (!fr.matches('.pb-text')) {
      var flipEl = fr.querySelector(':scope > img') || fr;
      var flip = function (axis) {
        var sc = String(flipEl.style.scale || '1 1').split(/\s+/).map(Number);
        if (sc.length < 2) sc[1] = sc[0];
        sc[axis] = -(sc[axis] || 1);
        flipEl.style.scale = sc[0] === 1 && sc[1] === 1 ? '' : sc[0] + ' ' + sc[1];
        E.commit(axis ? 'volteado en vertical' : 'volteado en horizontal');
      };
      k.push(U.fBtns([
        ['⇋ Voltear', function () { flip(0); }, '', 'Voltear en horizontal (espejo)'],
        ['⇵ Voltear', function () { flip(1); }, '', 'Voltear en vertical']
      ]));
    }
    // como rodea el texto de los cuadros a este marco (js/maqueta.js)
    var wrapNow = fr.getAttribute('data-wrap') || '';
    k.push(U.fSelect('Ajuste del texto', WB.WRAP_MODES, wrapNow, function (v) {
      if (v) fr.setAttribute('data-wrap', v); else fr.removeAttribute('data-wrap');
      // detras del texto: al fondo de la hoja; delante: encima de todo
      if (v === 'behind') fr.parentElement.insertBefore(fr, fr.parentElement.firstChild);
      else if (!v) fr.parentElement.appendChild(fr);
      E.commit('ajuste del texto: ' + (WB.WRAP_MODES.filter(function (m) { return m[0] === v; })[0] || ['', ''])[1].toLowerCase());
      E.select(fr, { force: true });
    }));
    if (/^(square|tight|topbottom)$/.test(wrapNow)) {
      k.push(U.fRange('Distancia al texto', { min: 0, max: 15, step: 0.5, value: parseFloat(fr.getAttribute('data-wrap-gap') || '3'), unit: ' mm', on: function (v) { fr.setAttribute('data-wrap-gap', v); chg(); } }));
    }
    k.push(U.fBtns([
      ['Traer al frente', function () { fr.parentElement.appendChild(fr); E.commit('marco al frente'); E.select(fr, { force: true }); }],
      ['Enviar al fondo', function () { fr.parentElement.insertBefore(fr, fr.parentElement.firstChild); E.commit('marco al fondo'); E.select(fr, { force: true }); }]
    ]));
    k.push(U.fBtns([
      ['Centrar a lo ancho', function () { fr.style.left = r1((sheet.clientWidth - fr.offsetWidth) / 2 / MM, true) + 'mm'; chg(); E.commit('marco centrado'); }],
      ['Todo el ancho', function () { fr.style.left = '0mm'; fr.style.width = '100%'; chg(); E.commit('marco a todo el ancho'); }]
    ]));
    k.push(U.note('Arrastra los bordes del recuadro para moverlo, los tiradores para estirarlo y el tirador redondo de arriba para girarlo; las flechas lo mueven 1 mm (5 mm con Mayúsculas) y Alt afina a décimas. Con «Ajuste del texto», el texto de los cuadros rodea este marco como en un periódico.'));
    return U.group('Marco en la hoja', k, true);
  }

  var baseExtra = P.extra;
  P.extra = function (el, t) {
    var more = (baseExtra && baseExtra(el, t)) || [];
    if (el && el.matches && el.matches('.pb-frame') && !el.matches('.pb-conn') && Ed.isPub()) more = [frameGroup(el)].concat(more);
    return more;
  };

  syncCatalog();
})();
