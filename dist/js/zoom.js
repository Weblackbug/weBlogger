/* ==========================================================================
   weBlogger - zoom de la pagina, como en un procesador de textos.

   Ctrl + rueda (o pellizcar en el panel tactil) amplia hacia donde esta el
   raton: el punto de debajo del puntero se queda quieto. Ctrl + / Ctrl - /
   Ctrl 0, el control de la barra de estado y el menu Ver hacen lo mismo
   hacia el centro de la vista.

   El zoom se pone con CSS (zoom) en el documento del articulo: las medidas
   de pantalla (rectangulos, raton, desplazamiento) ya salen ampliadas, asi
   que los recuadros de seleccion siguen al bloque sin mas. Lo que se mide en
   papel (cortes de hoja, marcos en mm) divide por el zoom (edicion.js,
   documentos.js). No cambia nada de lo que se guarda ni de lo que se imprime.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, Ed = WB.edition, h = WB.panels.h;
  var stage = document.getElementById('stage');
  var frame = document.getElementById('pageFrame');
  var MIN = 0.25, MAX = 4;
  var LEVELS = [25, 33, 50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300, 400];

  function clamp(z) { return Math.max(MIN, Math.min(MAX, z)); }

  /**
   * Pone el zoom. pct: en tanto por ciento. at: punto de la ventana (x, y)
   * que no se mueve; sin el, el centro de lo que se ve.
   */
  function set(pct, at) {
    var z1 = Math.round(clamp(pct / 100) * 100) / 100;
    var d = E.idoc;
    if (!d || !d.defaultView) { E.zoom = z1; sync(); return; }
    var w = d.defaultView, z0 = parseFloat(d.documentElement.style.zoom) || 1;
    var f = frame.getBoundingClientRect();
    if (!at) {
      var s = stage.getBoundingClientRect();
      at = { x: Math.max(f.left, s.left) + Math.min(f.width, s.width) / 2, y: s.top + s.height / 2 };
    }
    // el punto del documento que hay bajo el puntero, sin zoom
    var cx = at.x - f.left, cy = at.y - f.top;
    var px = (w.scrollX + cx) / z0, py = (w.scrollY + cy) / z0;

    E.zoom = z1;
    d.documentElement.style.zoom = z1 === 1 ? '' : String(z1);
    E.setWidth(E.baseW, E.baseExtra);
    if (E.fitSheet) E.fitSheet();
    // el marco puede haber cambiado de ancho y de sitio: se mide otra vez
    var f2 = frame.getBoundingClientRect();
    w.scrollTo(px * z1 - (at.x - f2.left), py * z1 - cy);
    E.refresh();
    sync();
  }

  function pct() { return Math.round(E.zoom * 100); }

  /** Un paso de la rueda o del boton: al siguiente nivel redondo. */
  function step(dir, at) {
    var now = pct(), next;
    if (dir > 0) next = LEVELS.filter(function (l) { return l > now; })[0] || LEVELS[LEVELS.length - 1];
    else next = LEVELS.filter(function (l) { return l < now; }).pop() || LEVELS[0];
    set(next, at);
  }

  /** Ancho de la pagina a 100 %, o 0 si ocupa todo el ancho. */
  function pageW() { return E.baseW || 0; }

  function fitWidth() {
    var w = pageW();
    if (!w) { set(100); return; }
    set(Math.floor((stage.clientWidth - 40 - E.baseExtra) / w * 100));
  }

  function fitPage() {
    var w = pageW();
    if (!w) { set(100); return; }
    var byW = (stage.clientWidth - 40 - E.baseExtra) / w;
    var p = Ed.isSheet && Ed.isSheet() ? Ed.paper() : null;
    var byH = p ? (stage.clientHeight - 24) / (p.mm[1] * Ed.MM) : byW;
    set(Math.floor(Math.min(byW, byH) * 100));
  }

  /* ---- rueda: con Ctrl (o pellizco), amplia hacia el raton ---- */

  var acc = 0, accT = 0;
  function onWheel(ev, at) {
    if (!ev.ctrlKey && !ev.metaKey) return;
    ev.preventDefault();
    if (!E.idoc) return;
    // una muesca de raton salta de nivel en nivel; el panel tactil va fino
    if (Math.abs(ev.deltaY) >= 50 && ev.deltaMode === 0 || ev.deltaMode > 0) {
      var now = Date.now();
      if (now - accT < 40) return;   // la misma muesca repetida
      accT = now;
      step(ev.deltaY < 0 ? 1 : -1, at);
      return;
    }
    acc += ev.deltaY;
    var z = E.zoom * Math.exp(-acc * 0.01);
    acc = 0;
    set(z * 100, at);
  }

  stage.addEventListener('wheel', function (ev) {
    onWheel(ev, { x: ev.clientX, y: ev.clientY });
  }, { passive: false });

  function bindDoc() {
    var d = E.idoc;
    if (!d || d.__wbZoom) return;
    d.__wbZoom = true;
    d.addEventListener('wheel', function (ev) {
      var f = frame.getBoundingClientRect();
      onWheel(ev, { x: ev.clientX + f.left, y: ev.clientY + f.top });
    }, { passive: false });
  }

  // cada pagina montada es un documento nuevo: lleva el zoom que hay
  var baseMount = E.mount;
  E.mount = function () {
    return baseMount.apply(this, arguments).then(function (r) {
      var d = E.idoc;
      if (d) {
        d.documentElement.style.zoom = E.zoom === 1 ? '' : String(E.zoom);
        E.setWidth(E.baseW, E.baseExtra);
        if (E.fitSheet) E.fitSheet();
        bindDoc();
        E.refresh();
      }
      sync();
      return r;
    });
  };

  /* ---- acciones y atajos ---- */

  WB.actions.zoom = function (arg) {
    if (arg === 'in') step(1);
    else if (arg === 'out') step(-1);
    else if (arg === 'width') fitWidth();
    else if (arg === 'page') fitPage();
    else set(parseFloat(arg) || 100);
    WB.ui.status('zoom: ' + pct() + ' %');
  };
  WB.ui.checks.zoom = function (v) { return String(pct()) === v; };

  var baseShortcut = WB.shortcut;
  WB.shortcut = function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && !ev.altKey && E.idoc && document.getElementById('app').dataset.view !== 'library') {
      var k = ev.key, act = null;
      if (k === '+' || k === '=' || k === 'Add') act = 'zoom:in';
      else if (k === '-' || k === 'Subtract') act = 'zoom:out';
      else if (k === '0') act = 'zoom:100';
      if (act) {
        ev.preventDefault();
        if (document.getElementById('dialogLayer').hidden) WB.run(act);
        return true;
      }
    }
    return baseShortcut(ev);
  };

  /* ---- control de la barra de estado, como en Office ---- */

  // el deslizador va de 25 a 400 % con el 100 % en el centro
  function toSlider(p) { return p <= 100 ? (p - 25) / 75 * 50 : 50 + (p - 100) / 300 * 50; }
  function fromSlider(v) { return v <= 50 ? 25 + v / 50 * 75 : 100 + (v - 50) / 50 * 300; }

  var slider = h('input', { type: 'range', class: 'zoom-range', min: 0, max: 100, step: 0.5, value: 50, title: 'Zoom (Ctrl + rueda del ratón)', 'aria-label': 'Zoom' });
  var label = h('button', { type: 'button', class: 'zoom-pct', title: 'Elegir el zoom' }, ['100 %']);
  var box = h('span', { class: 'status-cell zoom-box only-editor' }, [
    h('button', { type: 'button', class: 'zoom-btn', title: 'Reducir (Ctrl -)', 'data-action': 'zoom:out' }, ['−']),
    slider,
    h('button', { type: 'button', class: 'zoom-btn', title: 'Ampliar (Ctrl +)', 'data-action': 'zoom:in' }, ['+']),
    label
  ]);
  var sel = document.getElementById('statusSel');
  sel.parentNode.insertBefore(box, sel);

  slider.addEventListener('input', function () {
    var p = fromSlider(+slider.value);
    // el 100 % engancha
    if (Math.abs(p - 100) < 4) p = 100;
    set(p);
  });
  slider.addEventListener('dblclick', function () { set(100); });
  label.addEventListener('click', function (ev) {
    ev.stopPropagation();
    WB.ui.popup(menuItems(), label);
  });

  function menuItems() {
    return [{ group: 'Zoom' }].concat(
      [50, 75, 100, 125, 150, 200, 300].map(function (l) { return { label: l + ' %', action: 'zoom:' + l, check: 'zoom:' + l }; }),
      [{ sep: true },
        { icon: 'ic-monitor', label: 'Ajustar al ancho', action: 'zoom:width' },
        { icon: 'ic-new', label: 'Página entera', action: 'zoom:page' }]
    );
  }
  Ed.zoomMenu = menuItems;

  function sync() {
    var p = pct();
    label.textContent = p + ' %';
    slider.value = toSlider(p);
    box.classList.toggle('is-zoomed', p !== 100);
  }
  sync();

  WB.zoom = { set: set, step: step, fitWidth: fitWidth, fitPage: fitPage, pct: pct, LEVELS: LEVELS };
})();
