/* ==========================================================================
   weBlogger - revision de normas de edicion e imprenta.

   No existe una «ISO del periodico» unica: un diario profesional cumple
   varias normas a la vez, y esto es lo que se revisa aqui.

   IMPRENTA
     ISO 12647-3  rotativa coldset sobre papel prensa: carga maxima de tinta
                  240 %, imagenes a 150-200 ppp, texto negro a una tinta,
                  nada de texto fino en color o en negativo.
     ISO 12647-2  offset sobre estucado (revistas): 300 % y 225-300 ppp.
     ISO 216 / DIN 16604  formatos de papel (A4, A3; berlines, renano, nordico).
     ISO 3297     ISSN de la publicacion, en la mancheta.

   EDICION (libro de estilo y ortotipografia del español)
     cuerpo de lectura, ancho de columna e interlineado; pliegos de 4
     paginas; cada pagina en su hoja; cabecera, fecha, folio y mancheta
     (pie de imprenta); pies y creditos de foto; titulares sin punto final;
     textos de muestra sin sustituir; comillas « », raya, puntos suspensivos,
     espacio antes de %, dobles espacios.

   La revision sale en un panel que no bloquea: cada aviso lleva «Ir» para
   saltar al sitio, y lo que tiene arreglo automatico lleva su boton.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, D = WB.doc, P = WB.panels, pub = WB.pub, Ed = WB.edition;
  var h = P.h;
  var N = WB.norms = {};
  var panel = null;

  function isPaper() { return pub.medium === 'periodico'; }
  // la tipografia de prensa es cosa de periodicos: un documento o una
  // publicacion en blanco se quedan con su cuerpo de oficina
  function isPress() { return isPaper() && (!pub.kind || pub.kind === 'periodico'); }
  function clip(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  function pt(px) { return px * 0.75; }
  function f1(n) { return String(Math.round(n * 10) / 10).replace('.', ','); }
  function median(a) { if (!a.length) return 0; a = a.slice().sort(function (x, y) { return x - y; }); return a[Math.floor(a.length / 2)]; }

  /* ----------------------------------------------- bloque: la mancheta -- */

  var IMPRINT = '<div class="np-imprint" data-wb-slot>' +
    '<h4>Nombre de la publicación</h4>' +
    '<p><strong>Director:</strong> Nombre y apellidos · <strong>Subdirección:</strong> Nombre y apellidos · <strong>Redactor jefe:</strong> Nombre y apellidos</p>' +
    '<p><strong>Edita:</strong> Nombre de la empresa editora, S. L. · <strong>Redacción y administración:</strong> Calle y número, código postal, ciudad · <strong>Teléfono:</strong> 000 000 000 · <strong>Correo:</strong> redaccion@ejemplo.org</p>' +
    '<p><strong>Imprime:</strong> Nombre de la imprenta, ciudad · <strong>Distribuye:</strong> Nombre de la distribuidora</p>' +
    '<p><strong>Depósito legal:</strong> X 0000-2026 · <strong>ISSN:</strong> 0000-0000 · <strong>Año</strong> I · <strong>Número</strong> 1 · <strong>Precio:</strong> 0,00 €</p>' +
    '<p>© Nombre de la empresa editora. Prohibida la reproducción total o parcial sin autorización.</p></div>';

  if (WB.TYPES) WB.TYPES.unshift({ sel: '.np-imprint', name: 'Mancheta', kind: 'content' });
  (WB.CATALOG || []).forEach(function (c) {
    if (c.cat === 'Diario' && !c.items.some(function (i) { return i.id === 'np-imprint'; })) {
      c.items.push({ id: 'np-imprint', name: 'Mancheta', icon: 'ic-box', html: function () { return IMPRINT; } });
    }
  });
  N.imprintHtml = IMPRINT;

  /* ----------------------------------------------------- ortotipografia -- */

  // [clave, que es, expresion, sustitucion, idiomas]
  var ORTO = [
    ['espacios', 'espacios dobles', / {2,}/g, ' '],
    ['antes', 'espacios antes de coma o punto', /(\S) +([,.;:](?:\s|$))/g, '$1$2', 'es ca gl eu en it pt de'],
    ['antes-fr', 'espacios antes de coma o punto', /(\S) +([,.](?:\s|$))/g, '$1$2', 'fr'],
    ['alto-fr', 'signos dobles sin su espacio fijo ( : ; ! ? )', /([\p{L}\d»)]) ?([;!?]|:(?=\s|$))/gu, '$1\u00a0$2', 'fr'],
    ['suspensivos', 'puntos suspensivos con tres puntos (…)', /\.{3}/g, '…'],
    ['porcentaje', 'porcentajes pegados a la cifra (5 %)', /(\d)%/g, '$1\u00a0%', 'es ca gl fr de'],
    ['comillas', 'comillas rectas en vez de « »', /"([^"\n]{1,300})"/g, '«$1»', 'es ca gl eu it pt'],
    ['comillas-fr', 'comillas rectas en vez de « »', /"([^"\n]{1,300})"/g, '«\u00a0$1\u00a0»', 'fr'],
    ['comillas-en', 'comillas rectas en vez de “ ”', /"([^"\n]{1,300})"/g, '“$1”', 'en'],
    ['comillas-de', 'comillas rectas en vez de „ “', /"([^"\n]{1,300})"/g, '„$1“', 'de'],
    ['raya', 'guion usado como raya (—)', /(\s)-(\s)/g, '$1—$2', 'es ca gl eu it pt fr'],
    ['raya-corta', 'guion usado como raya (–)', /(\s)-(\s)/g, '$1–$2', 'en de'],
    ['ela', 'ele geminada mal escrita (l·l)', /([aeiouàèéíòóú]l)[.•](l[aeiouàèéíòóú])/gi, '$1·$2', 'ca']
  ];
  // el ultimo dato: idiomas en los que vale; sin el, en todos
  function langOf(el) { var l = el.closest('[lang]'); return String((l && l.lang) || D.s.lang || 'es').toLowerCase().split('-')[0]; }

  function textNodes(doc) {
    var root = doc.querySelector('main') || doc.body, out = [];
    var w = doc.createTreeWalker(root, 4, null);
    var n;
    while ((n = w.nextNode())) {
      var p = n.parentElement;
      if (!p || p.closest('script, style, code, pre, .wb-code, [data-wb-noedit]')) continue;
      if (n.nodeValue.trim()) out.push(n);
    }
    return out;
  }

  /** Cuenta (o corrige) las faltas de ortotipografia de un documento. */
  function orto(doc, fix) {
    var counts = {}, total = 0;
    textNodes(doc).forEach(function (n) {
      var v = n.nodeValue, lang = langOf(n.parentElement);
      ORTO.forEach(function (r) {
        if (r[4] && r[4].split(' ').indexOf(lang) < 0) return;
        var m = v.match(r[2]);
        if (!m) return;
        counts[r[0]] = (counts[r[0]] || 0) + m.length;
        total += m.length;
        if (fix) v = v.replace(r[2], r[3]);
      });
      if (fix && v !== n.nodeValue) n.nodeValue = v;
    });
    return { counts: counts, total: total };
  }

  N.fixOrto = function () {
    var done = 0;
    pub.each(function (p, i, doc) { done += orto(doc, true).total; });
    if (done) { E.commit('ortotipografía'); WB.ui.markDirty(true); }
    WB.ui.status(done ? 'ortotipografía: ' + done + ' correcciones en ' + pub.pages.length + ' páginas' : 'ortotipografía: nada que corregir');
    N.open();
  };

  /* ------------------------------------------------------- cuerpo de texto -- */

  var BODY_MARK = '/* wb-cuerpo */';
  function bodyParas(doc) {
    return Array.prototype.filter.call(doc.querySelectorAll('.article-content p, .wb-flow p, .np-story p'), function (p) {
      return !p.closest('figcaption, .np-deck, .wb-note, .np-brief, .np-imprint, .np-box, blockquote, .np-opinion, .stat-card, footer') && p.textContent.trim().length > 40;
    });
  }

  /**
   * Tipografia de prensa: escala la pagina para que el cuerpo de lectura mida
   * `target` puntos y cierra el interlineado al 130 %. Va en el CSS propio de
   * cada pagina, asi que tambien sale en el PDF. `quiet`: sin reabrir el panel.
   */
  N.fitBody = function (target, quiet) {
    var d = E.idoc; if (!d) return false;
    target = target || 9.5;
    var sizes = bodyParas(d).map(function (p) { return parseFloat(d.defaultView.getComputedStyle(p).fontSize); });
    var now = median(sizes);
    if (!now) return false;
    var root = parseFloat(d.defaultView.getComputedStyle(d.documentElement).fontSize) || 16;
    var px = Math.round(root * (target / 0.75) / now * 100) / 100;
    var rule = BODY_MARK + ' html { font-size: ' + px + 'px; } .article-content p, .wb-flow p, .np-story p, .np-col p { line-height: 1.3 !important; }';
    pub.pages.forEach(function (p) { p.s.customCss = withRule(p.s.customCss, rule); });
    E.applyVars();
    if (!quiet) E.commit('tipografía de prensa: ' + f1(target) + ' pt');
    if (Ed && Ed.applyView) Ed.applyView();
    if (!quiet) { WB.ui.markDirty(true); setTimeout(N.open, 250); }
    return true;
  };
  function withRule(css, rule) {
    css = String(css || '').split('\n').filter(function (l) { return l.indexOf(BODY_MARK) !== 0; }).join('\n').trim();
    return rule ? (css ? css + '\n' : '') + rule : css;
  }
  function ruleOf(css) { return String(css || '').split('\n').filter(function (l) { return l.indexOf(BODY_MARK) === 0; })[0] || ''; }

  // un periodico nuevo nace ya con tipografia de prensa, y sus paginas la heredan
  var baseOpened = pub.opened;
  pub.opened = function (folder, isNew) {
    var r = baseOpened.apply(this, arguments);
    if (isNew) setTimeout(function () {
      if (isPress() && E.idoc && !ruleOf(D.s.customCss)) N.fitBody(Ed.pressNorm().id === 'prensa' ? 9.5 : 10, true);
    }, 700);
    return r;
  };
  var baseAdd = pub.add;
  pub.add = function () {
    return baseAdd.apply(this, arguments).then(function (x) {
      var rule = ruleOf(pub.pages[0].s.customCss);
      if (isPress() && rule && !ruleOf(D.s.customCss)) { D.s.customCss = withRule(D.s.customCss, rule); E.applyVars(); if (Ed.applyView) Ed.applyView(); }
      return x;
    });
  };

  /* ------------------------------------------------- hojas de cada pagina -- */
  // solo se puede medir la pagina montada: se apunta al salir de ella
  var sheets = new WeakMap();
  function record() {
    var p = pub.pages[pub.cur];
    if (p && isPaper() && E.idoc && Ed.cuts) sheets.set(p, Ed.cuts().length + 1);
  }
  ['go', 'addFiller', 'duplicate'].forEach(function (k) {
    var f = pub[k];
    if (typeof f !== 'function') return;
    pub[k] = function () { try { record(); } catch (e) {} return f.apply(this, arguments); };
  });

  /* ------------------------------------------------------------ revisar -- */

  function isDark(c) { var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); if (!m) return true; return (+m[1] * 299 + +m[2] * 587 + +m[3] * 114) / 1000 < 90; }
  function isLight(c) { var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); if (!m) return false; return (+m[1] * 299 + +m[2] * 587 + +m[3] * 114) / 1000 > 170; }
  function isGray(c) { var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(c || ''); if (!m) return true; return Math.max(m[1], m[2], m[3]) - Math.min(m[1], m[2], m[3]) < 28; }

  var SAMPLE = /Escribe aquí|Sustitúyelo por el tuyo|Titular de portada|^Pie de foto$|^Pie de la imagen$|Nombre y apellidos|Texto breve de la tarjeta|Titular de la noticia principal|Nombre de la publicación/;

  function review() {
    var d = E.idoc, w = d.defaultView, cs = function (el) { return w.getComputedStyle(el); };
    var paper = isPaper();
    var norm = Ed && Ed.pressNorm ? Ed.pressNorm() : { short: 'ISO 12647-3', ink: 240, ppi: 150, id: 'prensa' };
    var secs = [];
    function sec(title, note) { var s = { title: title, note: note || '', items: [] }; secs.push(s); return s; }
    function add(s, level, text, o) { s.items.push(Object.assign({ level: level, text: text }, o || {})); }

    /* ---- imprenta ---- */
    if (paper) {
      var pp = Ed.paper();
      var s1 = sec('Imprenta · ' + norm.short, 'Medidas de la página abierta, a tamaño real de papel.');
      add(s1, 'ok', 'Formato ' + pp.name + ', ' + pp.mm[0] + '×' + pp.mm[1] + ' mm' + (pp.std ? ' (' + pp.std + ')' : '') + ' · márgenes de ' + pp.m + ' mm');
      add(s1, 'info', 'Al exportar el «PDF para imprenta»: CMYK con carga máxima de tinta ' + norm.ink + ' %, texto negro a una sola tinta, fuentes incrustadas, sangrado y marcas de corte.', { fix: ['Exportar PDF…', function () { N.close(); WB.actions.press(); }] });

      // resolucion de las imagenes al tamaño impreso
      var low = [], okImgs = 0;
      d.querySelectorAll('main img').forEach(function (img) {
        if (/^data:image\/svg|\.svg(\?|$)/i.test(img.currentSrc || img.src) || !img.naturalWidth) return;
        var wpx = img.getBoundingClientRect().width;
        if (wpx < 30) return;
        var ppi = img.naturalWidth / (wpx / 96);
        if (ppi < norm.ppi) low.push([img, ppi, wpx]); else okImgs++;
      });
      if (!low.length) add(s1, 'ok', okImgs ? 'Las ' + okImgs + ' fotografías tienen resolución suficiente (' + norm.ppi + ' ppp o más al tamaño impreso)' : 'No hay fotografías de mapa de bits que comprobar en esta página');
      low.slice(0, 6).forEach(function (x) {
        add(s1, x[1] < norm.ppi * 0.6 ? 'err' : 'warn', 'Foto a ' + Math.round(x[1]) + ' ppp (' + x[0].naturalWidth + ' px en ' + Math.round(x[2] / 96 * 25.4) + ' mm de ancho): hacen falta ' + norm.ppi + ' ppp. Usa un original mayor o redúcela en la página.', { el: x[0].closest('figure') || x[0] });
      });
      if (low.length > 6) add(s1, 'warn', 'Y ' + (low.length - 6) + ' fotografías más por debajo de ' + norm.ppi + ' ppp');

      // texto demasiado pequeño, y texto fino en color o en negativo
      var tiny = [], risky = [];
      d.querySelectorAll('main p, main li, main span, main a, main figcaption, main td, main th, main small, main cite').forEach(function (el) {
        if (!el.firstChild || el.children.length && !Array.prototype.some.call(el.childNodes, function (n) { return n.nodeType === 3 && n.nodeValue.trim(); })) return;
        if (!el.textContent.trim() || !el.getClientRects().length) return;
        var c = cs(el), size = pt(parseFloat(c.fontSize));
        if (size < 6) tiny.push([el, size]);
        else if (!isDark(c.color) && isLight(c.color) ? size < 8 : (!isGray(c.color) && size < 6.5)) risky.push([el, size]);
      });
      if (!tiny.length) add(s1, 'ok', 'Ningún texto por debajo de 6 pt, el mínimo legible en rotativa');
      else add(s1, 'err', tiny.length + ' textos por debajo de 6 pt (el menor, ' + f1(Math.min.apply(null, tiny.map(function (x) { return x[1]; }))) + ' pt): en papel prensa se empastan', { el: tiny[0][0] });
      if (risky.length) add(s1, 'warn', risky.length + ' textos finos en negativo (menos de 8 pt) o en color (menos de 6,5 pt): con el registro de una rotativa salen borrosos. Ponlos en negro o súbelos de cuerpo.', { el: risky[0][0] });
      else add(s1, 'ok', 'No hay texto fino en color ni en negativo');
    }

    /* ---- pagina y pliego ---- */
    if (paper) {
      var s2 = sec('Página y pliego');
      // cada «pagina» del editor puede ocupar varias hojas de papel: el pliego se cuenta en hojas
      record();
      var n = 0, unknown = 0;
      pub.pages.forEach(function (p) { var k = sheets.get(p); if (!k) { unknown++; k = 1; } n += k; });
      var how = n + (n === 1 ? ' hoja' : ' hojas') + ' de papel en ' + pub.pages.length + (pub.pages.length === 1 ? ' página' : ' páginas') + (unknown ? ' (' + unknown + ' sin abrir todavía: se cuentan como una hoja)' : '');
      if (n % 4 === 0) add(s2, 'ok', how + ': completan ' + (n / 4) + (n === 4 ? ' pliego' : ' pliegos') + ' de 4');
      else add(s2, 'warn', how + '. Un periódico se imprime en pliegos de 4: faltan ' + (4 - n % 4) + ' para completar el pliego.', { fix: ['Añadir ' + (4 - n % 4) + (4 - n % 4 === 1 ? ' página' : ' páginas'), function () { var k = 4 - n % 4, ch = Promise.resolve(); for (var i = 0; i < k; i++) ch = ch.then(function () { return pub.addFiller(); }); ch.then(N.open); }] });
      var cuts = Ed.cuts ? Ed.cuts().length : 0;
      if (!cuts) add(s2, 'ok', 'La página abierta cabe en una hoja');
      else add(s2, 'info', 'La página abierta ocupa ' + (cuts + 1) + ' hojas. La línea roja marca cada corte: comprueba que ningún titular ni ninguna foto queda partido o solo al pie de la hoja.');
    }

    /* ---- tipografia de lectura ---- */
    var s3 = sec('Tipografía de lectura', paper ? 'Valores habituales en prensa diaria.' : '');
    var paras = bodyParas(d);
    if (!paras.length) add(s3, 'info', 'La página abierta no tiene todavía texto corrido que medir');
    else {
      var sizes = [], leads = [], cpls = [];
      paras.slice(0, 80).forEach(function (p) {
        var c = cs(p), fs = parseFloat(c.fontSize), lh = parseFloat(c.lineHeight);
        sizes.push(fs);
        if (lh) leads.push(lh / fs);
        var colW = p.getBoundingClientRect().width;
        var flow = p.closest('.wb-flow');
        if (flow) { var fc = cs(flow), k = parseInt(fc.columnCount, 10) || 1, gap = parseFloat(fc.columnGap) || 0; colW = (flow.getBoundingClientRect().width - gap * (k - 1)) / k; }
        // con tres renglones o mas se cuentan las letras de verdad; si no, se estima por el ancho
        var rows = !flow && lh ? Math.round(p.getBoundingClientRect().height / lh) : 0;
        if (rows >= 3) cpls.push(p.textContent.trim().length / (rows - 0.5));
        else if (colW > 20) cpls.push(colW / (fs * 0.47));
      });
      var size = pt(median(sizes)), lead = median(leads), cpl = Math.round(median(cpls));
      if (paper) {
        var lo = norm.id === 'prensa' ? 8 : 8.5, hi = norm.id === 'prensa' ? 10.5 : 11;
        if (size >= lo && size <= hi) add(s3, 'ok', 'Cuerpo de lectura: ' + f1(size) + ' pt (lo habitual, de ' + f1(lo) + ' a ' + f1(hi) + ' pt)');
        else add(s3, 'warn', 'Cuerpo de lectura: ' + f1(size) + ' pt. En ' + (norm.id === 'prensa' ? 'un diario' : 'una revista') + ' lo habitual es de ' + f1(lo) + ' a ' + f1(hi) + ' pt' + (size > hi ? ': así cabe mucho menos texto por página.' : ': cuesta leerlo.'), { el: paras[0], fix: ['Poner tipografía de prensa', function () { N.fitBody(norm.id === 'prensa' ? 9.5 : 10); }] });
        if (cpl >= 24 && cpl <= 48) add(s3, 'ok', 'Ancho de columna: unas ' + cpl + ' letras por línea (lo cómodo en prensa, de 26 a 45)');
        else add(s3, 'warn', 'Ancho de columna: unas ' + cpl + ' letras por línea. ' + (cpl < 24 ? 'Columnas muy estrechas: salen ríos y demasiadas palabras partidas. Quita una columna o reduce el cuerpo.' : 'Líneas largas para un diario: reparte el texto en más columnas.'), { el: paras[0] });
        if (lead) {
          if (lead >= 1.05 && lead <= 1.4) add(s3, 'ok', 'Interlineado: ' + f1(lead * 100) + ' % del cuerpo');
          else add(s3, 'warn', 'Interlineado: ' + f1(lead * 100) + ' % del cuerpo. En prensa va de 105 a 135 %: ' + (lead > 1.4 ? 'tan abierto gasta papel.' : 'tan apretado se empasta.'), { el: paras[0], fix: ['Poner tipografía de prensa', function () { N.fitBody(norm.id === 'prensa' ? 9.5 : 10); }] });
        }
      } else {
        if (size >= 11.5) add(s3, 'ok', 'Texto de lectura: ' + Math.round(median(sizes)) + ' px, cómodo en pantalla');
        else add(s3, 'warn', 'Texto de lectura: ' + Math.round(median(sizes)) + ' px. En pantalla conviene 16 px o más.', { el: paras[0] });
        if (cpl <= 90) add(s3, 'ok', 'Unas ' + cpl + ' letras por línea (lo cómodo, de 45 a 90)');
        else add(s3, 'warn', 'Unas ' + cpl + ' letras por línea: por encima de 90 la vista se pierde al cambiar de renglón', { el: paras[0] });
      }
      var just = paras.filter(function (p) { return cs(p).textAlign === 'justify' && cs(p).hyphens !== 'auto'; });
      if (just.length) add(s3, 'warn', just.length + ' párrafos justificados sin partición de palabras: se abren huecos entre palabras', { el: just[0] });
    }

    /* ---- libro de estilo: se miran todas las paginas ---- */
    var s4 = sec('Libro de estilo', 'Se revisan las ' + pub.pages.length + ' páginas de la publicación.');
    var o = { dot: [], caps: [], nocap: [], defcap: [], sample: [], noalt: 0, empty: [], imprint: false, plate: false, date: false, nofolio: [], levels: [] };
    var ortoTotal = 0, ortoCounts = {};
    pub.each(function (p, i, doc) {
      var here = i === pub.cur;
      var ref = function (el) { return here ? { el: el } : { page: i }; };
      if (doc.querySelector('.np-imprint')) o.imprint = true;
      if (i === 0) {
        o.plate = !!doc.querySelector('.np-nameplate, .site-header, .hero');
        var line = doc.querySelector('.np-nameplate-line');
        o.date = !line || /\d{4}|\d{1,2} de /.test(line.textContent);
      } else if (paper && !doc.querySelector('.np-nameplate, .np-nav, .np-folio')) o.nofolio.push(i);
      doc.querySelectorAll('.np-title, main h1, main h2, main h3').forEach(function (t) {
        var tx = t.textContent.trim();
        if (t.closest('.np-nameplate, .np-imprint') || tx.length < 4) return;
        if (/[^.]\.$/.test(tx)) o.dot.push([tx, ref(t)]);
        if (tx.length > 24 && tx === tx.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{4}/.test(tx)) o.caps.push([tx, ref(t)]);
      });
      doc.querySelectorAll('main figure').forEach(function (f) {
        if (!f.querySelector('img')) return;
        var cap = f.querySelector('figcaption'), tx = cap ? cap.textContent.trim() : '';
        if (!tx) o.nocap.push(ref(f));
        else if (/^Pie de (foto|la imagen)\s*(Archivo)?$/.test(tx.replace(/\s+/g, ' '))) o.defcap.push(ref(f));
      });
      doc.querySelectorAll('main img').forEach(function (img) { if (!img.getAttribute('alt') && !img.closest('figure')) o.noalt++; });
      doc.querySelectorAll('main p, main h1, main h2, main h3, main h4, main li, main figcaption span').forEach(function (el) {
        if (el.children.length > 2) return;
        if (SAMPLE.test(el.textContent.trim())) o.sample.push([clip(el.textContent, 60), ref(el)]);
      });
      if (!paper) {
        doc.querySelectorAll('main a[href="#"], main a:not([href])').forEach(function (a) { if (!a.hasAttribute('data-wb-modal-open') && a.textContent.trim()) o.empty.push([clip(a.textContent, 40), ref(a)]); });
        var last = 1;
        doc.querySelectorAll('main h1, main h2, main h3, main h4').forEach(function (hh) { var l = +hh.tagName.charAt(1); if (l > last + 1) o.levels.push([clip(hh.textContent, 50), ref(hh)]); last = l; });
      }
      var r = orto(doc, false);
      ortoTotal += r.total;
      Object.keys(r.counts).forEach(function (k) { ortoCounts[k] = (ortoCounts[k] || 0) + r.counts[k]; });
    });

    if (paper) {
      add(s4, o.plate ? 'ok' : 'err', o.plate ? 'La portada lleva cabecera' : 'La portada no tiene cabecera: añade «Cabecera» desde Elementos › Diario', o.plate ? null : { page: 0 });
      if (o.plate) add(s4, o.date ? 'ok' : 'warn', o.date ? 'La cabecera lleva la fecha de la edición' : 'La cabecera no lleva fecha: todo periódico la indica junto al número', o.date ? null : { page: 0 });
      if (o.imprint) add(s4, 'ok', 'Hay mancheta (pie de imprenta) con los datos del editor');
      else add(s4, 'warn', 'Falta la mancheta: director, empresa editora y domicilio, imprenta, depósito legal e ISSN (ISO 3297). En España el pie de imprenta es obligatorio en toda publicación periódica.', { fix: ['Añadir mancheta', addImprint] });
      if (!o.nofolio.length) add(s4, 'ok', 'Todas las páginas interiores llevan folio (cabecera, número de página y fecha)');
      else add(s4, 'warn', (o.nofolio.length === 1 ? 'La página ' + (o.nofolio[0] + 1) + ' no lleva' : o.nofolio.length + ' páginas interiores no llevan') + ' folio: cabecera, número de página y fecha', { page: o.nofolio[0] });
    }
    var list = function (arr, level, one, many, tail) {
      if (!arr.length) return;
      add(s4, level, (arr.length === 1 ? one : arr.length + ' ' + many) + ': «' + clip(arr[0][0], 60) + '»' + (tail || ''), arr[0][1]);
    };
    if (!o.dot.length) add(s4, 'ok', 'Ningún titular termina en punto');
    list(o.dot, 'warn', 'Un titular termina en punto', 'titulares terminan en punto', '. Los titulares no llevan punto final.');
    list(o.caps, 'info', 'Un titular escrito todo en mayúsculas', 'titulares escritos todo en mayúsculas', '. Si el estilo los quiere en versales, ya los pone él: escríbelos normal para que funcionen el buscador y la exportación.');
    if (!o.nocap.length && !o.defcap.length) add(s4, 'ok', 'Todas las fotografías tienen su pie');
    if (o.nocap.length) add(s4, 'warn', o.nocap.length + (o.nocap.length === 1 ? ' fotografía sin pie' : ' fotografías sin pie') + ': toda foto informativa lleva pie y crédito', o.nocap[0]);
    if (o.defcap.length) add(s4, 'warn', o.defcap.length + (o.defcap.length === 1 ? ' fotografía conserva' : ' fotografías conservan') + ' el pie de muestra («Pie de foto · Archivo»)', o.defcap[0]);
    if (!o.sample.length) add(s4, 'ok', 'No quedan textos de muestra sin sustituir');
    list(o.sample, 'err', 'Queda un texto de muestra sin sustituir', 'textos de muestra sin sustituir');
    if (!paper) {
      if (o.noalt) add(s4, 'warn', o.noalt + (o.noalt === 1 ? ' imagen sin texto alternativo' : ' imágenes sin texto alternativo') + ': lo necesitan los lectores de pantalla y los buscadores');
      list(o.empty, 'warn', 'Un enlace no lleva a ningún sitio', 'enlaces no llevan a ningún sitio');
      list(o.levels, 'info', 'Un título se salta un nivel', 'títulos se saltan un nivel', ' (de título a subtítulo sin pasar por el intermedio)');
    }

    /* ---- ortotipografia ---- */
    var s5 = sec('Ortotipografía', 'Cada texto, con las normas de su idioma.');
    if (!ortoTotal) add(s5, 'ok', 'Comillas, rayas, puntos suspensivos, porcentajes y espacios: todo correcto');
    else {
      ORTO.forEach(function (r) { if (ortoCounts[r[0]]) add(s5, 'warn', ortoCounts[r[0]] + ' × ' + r[1]); });
      s5.fix = ['Corregir las ' + ortoTotal + ' automáticamente', N.fixOrto];
    }
    return secs;
  }

  /** Pone la mancheta al final de la ultima pagina. */
  function addImprint() {
    var last = pub.pages.length - 1;
    var go = pub.cur === last ? Promise.resolve() : pub.go(last);
    go.then(function () {
      var d = E.idoc;
      var host = d.querySelector('.article-content > .article-section:last-of-type') || d.querySelector('.article-content') || d.body;
      host.insertAdjacentHTML('beforeend', IMPRINT);
      var el = host.querySelector('.np-imprint:last-of-type') || d.querySelector('.np-imprint');
      var name = d.querySelector('.np-nameplate-name');
      if (name && el) el.querySelector('h4').textContent = name.textContent.trim();
      E.commit('mancheta');
      WB.ui.markDirty(true);
      if (el) E.select(el, { scroll: true, force: true });
      N.open();
    }).catch(WB.ui.fail);
  }

  /* -------------------------------------------------------------- panel -- */

  var MARK = { ok: '✓', warn: '!', err: '✕', info: 'i' };

  function goTo(it) {
    if (it.el && E.idoc && E.idoc.body.contains(it.el)) {
      var t = it.el.closest('figure, .np-story, .np-box, .wb-flow, .article-section, .np-nameplate') || it.el;
      E.select(E.idoc.body.contains(t) ? (it.el.matches('p, h1, h2, h3, h4, li, figure, a') ? it.el : t) : it.el, { scroll: true, force: true });
    } else if (it.page !== undefined) {
      pub.go(it.page).then(function () { setTimeout(N.open, 300); }).catch(WB.ui.fail);
    }
  }

  N.open = function () {
    if (!E.idoc) { WB.ui.status('abre antes una publicación'); return; }
    var secs;
    try { secs = review(); } catch (e) { WB.ui.fail(e); return; }
    if (!panel) {
      panel = h('aside', { class: 'norms', role: 'dialog', 'aria-label': 'Revisión de normas' });
      document.body.appendChild(panel);
    }
    panel.textContent = '';
    var n = { ok: 0, warn: 0, err: 0, info: 0 };
    secs.forEach(function (s) { s.items.forEach(function (i) { n[i.level]++; }); });
    var verdict = n.err ? 'Hay que corregir' : (n.warn ? 'Casi lista' : 'Lista para publicar');
    panel.appendChild(h('header', { class: 'norms-head' }, [
      h('div', null, [
        h('h3', { text: 'Revisión de normas' }),
        h('p', { text: (isPaper() ? Ed.kindName() + ' · ' + Ed.paperName() : 'Blog') + ' · ' + verdict })
      ]),
      h('button', { type: 'button', class: 'btn btn-ghost', text: '✕', title: 'Cerrar (Esc)', onclick: N.close })
    ]));
    panel.appendChild(h('div', { class: 'norms-score' }, [
      h('span', { class: 'is-ok', text: n.ok + ' correctos' }),
      h('span', { class: 'is-warn', text: n.warn + ' avisos' }),
      h('span', { class: 'is-err', text: n.err + ' errores' })
    ]));
    var body = h('div', { class: 'norms-body' });
    secs.forEach(function (s) {
      body.appendChild(h('h4', { text: s.title }));
      if (s.note) body.appendChild(h('p', { class: 'norms-note', text: s.note }));
      var ul = h('ul', { class: 'norms-list' });
      s.items.forEach(function (it) {
        var acts = [];
        if (it.el || it.page !== undefined) acts.push(h('button', { type: 'button', class: 'btn', text: it.page !== undefined && !it.el ? 'Ir a la pág. ' + (it.page + 1) : 'Ir', onclick: function () { goTo(it); } }));
        if (it.fix) acts.push(h('button', { type: 'button', class: 'btn btn-primary', text: it.fix[0], onclick: it.fix[1] }));
        ul.appendChild(h('li', { class: 'is-' + it.level }, [h('b', { text: MARK[it.level] }), h('span', { text: it.text }), acts.length ? h('div', { class: 'norms-acts' }, acts) : null]));
      });
      body.appendChild(ul);
      if (s.fix) body.appendChild(h('button', { type: 'button', class: 'btn btn-primary norms-fix', text: s.fix[0], onclick: s.fix[1] }));
    });
    panel.appendChild(body);
    panel.appendChild(h('footer', { class: 'norms-foot' }, [
      h('button', { type: 'button', class: 'btn', text: 'Volver a revisar', onclick: N.open }),
      h('span', { text: isPaper() ? 'ISO 12647-3 / 12647-2 · ISO 216 · DIN 16604 · ISO 3297' : 'Lectura en pantalla y accesibilidad' })
    ]));
    panel.hidden = false;
    WB.ui.status('revisión: ' + n.ok + ' correctos, ' + n.warn + ' avisos, ' + n.err + ' errores');
    return n;
  };

  N.close = function () { if (panel) panel.hidden = true; };
  N.review = function () { return E.idoc ? review() : []; };

  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && panel && !panel.hidden && document.getElementById('dialogLayer').hidden) N.close();
  });
  var baseShow = WB.app.showLibrary;
  if (baseShow) WB.app.showLibrary = function () { N.close(); return baseShow.apply(this, arguments); };

  WB.actions.norms = N.open;

  // boton en la barra de paginas
  var baseDecorate = Ed && Ed.decorateBar;
  if (baseDecorate) Ed.decorateBar = function (bar) {
    baseDecorate(bar);
    bar.appendChild(h('button', { type: 'button', class: 'pg-style', title: 'Revisar las normas de edición e imprenta de la publicación', 'data-action': 'norms' }, [WB.ui.svgUse('ic-check'), h('span', { text: 'Normas' })]));
  };
})();
