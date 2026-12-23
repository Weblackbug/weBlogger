/* ==========================================================================
   weBlogger - el parrafo como en Word: sangrias, espaciado, interlineado y
   separacion de letras y de palabras.
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )

   - Botones de la cinta: reducir y aumentar la sangria (de 12,5 mm en 12,5
     mm, como Word), el dialogo «Parrafo» y la separacion de letras (sobre lo
     marcado, o sobre el parrafo entero).
   - Dialogo «Parrafo»: alineacion; sangria izquierda, derecha y especial
     (primera linea o francesa); espacio antes y despues; interlineado
     sencillo, 1,15, 1,5, doble, multiple o exacto; separacion de letras y de
     palabras. Con muestra en vivo. Vale para el parrafo del cursor o, con un
     bloque seleccionado, para todos sus parrafos.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, P = WB.panels, h = P.h, MM = WB.edition.MM;
  var STEP = 12.5;   // mm

  /** Los parrafos sobre los que se actua. */
  function targets() {
    if (WB.multi && WB.multi.on()) return WB.multi.hosts();
    var t = WB.fmt.textTarget ? WB.fmt.textTarget() : E.sel;
    if (!t || !E.idoc || !E.idoc.body.contains(t)) return [];
    if (t.matches('[contenteditable="true"]')) return [t];
    return Array.prototype.filter.call(t.querySelectorAll('[contenteditable="true"]'), function (el) {
      return /^(P|H[1-6]|LI|BLOCKQUOTE|PRE|DIV|CITE)$/.test(el.tagName);
    });
  }

  function mmOf(el, prop) {
    var cs = el.ownerDocument.defaultView.getComputedStyle(el);
    return Math.round((parseFloat(cs[prop]) || 0) / MM * 10) / 10;
  }
  function ptOf(px) { return Math.round((parseFloat(px) || 0) * 0.75 * 10) / 10; }

  function indent(dir) {
    var ts = targets();
    if (!ts.length) { WB.ui.status('pon antes el cursor en un párrafo'); return; }
    ts.forEach(function (el) {
      var now = mmOf(el, 'marginLeft');
      var next = dir > 0 ? (Math.floor(now / STEP + 0.01) + 1) * STEP : Math.max(0, (Math.ceil(now / STEP - 0.01) - 1) * STEP);
      el.style.marginLeft = next ? next + 'mm' : '';
    });
    E.commit(dir > 0 ? 'sangría aumentada' : 'sangría reducida');
    E.refresh();
  }

  /* ------------------------------------------------- dialogo Parrafo ---- */

  var LINES = [['1', 'Sencillo'], ['1.15', '1,15'], ['1.5', '1,5 líneas'], ['2', 'Doble'], ['mult', 'Múltiple'], ['exact', 'Exacto (pt)']];

  function dialog() {
    var ts = targets();
    if (!ts.length) { WB.ui.status('pon antes el cursor en un párrafo'); return Promise.resolve(); }
    var el = ts[0], cs = el.ownerDocument.defaultView.getComputedStyle(el);
    var fs = parseFloat(cs.fontSize) || 16;
    var ti = parseFloat(cs.textIndent) || 0;
    var lh = cs.lineHeight === 'normal' ? 1.2 : (parseFloat(cs.lineHeight) || fs * 1.2) / fs;
    var lineMode = el.style.lineHeight && /pt$/.test(el.style.lineHeight) ? 'exact' : (LINES.filter(function (l) { return Math.abs((+l[0] || 0) - lh) < 0.02; })[0] || ['mult'])[0];

    var num = function (v, step, min, max) { var i = h('input', { type: 'number', class: 'input', step: step, min: min, max: max }); i.value = v; return i; };
    var sel = function (opts, v) { var s = h('select', { class: 'input' }, opts.map(function (o) { return h('option', { value: o[0], text: o[1] }); })); s.value = v; return s; };
    var fld = function (label, c) { return h('label', { class: 'field' }, [h('span', { text: label }), c]); };

    var align = sel([['left', 'Izquierda'], ['center', 'Centrada'], ['right', 'Derecha'], ['justify', 'Justificada']], /center|right|justify/.test(cs.textAlign) ? cs.textAlign : 'left');
    var left = num(mmOf(el, 'marginLeft'), 0.5, -50, 200), right = num(mmOf(el, 'marginRight'), 0.5, -50, 200);
    var special = sel([['none', '(ninguna)'], ['first', 'Primera línea'], ['hanging', 'Francesa']], ti > 0.5 ? 'first' : ti < -0.5 ? 'hanging' : 'none');
    var by = num(Math.round(Math.abs(ti) / MM * 10) / 10 || 12.5, 0.5, 0, 100);
    var before = num(ptOf(cs.marginTop), 1, 0, 200), after = num(ptOf(cs.marginBottom), 1, 0, 200);
    var line = sel(LINES, lineMode);
    var lineVal = num(lineMode === 'exact' ? ptOf(cs.lineHeight) : Math.round(lh * 100) / 100, 0.05, 0.5, 200);
    var track = num(Math.round((parseFloat(cs.letterSpacing) || 0) / fs * 1000) / 1000, 0.005, -0.2, 1);
    var words = num(Math.round((parseFloat(cs.wordSpacing) || 0) / fs * 1000) / 1000, 0.01, -0.3, 2);

    var sample = h('p', { class: 'pa-sample', text: 'Este es el párrafo de muestra: así queda el texto con la sangría, el espaciado y el interlineado que eliges. Los párrafos de antes y de después se ven en gris para comparar.' });
    var ghost = function () { return h('p', { class: 'pa-ghost', text: 'Párrafo anterior de muestra, en gris, para ver el espacio que queda entre uno y otro al cambiar los valores de arriba.' }); };
    var preview = h('div', { class: 'pa-preview' }, [ghost(), sample, ghost()]);
    sample.style.fontFamily = cs.fontFamily;

    function values() {
      var o = { textAlign: align.value, marginLeft: (+left.value || 0) + 'mm', marginRight: (+right.value || 0) + 'mm' };
      var b = +by.value || 0;
      o.textIndent = special.value === 'first' ? b + 'mm' : special.value === 'hanging' ? -b + 'mm' : '0mm';
      // francesa: el resto de lineas entra lo que sale la primera
      if (special.value === 'hanging') o.marginLeft = ((+left.value || 0) + b) + 'mm';
      o.marginTop = (+before.value || 0) + 'pt';
      o.marginBottom = (+after.value || 0) + 'pt';
      var lv = line.value;
      o.lineHeight = lv === 'exact' ? (+lineVal.value || 12) + 'pt' : lv === 'mult' ? String(+lineVal.value || 1) : lv;
      o.letterSpacing = +track.value ? track.value + 'em' : '';
      o.wordSpacing = +words.value ? words.value + 'em' : '';
      return o;
    }
    function paint() {
      lineVal.disabled = !/^(mult|exact)$/.test(line.value);
      by.disabled = special.value === 'none';
      var o = values(), k = 0.5;
      // la muestra, a escala: la mitad
      sample.style.textAlign = o.textAlign;
      sample.style.marginLeft = (parseFloat(o.marginLeft) * k) + 'mm';
      sample.style.marginRight = (parseFloat(o.marginRight) * k) + 'mm';
      sample.style.textIndent = (parseFloat(o.textIndent) * k) + 'mm';
      sample.style.marginTop = (parseFloat(o.marginTop) * k) + 'pt';
      sample.style.marginBottom = (parseFloat(o.marginBottom) * k) + 'pt';
      sample.style.lineHeight = /pt$/.test(o.lineHeight) ? (parseFloat(o.lineHeight) * k) + 'pt' : o.lineHeight;
      sample.style.letterSpacing = o.letterSpacing;
      sample.style.wordSpacing = o.wordSpacing;
    }
    [align, left, right, special, by, before, after, line, lineVal, track, words].forEach(function (c) { c.addEventListener('input', paint); c.addEventListener('change', paint); });
    line.addEventListener('change', function () {
      if (line.value === 'exact') lineVal.value = Math.round(fs * 0.75 * 1.2);
      else if (line.value === 'mult') lineVal.value = 1.3;
      paint();
    });
    paint();

    var body = h('div', { class: 'pa-dlg' }, [
      h('div', { class: 'pa-side' }, [
        h('p', { class: 'press-help', text: 'General' }),
        fld('Alineación', align),
        h('p', { class: 'press-help', text: 'Sangría' }),
        h('div', { class: 'press-cols' }, [fld('Izquierda (mm)', left), fld('Derecha (mm)', right)]),
        h('div', { class: 'press-cols' }, [fld('Especial', special), fld('En (mm)', by)]),
        h('p', { class: 'press-help', text: 'Espaciado' }),
        h('div', { class: 'press-cols' }, [fld('Antes (pt)', before), fld('Después (pt)', after)]),
        h('div', { class: 'press-cols' }, [fld('Interlineado', line), fld('En', lineVal)]),
        h('p', { class: 'press-help', text: 'Letras y palabras' }),
        h('div', { class: 'press-cols' }, [fld('Separación de letras (em)', track), fld('Espacio entre palabras (em)', words)])
      ]),
      h('div', null, [h('p', { class: 'press-help', text: 'Vista previa' }), preview,
        h('p', { class: 'pnote', text: ts.length > 1 ? 'Se aplicará a los ' + ts.length + ' párrafos del bloque seleccionado.' : 'Se aplicará al párrafo donde está el cursor. Para cambiar varios, selecciona el bloque que los contiene (Esc).' })])
    ]);
    return WB.dlg.show({
      kind: 'info', title: 'Párrafo', wide: 820, body: body,
      buttons: [{ id: 'no', label: 'Cancelar', isCancel: true }, { id: 'ok', label: 'Aceptar', variant: 'primary', isDefault: true }]
    }).then(function (id) {
      if (id !== 'ok') return;
      var o = values();
      ts.forEach(function (t) {
        Object.keys(o).forEach(function (k) {
          var v = o[k];
          // lo que vale cero o lo de siempre no se escribe
          if (v === '0mm' && (k === 'marginLeft' || k === 'marginRight' || k === 'textIndent') && !t.style[k]) return;
          t.style[k] = v;
        });
      });
      E.commit('párrafo: sangría, espaciado e interlineado');
      E.refresh();
    });
  }

  /* -------------------------------------------------------- la cinta ---- */

  var ribbon = document.querySelector('[data-pfmt]') ? document.querySelector('[data-pfmt]').closest('.tool-group').parentElement : null;
  document.querySelectorAll('[data-pfmt]').forEach(function (b) {
    // el clic no se lleva el cursor del texto
    b.addEventListener('mousedown', function (ev) { ev.preventDefault(); });
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-pfmt');
      if (k === 'indent') indent(1);
      else if (k === 'outdent') indent(-1);
      else if (k === 'track') trackMenu(b);
      else dialog();
    });
  });

  /* Espacio entre letras: un menu propio (la lista de Windows se salia de la
     ventana y no decia para que era), con la opcion de ahora marcada; se
     aplica al texto marcado o, sin marcar nada, al parrafo entero. */
  var TRACK = [
    ['-0.06em', 'Muy juntas', '−6 %'], ['-0.03em', 'Juntas', '−3 %'], ['normal', 'Normal', ''],
    ['0.03em', 'Separadas', '+3 %'], ['0.08em', 'Muy separadas', '+8 %'], ['0.15em', 'Espaciadas', '+15 %'], ['0.3em', 'Muy espaciadas (títulos)', '+30 %']
  ];
  function trackNow() {
    var el = WB.fmt.textTarget(), d = E.idoc;
    if (!el || !d) return null;
    var s = d.getSelection(), n = s && s.rangeCount ? s.getRangeAt(0).startContainer : el;
    if (n.nodeType !== 1) n = n.parentElement;
    if (!n || !el.contains(n)) n = el;
    var cs = d.defaultView.getComputedStyle(n);
    var ls = parseFloat(cs.letterSpacing) || 0, fs = parseFloat(cs.fontSize) || 16;
    return Math.round(ls / fs * 100) / 100;
  }
  function trackMenu(btn) {
    if (!WB.fmt.textTarget()) { WB.ui.status('haz clic en un texto (o márcalo) para separar o juntar sus letras'); return; }
    var now = trackNow();
    WB.ui.checks.track = function (em) { return now !== null && Math.abs(now - parseFloat(em)) < 0.005; };
    WB.ui.popup(TRACK.map(function (t) {
      var em = t[0] === 'normal' ? 0 : parseFloat(t[0]);
      return { check: 'track:' + em, label: t[1], accel: t[2], action: 'track:' + t[0] };
    }), btn);
  }
  WB.actions.track = function (v) {
    var el = WB.fmt.textTarget();
    if (!el || !v) return;
    WB.fmt.span({ letterSpacing: v });
    E.commit('separación de letras');
    var name = TRACK.filter(function (t) { return t[0] === v; })[0];
    var txt = (el.textContent || '').trim().replace(/\s+/g, ' ');
    WB.ui.status('letras: ' + (name ? name[1].toLowerCase() : v) + (txt ? ' · en «' + (txt.length > 40 ? txt.slice(0, 40) + '…' : txt) + '»' : ''));
  };

  WB.actions['para-dialog'] = dialog;
  WB.actions.indent = function (v) { indent(v === 'out' ? -1 : 1); };
  WB.para = { dialog: dialog, indent: indent, targets: targets, ribbon: ribbon };
})();
