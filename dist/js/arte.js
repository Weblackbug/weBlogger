/* ==========================================================================
   weBlogger - galeria de estilos del texto artistico.

   A los 8 estilos de siempre (bloques.js) se suman 500: 20 recetas de diseño
   (neon, bloque 3D, metalico, comic, sello...) por 25 paletas de color. Cada
   uno lleva su nombre y unas etiquetas para el buscador.

   La galeria se abre desde las propiedades del texto artistico y al
   insertarlo desde el menu: miniaturas con el texto propio, buscador sin
   tildes, filtro por categorias, y un clic para probar cada estilo.
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------------------------------------- fuentes para rotular -- */

  [
    ['Bungee', 'display', 'Bungee'], ['Monoton', 'display', 'Monoton'], ['Righteous', 'display', 'Righteous'],
    ['Audiowide', 'display', 'Audiowide'], ['Orbitron', 'display', 'Orbitron:wght@400;700;900'],
    ['Press Start 2P', 'display', 'Press+Start+2P'], ['Black Ops One', 'display', 'Black+Ops+One'],
    ['Bangers', 'display', 'Bangers'], ['Luckiest Guy', 'display', 'Luckiest+Guy'], ['Creepster', 'display', 'Creepster'],
    ['Shrikhand', 'display', 'Shrikhand'], ['Rye', 'display', 'Rye'], ['Cinzel', 'serif', 'Cinzel:wght@400;700;900'],
    ['Fredoka', 'sans', 'Fredoka:wght@400;600;700'], ['Special Elite', 'mono', 'Special+Elite'],
    ['Lobster', 'script', 'Lobster'], ['Great Vibes', 'script', 'Great+Vibes'], ['Satisfy', 'script', 'Satisfy'],
    ['Sacramento', 'script', 'Sacramento'], ['Permanent Marker', 'script', 'Permanent+Marker']
  ].forEach(function (f) {
    if (!WB.fontByName(f[0])) WB.FONTS.push({ name: f[0], cat: f[1], g: f[2] });
  });

  /* ----------------------------------------------------------- colores -- */

  function hex2(n) { return ('0' + Math.max(0, Math.min(255, Math.round(n))).toString(16)).slice(-2); }
  /** Mezcla un color con negro (f < 0) o con blanco (f > 0). */
  function shade(c, f) {
    var n = parseInt(c.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    var t = f < 0 ? 0 : 255, k = Math.abs(f);
    return '#' + hex2(r + (t - r) * k) + hex2(g + (t - g) * k) + hex2(b + (t - b) * k);
  }

  // nombre, palabras para buscar, color principal, segundo color
  var PAL = [
    ['Rojo pasión', 'rojo granate', '#e63946', '#9d0208'],
    ['Naranja', 'naranja mandarina', '#ff8c42', '#d9480f'],
    ['Dorado', 'oro amarillo lujo', '#f9d976', '#b8860b'],
    ['Amarillo sol', 'amarillo limon', '#ffd60a', '#ff9f1c'],
    ['Lima', 'verde lima pistacho', '#b5e48c', '#52b788'],
    ['Bosque', 'verde oscuro selva', '#40916c', '#1b4332'],
    ['Menta', 'menta aguamarina', '#72efdd', '#2ec4b6'],
    ['Turquesa', 'turquesa verde azul', '#06d6a0', '#118ab2'],
    ['Cielo', 'azul celeste', '#4cc9f0', '#4361ee'],
    ['Azul marino', 'azul marino oscuro', '#457b9d', '#1d3557'],
    ['Índigo', 'indigo morado azul', '#7209b7', '#3a0ca3'],
    ['Violeta', 'violeta lila morado', '#c77dff', '#7b2cbf'],
    ['Rosa chicle', 'rosa pastel', '#ff8fab', '#ff4d8d'],
    ['Fucsia', 'fucsia magenta rosa', '#f72585', '#b5179e'],
    ['Coral', 'coral salmon', '#ff7f6e', '#e5383b'],
    ['Melocotón', 'melocoton pastel crema', '#ffcdb2', '#e5989b'],
    ['Chocolate', 'marron cafe chocolate', '#b08968', '#582f0e'],
    ['Plata', 'plata gris metal', '#e9ecef', '#8d99ae'],
    ['Grafito', 'gris negro carbon', '#6c757d', '#212529'],
    ['Blanco y negro', 'blanco negro bn monocromo', '#ffffff', '#111111'],
    ['Atardecer', 'atardecer naranja rosa puesta de sol', '#ff9e00', '#ff006e'],
    ['Océano', 'oceano mar azul agua', '#00b4d8', '#03045e'],
    ['Aurora', 'aurora boreal verde morado', '#80ffdb', '#7400b8'],
    ['Fuego', 'fuego llamas rojo amarillo', '#ffba08', '#d00000'],
    ['Hielo', 'hielo frio invierno azul', '#e0fbfc', '#48cae4']
  ].map(function (p, i) { return { i: i, name: p[0], words: p[1], c1: p[2], c2: p[3] }; });

  function pick(list, i) { return list[i % list.length]; }

  /* ----------------------------------------------------------- recetas -- */
  // Cada receta da los valores del texto artistico para una paleta. i es el
  // numero de la paleta: sirve para variar fuente, forma o giro entre ellas.

  var BASE = { text: 'Texto artístico', shape: 'line', curve: 0, font: 'Inter', size: 84, weight: 700, spacing: 2, fill: '#000000', fill2: '', stroke: '', strokeW: 0, depth: 0, depthColor: '#000000', depthAngle: 45, glow: 0, glowColor: '#000000', rx: 0, ry: 0, rz: 0, persp: 800, anim: '' };

  var RECIPES = [
    { name: 'Neón', cat: 'Neón', tags: 'neon luz brillo letrero noche resplandor', v: function (p, i) {
      return { text: 'Abierto', font: pick(['Pacifico', 'Monoton', 'Righteous', 'Audiowide', 'Sacramento', 'Lobster'], i), size: 88, weight: 400, spacing: 1, fill: shade(p.c1, 0.75), stroke: p.c1, strokeW: 1.5, glow: 16, glowColor: p.c1, rz: pick([0, -4, 3, 0, -2], i), anim: i % 3 === 0 ? 'pulse' : '' };
    } },
    { name: 'Bloque 3D', cat: '3D', tags: '3d volumen bloque relieve titular profundidad', v: function (p, i) {
      return { text: 'TITULAR 3D', font: pick(['Anton', 'Bungee', 'Archivo Black', 'Bebas Neue', 'Black Ops One'], i), size: 92, weight: 400, spacing: 3, fill: p.c1, fill2: p.c2, stroke: shade(p.c2, -0.6), strokeW: 2, depth: 12, depthColor: shade(p.c2, -0.55), depthAngle: 45, rx: 12, ry: -14, persp: 700 };
    } },
    { name: 'Metálico', cat: 'Metal', tags: 'metal metalico brillo cromo lujo joya', v: function (p, i) {
      return { text: 'METÁLICO', font: pick(['Cinzel', 'Orbitron', 'Archivo Black', 'Abril Fatface'], i), size: 86, weight: 900, spacing: 3, fill: shade(p.c1, 0.6), fill2: shade(p.c2, -0.2), stroke: shade(p.c2, -0.55), strokeW: 1.5, depth: 5, depthColor: shade(p.c2, -0.6), depthAngle: 90, glow: 5, glowColor: shade(p.c1, 0.3), rx: 16, persp: 500 };
    } },
    { name: 'Degradado', cat: 'Degradado', tags: 'degradado gradiente moderno color', v: function (p, i) {
      return { text: 'Degradado', font: pick(['Montserrat', 'Poppins', 'Plus Jakarta Sans', 'Raleway', 'Space Grotesk'], i), size: 90, weight: 800, spacing: 0, fill: p.c1, fill2: p.c2 };
    } },
    { name: 'Arco', cat: 'Arcos y ondas', tags: 'arco curvo curvado arriba clasico', v: function (p, i) {
      return { text: 'Texto en arco', shape: 'arcUp', curve: pick([30, 38, 45, 52], i), font: pick(['Cormorant Garamond', 'Playfair Display', 'Cinzel', 'Abril Fatface', 'Lobster'], i), size: 80, weight: 700, spacing: 2, fill: p.c2, fill2: p.c1, depth: 2, depthColor: shade(p.c2, -0.6) };
    } },
    { name: 'Sonrisa', cat: 'Arcos y ondas', tags: 'arco abajo curvo sonrisa curvado', v: function (p, i) {
      return { text: 'Sonrisa', shape: 'arcDown', curve: pick([28, 36, 44], i), font: pick(['Fredoka', 'Righteous', 'Shrikhand', 'Lobster', 'Bungee'], i), size: 84, weight: 700, spacing: 2, fill: p.c1, fill2: p.c2, stroke: '#ffffff', strokeW: 2, depth: 4, depthColor: shade(p.c2, -0.5) };
    } },
    { name: 'Onda', cat: 'Arcos y ondas', tags: 'onda ola ondulado mar movimiento', v: function (p, i) {
      return { text: 'Como las olas', shape: 'wave', curve: pick([40, 55, 65], i), font: pick(['Dancing Script', 'Pacifico', 'Satisfy', 'Lobster', 'Caveat'], i), size: 78, weight: 700, spacing: 1, fill: p.c1, fill2: p.c2, depth: 3, depthColor: shade(p.c2, -0.6), depthAngle: 60, anim: i % 2 ? 'float' : '' };
    } },
    { name: 'Sello', cat: 'Sellos', tags: 'sello circulo circular redondo insignia emblema', v: function (p, i) {
      return { text: 'EDICIÓN ESPECIAL · EDICIÓN ESPECIAL · ', shape: 'circle', font: pick(['Oswald', 'Bebas Neue', 'Cinzel', 'Archivo Black'], i), size: 32, weight: 700, spacing: 4, fill: p.c2, stroke: '', rz: pick([-8, 0, 12, -15], i) };
    } },
    { name: 'Cómic', cat: 'Cómic', tags: 'comic pop tebeo onomatopeya zas boom vineta', v: function (p, i) {
      return { text: pick(['¡ZAS!', '¡BOOM!', '¡PAM!', '¡WOW!', '¡CRASH!'], i), shape: pick(['arcDown', 'line', 'arcUp'], i), curve: 28, font: pick(['Bangers', 'Luckiest Guy', 'Bebas Neue', 'Bungee'], i), size: 124, weight: 400, spacing: 5, fill: p.c1, fill2: p.c2, stroke: '#111111', strokeW: 4, depth: 10, depthColor: '#111111', depthAngle: 35, ry: 12, rz: -6, persp: 600 };
    } },
    { name: 'Contorno', cat: 'Contorno', tags: 'contorno hueco linea vacio trazo outline', v: function (p, i) {
      return { text: 'CONTORNO', font: pick(['Anton', 'Monoton', 'Bungee', 'Archivo Black', 'Bebas Neue'], i), size: 96, weight: 400, spacing: 4, fill: 'none', stroke: p.c1, strokeW: 2.5, glow: i % 3 === 0 ? 4 : 0, glowColor: p.c2 };
    } },
    { name: 'Retro 80', cat: 'Retro', tags: 'retro ochenta 80 synthwave arcade videojuego neon', v: function (p, i) {
      return { text: 'RETRO 80', font: pick(['Audiowide', 'Orbitron', 'Press Start 2P', 'Monoton'], i), size: 82, weight: 700, spacing: 3, fill: p.c1, fill2: p.c2, stroke: '#ffffff', strokeW: 1, depth: 4, depthColor: shade(p.c2, -0.6), depthAngle: 90, glow: 10, glowColor: p.c2, rx: 22, persp: 500 };
    } },
    { name: 'Vintage', cat: 'Retro', tags: 'vintage antiguo western rancio clasico cartel', v: function (p, i) {
      return { text: 'Vintage', shape: pick(['arcUp', 'line'], i), curve: 26, font: pick(['Rye', 'Abril Fatface', 'Shrikhand', 'Playfair Display', 'Lobster'], i), size: 88, weight: 700, spacing: 2, fill: p.c1, stroke: '#f4ecd8', strokeW: 2, depth: 5, depthColor: shade(p.c2, -0.5), depthAngle: 60 };
    } },
    { name: 'Elegante', cat: 'Elegante', tags: 'elegante boda invitacion caligrafia fino lujo', v: function (p, i) {
      return { text: 'Con amor', shape: i % 3 === 0 ? 'arcUp' : 'line', curve: 18, font: pick(['Great Vibes', 'Dancing Script', 'Sacramento', 'Satisfy', 'Cormorant Garamond'], i), size: 92, weight: 400, spacing: 0, fill: shade(p.c2, -0.1), fill2: p.c1, glow: 3, glowColor: shade(p.c1, 0.5) };
    } },
    { name: 'Cabecera', cat: 'Prensa', tags: 'cabecera periodico diario prensa revista gotica', v: function (p, i) {
      return { text: pick(['La Gaceta', 'El Diario', 'Crónica', 'El Heraldo', 'La Tribuna'], i), font: pick(['UnifrakturMaguntia', 'Old Standard TT', 'Playfair Display', 'Cinzel', 'Abril Fatface'], i), size: 104, weight: 700, spacing: 0, fill: shade(p.c2, -0.35) };
    } },
    { name: 'Graffiti', cat: 'Urbano', tags: 'graffiti grafiti urbano calle spray rotulador', v: function (p, i) {
      return { text: 'Graffiti', shape: 'wave', curve: 22, font: pick(['Permanent Marker', 'Bangers', 'Luckiest Guy', 'Shrikhand'], i), size: 94, weight: 400, spacing: 2, fill: p.c1, fill2: p.c2, stroke: '#111111', strokeW: 3, depth: 7, depthColor: '#111111', depthAngle: 50, rz: -7 };
    } },
    { name: 'Terror', cat: 'Fiestas', tags: 'terror miedo halloween sangre zombi susto', v: function (p, i) {
      return { text: 'Halloween', font: pick(['Creepster', 'Special Elite', 'UnifrakturMaguntia'], i), size: 96, weight: 400, spacing: 3, fill: p.c1, fill2: shade(p.c2, -0.3), glow: 12, glowColor: p.c2, anim: i % 2 ? 'swing' : '' };
    } },
    { name: 'Infantil', cat: 'Infantil', tags: 'infantil ninos colegio cumpleanos alegre divertido', v: function (p, i) {
      return { text: '¡Feliz día!', shape: 'wave', curve: 35, font: pick(['Fredoka', 'Luckiest Guy', 'Righteous', 'Pacifico'], i), size: 86, weight: 700, spacing: 2, fill: p.c1, stroke: '#ffffff', strokeW: 4, depth: 6, depthColor: shade(p.c2, -0.3), depthAngle: 70, anim: 'float' };
    } },
    { name: 'Tecnológico', cat: 'Tecnología', tags: 'tecnologia futuro cyber digital ciencia ficcion espacio', v: function (p, i) {
      return { text: 'FUTURO', font: pick(['Orbitron', 'Press Start 2P', 'Audiowide', 'JetBrains Mono'], i), size: 80, weight: 900, spacing: 8, fill: p.c1, fill2: shade(p.c2, 0.2), glow: 8, glowColor: p.c1, ry: 22, persp: 600 };
    } },
    { name: 'Perspectiva', cat: '3D', tags: '3d perspectiva inclinado cine pelicula galaxia', v: function (p, i) {
      return { text: 'PERSPECTIVA', font: pick(['Bebas Neue', 'Oswald', 'Anton', 'Archivo Black'], i), size: 96, weight: 700, spacing: 4, fill: p.c1, fill2: p.c2, depth: 10, depthColor: shade(p.c2, -0.6), depthAngle: 90, rx: 38, persp: 400 };
    } },
    { name: 'Sombra larga', cat: 'Plano', tags: 'sombra larga plano flat diseño moderno', v: function (p, i) {
      return { text: 'Sombra larga', font: pick(['Montserrat', 'Archivo Black', 'Poppins', 'Bungee', 'Fredoka'], i), size: 84, weight: 800, spacing: 1, fill: p.c1, depth: 30, depthColor: shade(p.c2, -0.35), depthAngle: 45 };
    } }
  ];

  var SHAPES = { line: 'recto', arcUp: 'arco arriba', arcDown: 'arco abajo', wave: 'onda', circle: 'circulo' };

  var count = 0;
  RECIPES.forEach(function (r) {
    PAL.forEach(function (p) {
      var v = Object.assign({}, BASE, r.v(p, p.i));
      var tags = [r.cat, r.name, r.tags, p.name, p.words, v.font, SHAPES[v.shape] || '',
        v.anim ? 'animado movimiento ' + v.anim : '', v.depth ? 'volumen' : '', v.glow ? 'brillo' : '', v.fill2 ? 'degradado' : ''].join(' ');
      WB.ART_PRESETS.push({ name: r.name + ' ' + p.name.toLowerCase(), cat: r.cat, tags: tags, v: v });
      count++;
    });
  });
  // los de siempre van en su categoria
  WB.ART_PRESETS.forEach(function (p) { if (!p.cat) { p.cat = 'Clásicos'; p.tags = 'clasico ' + p.name + ' ' + (p.v.font || ''); } });

  /* ------------------------------------------------------------ galeria -- */

  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }

  var fontsLink = null;
  /** Las fuentes de las miniaturas, en la ventana del editor. */
  function loadFonts() {
    if (fontsLink) return;
    var names = [];
    WB.ART_PRESETS.forEach(function (p) { if (p.v.font && names.indexOf(p.v.font) < 0) names.push(p.v.font); });
    fontsLink = document.createElement('link');
    fontsLink.rel = 'stylesheet';
    fontsLink.href = WB.fontsUrl(names);
    document.head.appendChild(fontsLink);
  }

  /** Luminosidad (0-1) de un color #rrggbb; null si no es de ese tipo. */
  function lum(c) {
    if (!/^#[0-9a-f]{6}$/i.test(c || '')) return null;
    var n = parseInt(c.slice(1), 16);
    return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  }
  /** Los estilos claros o con resplandor se ven sobre fondo oscuro. */
  function wantsDark(v) {
    var l = lum(v.fill === 'none' ? v.stroke : v.fill);
    return l !== null && l > 0.62;
  }

  /** La miniatura: el estilo con el texto propio, en cuanto se ve. */
  function drawThumb(box, preset, text, n) {
    box.classList.toggle('is-dark', wantsDark(preset.v));
    var v = Object.assign({}, preset.v, { uid: 'th' + n });
    // el sello necesita su texto en circulo; el resto, el texto de quien escribe
    if (text && v.shape !== 'circle') v.text = text.length > 26 ? text.slice(0, 25) + '…' : text;
    // con el grosor que se usa: si no, se mide con otra letra y se recorta
    var font = (v.weight || 700) + ' 40px "' + v.font + '"';
    var go = function () { box.innerHTML = WB.art.markup(v, document).html; };
    if (document.fonts && document.fonts.load) document.fonts.load(font, v.text).then(go, go);
    else go();
  }

  /** Abre la galeria para el texto artistico el. */
  function open(el) {
    var A = WB.art, h = WB.panels.h;
    if (!el || !el.classList || !el.classList.contains('wb-art')) { WB.ui.status('selecciona antes un texto artístico'); return; }
    loadFonts();
    var mine = (A.get(el).text || '').trim();
    var cats = ['Todos'];
    WB.ART_PRESETS.forEach(function (p) { if (cats.indexOf(p.cat) < 0) cats.push(p.cat); });
    var cat = 'Todos', current = -1;

    var input = h('input', { type: 'search', class: 'input art-search', placeholder: 'Buscar: neón, oro, cómic, boda, onda, 3D, Halloween…', spellcheck: false, autocomplete: 'off' });
    var info = h('span', { class: 'art-count' });
    var chips = h('div', { class: 'art-cats' }, cats.map(function (c) {
      return h('button', { type: 'button', class: 'art-cat' + (c === 'Todos' ? ' is-on' : ''), 'data-cat': c, text: c, onclick: function () {
        cat = c;
        chips.querySelectorAll('.art-cat').forEach(function (b) { b.classList.toggle('is-on', b.getAttribute('data-cat') === c); });
        filter();
      } });
    }));
    var grid = h('div', { class: 'art-grid' });
    // los colores «del tema» de un estilo son los del articulo abierto
    var cs = WB.ed.idoc && WB.ed.idoc.defaultView ? WB.ed.idoc.defaultView.getComputedStyle(WB.ed.idoc.documentElement) : null;
    [['--accent', '#1f4e79'], ['--accent-2', '#2e75b6'], ['--text-primary', '#151515']].forEach(function (k) {
      grid.style.setProperty(k[0], (cs && cs.getPropertyValue(k[0]).trim()) || k[1]);
    });
    var empty = h('p', { class: 'art-empty', text: 'Ningún estilo coincide con la búsqueda.', hidden: true });

    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (!en.isIntersecting) return;
        var c = en.target;
        io.unobserve(c);
        var n = +c.getAttribute('data-i');
        drawThumb(c.querySelector('.art-thumb'), WB.ART_PRESETS[n], mine, n);
      });
    }, { root: grid, rootMargin: '200px' });

    var cards = WB.ART_PRESETS.map(function (p, n) {
      var c = h('button', { type: 'button', class: 'art-card', 'data-i': n, title: p.name + ' · ' + p.v.font, onclick: function () { apply(n); }, ondblclick: function () { apply(n); close(); } }, [
        h('span', { class: 'art-thumb' }),
        h('span', { class: 'art-name', text: p.name })
      ]);
      c._key = norm(p.name + ' ' + p.cat + ' ' + p.tags);
      grid.appendChild(c);
      io.observe(c);
      return c;
    });

    function filter() {
      var words = norm(input.value).split(/\s+/).filter(Boolean), shown = 0;
      cards.forEach(function (c, n) {
        var p = WB.ART_PRESETS[n];
        var ok = (cat === 'Todos' || p.cat === cat) && words.every(function (w) { return c._key.indexOf(w) > -1; });
        c.hidden = !ok;
        if (ok) shown++;
      });
      info.textContent = shown + (shown === 1 ? ' estilo' : ' estilos') + (shown !== cards.length ? ' de ' + cards.length : '');
      empty.hidden = shown > 0;
    }
    input.addEventListener('input', filter);
    filter();

    function apply(n) {
      var now = A.get(el);
      var p = WB.ART_PRESETS[n];
      // el texto y la identidad son de quien escribe; un sello trae su texto si el propio es corto
      var text = p.v.shape === 'circle' && (now.text || '').length < 14 ? p.v.text : now.text;
      A.set(el, Object.assign({}, p.v, { text: text, uid: now.uid }));
      WB.ed.commit('estilo de texto artístico: ' + p.name);
      if (current > -1) cards[current].classList.remove('is-on');
      current = n;
      cards[n].classList.add('is-on');
      WB.ui.status('estilo: ' + p.name + ' · doble clic lo aplica y cierra');
    }

    var body = h('div', { class: 'art-gal' }, [h('div', { class: 'art-top' }, [input, info]), chips, grid, empty]);
    var dlg = WB.dlg.show({
      kind: 'info', title: 'Estilos de texto artístico (' + cards.length + ')', wide: 1040, body: body,
      buttons: [{ id: 'ok', label: 'Cerrar', variant: 'primary', isDefault: true, isCancel: true }]
    });
    function close() {
      var b = body.closest('.dialog');
      var btn = b && b.querySelector('.dialog-foot .btn');
      if (btn) btn.click();
    }
    dlg.then(function () { io.disconnect(); WB.panels.renderProps(); });
    setTimeout(function () { input.focus(); }, 60);
    return dlg;
  }

  WB.artGallery = { open: open, count: function () { return WB.ART_PRESETS.length; }, added: count };
  WB.actions['art-gallery'] = function () { WB.ui.closeMenus(); return open(WB.ed.sel); };
})();
