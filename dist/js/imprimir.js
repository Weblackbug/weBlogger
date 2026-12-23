/* ==========================================================================
   weBlogger - imprimir: cuadro de impresion propio, sin el de Windows.
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )

   - Impresora: la lista de Windows con su estado (lista, sin tinta, sin
     papel, atasco, sin conexion...), su driver y su puerto. Un boton abre la
     ventana de ajustes del fabricante (ahorro de tinta, modo foto...) y lo
     que se cambie alli se guarda para esa impresora. Otro busca el modelo en
     internet: manual, drivers o la pagina de soporte de la marca.
   - Perfiles: borrador economico, documento normal, solo texto en negro,
     presentacion y foto de maxima calidad, y los que se guarden.
   - Papel: los tamaños que admite la impresora agrupados por normas (DIN A y
     B de ISO 216, sobres de ISO 269, Norteamerica, JIS, fotos), orientacion,
     tipo de papel (normal, fotografico...) y bandeja, tal como los da el driver.
   - Calidad, color o gris o solo negro, ahorro de tinta propio (aclara los
     pixeles: vale para cualquier impresora), paginas (todas, intervalo,
     impares o pares para dos caras a mano, orden inverso), copias, dos caras
     y escala (ajustar a lo imprimible o tamaño real).
   - Vista previa: el mismo PDF que se envia, dibujado por el mismo lector,
     sobre la hoja elegida, con rayado en la franja que la impresora no puede
     pintar, el ahorro de tinta aplicado y la tinta estimada de cada pagina.
   La impresion la hace src-tauri/src/impresora.rs.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, D = WB.doc, P = WB.panels, h = P.h, pub = WB.pub, Ed = WB.edition, X = WB.exp;

  var systemPrint = WB.actions.print;
  WB.actions['print-system'] = function () { return systemPrint.apply(this, arguments); };

  function cfgJson(k, d) { try { var v = WB.cfg.get(k, ''); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function cfgPut(k, v) { WB.cfg.set(k, JSON.stringify(v)); }
  function num(v, d) { return (Math.round(v * Math.pow(10, d || 0)) / Math.pow(10, d || 0)).toString().replace('.', ','); }

  /* ============================================================ datos === */

  // estado del spooler (PRINTER_STATUS_*): [bit, texto, gravedad]
  var STATUS = [
    [0x2, 'tiene un error', 2], [0x8, 'papel atascado', 2], [0x10, 'sin papel', 2], [0x40, 'problema con el papel', 2],
    [0x80, 'sin conexión', 2], [0x1000, 'no disponible', 2], [0x400000, 'tapa abierta', 2], [0x100000, 'necesita atención', 2],
    [0x40000, 'sin tinta o falta un cartucho', 2], [0x20000, 'queda poca tinta', 1], [0x1, 'en pausa', 1],
    [0x800, 'bandeja de salida llena', 1], [0x400, 'imprimiendo', 0], [0x200, 'ocupada', 0], [0x10000, 'calentándose', 0],
    [0x1000000, 'en ahorro de energía', 0]
  ];
  function statusOf(p) {
    var out = [], sev = 0;
    STATUS.forEach(function (s) { if (p.status & s[0]) { out.push(s[1]); sev = Math.max(sev, s[2]); } });
    if (p.attrs & 0x400) { out.push('trabajando sin conexión'); sev = Math.max(sev, 2); }
    return { text: out.length ? out.join(' · ') : 'lista', sev: sev };
  }
  function isFax(p) { return /\bfax\b/i.test(p.name + ' ' + p.driver) || p.port === 'SHRFAX:'; }

  /** El modelo, para buscarlo: lo que va entre parentesis, o el driver si es del fabricante. */
  function modelOf(p) {
    var m = /\(([^)]+)\)\s*$/.exec(p.name);
    if (m && !/fax|copia/i.test(m[1])) return m[1].trim();
    if (p.driver && !/microsoft|generic|gen[eé]ric|class driver|ipp|wsd/i.test(p.driver)) return p.driver.replace(/\s+(pcl|ps|xps|v4|class)\b.*$/i, '').trim();
    return p.name.replace(/\[[^\]]*\]/g, '').trim();
  }
  var BRANDS = [
    [/\bhp\b|hewlett|officejet|deskjet|laserjet|envy/i, 'HP', 'https://support.hp.com/es-es/drivers'],
    [/epson|ecotank|workforce/i, 'Epson', 'https://www.epson.es/es_ES/support'],
    [/canon|pixma|i-sensys|imagerunner/i, 'Canon', 'https://www.canon.es/support/'],
    [/brother/i, 'Brother', 'https://support.brother.com/'],
    [/lexmark/i, 'Lexmark', 'https://www.lexmark.com/es_es/support.html'],
    [/samsung|xpress/i, 'Samsung', 'https://www.samsung.com/es/support/']
  ];
  function brandOf(text) { return BRANDS.filter(function (b) { return b[0].test(text); })[0] || null; }

  /** Grupo de un papel del driver, por las normas. */
  var PGROUPS = ['DIN A · ISO 216', 'DIN B · ISO 216', 'Sobres · ISO 269 y americanos', 'Norteamérica · ANSI', 'Japón · JIS', 'Fotos y tarjetas', 'Otros del driver'];
  function paperGroup(p) {
    var n = p.name;
    if (/sobre|envelope|\benv\b|monarca|monarch|^DL\b|\bC[3-6]\b/i.test(n)) return PGROUPS[2];
    if (/\bJIS\b|hagaki|chou|kaku|\byou\b|\bL\b|\b2L\b/i.test(n)) return PGROUPS[4];
    if (/(^|\s)A\d{1,2}\b/.test(n) && !/carta|letter/i.test(n)) return PGROUPS[0];
    if (/(^|\s)B\d{1,2}\b/.test(n)) return PGROUPS[1];
    if (/carta|letter|legal|oficio|ejecutivo|executive|tabloid|ledger|estamento|statement|folio/i.test(n)) return PGROUPS[3];
    if (/foto|photo|\d+\s*[x×]\s*\d+\s*(pulg|in\b|"|cm)|tarjeta|card|postal|index/i.test(n)) return PGROUPS[5];
    return PGROUPS[6];
  }
  function paperLabel(p) {
    var n = p.name.replace(/:\s*[\d.,]+\s*[x×]\s*[\d.,]+\s*mm\s*$/i, '');
    return n + ' · ' + num(p.w, 1) + ' × ' + num(p.h, 1) + ' mm';
  }

  var QUAL = {
    draft: { name: 'Borrador', dm: -1, dpi: 150, note: 'rápido y con poca tinta' },
    normal: { name: 'Normal', dm: -3, dpi: 300, note: 'el de siempre' },
    high: { name: 'Alta', dm: -4, dpi: 600, note: 'texto muy nítido' },
    max: { name: 'Máxima', dm: -4, dpi: 1200, note: 'la mayor resolución de la impresora' }
  };
  var COLORS = { color: 'Color', gray: 'Escala de grises', bw: 'Solo negro (texto)' };

  var PROFILES = [
    { id: 'borrador', name: 'Borrador económico', note: 'Rápido, en gris y gastando poca tinta.', o: { quality: 'draft', color: 'gray', save: 0.45, media: 'plain', duplex: 2 } },
    { id: 'normal', name: 'Documento normal', note: 'Color y calidad de todos los días.', o: { quality: 'normal', color: 'color', save: 0, media: 'plain', duplex: 1 } },
    { id: 'texto', name: 'Solo texto en negro', note: 'Sin color: solo la tinta negra, nítido.', o: { quality: 'normal', color: 'bw', save: 0, media: 'plain', duplex: 1 } },
    { id: 'alta', name: 'Presentación', note: 'Alta calidad para entregar.', o: { quality: 'high', color: 'color', save: 0, media: 'plain', duplex: 1 } },
    { id: 'foto', name: 'Foto máxima calidad', note: 'Papel fotográfico y la mayor resolución.', o: { quality: 'max', color: 'color', save: 0, media: 'photo', duplex: 1, fit: 'real' } }
  ];

  /** Mismo calculo que ink_pixels de impresora.rs (RGBA del lienzo). */
  function inkPixels(d, o) {
    var keep = 1 - Math.min(0.7, Math.max(0, o.save || 0)), ink = 0;
    for (var i = 0; i < d.length; i += 4) {
      var r = d[i], g = d[i + 1], b = d[i + 2];
      if (o.gray || o.bw) {
        var l = 0.299 * r + 0.587 * g + 0.114 * b;
        if (o.bw) l = l >= o.bw ? 255 : 0;
        r = g = b = l;
      }
      if (keep < 1) { r = 255 - (255 - r) * keep; g = 255 - (255 - g) * keep; b = 255 - (255 - b) * keep; }
      d[i] = Math.round(r); d[i + 1] = Math.round(g); d[i + 2] = Math.round(b);
      // tinta: lo que le falta a cada canal para ser blanco
      ink += (765 - d[i] - d[i + 1] - d[i + 2]) / 765;
    }
    return ink / (d.length / 4) * 100;
  }

  function parseRange(t, n) {
    var out = [];
    String(t || '').replace(/\s*-\s*/g, '-').split(/[,;\s]+/).forEach(function (p) {
      var a, b, m = /^(\d*)-(\d*)$/.exec(p);
      if (m) { a = m[1] ? +m[1] : 1; b = m[2] ? +m[2] : n; }
      else if (/^\d+$/.test(p)) a = b = +p;
      else return;
      for (var i = Math.max(1, a); i <= Math.min(n, b); i++) out.push(i - 1);
    });
    return out;
  }

  /* ========================================================= trabajo === */

  var busy = false;
  WB.listen('wb-print', function (ev) {
    var p = ev.payload || {};
    if (busy) WB.ui.status('imprimiendo: página ' + p.page + ' de ' + p.total + '…  (Archivo → Imprimir → Cancelar la impresión)');
  });
  WB.actions['print-cancel'] = function () {
    if (!busy) { WB.ui.status('no se está imprimiendo nada'); return; }
    return WB.invoke('print_cancel').then(function () { WB.ui.status('cancelando la impresión…'); });
  };

  function jobHtml() {
    var p = pub.medium === 'periodico' ? Ed.paper() : null;
    return p ? X.combined({ size: p.mm[0] + 'mm ' + p.mm[1] + 'mm', margin: p.m + 'mm' }, undefined, Ed.printCss ? Ed.printCss() : '') : X.combined('A4');
  }

  /* ========================================================== cuadro === */

  WB.actions.print = function () {
    if (!E.idoc) return;
    WB.ui.closeMenus();
    if (!WB.isDesktop) return systemPrint.apply(this, arguments);
    if (busy) { WB.ui.status('ya se está imprimiendo: espera o cancela la impresión'); return; }
    return WB.invoke('printers_list').then(function (list) {
      if (!list || !list.length) {
        return WB.dlg.alert ? WB.dlg.alert('Imprimir', 'Windows no tiene ninguna impresora instalada. Se abre el cuadro del sistema.', 'warn').then(function () { return systemPrint(); }) : systemPrint();
      }
      return dialog(list);
    }, function () { return systemPrint(); });
  };

  function dialog(list) {
    var last = cfgJson('Print Last', {});
    var dms = cfgJson('Print Devmode', {});
    var mine = cfgJson('Print Profiles', []);
    var def = list.filter(function (p) { return p.default && !isFax(p); })[0] || list.filter(function (p) { return !isFax(p); })[0] || list[0];
    var st = {
      printer: (list.filter(function (p) { return p.name === last.printer; })[0] || def).name,
      quality: 'normal', color: 'color', save: 0, media: 'plain', duplex: 1, fit: 'fit',
      paper: 0, orient: 0, bin: 0, copies: 1, collate: true, range: 'all', from: '', reverse: false, profile: 'normal'
    };
    ['quality', 'color', 'save', 'media', 'duplex', 'fit', 'profile'].forEach(function (k) { if (last[k] !== undefined) st[k] = last[k]; });
    var caps = null, area = null, cur = null, pdf = '', info = null, page = 0, imgs = {}, applyT = 0, applySeq = 0;

    /* ---------------- el PDF que se imprime (y se ve) */
    WB.ui.status('preparando la impresión…');
    var pdfReady = jobHtml().then(function (html) { return WB.invoke('print_prepare', { html: html }); }).then(function (p) {
      pdf = p;
      return WB.invoke('print_pdf_info', { pdf: p });
    }).then(function (i) { info = i; WB.ui.status(''); pagesChanged(); draw(); });
    pdfReady.catch(function (e) { WB.ui.status(''); prevNote.textContent = 'No se ha podido preparar la vista previa: ' + (e && e.message || e); });

    /* ---------------- controles */
    var fld = function (label, control, cls) { return h('label', { class: 'field' + (cls ? ' ' + cls : '') }, [h('span', { text: label }), control]); };
    var sel = function (opts, val, on) {
      var s = h('select', { class: 'input' });
      fillSel(s, opts, val);
      s.addEventListener('change', function () { on(s.value); });
      return s;
    };
    function fillSel(s, opts, val) {
      s.textContent = '';
      opts.forEach(function (o) {
        if (o.group) { var g = h('optgroup', { label: o.group }); o.items.forEach(function (x) { g.appendChild(h('option', { value: String(x.v), text: x.t })); }); s.appendChild(g); }
        else s.appendChild(h('option', { value: String(o.v), text: o.t }));
      });
      s.value = String(val);
      if (s.selectedIndex < 0 && s.options.length) s.selectedIndex = 0;
    }
    function seg(opts, val, on) {
      var box = h('div', { class: 'pr-seg' });
      opts.forEach(function (o) {
        var b = h('button', { type: 'button', class: 'pr-segb' + (String(o.v) === String(val) ? ' is-on' : ''), title: o.title || '', text: o.t });
        b.dataset.v = o.v;
        b.addEventListener('click', function () { box.querySelectorAll('.pr-segb').forEach(function (x) { x.classList.toggle('is-on', x === b); }); on(o.v); });
        box.appendChild(b);
      });
      box.set = function (v) { box.querySelectorAll('.pr-segb').forEach(function (x) { x.classList.toggle('is-on', x.dataset.v === String(v)); }); };
      return box;
    }
    var section = function (n, title, kids) {
      return h('section', { class: 'pr-sec' }, [h('h4', { class: 'pr-h' }, [h('b', { text: n }), h('span', { text: title })])].concat(kids));
    };

    // impresora
    var printers = list.filter(function (p) { return !isFax(p); }), faxes = list.filter(isFax);
    var prOpts = printers.map(function (p) { return { v: p.name, t: p.name + (p.default ? '  (predeterminada)' : '') }; });
    if (faxes.length) prOpts.push({ group: 'Fax (no para documentos)', items: faxes.map(function (p) { return { v: p.name, t: p.name }; }) });
    var prSel = sel(prOpts, st.printer, function (v) { st.printer = v; loadPrinter(); });
    var prState = h('div', { class: 'pr-state' });
    var prInfo = h('div', { class: 'pr-info' });
    var vendorBtn = h('button', { type: 'button', class: 'btn', title: 'La ventana de ajustes del fabricante: ahorro de tinta, modo foto, sin bordes… lo que tenga tu impresora. Se guarda para esta impresora.' }, [WB.ui.svgUse('ic-settings'), h('span', { text: 'Ajustes del fabricante…' })]);
    vendorBtn.addEventListener('click', vendorDialog);
    var webBtn = h('button', { type: 'button', class: 'btn', title: 'Buscar este modelo en internet: manual, drivers y soporte' }, [WB.ui.svgUse('ic-globe'), h('span', { text: 'Buscar el modelo…' })]);
    webBtn.addEventListener('click', function () { webMenu(webBtn); });
    var vendorNote = h('div', { class: 'pr-vnote' });

    // perfiles
    var profBox = h('div', { class: 'pr-profiles' });
    function drawProfiles() {
      profBox.textContent = '';
      PROFILES.concat(mine.map(function (m, i) { return { id: 'mine:' + i, name: m.name, note: 'Perfil guardado', o: m.o, mine: true }; })).forEach(function (p) {
        var b = h('button', { type: 'button', class: 'pr-prof' + (st.profile === p.id ? ' is-on' : '') + (p.mine ? ' is-mine' : ''), title: p.note }, [h('b', { text: p.name }), h('small', { text: p.note })]);
        b.addEventListener('click', function () { useProfile(p); });
        if (p.mine) b.addEventListener('contextmenu', function (ev) {
          ev.preventDefault();
          WB.dlg.confirm('Quitar el perfil', '¿Quitar el perfil «' + p.name + '»?').then(function (ok) {
            if (!ok) return;
            mine.splice(+p.id.split(':')[1], 1); cfgPut('Print Profiles', mine);
            if (st.profile === p.id) st.profile = '';
            drawProfiles();
          });
        });
        profBox.appendChild(b);
      });
      var add = h('button', { type: 'button', class: 'pr-prof is-add', title: 'Guardar los ajustes de ahora como un perfil' }, [h('b', { text: '+ Guardar perfil' }), h('small', { text: 'con los ajustes de ahora' })]);
      add.addEventListener('click', saveProfile);
      profBox.appendChild(add);
    }
    function useProfile(p) {
      Object.keys(p.o).forEach(function (k) { st[k] = p.o[k]; });
      if (!p.o.fit) st.fit = 'fit';
      st.profile = p.id;
      syncControls(); drawProfiles(); apply(); pagesChanged(); draw();
    }
    function saveProfile() {
      WB.dlg.prompt('Guardar perfil de impresión', 'Nombre del perfil (calidad, color, tinta, tipo de papel, dos caras y escala):', '', 'Por ejemplo: Fichas para clase').then(function (name) {
        name = (name || '').trim();
        if (!name) return;
        mine.push({ name: name, o: { quality: st.quality, color: st.color, save: st.save, media: st.media, duplex: st.duplex, fit: st.fit } });
        cfgPut('Print Profiles', mine);
        st.profile = 'mine:' + (mine.length - 1);
        drawProfiles();
      });
    }
    var touched = function () { if (st.profile) { st.profile = ''; drawProfiles(); } };

    // papel
    var paperSel = sel([], 0, function (v) { st.paper = +v; apply(); });
    var orientSeg = seg([{ v: 0, t: 'Automática' }, { v: 1, t: 'Vertical' }, { v: 2, t: 'Apaisada' }], st.orient, function (v) { st.orient = +v; apply(); });
    var mediaSel = sel([], 0, function (v) { st.media = isNaN(+v) ? v : +v; touched(); apply(); });
    var binSel = sel([], 0, function (v) { st.bin = +v; apply(); });

    // calidad y tinta
    var qualSeg = seg(Object.keys(QUAL).map(function (k) { return { v: k, t: QUAL[k].name, title: QUAL[k].note }; }), st.quality, function (v) { st.quality = v; touched(); apply(); });
    var colorSeg = seg(Object.keys(COLORS).map(function (k) { return { v: k, t: COLORS[k] }; }), st.color, function (v) { st.color = v; touched(); apply(); repaint(); });
    var saveIn = h('input', { type: 'range', class: 'input', min: 0, max: 0.7, step: 0.05, value: st.save });
    var saveTxt = h('b', { class: 'pr-save-t' });
    var saveName = function () { var v = +st.save; return v <= 0 ? 'nada' : v < 0.2 ? 'poco' : v < 0.4 ? 'medio' : v < 0.6 ? 'mucho' : 'máximo'; };
    saveIn.addEventListener('input', function () { st.save = +saveIn.value; saveTxt.textContent = saveName() + (st.save > 0 ? ' · −' + Math.round(st.save * 100) + ' %' : ''); touched(); repaint(); });

    // paginas
    var rangeSeg = seg([{ v: 'all', t: 'Todas' }, { v: 'range', t: 'Intervalo' }, { v: 'odd', t: 'Impares', title: 'Para imprimir a dos caras a mano: primero las impares, se da la vuelta al papel y luego las pares' }, { v: 'even', t: 'Pares' }], st.range, function (v) { st.range = v; rangeIn.disabled = v !== 'range'; if (v === 'range') rangeIn.focus(); pagesChanged(); });
    var rangeIn = h('input', { type: 'text', class: 'input', placeholder: 'p. ej. 1-3, 5, 8-', disabled: true });
    rangeIn.addEventListener('input', function () { st.from = rangeIn.value; pagesChanged(); });
    var revIn = h('input', { type: 'checkbox' });
    revIn.addEventListener('change', function () { st.reverse = revIn.checked; pagesChanged(); });
    var copiesIn = h('input', { type: 'number', class: 'input', min: 1, max: 999, value: 1 });
    copiesIn.addEventListener('input', function () { st.copies = Math.max(1, Math.min(999, +copiesIn.value || 1)); pagesChanged(); });
    var collIn = h('input', { type: 'checkbox', checked: true });
    collIn.addEventListener('change', function () { st.collate = collIn.checked; });
    var duplexSeg = seg([{ v: 1, t: 'Una cara' }, { v: 2, t: 'Dos caras · borde largo', title: 'Se pasa la hoja como un libro' }, { v: 3, t: 'Borde corto', title: 'Se pasa la hoja hacia arriba, como un bloc' }], st.duplex, function (v) { st.duplex = +v; touched(); apply(); pagesChanged(); });
    var fitSeg = seg([{ v: 'fit', t: 'Ajustar a lo imprimible', title: 'Reduce la página lo justo para que no se corte nada' }, { v: 'real', t: 'Tamaño real', title: 'Al 100 %: lo que caiga fuera de la zona imprimible no sale' }], st.fit, function (v) { st.fit = v; touched(); draw(); });

    var chk = function (input, text) { return h('label', { class: 'field check' }, [input, h('span', { text: text })]); };

    var side = h('div', { class: 'pr-side' }, [
      section('1', 'Impresora', [prSel, prState, prInfo, h('div', { class: 'pr-btns' }, [vendorBtn, webBtn]), vendorNote]),
      section('2', 'Perfil', [profBox]),
      section('3', 'Papel', [fld('Tamaño (normas DIN / ISO, ANSI, JIS)', paperSel), fld('Orientación', orientSeg), h('div', { class: 'pr-cols' }, [fld('Tipo de papel', mediaSel), fld('Bandeja', binSel)])]),
      section('4', 'Calidad y tinta', [fld('Calidad', qualSeg), fld('Color', colorSeg), h('label', { class: 'field range' }, [h('span', {}, [h('span', { text: 'Ahorro de tinta (weBlogger aclara la página)' }), saveTxt]), saveIn])]),
      section('5', 'Páginas y copias', [fld('Páginas', rangeSeg), rangeIn, chk(revIn, 'Orden inverso (la última primero)'),
        h('div', { class: 'pr-cols' }, [fld('Copias', copiesIn), h('div', { class: 'field' }, [h('span', { text: ' ' }), chk(collIn, 'Intercaladas (1,2,3 · 1,2,3)')])]),
        fld('Dos caras', duplexSeg, 'pr-duplex'), fld('Escala', fitSeg)])
    ]);

    /* ---------------- vista previa */
    var sheet = h('div', { class: 'pr-sheet' });
    var canvas = h('canvas', { class: 'pr-page' });
    var hatch = [0, 1, 2, 3].map(function () { return h('div', { class: 'pr-hatch' }); });
    var outline = h('div', { class: 'pr-area' });
    var skip = h('div', { class: 'pr-skip', text: 'esta página no se imprime' });
    [canvas].concat(hatch, [outline, skip]).forEach(function (n) { sheet.appendChild(n); });
    var stageBox = h('div', { class: 'pr-stage' }, [sheet]);
    var pgTxt = h('span', { class: 'pr-pg' });
    var prevBtn = h('button', { type: 'button', class: 'icon-btn', title: 'Página anterior' }, [WB.ui.svgUse('ic-chevron-left')]);
    var nextBtn = h('button', { type: 'button', class: 'icon-btn', title: 'Página siguiente' }, [WB.ui.svgUse('ic-chevron-right')]);
    prevBtn.addEventListener('click', function () { go(page - 1); });
    nextBtn.addEventListener('click', function () { go(page + 1); });
    var prevNote = h('div', { class: 'pr-note' });
    var inkNote = h('div', { class: 'pr-ink' });
    var sumNote = h('div', { class: 'pr-sum' });
    var preview = h('div', { class: 'pr-preview' }, [
      h('div', { class: 'pr-bar' }, [prevBtn, pgTxt, nextBtn, h('span', { class: 'pr-legend' }, [h('i'), h('span', { text: 'no se imprime' })])]),
      stageBox, prevNote, inkNote, sumNote
    ]);
    stageBox.addEventListener('wheel', function (ev) { if (Math.abs(ev.deltaY) > 20) { ev.preventDefault(); go(page + (ev.deltaY > 0 ? 1 : -1)); } }, { passive: false });

    var body = h('div', { class: 'pr-dlg' }, [side, preview]);

    /* ---------------- impresora y driver */
    function printerOf(name) { return list.filter(function (p) { return p.name === name; })[0]; }
    function loadPrinter() {
      var p = printerOf(st.printer);
      var s = statusOf(p);
      prState.className = 'pr-state sev-' + s.sev;
      prState.textContent = (s.sev ? '● ' : '● ') + s.text.charAt(0).toUpperCase() + s.text.slice(1) + (p.jobs ? ' · ' + p.jobs + ' en cola' : '');
      prState.title = 'Según Windows. El estado de las impresoras de red puede tardar en ponerse al día.';
      prInfo.textContent = 'Driver: ' + p.driver + ' · Puerto: ' + p.port.replace(/^WSD-.*/, 'red (WSD)') + (p.location ? ' · ' + p.location : '');
      vendorNote.textContent = dms[p.name] ? 'Con los ajustes del fabricante que guardaste para esta impresora.' : '';
      caps = null; area = null;
      prevNote.textContent = 'leyendo la impresora…';
      return WB.invoke('printer_caps', { name: p.name, devmode: dms[p.name] || null }).then(function (c) {
        if (st.printer !== p.name) return;
        caps = c;
        fillCaps();
        pagesChanged();
        apply(true);
      }).catch(function (e) {
        caps = null;
        prevNote.textContent = 'La impresora no responde: ' + (e && e.message || e);
      });
    }

    function docPaperMm() {
      var pg = info && info.pages[0];
      if (pg) return pg;
      var q = Ed.paper ? Ed.paper() : null;
      return q ? q.mm : [210, 297];
    }
    function sameSize(p, mm) { return (Math.abs(p.w - mm[0]) < 2 && Math.abs(p.h - mm[1]) < 2) || (Math.abs(p.w - mm[1]) < 2 && Math.abs(p.h - mm[0]) < 2); }

    function fillCaps() {
      var mm = docPaperMm();
      var groups = {};
      caps.papers.forEach(function (p) { var g = paperGroup(p); (groups[g] = groups[g] || []).push(p); });
      var match = caps.papers.filter(function (p) { return sameSize(p, mm); })[0];
      var opts = PGROUPS.filter(function (g) { return groups[g]; }).map(function (g) {
        return { group: g, items: groups[g].map(function (p) { return { v: p.id, t: paperLabel(p) + (match && p.id === match.id ? '  ← el del documento' : '') }; }) };
      });
      if (!st.paper || !caps.papers.some(function (p) { return p.id === st.paper; })) st.paper = match ? match.id : caps.cur.paper;
      fillSel(paperSel, opts, st.paper);
      var mopts = caps.media.length ? caps.media.map(function (m) { return { v: m.id, t: m.name || ('Tipo ' + m.id) }; }) : [{ v: 0, t: 'El que tenga puesto la impresora' }];
      fillSel(mediaSel, mopts, mediaId());
      var bopts = caps.bins.length ? caps.bins.map(function (b) { return { v: b.id, t: b.name || ('Bandeja ' + b.id) }; }) : [{ v: 0, t: 'La de siempre' }];
      if (!caps.bins.some(function (b) { return b.id === st.bin; })) st.bin = caps.bins.length ? caps.cur.bin : 0;
      fillSel(binSel, bopts, st.bin);
      mediaSel.disabled = !caps.media.length;
      binSel.disabled = !caps.bins.length;
      body.querySelector('.pr-duplex').hidden = !caps.duplex;
      colorSeg.querySelector('[data-v="color"]').disabled = !caps.color;
      if (!caps.color && st.color === 'color') { st.color = 'gray'; colorSeg.set('gray'); }
    }

    function mediaId() {
      if (!caps || !caps.media.length) return 0;
      if (typeof st.media === 'number' && caps.media.some(function (m) { return m.id === st.media; })) return st.media;
      var re = st.media === 'photo' ? /foto|photo|glossy|brill|satin|satinado|mate|premium/i : /com[uú]n|normal|plain|standard|est[aá]ndar/i;
      var m = caps.media.filter(function (x) { return re.test(x.name); })[0] || (st.media === 'photo' ? null : caps.media.filter(function (x) { return x.id === 1; })[0]);
      return (m || caps.media[0]).id;
    }

    function autoOrient() {
      var pg = docPaperMm();
      return pg[0] > pg[1] + 0.5 ? 2 : 1;
    }

    function settings() {
      var q = QUAL[st.quality] || QUAL.normal, quality = q.dm, yres = 0;
      if (st.quality === 'max' && caps && caps.res.length) {
        var best = caps.res.slice().sort(function (a, b) { return b[0] * b[1] - a[0] * a[1]; })[0];
        quality = best[0]; yres = best[1];
      }
      return {
        paper: st.paper || 0, orient: st.orient || autoOrient(), media: mediaId(), quality: quality, yres: yres,
        color: caps && !caps.color ? 0 : (st.color === 'color' ? 2 : 1),
        duplex: caps && caps.duplex ? st.duplex : 0,
        copies: st.copies, collate: st.collate ? 1 : 0, bin: st.bin || 0
      };
    }
    function ink() { return { gray: st.color !== 'color', bw: st.color === 'bw' ? 150 : 0, save: +st.save || 0 }; }

    /** Pone los ajustes en la ficha del driver: este dice el papel real y lo imprimible. */
    function apply(now) {
      clearTimeout(applyT);
      if (!caps) return;
      applyT = setTimeout(function () {
        var seq = ++applySeq, name = st.printer;
        WB.invoke('printer_apply', { name: name, devmode: dms[name] || null, settings: settings() }).then(function (r) {
          if (seq !== applySeq || name !== st.printer) return;
          area = r.area; cur = r.cur;
          draw();
        }).catch(function (e) { prevNote.textContent = 'El driver no acepta estos ajustes: ' + (e && e.message || e); });
      }, now ? 0 : 160);
    }

    function vendorDialog() {
      if (!caps) return;
      var name = st.printer;
      WB.invoke('printer_dialog', { name: name, devmode: dms[name] || null, settings: settings() }).then(function (r) {
        if (!r.ok) return;
        dms[name] = r.devmode; cfgPut('Print Devmode', dms);
        // lo que se eligio alli se ve aqui
        var c = r.cur;
        if (c.paper && caps.papers.some(function (p) { return p.id === c.paper; })) st.paper = c.paper;
        if (c.media && caps.media.some(function (m) { return m.id === c.media; })) st.media = c.media;
        if (c.bin && caps.bins.some(function (b) { return b.id === c.bin; })) st.bin = c.bin;
        if (c.color === 2) st.color = 'color'; else if (c.color === 1 && st.color === 'color') st.color = 'gray';
        if (c.duplex) st.duplex = c.duplex;
        if (c.orient) st.orient = c.orient;
        if (c.quality === -1) st.quality = 'draft'; else if (c.quality === -3 || c.quality === -2) st.quality = 'normal'; else if (c.quality === -4) st.quality = 'high';
        st.profile = '';
        vendorNote.textContent = 'Con los ajustes del fabricante que guardaste para esta impresora.';
        syncControls(); drawProfiles(); pagesChanged(); apply(true);
      }).catch(WB.ui.fail);
    }

    function webMenu(btn) {
      var p = printerOf(st.printer), model = modelOf(p), br = brandOf(model + ' ' + p.name + ' ' + p.driver);
      var items = [
        { icon: 'ic-search', label: 'Manual y drivers de «' + model + '»', action: 'pr-web:' + encodeURIComponent('https://www.google.com/search?q=' + encodeURIComponent(model + ' manual drivers')) },
        { icon: 'ic-search', label: 'Cartuchos y tinta para «' + model + '»', action: 'pr-web:' + encodeURIComponent('https://www.google.com/search?q=' + encodeURIComponent(model + ' cartuchos tinta')) },
        { icon: 'ic-search', label: 'Especificaciones: papeles y gramajes que admite', action: 'pr-web:' + encodeURIComponent('https://www.google.com/search?q=' + encodeURIComponent(model + ' especificaciones papel gramaje')) }
      ];
      if (br) items.push({ sep: true }, { icon: 'ic-globe', label: 'Página de soporte de ' + br[1], action: 'pr-web:' + encodeURIComponent(br[2]) });
      WB.ui.popup(items, btn);
    }

    function syncControls() {
      orientSeg.set(st.orient); qualSeg.set(st.quality); colorSeg.set(st.color); duplexSeg.set(st.duplex); fitSeg.set(st.fit);
      saveIn.value = st.save; saveTxt.textContent = saveName() + (st.save > 0 ? ' · −' + Math.round(st.save * 100) + ' %' : '');
      if (caps) { paperSel.value = String(st.paper); mediaSel.value = String(mediaId()); binSel.value = String(st.bin); }
    }

    /* ---------------- paginas */
    function pageList() {
      var n = info ? info.pages.length : 0, all = [];
      for (var i = 0; i < n; i++) all.push(i);
      var l = st.range === 'range' ? parseRange(st.from, n) : st.range === 'odd' ? all.filter(function (i) { return i % 2 === 0; }) : st.range === 'even' ? all.filter(function (i) { return i % 2 === 1; }) : all;
      if (st.reverse) l = l.slice().reverse();
      return l;
    }
    function pagesChanged() {
      if (!info) return;
      var l = pageList(), n = l.length, per = st.duplex > 1 && caps && caps.duplex ? Math.ceil(n / 2) : n;
      sumNote.textContent = n ? 'Se imprimen ' + n + (n === 1 ? ' página' : ' páginas') + ' de ' + info.pages.length + ' · ' + (per * st.copies) + (per * st.copies === 1 ? ' hoja' : ' hojas') + (st.copies > 1 ? ' (' + st.copies + ' copias)' : '') + (st.duplex > 1 && caps && caps.duplex ? ' a dos caras' : '') : 'Ninguna página que imprimir: revisa el intervalo.';
      sumNote.classList.toggle('is-bad', !n);
      draw();
    }
    function go(i) {
      if (!info) return;
      page = Math.max(0, Math.min(info.pages.length - 1, i));
      draw();
    }

    /* ---------------- dibujo de la vista previa */
    function draw() {
      if (!info) { pgTxt.textContent = 'preparando…'; return; }
      var n = info.pages.length, pg = info.pages[page];
      pgTxt.textContent = 'Página ' + (page + 1) + ' de ' + n;
      prevBtn.disabled = page <= 0; nextBtn.disabled = page >= n - 1;
      skip.hidden = pageList().indexOf(page) >= 0;
      var a = area && area.w ? area : { w: pg[0], h: pg[1], x: 0, y: 0, pw: pg[0], ph: pg[1], dpi_x: 0 };
      var bw = stageBox.clientWidth - 36, bh = stageBox.clientHeight - 36;
      if (bw < 50 || bh < 50) { requestAnimationFrame(draw); return; }
      var k = Math.min(bw / a.w, bh / a.h);
      sheet.style.width = a.w * k + 'px'; sheet.style.height = a.h * k + 'px';
      var f, x, y;
      if (st.fit === 'fit') {
        f = Math.min(a.pw / pg[0], a.ph / pg[1], 1);
        x = a.x + (a.pw - pg[0] * f) / 2; y = a.y + (a.ph - pg[1] * f) / 2;
      } else {
        f = 1;
        x = Math.abs(a.w - pg[0]) < 0.3 ? 0 : (a.w - pg[0]) / 2;
        y = Math.abs(a.h - pg[1]) < 0.3 ? 0 : (a.h - pg[1]) / 2;
      }
      var place = function (el, l, t, w, hh) { el.style.left = l * k + 'px'; el.style.top = t * k + 'px'; el.style.width = Math.max(0, w) * k + 'px'; el.style.height = Math.max(0, hh) * k + 'px'; };
      place(canvas, x, y, pg[0] * f, pg[1] * f);
      place(hatch[0], 0, 0, a.w, a.y);
      place(hatch[1], 0, a.y + a.ph, a.w, a.h - a.y - a.ph);
      place(hatch[2], 0, a.y, a.x, a.ph);
      place(hatch[3], a.x + a.pw, a.y, a.w - a.x - a.pw, a.ph);
      place(outline, a.x, a.y, a.pw, a.ph);
      var cut = st.fit === 'real' && (x < a.x - 0.3 || y < a.y - 0.3 || x + pg[0] > a.x + a.pw + 0.3 || y + pg[1] > a.y + a.ph + 0.3);
      var paperName = caps ? (caps.papers.filter(function (p) { return p.id === st.paper; })[0] || {}).name : '';
      var mediaName = caps && caps.media.length ? (caps.media.filter(function (m) { return m.id === mediaId(); })[0] || {}).name : '';
      prevNote.textContent = (paperName ? paperName.replace(/:.*$/, '') + ' · ' : '') + num(a.w, 1) + ' × ' + num(a.h, 1) + ' mm' +
        (a.x || a.y ? ' · zona imprimible ' + num(a.pw, 1) + ' × ' + num(a.ph, 1) + ' mm' : ' · sin márgenes') +
        (area && area.dpi_x ? ' · ' + area.dpi_x + (area.dpi_y !== area.dpi_x ? '×' + area.dpi_y : '') + ' ppp' : '') +
        (mediaName ? ' · ' + mediaName : '') +
        (f < 0.999 ? ' · reducida al ' + Math.round(f * 100) + ' %' : '') + (cut ? ' · ¡ojo! a tamaño real se corta lo que cae en la franja rayada' : '');
      prevNote.classList.toggle('is-bad', !!cut);
      paint();
    }

    function paint() {
      var im = imgs[page];
      if (!im) {
        if (im === undefined) {
          imgs[page] = null;
          var want = page;
          WB.invoke('print_pdf_page', { pdf: pdf, page: want, dpi: 80 }).then(function (b) {
            var i = new Image();
            i.onload = function () { imgs[want] = i; if (want === page) paint(); };
            i.src = 'data:image/png;base64,' + b;
          }).catch(function () { imgs[want] = undefined; });
        }
        return;
      }
      canvas.width = im.naturalWidth; canvas.height = im.naturalHeight;
      var c = canvas.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
      c.drawImage(im, 0, 0);
      var d = c.getImageData(0, 0, canvas.width, canvas.height);
      var cover = inkPixels(d.data, ink());
      c.putImageData(d, 0, 0);
      var isoPages = cover / 5;
      inkNote.textContent = 'Tinta de esta página: ' + num(cover, 1) + ' % de cobertura' + (cover > 0.05 ? ' · equivale a ' + num(isoPages, 1) + (isoPages === 1 ? ' página' : ' páginas') + ' de las que cuentan los fabricantes (ISO/IEC 24711, 5 %)' : ' · casi nada');
    }
    function repaint() { paint(); }

    /* ---------------- abrir */
    drawProfiles();
    syncControls();
    loadPrinter();
    var ro = new ResizeObserver(function () { draw(); });
    requestAnimationFrame(function () { ro.observe(stageBox); });

    return WB.dlg.show({
      kind: 'info', title: 'Imprimir', wide: 1240, body: body,
      buttons: [
        { id: 'system', label: 'Cuadro de Windows…' },
        { id: 'no', label: 'Cancelar', isCancel: true },
        { id: 'print', label: 'Imprimir', variant: 'primary', isDefault: true }
      ]
    }).then(function (id) {
      ro.disconnect();
      clearTimeout(applyT);
      cfgPut('Print Last', { printer: st.printer, quality: st.quality, color: st.color, save: st.save, media: st.media, duplex: st.duplex, fit: st.fit, profile: st.profile });
      var release = function () { return pdfReady.then(function () { if (pdf) WB.invoke('print_release', { pdf: pdf }); }, function () {}); };
      if (id === 'system') { release(); return systemPrint(); }
      if (id !== 'print') { release(); return; }
      return pdfReady.then(function () {
        if (!caps) throw new Error('la impresora «' + st.printer + '» no responde');
        var pages = pageList();
        if (!pages.length) throw new Error('no hay ninguna página que imprimir: revisa el intervalo');
        var job = { pdf: pdf, printer: st.printer, devmode: dms[st.printer] || '', settings: settings(), pages: pages, fit: st.fit, ink: ink(), dpi: (QUAL[st.quality] || QUAL.normal).dpi, title: (D.s && D.s.title) || 'weBlogger' };
        busy = true;
        WB.ui.status('enviando a ' + st.printer + '…');
        return WB.invoke('print_run', { job: job }).then(function (r) {
          WB.ui.status('');
          WB.dlg.toast('Enviado a ' + st.printer + ': ' + r.pages + (r.pages === 1 ? ' página' : ' páginas') + (r.copies > 1 ? ' × ' + r.copies + ' copias' : ''), 'ok', 4000);
        });
      }).catch(function (e) { WB.ui.status(''); WB.ui.fail(e); }).then(function () { busy = false; release(); });
    });
  }

  WB.actions['pr-web'] = function (arg) {
    return WB.invoke('printer_web', { url: decodeURIComponent(arg || '') }).catch(WB.ui.fail);
  };
})();
