/* ==========================================================================
   weBlogger - estilos de parrafo y letra capital, como en Word e InDesign.

   ESTILOS: cada estilo tiene nombre, etiqueta (parrafo, titulo...), letra,
   cuerpo, interlineado, espacios, sangria, alineacion, color, mayusculas,
   letra capital y el estilo que sigue al pulsar Intro (Titular → Subtítulo
   → Entradilla → Cuerpo). Un parrafo con estilo lleva la clase ps-<id>;
   cambiar el estilo cambia a la vez todos los que lo usan. Lo escrito a mano
   encima (negrita, otro color...) manda sobre el estilo, como en Word.
   Los estilos son de toda la publicacion: viajan en el CSS propio de cada
   pagina, entre dos comentarios, con su definicion en JSON; asi se guardan,
   se exportan y se imprimen sin nada mas.

   LETRA CAPITAL (Formato → Letra capital…): en el texto, en el margen o
   elevada; cuantas lineas ocupa, su letra, su color y su distancia al
   texto. Usa initial-letter, la propiedad de CSS hecha para esto: la letra
   cae exactamente sobre las lineas que ocupa.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, D = WB.doc, P = WB.panels, h = P.h, U = P.ui, pub = WB.pub;

  var A = '/* wb-estilos-parrafo ', B = '/* fin wb-estilos-parrafo */';
  var TAGS = [['p', 'Párrafo'], ['h1', 'Título 1'], ['h2', 'Título 2'], ['h3', 'Título 3'], ['h4', 'Título 4'], ['blockquote', 'Cita']];
  var ALIGN = [['', '(la de la página)'], ['left', 'Izquierda'], ['center', 'Centrado'], ['right', 'Derecha'], ['justify', 'Justificado']];
  var CASE = [['', 'Como está escrito'], ['uppercase', 'MAYÚSCULAS'], ['small-caps', 'Versalitas'], ['capitalize', 'Iniciales En Mayúscula']];
  var WEIGHT = [['', '(la de la página)'], ['300', 'Fina'], ['400', 'Normal'], ['500', 'Media'], ['600', 'Seminegra'], ['700', 'Negrita'], ['800', 'Extra negrita'], ['900', 'Negra']];

  /* --------------------------------------------- guardar y leer ------- */

  function parse(css) {
    css = css || '';
    var a = css.indexOf(A), b = css.indexOf(B);
    if (a < 0 || b < a) return [];
    var end = css.indexOf('*/', a);
    try { return JSON.parse(css.slice(a + A.length, end).trim()) || []; } catch (e) { return []; }
  }
  function strip(css) {
    css = css || '';
    var a = css.indexOf(A), b = css.indexOf(B);
    if (a < 0 || b < a) return css;
    return (css.slice(0, a) + css.slice(b + B.length)).replace(/\n{3,}/g, '\n\n');
  }
  function list() { return parse((D.s && D.s.customCss) || (pub.pages[0] && pub.pages[0].s.customCss)); }
  function byId(id) { return list().filter(function (s) { return s.id === id; })[0]; }

  /** Carga una fuente en la ventana del editor (para la muestra del dialogo). */
  var winFonts = {};
  function winFont(name) {
    if (winFonts[name] || !WB.fontsUrl) return;
    winFonts[name] = true;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = WB.fontsUrl([name]);
    document.head.appendChild(l);
  }

  function n(v) { return v !== '' && v !== null && v !== undefined && !isNaN(parseFloat(v)); }

  /** El CSS de un estilo. */
  function cssOf(st) {
    var sel = 'html body .ps-' + st.id + '.ps-' + st.id + '.ps-' + st.id;
    var c = st.css || {}, out = [];
    if (c.font) out.push('font-family: ' + WB.fontStack(c.font));
    if (n(c.size)) out.push('font-size: ' + c.size + 'pt');
    if (c.weight) out.push('font-weight: ' + c.weight);
    if (c.italic) out.push('font-style: italic');
    if (c.color) out.push('color: ' + c.color);
    if (n(c.line)) out.push('line-height: ' + c.line);
    if (n(c.tracking)) out.push('letter-spacing: ' + c.tracking + 'em');
    if (c.align) out.push('text-align: ' + c.align);
    if (n(c.indent)) out.push('text-indent: ' + c.indent + 'mm');
    if (n(c.before)) out.push('margin-top: ' + c.before + 'pt');
    if (n(c.after)) out.push('margin-bottom: ' + c.after + 'pt');
    if (c.transform === 'small-caps') out.push('font-variant: small-caps', 'text-transform: none');
    else if (c.transform) out.push('text-transform: ' + c.transform);
    var css = sel + ' {\n  ' + out.join(';\n  ') + ';\n}\n';
    // los trozos partidos de un cuadro enlazado no repiten sangria (js/cadenas.js)
    css += sel + '[data-cont] { text-indent: 0; margin-top: 0; }\n';
    if (c.cap && +c.cap > 1) {
      css += sel + ':not([data-cont])::first-letter { initial-letter: ' + c.cap + '; ' +
        (c.capFont ? 'font-family: ' + WB.fontStack(c.capFont) + '; ' : '') +
        'color: ' + (c.capColor || 'var(--accent)') + '; font-weight: 700; margin-right: 0.08em; }\n';
    }
    return css;
  }

  /** Escribe los estilos en todas las paginas y en la que se ve. */
  function save(styles) {
    var block = styles.length ? A + JSON.stringify(styles) + ' */\n' + styles.map(cssOf).join('') + B + '\n' : '';
    var fonts = [];
    styles.forEach(function (s) { if (s.css && s.css.font) fonts.push(s.css.font); if (s.css && s.css.capFont) fonts.push(s.css.capFont); });
    var done = [];
    pub.pages.forEach(function (p) { if (done.indexOf(p.s) < 0) { p.s.customCss = strip(p.s.customCss).trim() + (block ? '\n\n' + block : ''); done.push(p.s); } });
    if (done.indexOf(D.s) < 0) D.s.customCss = strip(D.s.customCss).trim() + (block ? '\n\n' + block : '');
    E.applyVars();
    if (fonts.length) E.ensureFonts(fonts);
    WB.ui.markDirty(true);
    fillToolbar();
  }

  /* ---------------------------------------------- aplicar a un parrafo -- */

  var OK = /^(P|H1|H2|H3|H4|H5|H6|BLOCKQUOTE|LI)$/;

  function target() {
    var s = E.sel;
    var d = E.idoc;
    if (!d) return null;
    var sel = d.getSelection();
    if (sel && sel.rangeCount) {
      var n0 = sel.getRangeAt(0).startContainer;
      var el = n0.nodeType === 1 ? n0 : n0.parentElement;
      var b = el && el.closest && el.closest('p, h1, h2, h3, h4, h5, h6, blockquote, li');
      if (b && d.body.contains(b)) return b;
    }
    return s && OK.test(s.tagName) ? s : null;
  }

  function clsOf(el) { var m = /(?:^|\s)ps-([\w-]+)/.exec(el.className || ''); return m ? m[1] : ''; }

  function apply(id, el) {
    if (!el && WB.multi && WB.multi.on()) { WB.multi.each(function (h) { apply(id, h); }); return E.sel; }
    el = el || target();
    if (!el) { WB.ui.status('pon antes el cursor en un párrafo o un título'); return null; }
    var st = id ? byId(id) : null;
    var tag = st ? st.tag || 'p' : el.tagName.toLowerCase();
    var keep = (el.className || '').split(/\s+/).filter(function (c) { return c && !/^ps-/.test(c) && (!st || !/^(lead-dropcap|wb-lead|wb-note|wb-pull)$/.test(c)); });
    if (st) keep.push('ps-' + st.id);
    var out = el;
    if (el.tagName.toLowerCase() !== tag && el.tagName !== 'LI' && WB.fmt.retag) out = WB.fmt.retag(el, tag, keep.join(' ')) || el;
    else { out.className = keep.join(' '); if (!out.className) out.removeAttribute('class'); E.commit(); }
    WB.ui.status(st ? 'estilo «' + st.name + '»' : 'sin estilo de párrafo');
    E.select(out, { force: true });
    return out;
  }

  /** Para editor.js: el parrafo que crea Intro detras de uno con estilo. */
  WB.paraStyles = {
    next: function (host) {
      var id = clsOf(host);
      if (!id) return null;
      var st = byId(id);
      if (!st) return null;
      var nx = (st.next && byId(st.next)) || st;
      if (host.tagName === 'LI') return { tag: 'li', cls: 'ps-' + nx.id };
      return { tag: nx.tag || 'p', cls: 'ps-' + nx.id };
    },
    list: list,
    apply: apply
  };

  /* ------------------------------------------- estilos de prensa ------ */

  function preset() {
    var u = function () { return WB.uid().replace(/\W/g, '').slice(-6); };
    var ids = { tit: 'tit' + u(), sub: 'sub' + u(), ent: 'ent' + u(), cue: 'cue' + u(), lad: 'lad' + u(), pie: 'pie' + u(), fir: 'fir' + u(), cit: 'cit' + u(), ini: 'ini' + u() };
    return [
      { id: ids.tit, name: 'Titular', tag: 'h1', next: ids.sub, css: { font: 'Playfair Display', size: 34, weight: '800', line: 1.05, after: 6, tracking: -0.01 } },
      { id: ids.sub, name: 'Subtítulo', tag: 'h2', next: ids.ent, css: { font: 'Source Serif 4', size: 16, weight: '400', italic: true, line: 1.25, after: 8 } },
      { id: ids.ent, name: 'Entradilla', tag: 'p', next: ids.ini, css: { font: 'Source Serif 4', size: 12.5, weight: '600', line: 1.4, after: 8 } },
      { id: ids.ini, name: 'Cuerpo con capital', tag: 'p', next: ids.cue, css: { font: 'Source Serif 4', size: 10, line: 1.45, align: 'justify', after: 0, cap: 3 } },
      { id: ids.cue, name: 'Cuerpo de texto', tag: 'p', next: ids.cue, css: { font: 'Source Serif 4', size: 10, line: 1.45, align: 'justify', indent: 4, after: 0 } },
      { id: ids.lad, name: 'Ladillo', tag: 'h3', next: ids.cue, css: { font: 'Inter', size: 10.5, weight: '800', transform: 'uppercase', tracking: 0.04, before: 8, after: 3 } },
      { id: ids.cit, name: 'Cita destacada', tag: 'blockquote', next: ids.cue, css: { font: 'Playfair Display', size: 17, italic: true, line: 1.2, align: 'center', before: 10, after: 10 } },
      { id: ids.pie, name: 'Pie de foto', tag: 'p', next: ids.cue, css: { font: 'Inter', size: 8, line: 1.3, color: '#555555', after: 6 } },
      { id: ids.fir, name: 'Firma', tag: 'p', next: ids.cue, css: { font: 'Inter', size: 8.5, weight: '700', transform: 'uppercase', tracking: 0.06, after: 6 } }
    ];
  }

  /* ------------------------------------------- del formato de un parrafo -- */

  function fromElement(el) {
    var cs = E.idoc.defaultView.getComputedStyle(el), PT = 96 / 72, MMPX = 96 / 25.4;
    var fam = cs.fontFamily.split(',')[0].replace(/["']/g, '').trim();
    var font = WB.FONTS.some(function (f) { return f.name === fam; }) ? fam : '';
    var fs = parseFloat(cs.fontSize);
    var c = {
      font: font, size: Math.round(fs / PT * 10) / 10, weight: String(cs.fontWeight) === '400' ? '400' : String(cs.fontWeight),
      italic: cs.fontStyle === 'italic', color: WB.doc.toHex(cs.color), line: Math.round(parseFloat(cs.lineHeight) / fs * 100) / 100 || 1.4,
      align: /^(left|center|right|justify)$/.test(cs.textAlign) ? cs.textAlign : '',
      indent: Math.round(parseFloat(cs.textIndent) / MMPX * 10) / 10 || 0,
      before: Math.round(parseFloat(cs.marginTop) / PT * 10) / 10, after: Math.round(parseFloat(cs.marginBottom) / PT * 10) / 10,
      tracking: cs.letterSpacing === 'normal' ? 0 : Math.round(parseFloat(cs.letterSpacing) / fs * 1000) / 1000,
      transform: cs.fontVariantCaps === 'small-caps' ? 'small-caps' : (cs.textTransform === 'none' ? '' : cs.textTransform)
    };
    return { tag: OK.test(el.tagName) && el.tagName !== 'LI' ? el.tagName.toLowerCase() : 'p', css: c };
  }

  /* --------------------------------------------- dialogo de un estilo -- */

  function editDialog(st, isNew) {
    st = JSON.parse(JSON.stringify(st));
    var c = st.css = st.css || {};
    var styles = list();
    var inp = function (type, v, o) { var i = h('input', Object.assign({ type: type, class: 'input' }, o || {})); i.value = v === undefined || v === null ? '' : v; return i; };
    var sel = function (opts, v) { var s = h('select', { class: 'input' }, opts.map(function (o) { return h('option', { value: o[0], text: o[1] }); })); s.value = v || ''; if (s.selectedIndex < 0) s.selectedIndex = 0; return s; };
    var fonts = [['', '(la de la página)']].concat(WB.FONTS.map(function (f) { return [f.name, f.name]; }));
    var fld = function (label, ctl, cls) { return h('label', { class: 'field' + (cls ? ' ' + cls : '') }, [h('span', { text: label }), ctl]); };

    var fName = inp('text', st.name, { spellcheck: false });
    var fTag = sel(TAGS, st.tag || 'p');
    var fFont = sel(fonts, c.font);
    var fSize = inp('number', c.size, { min: 5, max: 120, step: 0.5 });
    var fWeight = sel(WEIGHT, c.weight);
    var fItalic = h('input', { type: 'checkbox' }); fItalic.checked = !!c.italic;
    var fColor = h('input', { type: 'color', class: 'color-in' }); fColor.value = c.color || '#1a1a1a'; var fColorOn = h('input', { type: 'checkbox' }); fColorOn.checked = !!c.color;
    var fLine = inp('number', c.line, { min: 0.8, max: 3, step: 0.05 });
    var fTrack = inp('number', c.tracking, { min: -0.1, max: 0.5, step: 0.005 });
    var fAlign = sel(ALIGN, c.align);
    var fIndent = inp('number', c.indent, { min: 0, max: 40, step: 0.5 });
    var fBefore = inp('number', c.before, { min: 0, max: 72, step: 1 });
    var fAfter = inp('number', c.after, { min: 0, max: 72, step: 1 });
    var fCase = sel(CASE, c.transform);
    var fCap = sel([['', 'Sin letra capital'], ['2', '2 líneas'], ['3', '3 líneas'], ['4', '4 líneas'], ['5', '5 líneas'], ['6', '6 líneas']], c.cap ? String(c.cap) : '');
    var fCapFont = sel([['', '(la del párrafo)']].concat(WB.FONTS.map(function (f) { return [f.name, f.name]; })), c.capFont);
    var fNext = sel([['', '(el mismo estilo)']].concat(styles.filter(function (s) { return s.id !== st.id; }).map(function (s) { return [s.id, s.name]; })), st.next === st.id ? '' : st.next);

    var sample = h('p', { class: 'ps-sample', text: 'Así queda el texto con este estilo: la lluvia de la madrugada dejó las calles del casco antiguo brillantes y vacías cuando los primeros repartidores empezaron su ronda.' });
    var read = function () {
      st.name = fName.value.trim() || 'Estilo sin nombre';
      st.tag = fTag.value;
      st.next = fNext.value || st.id;
      c.font = fFont.value; c.size = fSize.value === '' ? '' : +fSize.value; c.weight = fWeight.value; c.italic = fItalic.checked;
      c.color = fColorOn.checked ? fColor.value : ''; c.line = fLine.value === '' ? '' : +fLine.value; c.tracking = fTrack.value === '' ? '' : +fTrack.value;
      c.align = fAlign.value; c.indent = fIndent.value === '' ? '' : +fIndent.value; c.before = fBefore.value === '' ? '' : +fBefore.value; c.after = fAfter.value === '' ? '' : +fAfter.value;
      c.transform = fCase.value; c.cap = fCap.value ? +fCap.value : 0; c.capFont = fCapFont.value;
    };
    var preview = function () {
      read();
      var s = sample.style;
      s.fontFamily = c.font ? WB.fontStack(c.font) : '';
      s.fontSize = n(c.size) ? Math.min(28, c.size) + 'pt' : '';
      s.fontWeight = c.weight || ''; s.fontStyle = c.italic ? 'italic' : '';
      s.color = c.color || ''; s.lineHeight = n(c.line) ? c.line : ''; s.letterSpacing = n(c.tracking) ? c.tracking + 'em' : '';
      s.textAlign = c.align || ''; s.textIndent = n(c.indent) ? c.indent + 'mm' : '';
      s.textTransform = c.transform && c.transform !== 'small-caps' ? c.transform : ''; s.fontVariant = c.transform === 'small-caps' ? 'small-caps' : '';
      sample.classList.toggle('has-cap', !!c.cap);
      sample.style.setProperty('--cap-lines', c.cap || 3);
      if (c.font) winFont(c.font);
    };
    [fName, fTag, fFont, fSize, fWeight, fItalic, fColor, fColorOn, fLine, fTrack, fAlign, fIndent, fBefore, fAfter, fCase, fCap, fCapFont, fNext].forEach(function (x) { x.addEventListener('input', preview); x.addEventListener('change', preview); });
    var body = h('div', { class: 'ps-dialog' }, [
      h('div', { class: 'wb-form2 ps-form' }, [
        fld('Nombre', fName, 'c2'), fld('Es un', fTag),
        fld('Letra', fFont), fld('Cuerpo (pt)', fSize), fld('Grosor', fWeight),
        h('label', { class: 'field check' }, [fItalic, h('span', { text: 'Cursiva' })]),
        fld('Color', h('div', { class: 'color-row' }, [fColorOn, fColor])),
        fld('Interlineado', fLine), fld('Espaciado entre letras (em)', fTrack),
        fld('Alineación', fAlign), fld('Sangría de 1.ª línea (mm)', fIndent),
        fld('Espacio antes (pt)', fBefore), fld('Espacio después (pt)', fAfter),
        fld('Mayúsculas', fCase), fld('Letra capital', fCap), fld('Letra de la capital', fCapFont),
        fld('Estilo siguiente (al pulsar Intro)', fNext, 'c2')
      ]),
      h('div', { class: 'ps-preview' }, [sample])
    ]);
    preview();
    return WB.dlg.show({
      kind: 'info', title: isNew ? 'Nuevo estilo de párrafo' : 'Modificar el estilo «' + st.name + '»', wide: 900, body: body,
      buttons: [{ id: 'no', label: 'Cancelar', isCancel: true }, { id: 'ok', label: isNew ? 'Crear el estilo' : 'Guardar', variant: 'primary', isDefault: true }]
    }).then(function (id) {
      if (id !== 'ok') return null;
      read();
      var all = list(), i = all.map(function (s) { return s.id; }).indexOf(st.id);
      if (i > -1) all[i] = st; else all.push(st);
      save(all);
      return st;
    });
  }

  function newFromSelection() {
    var el = target();
    var base = el ? fromElement(el) : { tag: 'p', css: { size: 11, line: 1.4 } };
    var st = { id: 'e' + WB.uid().replace(/\W/g, '').slice(-8), name: '', tag: base.tag, next: '', css: base.css };
    return editDialog(st, true).then(function (s) { if (s && el) apply(s.id, el); });
  }

  /* ---------------------------------------------- administrador ------- */

  function manager() {
    var box = h('div', { class: 'ps-list' });
    var paint = function () {
      box.textContent = '';
      var all = list();
      if (!all.length) box.appendChild(h('p', { class: 'pnote', text: 'Esta publicación aún no tiene estilos de párrafo. Crea uno a partir del párrafo donde está el cursor o añade los estilos de prensa (titular, subtítulo, entradilla, cuerpo, ladillo, cita, pie de foto y firma).' }));
      all.forEach(function (st) {
        var used = E.idoc ? E.idoc.querySelectorAll('.ps-' + st.id).length : 0;
        var row = h('div', { class: 'ps-row' }, [
          h('button', { type: 'button', class: 'ps-name', title: 'Aplicar al párrafo del cursor', text: st.name, onclick: function () { apply(st.id); } }),
          h('span', { class: 'ps-meta', text: (TAGS.filter(function (t) { return t[0] === (st.tag || 'p'); })[0] || ['', ''])[1] + (st.css && st.css.size ? ' · ' + st.css.size + ' pt' : '') + (st.css && st.css.font ? ' · ' + st.css.font : '') + (used ? ' · ' + used + ' en esta página' : '') }),
          h('button', { type: 'button', class: 'btn btn-ghost mini-btn', text: 'Modificar…', onclick: function () { editDialog(st).then(paint); } }),
          h('button', { type: 'button', class: 'btn btn-ghost mini-btn', text: 'Quitar', onclick: function () {
            WB.dlg.confirm('Quitar el estilo', 'Los párrafos que lo usan se quedan con la letra de la página. ¿Quitar «' + st.name + '»?').then(function (yes) {
              if (!yes) return;
              save(list().filter(function (s) { return s.id !== st.id; }).map(function (s) { if (s.next === st.id) s.next = s.id; return s; }));
              paint();
            });
          } })
        ]);
        box.appendChild(row);
      });
    };
    paint();
    var body = h('div', null, [
      box,
      h('div', { class: 'btn-row' }, [
        h('button', { type: 'button', class: 'btn btn-primary', text: 'Nuevo a partir del párrafo…', onclick: function () { newFromSelection().then(paint); } }),
        h('button', { type: 'button', class: 'btn', text: 'Añadir los estilos de prensa', onclick: function () { save(list().concat(preset())); paint(); } })
      ])
    ]);
    return WB.dlg.show({ kind: 'info', title: 'Estilos de párrafo', wide: 760, body: body, buttons: [{ id: 'ok', label: 'Cerrar', variant: 'primary', isDefault: true }] });
  }

  /* -------------------------------------------------- letra capital --- */

  function capDialog() {
    var el = target();
    if (!el || !/^(P|BLOCKQUOTE|LI|DIV)$/.test(el.tagName)) { WB.ui.status('pon antes el cursor en un párrafo'); return; }
    var cur = el.classList.contains('wb-cap') ? el.getAttribute('data-cap') || 'texto' : '';
    var st = el.style;
    var pos = h('div', { class: 'cap-pos' });
    var mode = cur;
    [['', 'Ninguna'], ['texto', 'En el texto'], ['margen', 'En el margen'], ['elevada', 'Elevada']].forEach(function (o) {
      var b = h('button', { type: 'button', class: 'cap-opt' + (mode === o[0] ? ' is-on' : ''), 'data-v': o[0] }, [h('span', { class: 'cap-ico cap-' + (o[0] || 'none') }, [h('b', { text: 'A' }), h('i'), h('i'), h('i')]), h('span', { text: o[1] })]);
      b.addEventListener('click', function () { mode = o[0]; pos.querySelectorAll('.cap-opt').forEach(function (x) { x.classList.toggle('is-on', x === b); }); });
      pos.appendChild(b);
    });
    var fonts = [['', '(la del párrafo)']].concat(WB.FONTS.map(function (f) { return [f.name, f.name]; }));
    var selF = h('select', { class: 'input' }, fonts.map(function (o) { return h('option', { value: o[0], text: o[1] }); }));
    selF.value = (st.getPropertyValue('--cap-font') || '').replace(/["']/g, '').split(',')[0].trim();
    if (selF.selectedIndex < 0) selF.value = '';
    var lines = h('input', { type: 'number', class: 'input', min: 2, max: 10, step: 1 }); lines.value = parseInt(st.getPropertyValue('--cap-lines'), 10) || 3;
    var gap = h('input', { type: 'number', class: 'input', min: 0, max: 20, step: 0.5 }); gap.value = parseFloat(st.getPropertyValue('--cap-gap')) || 1;
    var color = h('input', { type: 'color', class: 'color-in' });
    var col = st.getPropertyValue('--cap-color').trim();
    color.value = col && /^#/.test(col) ? col : WB.doc.toHex(E.idoc.defaultView.getComputedStyle(E.idoc.documentElement).getPropertyValue('--accent').trim() || '#b91c1c');
    var useAccent = h('input', { type: 'checkbox' }); useAccent.checked = !col || /^var/.test(col);
    var fld = function (label, ctl) { return h('label', { class: 'field' }, [h('span', { text: label }), ctl]); };
    var body = h('div', null, [
      pos,
      h('div', { class: 'wb-form2' }, [
        fld('Letra', selF), fld('Líneas que ocupa', lines), fld('Distancia al texto (mm)', gap),
        fld('Color', h('div', { class: 'color-row' }, [color, h('label', { class: 'field check' }, [useAccent, h('span', { text: 'el de acento' })])]))
      ])
    ]);
    return WB.dlg.show({
      kind: 'info', title: 'Letra capital', wide: 560, body: body,
      buttons: [{ id: 'no', label: 'Cancelar', isCancel: true }, { id: 'ok', label: 'Aceptar', variant: 'primary', isDefault: true }]
    }).then(function (id) {
      if (id !== 'ok') return;
      el.classList.remove('lead-dropcap');
      ['--cap-lines', '--cap-font', '--cap-color', '--cap-gap'].forEach(function (k) { st.removeProperty(k); });
      if (!mode) { el.classList.remove('wb-cap'); el.removeAttribute('data-cap'); E.commit('sin letra capital'); return; }
      el.classList.add('wb-cap');
      el.setAttribute('data-cap', mode);
      st.setProperty('--cap-lines', Math.max(2, Math.min(10, parseInt(lines.value, 10) || 3)));
      if (selF.value) { st.setProperty('--cap-font', WB.fontStack(selF.value)); E.ensureFonts([selF.value]); }
      if (!useAccent.checked) st.setProperty('--cap-color', color.value);
      st.setProperty('--cap-gap', (parseFloat(gap.value) || 0) + 'mm');
      if (mode === 'margen') { st.removeProperty('--cap-w'); measureCaps(); } else st.removeProperty('--cap-w');
      E.commit('letra capital ' + (mode === 'margen' ? 'en el margen' : mode === 'elevada' ? 'elevada' : 'en el texto'));
      E.select(el, { force: true });
    });
  }

  /** Mide el ancho de las capitales en el margen: el texto queda a ras. */
  function measureCaps(d) {
    d = d || E.idoc;
    if (!d) return;
    var z = parseFloat(d.documentElement.style.zoom) || 1;
    d.querySelectorAll('.wb-cap[data-cap="margen"]').forEach(function (el) {
      var w = d.createTreeWalker(el, NodeFilter.SHOW_TEXT), t, at = -1;
      while ((t = w.nextNode())) { at = t.data.search(/\S/); if (at > -1) break; }
      if (!t) return;
      var r = d.createRange();
      r.setStart(t, at); r.setEnd(t, at + 1);
      var px = r.getBoundingClientRect().width / z;
      if (px > 0) el.style.setProperty('--cap-w', Math.round(px * 10) / 10 + 'px');
    });
  }
  WB.paraStyles.measureCaps = measureCaps;

  /* ---------------------------------------------- barra y paneles ----- */

  var selPara = document.getElementById('fmtPara');
  var grp = null;
  function fillToolbar() {
    if (!selPara) return;
    if (grp) grp.remove();
    var all = list();
    grp = h('optgroup', { label: 'Estilos de la publicación' }, all.map(function (s) { return h('option', { value: 'ps:' + s.id, text: s.name }); }).concat([h('option', { value: 'ps:', text: 'Sin estilo propio' }), h('option', { value: 'ps-manage', text: 'Estilos de párrafo…' })]));
    selPara.appendChild(grp);
  }
  if (selPara) {
    // antes que el manejador de formato.js, que no conoce estos valores
    selPara.addEventListener('change', function (ev) {
      var v = selPara.value;
      if (v.indexOf('ps:') === 0 || v === 'ps-manage') {
        ev.stopImmediatePropagation();
        selPara.value = '';
        if (v === 'ps-manage') manager(); else apply(v.slice(3));
      }
    }, true);
  }

  /** Marca en la barra el estilo del parrafo del cursor. */
  function syncToolbar() {
    if (!selPara || !grp) return;
    var el = target();
    var id = el ? clsOf(el) : '';
    if (id && byId(id)) selPara.value = 'ps:' + id;
  }

  var baseMount = E.mount;
  E.mount = function () {
    return baseMount.apply(this, arguments).then(function (r) {
      fillToolbar();
      if (E.idoc) {
        E.idoc.addEventListener('selectionchange', function () { setTimeout(syncToolbar, 0); });
        var fonts = [];
        list().forEach(function (s) { if (s.css && s.css.font) fonts.push(s.css.font); if (s.css && s.css.capFont) fonts.push(s.css.capFont); });
        if (fonts.length) E.ensureFonts(fonts);
        // con las letras ya cargadas se mide de nuevo
        var d0 = E.idoc;
        measureCaps(d0);
        if (d0.fonts && d0.fonts.ready) d0.fonts.ready.then(function () { if (E.idoc === d0) measureCaps(d0); });
      }
      return r;
    });
  };

  function styleGroup(el) {
    var all = list(), id = clsOf(el), k = [];
    var opts = [['', '(sin estilo propio)']].concat(all.map(function (s) { return [s.id, s.name]; }));
    k.push(U.fSelect('Estilo de párrafo', opts, id, function (v) { apply(v, el); }));
    k.push(U.fBtns([
      ['Nuevo a partir de este…', function () { newFromSelection(); }],
      id && byId(id) ? ['Modificar…', function () { editDialog(byId(id)); }] : null
    ]));
    if (id && byId(id)) {
      k.push(U.fBtns([['Actualizar el estilo con este párrafo', function () {
        var st = byId(id), f = fromElement(el);
        st.css = Object.assign(st.css || {}, f.css, { cap: st.css && st.css.cap, capFont: st.css && st.css.capFont });
        // lo escrito a mano pasa al estilo y se quita del parrafo
        ['fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'color', 'lineHeight', 'letterSpacing', 'textAlign', 'textIndent', 'marginTop', 'marginBottom', 'textTransform'].forEach(function (p) { el.style[p] = ''; });
        save(list().map(function (s) { return s.id === id ? st : s; }));
        E.commit('estilo «' + st.name + '» actualizado');
      }]]));
    }
    k.push(U.fBtns([['Letra capital…', capDialog], ['Todos los estilos…', manager]]));
    return U.group('Estilos de párrafo', k, true);
  }

  var baseExtra = P.extra;
  P.extra = function (el, t) {
    var more = (baseExtra && baseExtra(el, t)) || [];
    if (el && el.matches && OK.test(el.tagName)) more = [styleGroup(el)].concat(more);
    return more;
  };

  WB.actions['para-styles'] = function () { if (E.idoc) return manager(); };
  WB.actions['para-style-new'] = function () { if (E.idoc) return newFromSelection(); };
  WB.actions['drop-cap'] = function () { if (E.idoc) return capDialog(); };
})();
