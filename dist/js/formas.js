/* ==========================================================================
   weBlogger - formas y esquemas, como en Publisher y en los programas de
   diagramas.
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )

   FORMAS      basicas, flechas, estrellas, bocadillos y las del diagrama de
               flujo (proceso, decision, inicio y fin, datos, documento, base
               de datos...). Son SVG que se estiran con el marco sin que el
               borde engorde; llevan texto dentro (doble clic para escribir) y
               tienen relleno, borde, grosor, trazo, sombra y transparencia.
   CONECTORES  lineas y flechas rectas, en angulo o curvas. Cada extremo se
               arrastra con su tirador redondo: soltado sobre una forma queda
               pegado a ella (al lado mas cercano) y la sigue cuando la forma
               se mueve. «Conectar dos formas» los pone de una vez: clic en
               una forma y clic en la otra.
   Todo es SVG dentro de la pagina: sale igual en el PDF, al imprimir y en
   el HTML exportado.
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, P = WB.panels, h = P.h, U = P.ui, Ed = WB.edition, F = WB.frames, MM = Ed.MM;
  var stage = document.getElementById('stage');
  var pageFrame = document.getElementById('pageFrame');
  var overlay = document.getElementById('overlay');

  function isPub() { return !!(E.idoc && Ed.isPub && Ed.isPub()); }
  function zoomOf(d) { return (d && parseFloat(d.documentElement.style.zoom)) || 1; }
  function r2(v) { return Math.round(v * 100) / 100; }
  function esc(s) { return WB.esc(String(s)); }

  /* ===================================================== las formas ==== */

  /** Poligono con los puntos llevados a la caja 0..100. */
  function poly(pts) {
    var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
    return 'M' + pts.map(function (p) { return r2((p[0] - x0) / (x1 - x0) * 100) + ' ' + r2((p[1] - y0) / (y1 - y0) * 100); }).join('L') + 'Z';
  }
  function star(n, inner) {
    var pts = [];
    for (var i = 0; i < n * 2; i++) {
      var a = (-90 + i * 180 / n) * Math.PI / 180, r = i % 2 ? inner : 50;
      pts.push([50 + r * Math.cos(a), 50 + r * Math.sin(a)]);
    }
    return poly(pts);
  }
  function burst() {
    var pts = [], R = [50, 30, 46, 27, 50, 32, 44, 26, 49, 30, 45, 28, 50, 31, 43, 27, 48, 29, 46, 26];
    for (var i = 0; i < R.length; i++) { var a = (i * 360 / R.length - 90) * Math.PI / 180; pts.push([50 + R[i] * Math.cos(a), 50 + R[i] * Math.sin(a)]); }
    return poly(pts);
  }
  var ELL = 'M50 0A50 50 0 1 1 50 100A50 50 0 1 1 50 0Z';

  // [id, nombre, trazado, trazos sin relleno (opcional), forma por defecto ancho x alto en mm]
  var SHAPES = [
    { g: 'Básicas', id: 'rect', name: 'Rectángulo', d: 'M0 0H100V100H0Z' },
    { g: 'Básicas', id: 'round', name: 'Rectángulo redondeado', d: 'M12 0H88Q100 0 100 12V88Q100 100 88 100H12Q0 100 0 88V12Q0 0 12 0Z' },
    { g: 'Básicas', id: 'ellipse', name: 'Elipse', d: ELL, sq: true },
    { g: 'Básicas', id: 'triangle', name: 'Triángulo', d: 'M50 0L100 100H0Z' },
    { g: 'Básicas', id: 'rtriangle', name: 'Triángulo rectángulo', d: 'M0 0L100 100H0Z' },
    { g: 'Básicas', id: 'diamond', name: 'Rombo', d: 'M50 0L100 50L50 100L0 50Z' },
    { g: 'Básicas', id: 'parallelogram', name: 'Paralelogramo', d: 'M22 0H100L78 100H0Z' },
    { g: 'Básicas', id: 'trapezoid', name: 'Trapecio', d: 'M20 0H80L100 100H0Z' },
    { g: 'Básicas', id: 'pentagon', name: 'Pentágono', d: poly([[50, 0], [97.6, 34.5], [79.4, 90.5], [20.6, 90.5], [2.4, 34.5]]), sq: true },
    { g: 'Básicas', id: 'hexagon', name: 'Hexágono', d: 'M25 0H75L100 50L75 100H25L0 50Z' },
    { g: 'Básicas', id: 'octagon', name: 'Octógono', d: 'M29 0H71L100 29V71L71 100H29L0 71V29Z', sq: true },
    { g: 'Básicas', id: 'cross', name: 'Cruz', d: 'M35 0H65V35H100V65H65V100H35V65H0V35H35Z', sq: true },
    { g: 'Básicas', id: 'donut', name: 'Anillo', d: ELL + 'M50 22A28 28 0 1 0 50 78A28 28 0 1 0 50 22Z', sq: true, evenodd: true },
    { g: 'Básicas', id: 'heart', name: 'Corazón', d: 'M50 100C18 76 0 58 0 32C0 13 14 0 29 0C39 0 46 6 50 14C54 6 61 0 71 0C86 0 100 13 100 32C100 58 82 76 50 100Z', sq: true },
    { g: 'Básicas', id: 'cloud', name: 'Nube', d: 'M24 92C10 92 0 82 0 68C0 56 8 47 19 45C18 29 30 16 45 17C53 5 70 2 81 13C92 15 99 26 97 38C100 44 100 56 97 62C100 78 88 92 73 92Z' },
    { g: 'Básicas', id: 'moon', name: 'Luna', d: 'M70 0C40 6 22 28 22 50C22 72 40 94 70 100C30 104 0 80 0 50C0 20 30 -4 70 0Z' },
    { g: 'Básicas', id: 'frame', name: 'Marco', d: 'M0 0H100V100H0ZM12 12V88H88V12Z', evenodd: true },
    { g: 'Básicas', id: 'can', name: 'Cilindro', d: 'M0 12C0 -4 100 -4 100 12V88C100 104 0 104 0 88Z', line: 'M0 12C0 28 100 28 100 12' },
    { g: 'Básicas', id: 'cube', name: 'Cubo', d: 'M0 25L25 0H100V75L75 100H0Z', line: 'M0 25H75V100M75 25L100 0' },

    { g: 'Flechas', id: 'arrow-r', name: 'Flecha a la derecha', d: 'M0 30H60V5L100 50L60 95V70H0Z' },
    { g: 'Flechas', id: 'arrow-l', name: 'Flecha a la izquierda', d: 'M100 30H40V5L0 50L40 95V70H100Z' },
    { g: 'Flechas', id: 'arrow-u', name: 'Flecha hacia arriba', d: 'M30 100V40H5L50 0L95 40H70V100Z' },
    { g: 'Flechas', id: 'arrow-d', name: 'Flecha hacia abajo', d: 'M30 0V60H5L50 100L95 60H70V0Z' },
    { g: 'Flechas', id: 'arrow-lr', name: 'Flecha doble', d: 'M0 50L25 8V32H75V8L100 50L75 92V68H25V92Z' },
    { g: 'Flechas', id: 'arrow-ud', name: 'Flecha doble vertical', d: 'M50 0L92 25H68V75H92L50 100L8 75H32V25H8Z' },
    { g: 'Flechas', id: 'arrow-4', name: 'Flecha en cruz', d: 'M50 0L66 16H57V43H84V34L100 50L84 66V57H57V84H66L50 100L34 84H43V57H16V66L0 50L16 34V43H43V16H34Z', sq: true },
    { g: 'Flechas', id: 'chevron', name: 'Cheurón', d: 'M0 0H70L100 50L70 100H0L30 50Z' },
    { g: 'Flechas', id: 'pentarrow', name: 'Flecha de proceso', d: 'M0 0H75L100 50L75 100H0Z' },
    { g: 'Flechas', id: 'uturn', name: 'Flecha en U', d: 'M0 100V40C0 15 18 0 42 0C66 0 84 15 84 40V55H100L72 85L44 55H60V40C60 29 52 22 42 22C32 22 24 29 24 40V100Z' },
    { g: 'Flechas', id: 'circular', name: 'Flecha circular', d: 'M50 6C26 6 6 26 6 50C6 74 26 94 50 94C67 94 82 84 89 70L71 61C67 69 59 74 50 74C37 74 26 63 26 50C26 37 37 26 50 26C56 26 62 28 66 32L56 42H100V0L80 18C72 10 61 6 50 6Z', sq: true },

    { g: 'Estrellas y sellos', id: 'star4', name: 'Estrella de 4 puntas', d: star(4, 18), sq: true },
    { g: 'Estrellas y sellos', id: 'star5', name: 'Estrella de 5 puntas', d: star(5, 20), sq: true },
    { g: 'Estrellas y sellos', id: 'star6', name: 'Estrella de 6 puntas', d: star(6, 27), sq: true },
    { g: 'Estrellas y sellos', id: 'star8', name: 'Estrella de 8 puntas', d: star(8, 32), sq: true },
    { g: 'Estrellas y sellos', id: 'star12', name: 'Sello de 12 puntas', d: star(12, 40), sq: true },
    { g: 'Estrellas y sellos', id: 'star24', name: 'Sello de 24 puntas', d: star(24, 44), sq: true },
    { g: 'Estrellas y sellos', id: 'burst', name: 'Explosión', d: burst(), sq: true },

    { g: 'Bocadillos', id: 'say-rect', name: 'Bocadillo rectangular', d: 'M0 0H100V72H42L18 100L24 72H0Z' },
    { g: 'Bocadillos', id: 'say-round', name: 'Bocadillo ovalado', d: 'M50 0C78 0 100 15 100 36C100 57 78 72 50 72C45 72 40 71 35 70L14 98L22 66C8 59 0 48 0 36C0 15 22 0 50 0Z' },
    { g: 'Bocadillos', id: 'say-cloud', name: 'Bocadillo de pensamiento', d: 'M22 70C9 70 0 62 0 51C0 42 6 35 15 34C14 21 25 11 38 12C45 3 60 1 69 9C79 10 86 19 85 29C94 31 100 39 100 48C100 60 90 70 77 70ZM20 80A6 6 0 1 1 20 92A6 6 0 1 1 20 80ZM8 94A3 3 0 1 1 8 100A3 3 0 1 1 8 94Z' },
    { g: 'Bocadillos', id: 'banner', name: 'Cinta', d: 'M0 20H14V0H86V20H100L90 45L100 70H86V90H14V70H0L10 45Z', line: 'M14 20V70M86 20V70' },

    { g: 'Diagrama de flujo', id: 'fc-process', name: 'Proceso', d: 'M0 0H100V100H0Z', w: 40, hh: 20 },
    { g: 'Diagrama de flujo', id: 'fc-decision', name: 'Decisión', d: 'M50 0L100 50L50 100L0 50Z', w: 40, hh: 26 },
    { g: 'Diagrama de flujo', id: 'fc-terminator', name: 'Inicio / fin', d: 'M18 0H82A18 50 0 0 1 82 100H18A18 50 0 0 1 18 0Z', w: 40, hh: 16 },
    { g: 'Diagrama de flujo', id: 'fc-data', name: 'Datos (entrada / salida)', d: 'M20 0H100L80 100H0Z', w: 40, hh: 20 },
    { g: 'Diagrama de flujo', id: 'fc-predef', name: 'Proceso predefinido (subrutina)', d: 'M0 0H100V100H0Z', line: 'M11 0V100M89 0V100', w: 40, hh: 20 },
    { g: 'Diagrama de flujo', id: 'fc-doc', name: 'Documento', d: 'M0 0H100V84C76 70 60 104 30 96C16 92 6 90 0 93Z', w: 40, hh: 22 },
    { g: 'Diagrama de flujo', id: 'fc-multidoc', name: 'Varios documentos', d: 'M0 14H86V90C66 80 52 104 26 97C14 94 6 92 0 95ZM7 7H93V83M14 0H100V76', w: 40, hh: 24 },
    { g: 'Diagrama de flujo', id: 'fc-db', name: 'Base de datos', d: 'M0 12C0 -4 100 -4 100 12V88C100 104 0 104 0 88Z', line: 'M0 12C0 28 100 28 100 12', w: 30, hh: 26 },
    { g: 'Diagrama de flujo', id: 'fc-manual', name: 'Entrada manual', d: 'M0 25L100 0V100H0Z', w: 40, hh: 20 },
    { g: 'Diagrama de flujo', id: 'fc-manop', name: 'Operación manual', d: 'M0 0H100L80 100H20Z', w: 40, hh: 20 },
    { g: 'Diagrama de flujo', id: 'fc-prep', name: 'Preparación', d: 'M18 0H82L100 50L82 100H18L0 50Z', w: 40, hh: 20 },
    { g: 'Diagrama de flujo', id: 'fc-delay', name: 'Retraso', d: 'M0 0H62A38 50 0 0 1 62 100H0Z', w: 34, hh: 20 },
    { g: 'Diagrama de flujo', id: 'fc-storage', name: 'Almacenamiento interno', d: 'M0 0H100V100H0Z', line: 'M14 0V100M0 16H100', w: 36, hh: 24 },
    { g: 'Diagrama de flujo', id: 'fc-display', name: 'Pantalla', d: 'M0 50L18 0H80A20 50 0 0 1 80 100H18Z', w: 40, hh: 20 },
    { g: 'Diagrama de flujo', id: 'fc-card', name: 'Tarjeta', d: 'M20 0H100V100H0V20Z', w: 36, hh: 22 },
    { g: 'Diagrama de flujo', id: 'fc-tape', name: 'Cinta perforada', d: 'M0 10C25 -10 50 30 75 10C88 0 96 4 100 10V90C75 110 50 70 25 90C12 100 4 96 0 90Z', w: 40, hh: 22 },
    { g: 'Diagrama de flujo', id: 'fc-connector', name: 'Conector (en la página)', d: ELL, w: 12, hh: 12 },
    { g: 'Diagrama de flujo', id: 'fc-offpage', name: 'Conector a otra página', d: 'M0 0H100V68L50 100L0 68Z', w: 14, hh: 16 },
    { g: 'Diagrama de flujo', id: 'fc-merge', name: 'Unión', d: 'M0 0H100L50 100Z', w: 20, hh: 16 },
    { g: 'Diagrama de flujo', id: 'fc-extract', name: 'Extracción', d: 'M50 0L100 100H0Z', w: 20, hh: 16 },
    { g: 'Diagrama de flujo', id: 'fc-or', name: 'O lógico', d: ELL, line: 'M50 0V100M0 50H100', w: 14, hh: 14 },
    { g: 'Diagrama de flujo', id: 'fc-sum', name: 'Unión de sumario', d: ELL, line: 'M15 15L85 85M85 15L15 85', w: 14, hh: 14 },
    { g: 'Diagrama de flujo', id: 'fc-note', name: 'Comentario', d: 'M0 0H100V100H0Z', line: 'M30 0H0V100H30', w: 36, hh: 20, open: true },
    { g: 'Diagrama de flujo', id: 'fc-actor', name: 'Persona (actor)', d: 'M50 0A12 12 0 1 1 50 24A12 12 0 1 1 50 0Z', line: 'M50 24V64M14 38H86M50 64L18 100M50 64L82 100', w: 14, hh: 24 }
  ];
  var BY = {};
  SHAPES.forEach(function (s) { BY[s.id] = s; });

  var PALETTE = ['#2563eb', '#0ea5e9', '#16a34a', '#f59e0b', '#dc2626', '#9333ea', '#ffffff', '#111827'];

  function svgOf(s) {
    return '<svg class="sh-svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      (s.open ? '' : '<path class="sh-body"' + (s.evenodd ? ' fill-rule="evenodd"' : '') + ' d="' + s.d + '"/>') +
      (s.line ? '<path class="sh-line" d="' + s.line + '"/>' : '') + '</svg>';
  }

  function shapeHtml(id) {
    var s = BY[id];
    var w = s.w || (s.sq ? 36 : 46), hh = s.hh || (s.sq ? 36 : 30);
    var fc = /^fc-/.test(id), arrows = s.g === 'Flechas';
    // los del diagrama de flujo: blancos con borde, como en los esquemas; los demas, de color
    var st = fc ? '--sh-fill:#ffffff;--sh-stroke:#1f2937;--sh-sw:1.5px' : arrows ? '--sh-fill:#2563eb;--sh-stroke:#1e40af;--sh-sw:1px' : '--sh-fill:#3b82f6;--sh-stroke:#1d4ed8;--sh-sw:1px';
    if (s.open) st = '--sh-fill:none;--sh-stroke:#1f2937;--sh-sw:1.5px';
    return '<div class="pb-frame pb-shape pb-svgshape" data-shape="' + id + '" style="width:' + w + 'mm;height:' + hh + 'mm;' + st + '">' +
      svgOf(s) + '<div class="sh-text"><p></p></div></div>';
  }

  /* --------------------------------------------- conectores ---------- */

  var HEADS = [['none', 'Sin punta'], ['arrow', 'Flecha'], ['open', 'Flecha abierta'], ['circle', 'Círculo'], ['diamond', 'Rombo'], ['bar', 'Barra']];
  var ROUTES = [['straight', 'Recto'], ['elbow', 'En ángulo'], ['curve', 'Curvo']];

  function connHtml(route, head) {
    var uid = WB.uid();
    return '<div class="pb-frame pb-conn" data-cid="' + uid + '" data-route="' + route + '" data-head-end="' + head + '" data-head-start="none" data-p1="0,0" data-p2="60,0" style="width:60mm;height:1mm;--cn-color:#1f2937;--cn-w:1.5px"><svg class="cn-svg" aria-hidden="true"></svg></div>';
  }

  /* ---- el catalogo ---- */

  var sprite = document.querySelector('symbol') ? document.querySelector('symbol').parentNode : null;
  function icon(id, d, line) {
    if (!sprite || document.getElementById(id)) return;
    var ns = 'http://www.w3.org/2000/svg';
    var sym = document.createElementNS(ns, 'symbol');
    sym.setAttribute('id', id);
    sym.setAttribute('viewBox', '-10 -10 120 120');
    sym.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    [d, line].forEach(function (x) {
      if (!x) return;
      var p = document.createElementNS(ns, 'path');
      p.setAttribute('d', x);
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', 'currentColor');
      p.setAttribute('stroke-width', '5');
      p.setAttribute('stroke-linejoin', 'round');
      sym.appendChild(p);
    });
    sprite.appendChild(sym);
  }
  SHAPES.forEach(function (s) { icon('ic-sh-' + s.id, s.open ? null : s.d, s.line); });
  icon('ic-cn-straight', 'M5 95L95 5M70 5H95V30');
  icon('ic-cn-line', 'M5 95L95 5');
  icon('ic-cn-elbow', 'M5 90H50V10H95M75 0L95 10L75 20');
  icon('ic-cn-curve', 'M5 90C60 90 40 10 95 10M78 0L95 10L78 20');
  icon('ic-cn-double', 'M5 50H95M20 35L5 50L20 65M80 35L95 50L80 65');

  var conns = [
    { id: 'cn-arrow', name: 'Flecha', icon: 'ic-cn-straight', frame: true, html: function () { return connHtml('straight', 'arrow'); } },
    { id: 'cn-line', name: 'Línea recta', icon: 'ic-cn-line', frame: true, html: function () { return connHtml('straight', 'none'); } },
    { id: 'cn-double', name: 'Flecha doble', icon: 'ic-cn-double', frame: true, html: function () { var x = connHtml('straight', 'arrow'); return x.replace('data-head-start="none"', 'data-head-start="arrow"'); } },
    { id: 'cn-elbow', name: 'Conector en ángulo', icon: 'ic-cn-elbow', frame: true, html: function () { return connHtml('elbow', 'arrow'); } },
    { id: 'cn-curve', name: 'Conector curvo', icon: 'ic-cn-curve', frame: true, html: function () { return connHtml('curve', 'arrow'); } }
  ];
  // en orden, como en Publisher: basicas, flechas, estrellas, bocadillos, lineas y diagrama
  var ORDER = [['Básicas', 'Formas básicas'], ['Flechas', 'Flechas'], ['Estrellas y sellos', 'Estrellas y sellos'], ['Bocadillos', 'Bocadillos']];
  var cats = ORDER.map(function (o) {
    return { cat: o[1], only: 'publisher', items: SHAPES.filter(function (s) { return s.g === o[0]; }).map(item) };
  });
  cats.push({ cat: 'Líneas y conectores', only: 'publisher', items: conns });
  cats.push({ cat: 'Diagrama de flujo', only: 'publisher', items: SHAPES.filter(function (s) { return s.g === 'Diagrama de flujo'; }).map(item) });
  function item(s) { return { id: 'sh-' + s.id, name: s.name, icon: 'ic-sh-' + s.id, frame: true, html: function () { return shapeHtml(s.id); } }; }
  // las formas viejas de «Publicacion» ya estan entre las nuevas; la linea, con los conectores
  WB.CATALOG.forEach(function (c) {
    if (c.cat !== 'Publicación') return;
    var line = c.items.filter(function (it) { return it.id === 'pb-line'; })[0];
    c.items = c.items.filter(function (it) { if (/^pb-(rect|ellipse)$/.test(it.id)) it.hidden = true; return it.id !== 'pb-line'; });
    if (line) { line.name = 'Línea simple'; conns.push(line); }
  });
  // detras de «Publicacion» (cuadros de texto e imagen)
  var at = 0;
  WB.CATALOG.forEach(function (c, i) { if (c.cat === 'Publicación') at = i + 1; });
  Array.prototype.splice.apply(WB.CATALOG, [at, 0].concat(cats));
  if (P.buildBlocks) P.buildBlocks();

  WB.TYPES.unshift(
    { sel: '.pb-frame.pb-conn', name: 'Conector', kind: 'content' },
    { sel: '.pb-frame.pb-svgshape', name: 'Forma', kind: 'content' }
  );
  WB.ALL_SEL = WB.TYPES.map(function (t) { return t.sel; }).join(',');

  /* ====================================================== geometria ==== */

  function sheetOf(el) { return el.closest('.pb-sheet'); }

  /** Rectangulo de un marco en mm de su hoja (girado: lo que encierra). */
  function rectMm(fr) {
    var sh = sheetOf(fr), z = zoomOf(fr.ownerDocument);
    var r = fr.getBoundingClientRect(), s = sh.getBoundingClientRect(), k = MM * z;
    return { l: (r.left - s.left) / k, t: (r.top - s.top) / k, w: r.width / k, h: r.height / k };
  }
  function anchor(rc, side) {
    if (side === 'n') return { x: rc.l + rc.w / 2, y: rc.t };
    if (side === 's') return { x: rc.l + rc.w / 2, y: rc.t + rc.h };
    if (side === 'e') return { x: rc.l + rc.w, y: rc.t + rc.h / 2 };
    return { x: rc.l, y: rc.t + rc.h / 2 };
  }
  /** El lado de una forma que mira hacia un punto. */
  function sideToward(rc, p) {
    var cx = rc.l + rc.w / 2, cy = rc.t + rc.h / 2, dx = (p.x - cx) / (rc.w || 1), dy = (p.y - cy) / (rc.h || 1);
    return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'e' : 'w') : (dy > 0 ? 's' : 'n');
  }
  function nearestSide(rc, p) {
    var best = 'n', bd = 1e9;
    ['n', 's', 'e', 'w'].forEach(function (sd) { var a = anchor(rc, sd), dd = Math.hypot(a.x - p.x, a.y - p.y); if (dd < bd) { bd = dd; best = sd; } });
    return best;
  }
  function byFid(d, id) { return id ? d.querySelector('.pb-frame[data-fid="' + id + '"]') : null; }
  function pt(s) { var a = String(s || '0,0').split(','); return { x: +a[0] || 0, y: +a[1] || 0 }; }

  /** Los dos extremos de un conector, en mm de la hoja. */
  function ends(c) {
    var d = c.ownerDocument, l = parseFloat(c.style.left) || 0, t = parseFloat(c.style.top) || 0;
    var out = [];
    [1, 2].forEach(function (i) {
      var at = c.getAttribute('data-a' + i), p = pt(c.getAttribute('data-p' + i)), sh = null;
      if (at) {
        var m = at.split(':'), fr = byFid(d, m[0]);
        if (fr && sheetOf(fr) === sheetOf(c)) { sh = { fr: fr, rc: rectMm(fr), side: m[1] || 'auto' }; }
      }
      out.push({ free: { x: l + p.x, y: t + p.y }, sh: sh });
    });
    // un lado «auto» mira hacia el otro extremo
    out.forEach(function (e, i) {
      if (!e.sh) { e.p = e.free; return; }
      var other = out[1 - i], op = other.sh ? { x: other.sh.rc.l + other.sh.rc.w / 2, y: other.sh.rc.t + other.sh.rc.h / 2 } : other.free;
      e.side = e.sh.side === 'auto' ? sideToward(e.sh.rc, op) : e.sh.side;
      e.p = anchor(e.sh.rc, e.side);
    });
    out.forEach(function (e) { if (!e.side) e.side = ''; });
    return out;
  }

  function dirOf(side) { return side === 'n' ? [0, -1] : side === 's' ? [0, 1] : side === 'e' ? [1, 0] : side === 'w' ? [-1, 0] : null; }

  /** El trazado entre dos puntos (en mm absolutos). */
  function route(kind, a, b) {
    var p1 = a.p, p2 = b.p;
    if (kind === 'elbow') {
      var d1 = dirOf(a.side) || (Math.abs(p2.x - p1.x) >= Math.abs(p2.y - p1.y) ? [1, 0] : [0, 1]);
      var d2 = dirOf(b.side) || d1;
      var pts = [p1];
      var G = 6;
      if (d1[0] !== 0 && d2[0] !== 0) {           // de lado a lado
        var mx = (p1.x + p2.x) / 2;
        if (d1[0] > 0 && p2.x < p1.x + G * 2 || d1[0] < 0 && p2.x > p1.x - G * 2) {
          // vuelta: sale, baja por el medio y entra
          var my = (p1.y + p2.y) / 2;
          pts.push({ x: p1.x + d1[0] * G, y: p1.y }, { x: p1.x + d1[0] * G, y: my }, { x: p2.x + d2[0] * G, y: my }, { x: p2.x + d2[0] * G, y: p2.y });
        } else pts.push({ x: mx, y: p1.y }, { x: mx, y: p2.y });
      } else if (d1[1] !== 0 && d2[1] !== 0) {    // de arriba a abajo
        var ym = (p1.y + p2.y) / 2;
        if (d1[1] > 0 && p2.y < p1.y + G * 2 || d1[1] < 0 && p2.y > p1.y - G * 2) {
          var xm2 = (p1.x + p2.x) / 2;
          pts.push({ x: p1.x, y: p1.y + d1[1] * G }, { x: xm2, y: p1.y + d1[1] * G }, { x: xm2, y: p2.y + d2[1] * G }, { x: p2.x, y: p2.y + d2[1] * G });
        } else pts.push({ x: p1.x, y: ym }, { x: p2.x, y: ym });
      } else if (d1[0] !== 0) pts.push({ x: p2.x, y: p1.y });   // sale de lado, entra por arriba o abajo
      else pts.push({ x: p1.x, y: p2.y });
      pts.push(p2);
      return pts;
    }
    if (kind === 'curve') {
      var L = Math.max(10, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.4);
      var c1 = dirOf(a.side) || [p2.x >= p1.x ? 1 : -1, 0], c2 = dirOf(b.side) || [p1.x >= p2.x ? 1 : -1, 0];
      return { c: true, p1: p1, q1: { x: p1.x + c1[0] * L, y: p1.y + c1[1] * L }, q2: { x: p2.x + c2[0] * L, y: p2.y + c2[1] * L }, p2: p2 };
    }
    return [p1, p2];
  }

  function markerSvg(id, kind, color, start) {
    if (!kind || kind === 'none') return '';
    var shape = kind === 'arrow' ? '<path d="M0 0L10 5L0 10Z" fill="' + color + '"/>'
      : kind === 'open' ? '<path d="M0 0L10 5L0 10" fill="none" stroke="' + color + '" stroke-width="1.6"/>'
      : kind === 'circle' ? '<circle cx="5" cy="5" r="4" fill="' + color + '"/>'
      : kind === 'diamond' ? '<path d="M0 5L5 0L10 5L5 10Z" fill="' + color + '"/>'
      : '<path d="M8 0V10" stroke="' + color + '" stroke-width="2"/>';
    var ref = kind === 'arrow' || kind === 'open' ? 9 : 5;
    return '<marker id="' + id + '" viewBox="0 0 10 10" refX="' + ref + '" refY="5" markerWidth="5" markerHeight="5" orient="' + (start ? 'auto-start-reverse' : 'auto') + '" markerUnits="strokeWidth">' + shape + '</marker>';
  }

  /** Recoloca un conector: su caja, su trazado y sus puntas. */
  function layout(c) {
    if (!c.isConnected || c.closest('.pb-group')) return;
    var e = ends(c), rt = route(c.getAttribute('data-route') || 'straight', e[0], e[1]);
    var all = rt.c ? [rt.p1, rt.q1, rt.q2, rt.p2] : rt;
    var PAD = 3;
    var x0 = Math.min.apply(null, all.map(function (p) { return p.x; })) - PAD, y0 = Math.min.apply(null, all.map(function (p) { return p.y; })) - PAD;
    var x1 = Math.max.apply(null, all.map(function (p) { return p.x; })) + PAD, y1 = Math.max.apply(null, all.map(function (p) { return p.y; })) + PAD;
    var W = r2(x1 - x0), H = r2(y1 - y0);
    var loc = function (p) { return r2((p.x - x0) * MM) + ' ' + r2((p.y - y0) * MM); };
    var dd = rt.c ? 'M' + loc(rt.p1) + 'C' + loc(rt.q1) + ' ' + loc(rt.q2) + ' ' + loc(rt.p2) : 'M' + rt.map(loc).join('L');
    var cs = c.style, color = cs.getPropertyValue('--cn-color').trim() || '#1f2937';
    var id = c.getAttribute('data-cid') || (c.setAttribute('data-cid', WB.uid()), c.getAttribute('data-cid'));
    var hs = c.getAttribute('data-head-start') || 'none', he = c.getAttribute('data-head-end') || 'none';
    var svg = '<defs>' + markerSvg('ms-' + id, hs, color, true) + markerSvg('me-' + id, he, color, false) + '</defs>' +
      '<path class="cn-hit" d="' + dd + '"/>' +
      '<path class="cn-line" d="' + dd + '"' + (hs !== 'none' ? ' marker-start="url(#ms-' + id + ')"' : '') + (he !== 'none' ? ' marker-end="url(#me-' + id + ')"' : '') + '/>';
    var key = [x0, y0, W, H, dd, color, hs, he].join('|');
    if (c._key === key) return;
    c._key = key;
    cs.left = r2(x0) + 'mm'; cs.top = r2(y0) + 'mm'; cs.width = W + 'mm'; cs.height = H + 'mm';
    // los extremos libres van relativos a la caja: al mover el conector, se mueven con el
    c.setAttribute('data-p1', r2(e[0].p.x - x0) + ',' + r2(e[0].p.y - y0));
    c.setAttribute('data-p2', r2(e[1].p.x - x0) + ',' + r2(e[1].p.y - y0));
    var sv = c.querySelector(':scope > svg.cn-svg');
    if (!sv) { sv = c.ownerDocument.createElementNS('http://www.w3.org/2000/svg', 'svg'); sv.setAttribute('class', 'cn-svg'); c.appendChild(sv); }
    sv.setAttribute('viewBox', '0 0 ' + r2(W * MM) + ' ' + r2(H * MM));
    sv.innerHTML = svg;
  }
  function layoutAll() {
    if (!isPub()) return;
    E.idoc.querySelectorAll('.pb-conn').forEach(layout);
  }
  WB.shapes = { layout: layout, layoutAll: layoutAll, SHAPES: SHAPES };

  /* ============================================ tiradores del conector == */

  var hs = [1, 2].map(function (i) {
    var el = h('i', { class: 'cn-handle', 'data-end': String(i), hidden: true, title: 'Arrastra el extremo · suéltalo sobre una forma para pegarlo a ella' });
    overlay.appendChild(el);
    return el;
  });
  var hint = h('div', { class: 'cn-target', hidden: true });
  overlay.appendChild(hint);

  function curConn() {
    var s = E.sel;
    return isPub() && s && s.matches && s.matches('.pb-conn') && E.idoc.body.contains(s) ? s : null;
  }
  function toStage(sheet, p) {
    var z = zoomOf(sheet.ownerDocument), k = MM * z, s = sheet.getBoundingClientRect(), f = pageFrame.getBoundingClientRect(), st = stage.getBoundingClientRect();
    return { x: s.left + p.x * k + f.left - st.left, y: s.top + p.y * k + f.top - st.top };
  }
  function placeHandles() {
    var c = curConn();
    hs.forEach(function (el) { el.hidden = !c; });
    if (!c) return;
    var e = ends(c), sh = sheetOf(c);
    e.forEach(function (x, i) {
      var q = toStage(sh, x.p);
      hs[i].style.left = Math.round(q.x) + 'px';
      hs[i].style.top = Math.round(q.y) + 'px';
      hs[i].classList.toggle('is-stuck', !!x.sh);
    });
  }

  var baseRefresh = E.refresh;
  E.refresh = function () {
    var r = baseRefresh.apply(this, arguments);
    layoutAll();
    placeHandles();
    return r;
  };

  /** La forma que hay en un punto de la ventana (para pegar el extremo). */
  function shapeAt(c, x, y) {
    var d = E.idoc, f = pageFrame.getBoundingClientRect();
    var els = d.elementsFromPoint(x - f.left, y - f.top);
    for (var i = 0; i < els.length; i++) {
      var fr = els[i].closest && els[i].closest('.pb-frame');
      if (fr && fr !== c && !fr.matches('.pb-conn')) return F.outer ? F.outer(fr) : fr;
    }
    return null;
  }

  hs.forEach(function (el, i) {
    el.addEventListener('pointerdown', function (ev) {
      var c = curConn();
      if (!c || ev.button !== 0) return;
      ev.preventDefault(); ev.stopPropagation();
      try { el.setPointerCapture(ev.pointerId); } catch (x) {}
      var sh = sheetOf(c), z = zoomOf(c.ownerDocument), k = MM * z, moved = false, target = null;
      function mmAt(e) {
        var s = sh.getBoundingClientRect(), f = pageFrame.getBoundingClientRect();
        return { x: (e.clientX - f.left - s.left) / k, y: (e.clientY - f.top - s.top) / k };
      }
      function mv(e) {
        moved = true;
        var p = mmAt(e);
        target = shapeAt(c, e.clientX, e.clientY);
        var l = parseFloat(c.style.left) || 0, t = parseFloat(c.style.top) || 0;
        if (target) {
          if (!target.getAttribute('data-fid')) target.setAttribute('data-fid', WB.uid());
          var rc = rectMm(target);
          c.setAttribute('data-a' + (i + 1), target.getAttribute('data-fid') + ':' + nearestSide(rc, p));
          var tr = target.getBoundingClientRect(), f = pageFrame.getBoundingClientRect(), st = stage.getBoundingClientRect();
          hint.hidden = false;
          hint.style.left = Math.round(tr.left + f.left - st.left) + 'px';
          hint.style.top = Math.round(tr.top + f.top - st.top) + 'px';
          hint.style.width = Math.round(tr.width) + 'px';
          hint.style.height = Math.round(tr.height) + 'px';
        } else {
          c.removeAttribute('data-a' + (i + 1));
          c.setAttribute('data-p' + (i + 1), r2(p.x - l) + ',' + r2(p.y - t));
          hint.hidden = true;
        }
        c._key = '';
        E.refresh();
      }
      function up() {
        el.removeEventListener('pointermove', mv);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        hint.hidden = true;
        if (moved) E.commit(target ? 'conector pegado a la forma' : 'extremo del conector movido');
        E.select(c, { force: true });
      }
      el.addEventListener('pointermove', mv);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    });
  });

  /* ======================================= conectar dos formas de una == */

  var linking = null;
  function stopLink(msg) {
    if (!linking) return;
    var d = linking.d;
    d.removeEventListener('pointerdown', linking.fn, true);
    document.removeEventListener('keydown', linking.key, true);
    d.documentElement.classList.remove('wb-linking');
    linking = null;
    if (msg) WB.ui.status(msg);
  }
  WB.actions['shape-connect'] = function (kind) {
    if (!isPub()) { WB.ui.status('los conectores son para publicaciones: crea una publicación en blanco'); return; }
    stopLink();
    var d = E.idoc, first = null;
    var fn = function (ev) {
      var t = ev.target.nodeType === 1 ? ev.target : ev.target.parentElement;
      var fr = t && t.closest ? t.closest('.pb-frame') : null;
      if (fr && F.outer) fr = F.outer(fr);
      ev.preventDefault(); ev.stopPropagation();
      if (!fr || fr.matches('.pb-conn')) { stopLink('conexión cancelada: hay que pulsar sobre una forma o un cuadro'); return; }
      if (!first) { first = fr; WB.ui.status('ahora, clic en la forma a la que va la flecha (Esc cancela)'); return; }
      if (fr === first) return;
      [first, fr].forEach(function (x) { if (!x.getAttribute('data-fid')) x.setAttribute('data-fid', WB.uid()); });
      var c = E.make(connHtml(kind || 'elbow', 'arrow'));
      c.setAttribute('data-a1', first.getAttribute('data-fid') + ':auto');
      c.setAttribute('data-a2', fr.getAttribute('data-fid') + ':auto');
      // detras de las formas, para que la flecha no las tape
      var sh = sheetOf(first);
      sh.insertBefore(c, sh.firstChild);
      stopLink();
      layout(c);
      E.commit('formas conectadas');
      E.select(c, { force: true });
    };
    var key = function (ev) { if (ev.key === 'Escape') { ev.preventDefault(); stopLink('conexión cancelada'); } };
    linking = { d: d, fn: fn, key: key };
    d.addEventListener('pointerdown', fn, true);
    document.addEventListener('keydown', key, true);
    d.documentElement.classList.add('wb-linking');
    WB.ui.status('conectar: clic en la primera forma (Esc cancela)');
  };

  /* =============================================== texto en la forma ==== */

  function bindDoc() {
    var d = E.idoc;
    if (!d || d.__wbShapes) return;
    d.__wbShapes = true;
    // doble clic en una forma: a escribir en ella
    d.addEventListener('dblclick', function (ev) {
      var t = ev.target.nodeType === 1 ? ev.target : ev.target.parentElement;
      var fr = t && t.closest ? t.closest('.pb-svgshape') : null;
      if (!fr || t.closest('[contenteditable="true"]')) return;
      var p = fr.querySelector('.sh-text [contenteditable="true"]');
      if (!p) {
        var box = fr.querySelector('.sh-text') || fr.appendChild(d.createElement('div'));
        box.className = 'sh-text';
        p = box.appendChild(d.createElement('p'));
        E.afterDom();
      }
      ev.preventDefault();
      p.focus();
      var r = d.createRange(); r.selectNodeContents(p); r.collapse(false);
      var s = d.getSelection(); s.removeAllRanges(); s.addRange(r);
      E.select(p);
    });
  }
  var baseMount = E.mount;
  E.mount = function () {
    return baseMount.apply(this, arguments).then(function (r) { bindDoc(); setTimeout(layoutAll, 50); return r; });
  };

  // al borrar una forma, sus conectores quedan con el extremo suelto donde estaba
  var baseRemove = E.remove;
  E.remove = function (el) {
    var t = el || E.sel;
    if (t && t.matches && t.matches('.pb-frame[data-fid]') && E.idoc) {
      var id = t.getAttribute('data-fid');
      E.idoc.querySelectorAll('.pb-conn').forEach(function (c) {
        var e = ends(c);
        [1, 2].forEach(function (i) {
          var a = c.getAttribute('data-a' + i);
          if (a && a.split(':')[0] === id) {
            c.removeAttribute('data-a' + i);
            var l = parseFloat(c.style.left) || 0, tp = parseFloat(c.style.top) || 0;
            c.setAttribute('data-p' + i, r2(e[i - 1].p.x - l) + ',' + r2(e[i - 1].p.y - tp));
          }
        });
      });
    }
    return baseRemove.apply(this, arguments);
  };
  // la copia de una forma no se lleva su identidad (los conectores siguen al original)
  var baseDup = E.duplicate;
  E.duplicate = function () {
    var r = baseDup.apply(this, arguments);
    var c = E.sel;
    if (c && c.removeAttribute && c.matches && c.matches('.pb-frame')) {
      c.removeAttribute('data-fid');
      if (c.matches('.pb-conn')) { c.setAttribute('data-cid', WB.uid()); c._key = ''; layout(c); }
    }
    return r;
  };

  /* ===================================================== propiedades ==== */

  function v(el, name, def) { var x = el.style.getPropertyValue(name).trim(); return x || def; }

  var DASH = [['none', 'Continuo'], ['6 4', 'Discontinuo'], ['2 3', 'Punteado'], ['10 4 2 4', 'Raya y punto']];

  function shapeGroup(fr) {
    var chg = function () { E.changed(); E.refresh(); };
    var id = fr.getAttribute('data-shape');
    var k = [];
    var opts = SHAPES.map(function (s) { return [s.id, s.g + ' · ' + s.name]; });
    k.push(U.fSelect('Forma', opts, id, function (nv) {
      var s = BY[nv];
      if (!s) return;
      var old = fr.querySelector(':scope > svg.sh-svg');
      var tmp = fr.ownerDocument.createElement('div');
      tmp.innerHTML = svgOf(s);
      if (old) old.replaceWith(tmp.firstChild); else fr.insertBefore(tmp.firstChild, fr.firstChild);
      fr.setAttribute('data-shape', nv);
      E.commit('forma: ' + s.name.toLowerCase());
      E.select(fr, { force: true });
    }));
    var swatches = function (label, prop, def, none) {
      return U.fColor(label, { value: v(fr, prop, def) === 'none' ? '' : v(fr, prop, def), fallback: def, none: none !== false, noneLabel: 'sin ' + label.toLowerCase(), on: function (val) { fr.style.setProperty(prop, val || 'none'); chg(); } });
    };
    k.push(swatches('Relleno', '--sh-fill', '#3b82f6'));
    k.push(h('div', { class: 'sh-pal' }, PALETTE.map(function (c) {
      var b = h('button', { type: 'button', class: 'sh-dot', title: 'Relleno ' + c });
      b.style.background = c;
      b.addEventListener('click', function () { fr.style.setProperty('--sh-fill', c); E.commit('relleno'); E.select(fr, { force: true }); });
      return b;
    })));
    k.push(swatches('Borde', '--sh-stroke', '#1d4ed8'));
    k.push(U.fRange('Grosor del borde', { min: 0, max: 12, step: 0.5, value: parseFloat(v(fr, '--sh-sw', '1')) || 0, unit: ' px', on: function (val) { fr.style.setProperty('--sh-sw', val + 'px'); chg(); } }));
    k.push(U.fSelect('Trazo', DASH, v(fr, '--sh-dash', 'none'), function (val) { fr.style.setProperty('--sh-dash', val); chg(); E.commit('trazo'); }));
    k.push(U.fRange('Transparencia', { min: 0, max: 90, step: 5, value: Math.round((1 - (parseFloat(fr.style.opacity) || 1)) * 100), unit: ' %', on: function (val) { fr.style.opacity = val ? String(1 - val / 100) : ''; chg(); } }));
    k.push(U.fCheck('Sombra', !!fr.style.getPropertyValue('--sh-shadow'), function (on) {
      if (on) fr.style.setProperty('--sh-shadow', 'drop-shadow(1.5mm 1.5mm 1.5mm #0000004d)'); else fr.style.removeProperty('--sh-shadow');
      E.commit('sombra');
    }));
    k.push(U.fSelect('Texto dentro', [['center', 'En el medio'], ['flex-start', 'Arriba'], ['flex-end', 'Abajo']], v(fr, '--sh-valign', 'center'), function (val) { fr.style.setProperty('--sh-valign', val); chg(); E.commit('texto de la forma'); }));
    k.push(U.fBtns([
      ['Escribir en la forma', function () {
        var p = fr.querySelector('.sh-text [contenteditable="true"]');
        if (p) { p.focus(); E.select(p); }
      }, 'btn-primary', 'También con doble clic sobre la forma'],
      ['Conectar con otra…', function () { E.select(null); WB.run('shape-connect:elbow'); setTimeout(function () { var ev = new PointerEvent('pointerdown', { bubbles: true, cancelable: true }); fr.dispatchEvent(ev); }, 0); }, '', 'Clic después en la forma a la que va la flecha']
    ]));
    k.push(U.note('Doble clic en la forma para escribir dentro. Para unir formas con flechas: «Conectar con otra…» o Elementos → Líneas y conectores, y arrastra sus extremos sobre las formas.'));
    return U.group('Forma', k, true);
  }

  function connGroup(c) {
    var chg = function () { c._key = ''; layout(c); E.changed(); E.refresh(); };
    var k = [
      U.fSelect('Tipo de línea', ROUTES, c.getAttribute('data-route') || 'straight', function (val) { c.setAttribute('data-route', val); chg(); E.commit('conector ' + val); }),
      U.fSelect('Punta al principio', HEADS, c.getAttribute('data-head-start') || 'none', function (val) { c.setAttribute('data-head-start', val); chg(); E.commit('punta'); }),
      U.fSelect('Punta al final', HEADS, c.getAttribute('data-head-end') || 'none', function (val) { c.setAttribute('data-head-end', val); chg(); E.commit('punta'); }),
      U.fColor('Color', { value: v(c, '--cn-color', '#1f2937'), fallback: '#1f2937', none: false, on: function (val) { c.style.setProperty('--cn-color', val); chg(); } }),
      U.fRange('Grosor', { min: 0.5, max: 12, step: 0.5, value: parseFloat(v(c, '--cn-w', '1.5')) || 1.5, unit: ' px', on: function (val) { c.style.setProperty('--cn-w', val + 'px'); chg(); } }),
      U.fSelect('Trazo', DASH, v(c, '--cn-dash', 'none'), function (val) { c.style.setProperty('--cn-dash', val); chg(); E.commit('trazo'); }),
      U.fBtns([
        ['⇄ Invertir', function () {
          ['a', 'p'].forEach(function (x) { var a = c.getAttribute('data-' + x + '1'), b = c.getAttribute('data-' + x + '2'); if (b !== null) c.setAttribute('data-' + x + '1', b); else c.removeAttribute('data-' + x + '1'); if (a !== null) c.setAttribute('data-' + x + '2', a); else c.removeAttribute('data-' + x + '2'); });
          chg(); E.commit('conector invertido');
        }, '', 'Cambia el principio por el final'],
        ['Soltar de las formas', function () {
          var e = ends(c), l = parseFloat(c.style.left) || 0, t = parseFloat(c.style.top) || 0;
          [1, 2].forEach(function (i) { c.removeAttribute('data-a' + i); c.setAttribute('data-p' + i, r2(e[i - 1].p.x - l) + ',' + r2(e[i - 1].p.y - t)); });
          chg(); E.commit('conector suelto');
        }]
      ]),
      U.note('Arrastra los tiradores redondos de los extremos. Suelto sobre una forma, el extremo se pega a su lado más cercano (tirador verde) y sigue a la forma cuando la mueves.')
    ];
    return U.group('Conector', k, true);
  }

  var baseExtra = P.extra;
  P.extra = function (el, t) {
    var more = (baseExtra && baseExtra(el, t)) || [];
    if (!el || !el.matches || !isPub()) return more;
    if (el.matches('.pb-conn')) return [connGroup(el)].concat(more);
    if (el.matches('.pb-svgshape')) return [shapeGroup(el)].concat(more);
    return more;
  };

  WB.actions['shape-pick'] = function () {
    if (!isPub()) { WB.ui.status('las formas y los esquemas son para publicaciones: Archivo → Nuevo → Publicación en blanco'); return; }
    WB.ui.setDockTab('blocks');
    var hd = Array.prototype.filter.call(document.querySelectorAll('#paneBlocks .blk-cat'), function (x) { return x.closest('.blk-sec').getAttribute('data-cat') === 'Formas básicas'; })[0];
    if (hd) { var sec = hd.closest('.blk-sec'); if (sec.classList.contains('is-closed')) hd.click(); hd.scrollIntoView({ block: 'start' }); }
  };
  /* ------------------------ relleno y borde en la barra de encima ---- */
  // Al seleccionar una forma (o un conector), la barra que sale encima trae
  // dos botones con su color: Relleno y Borde. Cada uno abre una paleta.

  var ovBar = document.getElementById('ovBar');
  var BAR_COLORS = ['#2563eb', '#0ea5e9', '#14b8a6', '#16a34a', '#84cc16', '#f59e0b', '#f97316', '#dc2626', '#ec4899', '#9333ea',
    '#dbeafe', '#dcfce7', '#fef3c7', '#fee2e2', '#f3e8ff', '#ffffff', '#d1d5db', '#6b7280', '#374151', '#111827'];
  var WIDTHS = [0.5, 1, 1.5, 2, 3, 5];

  function kindOf(el) {
    if (!el || !el.matches || !el.matches('.pb-frame')) return '';
    if (el.matches('.pb-conn')) return 'conn';
    if (el.matches('.pb-svgshape')) return 'svg';
    if (el.matches('.pb-shape[data-shape="line"]')) return 'line';
    if (el.matches('.pb-shape')) return 'box';
    return '';
  }
  function inl(fr, prop) { return fr.style.getPropertyValue(prop).trim(); }
  function hexOf(c, def) { return (c && c !== 'none' && WB.doc.toHex) ? WB.doc.toHex(c, def) : def; }

  function getFill(fr) {
    var k = kindOf(fr);
    if (k === 'svg') { var f = inl(fr, '--sh-fill'); return f === 'none' ? '' : f || '#3b82f6'; }
    if (k === 'box') { var b = fr.style.backgroundColor; return b === 'transparent' ? '' : b || getComputedStyle(fr).backgroundColor; }
    return '';
  }
  function getStroke(fr) {
    var k = kindOf(fr);
    if (k === 'svg') { var s = inl(fr, '--sh-stroke'), w = parseFloat(inl(fr, '--sh-sw')) || 0; return s === 'none' || !w ? '' : s || '#1d4ed8'; }
    if (k === 'conn') return inl(fr, '--cn-color') || '#1f2937';
    if (k === 'line') return fr.style.borderTopColor || getComputedStyle(fr).borderTopColor;
    if (k === 'box') return fr.style.borderStyle && fr.style.borderStyle !== 'none' ? fr.style.borderColor : '';
    return '';
  }
  function getWidth(fr) {
    var k = kindOf(fr);
    if (k === 'svg') return parseFloat(inl(fr, '--sh-sw')) || 0;
    if (k === 'conn') return parseFloat(inl(fr, '--cn-w')) || 1.5;
    if (k === 'line') return parseFloat(fr.style.borderTopWidth) || 2;
    if (k === 'box') return parseFloat(fr.style.borderWidth) || 0;
    return 0;
  }
  function setFill(fr, c) {
    var k = kindOf(fr);
    if (k === 'svg') fr.style.setProperty('--sh-fill', c || 'none');
    else if (k === 'box') fr.style.background = c || 'transparent';
  }
  function setStroke(fr, c) {
    var k = kindOf(fr);
    if (k === 'svg') {
      fr.style.setProperty('--sh-stroke', c || 'none');
      if (c && !(parseFloat(inl(fr, '--sh-sw')) > 0)) fr.style.setProperty('--sh-sw', '1.5px');
    } else if (k === 'conn') { fr.style.setProperty('--cn-color', c || '#1f2937'); layout(fr); }
    else if (k === 'line') fr.style.borderTopColor = c || '';
    else if (k === 'box') {
      if (c) { fr.style.borderStyle = 'solid'; fr.style.borderColor = c; if (!parseFloat(fr.style.borderWidth)) fr.style.borderWidth = '1.5px'; fr.style.boxSizing = 'border-box'; }
      else { fr.style.border = ''; }
    }
  }
  function setWidth(fr, w) {
    var k = kindOf(fr);
    if (k === 'svg') { fr.style.setProperty('--sh-sw', w + 'px'); if (inl(fr, '--sh-stroke') === 'none') fr.style.setProperty('--sh-stroke', '#1f2937'); }
    else if (k === 'conn') { fr.style.setProperty('--cn-w', w + 'px'); layout(fr); }
    else if (k === 'line') fr.style.borderTopWidth = w + 'px';
    else if (k === 'box') { fr.style.borderWidth = w + 'px'; if (!fr.style.borderStyle || fr.style.borderStyle === 'none') { fr.style.borderStyle = 'solid'; fr.style.borderColor = fr.style.borderColor || '#1f2937'; } fr.style.boxSizing = 'border-box'; }
  }

  function swatchBtn(cls, title, which) {
    var sw = h('span', { class: 'ov-swatch ' + cls });
    var b = h('button', { type: 'button', class: 'ov-btn ov-colorbtn', title: title }, [sw]);
    b.hidden = true;
    b.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    b.addEventListener('click', function (ev) { ev.preventDefault(); ev.stopPropagation(); togglePop(which, b); });
    return { btn: b, sw: sw };
  }
  var fillB = swatchBtn('is-fill', 'Color de relleno', 'fill');
  var strokeB = swatchBtn('is-stroke', 'Color y grosor del borde', 'stroke');
  if (ovBar) {
    var after = ovBar.querySelector('.ov-label');
    ovBar.insertBefore(strokeB.btn, after ? after.nextSibling : null);
    ovBar.insertBefore(fillB.btn, strokeB.btn);
  }

  var pop = null, popFor = null, popWhich = '';
  function closePop() { if (pop) pop.remove(); pop = null; popFor = null; popWhich = ''; }

  function paintBtns(fr) {
    var f = getFill(fr), st = getStroke(fr);
    fillB.sw.style.background = f || '';
    fillB.sw.classList.toggle('is-none', !f);
    strokeB.sw.style.borderColor = st || '';
    strokeB.sw.classList.toggle('is-none', !st);
  }

  function togglePop(which, btn) {
    var fr = E.sel;
    if (pop && popWhich === which && popFor === fr) { closePop(); return; }
    closePop();
    if (!kindOf(fr)) return;
    popFor = fr; popWhich = which;
    var k = kindOf(fr), isFill = which === 'fill';
    var cur = isFill ? getFill(fr) : getStroke(fr);
    var apply = function (c, msg) {
      if (isFill) setFill(fr, c); else setStroke(fr, c);
      paintBtns(fr);
      if (msg) { E.commit(msg); E.select(fr, { force: true }); }
    };
    var grid = h('div', { class: 'ov-pal' }, BAR_COLORS.map(function (c) {
      var d = h('button', { type: 'button', class: 'ov-dot' + (hexOf(cur, '') === c ? ' is-on' : ''), title: c });
      d.style.background = c;
      d.addEventListener('click', function () { apply(c, isFill ? 'relleno' : 'borde'); refreshPop(); });
      return d;
    }));
    var other = h('input', { type: 'color', class: 'ov-other', title: 'Otro color' });
    other.value = hexOf(cur, isFill ? '#3b82f6' : '#1f2937');
    other.addEventListener('input', function () { apply(other.value); });
    other.addEventListener('change', function () { apply(other.value, isFill ? 'relleno' : 'borde'); refreshPop(); });
    var row = [h('label', { class: 'ov-pop-other' }, [other, h('span', { text: 'Otro color…' })])];
    if (k !== 'conn' && k !== 'line') {
      row.push(h('button', { type: 'button', class: 'btn btn-ghost mini-btn', text: isFill ? 'Sin relleno' : 'Sin borde', onclick: function () { apply('', isFill ? 'sin relleno' : 'sin borde'); refreshPop(); } }));
    }
    var kids = [h('div', { class: 'ov-pop-head', text: isFill ? 'Relleno' : (k === 'conn' || k === 'line' ? 'Color de la línea' : 'Borde') }), grid, h('div', { class: 'ov-pop-row' }, row)];
    if (!isFill) {
      var w = getWidth(fr);
      kids.push(h('div', { class: 'ov-pop-head', text: 'Grosor' }));
      kids.push(h('div', { class: 'ov-widths' }, WIDTHS.map(function (n) {
        var b = h('button', { type: 'button', class: 'ov-w' + (Math.abs(n - w) < 0.01 ? ' is-on' : ''), title: String(n).replace('.', ',') + ' px' }, [h('i', {})]);
        b.firstChild.style.height = Math.max(1, Math.round(n)) + 'px';
        b.addEventListener('click', function () { setWidth(fr, n); paintBtns(fr); E.commit('grosor del borde'); E.select(fr, { force: true }); refreshPop(); });
        return b;
      })));
    }
    pop = h('div', { class: 'ov-pop' }, kids);
    pop.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    overlay.appendChild(pop);
    placePop(btn);
  }
  function refreshPop() {
    if (!pop) return;
    var which = popWhich, btn = which === 'fill' ? fillB.btn : strokeB.btn;
    closePop();
    if (!btn.hidden) togglePop(which, btn);
  }
  function placePop(btn) {
    if (!pop) return;
    var o = overlay.getBoundingClientRect(), b = btn.getBoundingClientRect();
    var x = b.left - o.left, y = b.bottom - o.top + 4;
    var pw = pop.offsetWidth, ph = pop.offsetHeight;
    if (x + pw > o.width - 6) x = Math.max(6, o.width - pw - 6);
    if (y + ph > o.height - 6) y = Math.max(6, b.top - o.top - ph - 4);
    pop.style.left = Math.round(x) + 'px';
    pop.style.top = Math.round(y) + 'px';
  }

  // los botones se ponen antes de que editor.js mida y coloque la barra
  var refreshBase2 = E.refresh;
  E.refresh = function () {
    var fr = E.sel, k = kindOf(fr);
    fillB.btn.hidden = !k || k === 'conn' || k === 'line';
    strokeB.btn.hidden = !k;
    strokeB.btn.title = k === 'conn' || k === 'line' ? 'Color y grosor de la línea' : 'Color y grosor del borde';
    if (k) paintBtns(fr);
    if (pop && popFor !== fr) closePop();
    var r = refreshBase2.apply(this, arguments);
    if (pop) { if (ovBar.hidden) closePop(); else placePop(popWhich === 'fill' ? fillB.btn : strokeB.btn); }
    return r;
  };
  document.addEventListener('pointerdown', function (ev) { if (pop && !pop.contains(ev.target)) closePop(); });
  document.addEventListener('keydown', function (ev) { if (pop && ev.key === 'Escape') { ev.stopPropagation(); closePop(); } }, true);
  stage.addEventListener('scroll', closePop, true);
  pageFrame.addEventListener('load', closePop);
})();
