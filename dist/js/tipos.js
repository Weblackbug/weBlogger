/* ==========================================================================
   weBlogger - tipos de documento y de publicacion.

   Plantillas listas sobre las dos hojas en blanco de js/documentos.js:
   cada tipo fija su papel, orientacion, margenes y numeracion, y trae sus
   paginas ya compuestas con textos de ejemplo para cambiar por los propios.

   DOCUMENTO (texto corrido)   carta, curriculum, informe, acta de reunion
   PUBLICACION (marcos libres) cartel, triptico, tarjeta de visita,
                               invitacion o postal, diploma
   ========================================================================== */
(function () {
  'use strict';

  var Ed = WB.edition, P = WB.panels, h = P.h;
  var IMG = WB.PLACEHOLDER;

  function esc(t) { return WB.esc(t); }
  function today() {
    try { return new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return new Date().toISOString().slice(0, 10); }
  }

  /* ---- piezas de una hoja de publicacion (medidas en mm) ---- */

  function box(l, t, w, extra) { return 'left:' + l + 'mm;top:' + t + 'mm;width:' + w + 'mm' + (extra ? ';' + extra : ''); }
  function text(l, t, w, inner, extra) {
    return '<div class="pb-frame pb-text" data-wb-slot style="' + box(l, t, w, extra) + '">' + inner + '</div>';
  }
  function image(l, t, w, hh) {
    return '<div class="pb-frame pb-img" style="' + box(l, t, w, 'height:' + hh + 'mm') + '"><img src="' + IMG + '" alt="" /></div>';
  }
  function rect(l, t, w, hh, extra) {
    return '<div class="pb-frame pb-shape" data-shape="rect" style="' + box(l, t, w, 'height:' + hh + 'mm' + (extra ? ';' + extra : '')) + '"></div>';
  }
  function line(l, t, w, extra) {
    return '<div class="pb-frame pb-shape" data-shape="line" style="' + box(l, t, w, extra) + '"></div>';
  }
  function hx(tag, txt, style) { return '<' + tag + (style ? ' style="' + style + '"' : '') + '>' + txt + '</' + tag + '>'; }

  var INK = '#1f4e79';

  /* ================================================================ tipos = */

  var TYPES = [
    /* ------------------------------------------------------- documentos -- */
    {
      id: 'carta', kind: 'documento', name: 'Carta', icon: 'ic-para', paper: 'a4', margin: 25,
      desc: 'Carta formal con remitente, fecha, destinatario, asunto y firma.',
      opts: { numbers: false, numPos: 'center', header: '' }, untitled: 'Carta',
      build: function (t, c) {
        return [c.doc(
          '<p style="text-align:right">Tu nombre y apellidos<br>Dirección<br>Código postal y localidad<br>Teléfono · correo electrónico</p>' +
          '<p style="text-align:right">Localidad, ' + esc(today()) + '</p>' +
          '<p>Nombre de quien la recibe<br>Cargo<br>Empresa u organismo<br>Dirección</p>' +
          '<p><strong>Asunto:</strong> ' + esc(t || 'motivo de la carta') + '</p>' +
          '<p>Estimado señor o señora:</p>' +
          '<p>Primer párrafo: quién eres y por qué escribes.</p>' +
          '<p>Segundo párrafo: los detalles, los hechos o la petición, con los datos que hagan falta.</p>' +
          '<p>Último párrafo: lo que esperas que ocurra y cómo pueden ponerse en contacto contigo.</p>' +
          '<p>Atentamente,</p>' +
          '<p><br><br>Firma<br>Tu nombre y apellidos</p>')];
      }
    },
    {
      id: 'cv', kind: 'documento', name: 'Currículum', icon: 'ic-user', paper: 'a4', margin: 18,
      desc: 'Currículum vítae de una o dos hojas: perfil, experiencia, formación e idiomas.',
      opts: { numbers: false, numPos: 'center', header: '' }, untitled: 'Currículum',
      build: function (t) {
        return [docInner(
          hx('h1', esc(t || 'Tu nombre y apellidos')) +
          '<p class="wb-lead">Profesión o puesto que buscas · Localidad · Teléfono · correo electrónico · web</p>' +
          '<h2>Perfil</h2><p>Tres o cuatro líneas sobre quién eres, qué sabes hacer y qué buscas.</p>' +
          '<h2>Experiencia</h2>' +
          '<h3>Puesto · Empresa (2022 – hoy)</h3><ul><li>Lo que hacías y lo que conseguiste, con cifras si las hay.</li><li>Otra responsabilidad o logro.</li></ul>' +
          '<h3>Puesto · Empresa (2018 – 2022)</h3><ul><li>Lo que hacías y lo que conseguiste.</li></ul>' +
          '<h2>Formación</h2><h3>Título · Centro (año)</h3><p>Especialidad o proyecto destacado.</p>' +
          '<h2>Idiomas</h2><ul><li>Español: nativo</li><li>Inglés: nivel B2</li></ul>' +
          '<h2>Habilidades</h2><ul><li>Programas y herramientas que dominas</li><li>Carné de conducir, disponibilidad…</li></ul>')];
      }
    },
    {
      id: 'informe', kind: 'documento', name: 'Informe', icon: 'ic-book', paper: 'a4', margin: 25,
      desc: 'Portada, apartados numerados, conclusiones y referencias. Numerado y con encabezado.',
      untitled: 'Informe',
      opts: function (t) { return { numbers: true, numPos: 'right', header: t || 'Informe' }; },
      build: function (t) {
        return [docInner(
          '<p><br><br><br><br></p>' +
          hx('h1', esc(t || 'Título del informe')) +
          '<p class="wb-lead">Subtítulo: de qué trata y para quién es</p>' +
          '<p><strong>Autor:</strong> tu nombre<br><strong>Fecha:</strong> ' + esc(today()) + '<br><strong>Versión:</strong> 1.0</p>' +
          '<div class="wd-break"></div>' +
          '<h2>Resumen</h2><p>Lo esencial en un párrafo: qué se ha estudiado, cómo y qué se concluye.</p>' +
          '<h2>1. Introducción</h2><p>El contexto y el objetivo del informe.</p>' +
          '<h2>2. Desarrollo</h2><h3>2.1. Primer punto</h3><p>Datos, análisis y explicaciones.</p><h3>2.2. Segundo punto</h3><p>Datos, análisis y explicaciones.</p>' +
          '<h2>3. Conclusiones</h2><ul><li>Primera conclusión.</li><li>Segunda conclusión.</li></ul>' +
          '<h2>Referencias</h2><ol><li>Autor, título, año.</li></ol>')];
      }
    },
    {
      id: 'acta', kind: 'documento', name: 'Acta de reunión', icon: 'ic-check', paper: 'a4', margin: 25,
      desc: 'Fecha, asistentes, orden del día, acuerdos y tareas de una reunión.',
      opts: { numbers: true, numPos: 'center', header: '' }, untitled: 'Acta de reunión',
      build: function (t) {
        return [docInner(
          hx('h1', esc(t || 'Acta de reunión')) +
          '<p><strong>Fecha:</strong> ' + esc(today()) + '<br><strong>Hora:</strong> de 10:00 a 11:30<br><strong>Lugar:</strong> sala o videollamada</p>' +
          '<h2>Asistentes</h2><ul><li>Nombre · cargo</li><li>Nombre · cargo</li></ul>' +
          '<h2>Orden del día</h2><ol><li>Lectura y aprobación del acta anterior.</li><li>Primer asunto.</li><li>Ruegos y preguntas.</li></ol>' +
          '<h2>Desarrollo</h2><p>Lo que se habló en cada punto.</p>' +
          '<h2>Acuerdos</h2><ol><li>Acuerdo, responsable y fecha.</li></ol>' +
          '<h2>Próxima reunión</h2><p>Fecha, hora y lugar.</p>' +
          '<p><br>El secretario o la secretaria,<br><br><br>Firma</p>')];
      }
    },

    /* ----------------------------------------------------- publicaciones -- */
    {
      id: 'cartel', kind: 'publisher', name: 'Cartel', icon: 'ic-image', paper: 'a3', margin: 12,
      desc: 'Cartel A3 para un acto: gran titular, imagen, lema y fecha y lugar.',
      untitled: 'Cartel',
      build: function (t, c) {
        var w = c.w, H = c.h;
        return [c.sheet(
          rect(0, 0, w, 70, 'background-color:' + INK) +
          text(10, 12, w - 20, hx('h2', esc(t || 'Título del acto'), 'font-size:54pt;color:#ffffff;line-height:1.05')) +
          image(0, 78, w, Math.round(H * 0.45)) +
          text(10, Math.round(H * 0.45) + 88, w - 20, hx('h3', 'Lema o subtítulo del cartel', 'font-size:24pt') + '<p style="font-size:14pt">Dos o tres líneas que cuenten de qué va, quién organiza y por qué hay que venir.</p>') +
          rect(0, H - 52, w, 52, 'background-color:#151515') +
          text(10, H - 44, w - 20, hx('h3', 'Sábado 15 de junio · 20:00 h', 'font-size:26pt;color:#ffffff') + '<p style="font-size:14pt;color:#ffffff">Lugar · dirección · entrada libre</p>'))];
      }
    },
    {
      id: 'triptico', kind: 'publisher', name: 'Folleto tríptico', icon: 'ic-cards', paper: 'a4', orient: 'h', margin: 8,
      desc: 'A4 apaisado plegado en tres: exterior con portada y contraportada, e interior.',
      untitled: 'Folleto', pageNames: ['Exterior', 'Interior'],
      build: function (t, c) {
        var cw = Math.floor((c.w - 32) / 3), x2 = cw + 16, x3 = 2 * (cw + 16), H = c.h;
        var col = function (x, title) {
          return text(x, 0, cw, hx('h3', title) + '<p>Un par de párrafos sobre este apartado. En un tríptico se lee poco: frases cortas y claras.</p><ul><li>Un punto destacado</li><li>Otro punto destacado</li></ul>') +
            image(x, 82, cw, 55);
        };
        return [
          c.sheet(
            text(0, 0, cw, hx('h3', 'Solapa interior') + '<p>Es lo primero que se lee al abrir el folleto: un resumen o una llamada a la acción.</p>') +
            image(0, 70, cw, 60) +
            text(x2, H - 70, cw, hx('h3', 'Contacto') + '<p>Dirección<br>Teléfono<br>correo@ejemplo.com<br>www.ejemplo.com</p>', 'text-align:center') +
            rect(x3, 0, cw, H, 'background-color:' + INK) +
            image(x3 + 8, 20, cw - 16, 70) +
            text(x3 + 8, 100, cw - 16, hx('h2', esc(t || 'Nombre del folleto'), 'color:#ffffff;font-size:26pt') + '<p style="color:#ffffff">Subtítulo o lema</p>')),
          c.sheet(col(0, 'Quiénes somos') + col(x2, 'Qué hacemos') + col(x3, 'Cómo participar'))
        ];
      }
    },
    {
      id: 'tarjeta', kind: 'publisher', name: 'Tarjeta de visita', icon: 'ic-user', paper: 'tarjeta', orient: 'h', margin: 4,
      desc: 'Tarjeta de 85 × 55 mm con nombre, cargo y datos de contacto.',
      untitled: 'Tarjeta de visita',
      build: function (t, c) {
        var w = c.w;
        return [c.sheet(
          text(0, 3, w, hx('h3', esc(t || 'Nombre y apellidos'), 'font-size:13pt;margin:0') + '<p style="font-size:8pt;margin:0">Cargo o profesión</p>') +
          line(0, 18, 26, 'border-top-width:2px;border-top-color:' + INK) +
          text(0, 25, w, '<p style="font-size:7.5pt;line-height:1.45;margin:0">Teléfono · 600 000 000<br>correo@ejemplo.com<br>www.ejemplo.com<br>Dirección, localidad</p>'))];
      }
    },
    {
      id: 'invitacion', kind: 'publisher', name: 'Invitación o postal', icon: 'ic-sparkle', paper: 'a6', orient: 'h', margin: 8,
      desc: 'Cuartilla apaisada con imagen y texto: invitaciones, felicitaciones y postales.',
      untitled: 'Invitación',
      build: function (t, c) {
        var w = c.w, H = c.h, iw = Math.round(w * 0.45);
        return [c.sheet(
          image(0, 0, iw, H) +
          text(iw + 6, 6, w - iw - 6, hx('h2', esc(t || '¡Estás invitado!'), 'font-size:20pt') +
            '<p style="font-size:9.5pt">Te esperamos para celebrarlo juntos.</p>' +
            '<p style="font-size:9.5pt"><strong>Día:</strong> sábado 15 de junio<br><strong>Hora:</strong> 18:00 h<br><strong>Lugar:</strong> dirección</p>' +
            '<p style="font-size:8pt">Confirma tu asistencia: 600 000 000</p>'))];
      }
    },
    {
      id: 'diploma', kind: 'publisher', name: 'Diploma', icon: 'ic-check', paper: 'a4', orient: 'h', margin: 12,
      desc: 'Diploma o certificado apaisado con orla, nombre, motivo y firmas.',
      untitled: 'Diploma',
      build: function (t, c) {
        var w = c.w, H = c.h, sw = 70;
        return [c.sheet(
          rect(0, 0, w, H, 'background-color:transparent;border:3px double ' + INK) +
          text(20, 22, w - 40, hx('h2', esc(t || 'Diploma'), 'font-size:44pt;text-align:center;color:' + INK), 'text-align:center') +
          text(20, 62, w - 40, '<p style="font-size:13pt;text-align:center">Se otorga el presente diploma a</p>' +
            hx('h3', 'Nombre y apellidos', 'font-size:28pt;text-align:center') +
            '<p style="font-size:12pt;text-align:center">por haber completado con aprovechamiento el curso de… con una duración de … horas.</p>' +
            '<p style="font-size:11pt;text-align:center">Localidad, ' + esc(today()) + '</p>', 'text-align:center') +
          line(35, H - 38, sw, 'border-top-width:1px;border-top-color:#151515') +
          text(35, H - 34, sw, '<p style="font-size:10pt;text-align:center">Firma · Dirección</p>') +
          line(w - 35 - sw, H - 38, sw, 'border-top-width:1px;border-top-color:#151515') +
          text(w - 35 - sw, H - 34, sw, '<p style="font-size:10pt;text-align:center">Firma · Profesorado</p>'))];
      }
    }
  ];

  // los tipos de documento no necesitan el contexto de la hoja
  function docInner(inner) { return { docInner: inner }; }

  /** Crea una edicion nueva de un tipo, con el titulo dado (puede ir vacio). */
  Ed.newOfType = function (id, title) {
    var ty = TYPES.filter(function (x) { return x.id === id; })[0];
    if (!ty) return Promise.resolve();
    var t = String(title || '').trim();
    return Ed.newBlank(ty.kind, {
      title: t, paper: ty.paper, orient: ty.orient || 'v', margin: ty.margin,
      opts: typeof ty.opts === 'function' ? ty.opts(t) : ty.opts,
      untitled: ty.untitled, typeName: ty.name.toLowerCase(), pageNames: ty.pageNames,
      build: function (name, c) {
        return ty.build(name, c).map(function (b) { return b && b.docInner !== undefined ? c.doc(b.docInner) : b; });
      }
    });
  };

  Ed.TYPES = TYPES;

  /* ============================================================ elegir ==== */

  function typeCard(ty, pick) {
    var paper = Ed.rawPaper(ty.paper), mm = ty.orient === 'h' ? [paper.mm[1], paper.mm[0]] : paper.mm;
    return h('button', { type: 'button', class: 'type-card type-' + ty.kind, 'data-type': ty.id, onclick: function () { pick(ty, false); }, ondblclick: function () { pick(ty, true); } }, [
      h('span', { class: 'type-icon' }, [WB.ui.svgUse(ty.icon)]),
      h('span', { class: 'type-text' }, [
        h('b', { text: ty.name }),
        h('span', { text: ty.desc }),
        h('small', { text: (ty.kind === 'publisher' ? 'Publicación' : 'Documento') + ' · ' + paper.name + ' · ' + mm[0] + '×' + mm[1] + ' mm' })
      ])
    ]);
  }

  /** Rejilla con todos los tipos. pick(tipo, yaMismo) */
  Ed.typeGrid = function (pick) {
    var docs = TYPES.filter(function (x) { return x.kind === 'documento'; });
    var pubs = TYPES.filter(function (x) { return x.kind === 'publisher'; });
    return h('div', { class: 'type-pick' }, [
      h('h4', { class: 'type-head', text: 'Documentos · texto corrido, como en un procesador de textos' }),
      h('div', { class: 'type-grid' }, docs.map(function (x) { return typeCard(x, pick); })),
      h('h4', { class: 'type-head', text: 'Publicaciones · marcos libres en la hoja, como en un programa de autoedición' }),
      h('div', { class: 'type-grid' }, pubs.map(function (x) { return typeCard(x, pick); }))
    ]);
  };

  /** Dialogo «Nuevo desde un tipo». Con id, ese tipo ya viene elegido. */
  WB.actions.tipo = function (id) {
    WB.ui.closeMenus();
    var chosen = TYPES.filter(function (x) { return x.id === id; })[0] || null;
    var inTitle = h('input', { type: 'text', class: 'input', spellcheck: false, autocomplete: 'off', placeholder: 'Puedes dejarlo vacío y ponerlo después' });
    var grid;
    function mark() {
      grid.querySelectorAll('.type-card').forEach(function (c) { c.classList.toggle('is-active', !!chosen && c.getAttribute('data-type') === chosen.id); });
    }
    grid = Ed.typeGrid(function (ty, now) {
      chosen = ty;
      mark();
      if (now) { var ok = grid.closest('.dialog').querySelector('.dialog-foot .btn-primary'); if (ok) ok.click(); }
    });
    mark();
    var body = h('div', { class: 'type-dlg' }, [
      h('label', { class: 'field' }, [h('span', { text: 'Título. De él sale el nombre del archivo .weblog' }), inTitle]),
      grid
    ]);
    return WB.dlg.show({
      kind: 'info', title: 'Nuevo documento o publicación de un tipo', wide: 920, body: body,
      buttons: [{ id: 'no', label: 'Cancelar', isCancel: true }, { id: 'ok', label: 'Crear', variant: 'primary', isDefault: true }]
    }).then(function (r) {
      if (r !== 'ok') return;
      if (!chosen) { WB.ui.status('elige primero un tipo'); return WB.actions.tipo(); }
      return Ed.newOfType(chosen.id, inTitle.value);
    });
  };

  /** Submenu de Archivo: un tipo por linea. */
  Ed.typeMenu = function () {
    var out = [{ group: 'Documentos' }];
    TYPES.forEach(function (x, i) {
      if (i && x.kind !== TYPES[i - 1].kind) out.push({ sep: true }, { group: 'Publicaciones' });
      out.push({ icon: x.icon, label: x.name, action: 'tipo:' + x.id });
    });
    out.push({ sep: true }, { icon: 'ic-cards', label: 'Ver todos los tipos…', action: 'tipo' });
    return out;
  };
})();
