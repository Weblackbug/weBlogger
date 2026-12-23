/* ==========================================================================
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
   weBlogger - modo web: abrir y editar una web cualquiera.

   Al abrir una carpeta se mira que hay (orden folder_kind): un articulo de
   weBlogger se abre como siempre; una web (sus .html, .css, .js...) se abre
   aqui, tal cual, con sus estilos y sus scripts; una carpeta con documentos
   deja elegir cual abrir.

   La web se sirve desde Rust como un sitio propio (src-tauri/src/web.rs) y se
   ve en un marco. Tres modos:
   - Editar: se escribe en la pagina, un clic selecciona un elemento y desde
     el panel de la derecha se le pone un efecto, se mueve, se duplica... Los
     scripts de la web no corren, para que lo que se guarda sea el HTML tal
     cual.
   - Vista viva: la web como en el navegador, con sus scripts.
   - Codigo: el texto de cualquier archivo (html, css, js) al lado de la vista.
   Los cambios se quedan en memoria hasta Guardar; antes del primer guardado
   se hace una copia de seguridad de la carpeta entera al lado.
   ========================================================================== */
(function () {
  'use strict';

  var A = WB.app, X = WB.actions;
  var ORIGIN = 'http://wbweb.localhost';

  var W = WB.web = {
    active: false,
    folder: '',
    page: 'index.html',
    mode: 'edit',          // edit | live | code
    files: [],
    dirty: {},             // paginas con cambios en el marco aun sin pasar a Rust
    pending: 0,            // cambios ya pasados a Rust sin guardar
    sel: null,
    codeFile: '',
    codeDirty: false,
    needs: {}              // archivos propios (efectos, bloques) que hay que copiar al guardar
  };

  /* ============================================================ piezas === */

  function h(tag, props, kids) {
    var n = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === undefined || v === null) return;
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function ic(id) { return WB.ui.svgUse(id); }
  function iconBtn(icon, title, fn, cls) {
    return h('button', { type: 'button', class: 'icon-btn' + (cls ? ' ' + cls : ''), title: title, onclick: fn }, [ic(icon)]);
  }
  function btn(text, icon, fn, cls) {
    return h('button', { type: 'button', class: 'btn' + (cls ? ' ' + cls : ''), onclick: fn }, [icon ? ic(icon) : null, h('span', { text: text })]);
  }
  function baseName(p) { return String(p || '').replace(/[\\/]+$/, '').split(/[\\/]/).pop(); }
  function stamp() {
    var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  function fmtSize(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(n < 10240 ? 1 : 0).replace('.', ',') + ' KB';
    return (n / 1048576).toFixed(1).replace('.', ',') + ' MB';
  }
  function isHtml(p) { return /\.(x?html?)$/i.test(p); }
  function isText(p) { return /\.(x?html?|css|js|mjs|json|txt|md|xml|svg|map|webmanifest|htaccess)$/i.test(p); }

  /* ============================================================== vista == */

  var view, frame, stageBox, codeBox, codeArea, codeHl, codeName, fileList, inspect, saveBtn, pathLbl, modeBtns = {};

  function build() {
    if (view) return;
    var canvas = document.getElementById('canvas');

    modeBtns.edit = h('button', { type: 'button', class: 'seg-btn', onclick: function () { setMode('edit'); } }, [ic('ic-cursor'), h('span', { text: 'Editar' })]);
    modeBtns.live = h('button', { type: 'button', class: 'seg-btn', onclick: function () { setMode('live'); } }, [ic('ic-eye'), h('span', { text: 'Vista viva' })]);
    modeBtns.code = h('button', { type: 'button', class: 'seg-btn', onclick: function () { setMode('code'); } }, [ic('ic-code'), h('span', { text: 'Código' })]);
    saveBtn = btn('Guardar', 'ic-save', function () { W.save().catch(WB.ui.fail); }, 'btn-primary');
    saveBtn.title = 'Guardar los cambios en la carpeta de la web (Ctrl+S)';

    var devs = h('div', { class: 'wv-devs' }, [
      iconBtn('ic-monitor', 'Ancho de escritorio', function () { setDevice(0); }, 'is-active'),
      iconBtn('ic-tablet', 'Ancho de tableta', function () { setDevice(820); }),
      iconBtn('ic-phone', 'Ancho de móvil', function () { setDevice(390); })
    ]);

    var bar = h('div', { class: 'wv-bar' }, [
      h('div', { class: 'seg' }, [modeBtns.edit, modeBtns.live, modeBtns.code]),
      devs,
      h('span', { class: 'wv-sep' }),
      btn('Insertar', 'ic-plus', function (ev) { blockMenu(ev.currentTarget); }),
      btn('Efecto…', 'ic-sparkle', function () { pickEffect(); }),
      h('span', { class: 'wv-grow' }),
      saveBtn,
      btn('Subir…', 'ic-upload', function () { WB.run('web-upload'); }),
      iconBtn('ic-box', 'Preparar un ZIP de la web', function () { WB.run('web-zip'); }),
      iconBtn('ic-globe', 'Abrir lo guardado en el navegador', function () { openInBrowser(); }),
      iconBtn('ic-refresh', 'Volver a cargar la página', function () { reload(true); }),
      iconBtn('ic-close', 'Cerrar la web', function () { W.close(); })
    ]);

    fileList = h('div', { class: 'wv-files-list' });
    var files = h('aside', { class: 'wv-files' }, [
      h('div', { class: 'wv-head' }, [h('span', { class: 'wv-title', text: 'Archivos' }),
        iconBtn('ic-plus', 'Archivo nuevo…', function () { newFile(); }),
        iconBtn('ic-image', 'Añadir una imagen a la web…', function () { addImage(false); })]),
      fileList
    ]);

    frame = h('iframe', { class: 'wv-frame', title: 'Web abierta' });
    stageBox = h('div', { class: 'wv-stage' }, [h('div', { class: 'wv-page' }, [frame])]);
    codeName = h('span', { class: 'wv-code-name' });
    codeArea = h('textarea', { class: 'wv-code-area', spellcheck: 'false', wrap: 'off' });
    codeArea.addEventListener('input', function () { W.codeDirty = true; codeName.classList.add('is-dirty'); paintCodeSoon(); });
    codeArea.addEventListener('keydown', codeKeys);
    codeArea.addEventListener('scroll', syncCodeScroll);
    // los colores van en un <pre> detras del textarea, que tiene el texto transparente
    codeHl = h('code', { class: 'wv-code-hl-in' });
    var codePre = h('pre', { class: 'wv-code-hl', 'aria-hidden': 'true' }, [codeHl]);
    codeBox = h('div', { class: 'wv-code' }, [
      h('div', { class: 'wv-head' }, [codeName, h('span', { class: 'wv-grow' }),
        btn('Aplicar', 'ic-ok', function () { applyCode().catch(WB.ui.fail); }),
        btn('Deshacer cambios', 'ic-undo', function () { discardCode().catch(WB.ui.fail); })]),
      h('div', { class: 'wv-code-ed' }, [codePre, codeArea])
    ]);
    codeBox.hidden = true;
    pathLbl = h('div', { class: 'wv-path' });
    stageBox.appendChild(pathLbl);

    inspect = h('aside', { class: 'wv-inspect' });

    view = h('section', { id: 'webView', class: 'webview', hidden: '' }, [
      bar,
      h('div', { class: 'wv-main' }, [files, h('div', { class: 'wv-center' }, [codeBox, stageBox]), inspect])
    ]);
    canvas.appendChild(view);
    paintInspect();
  }

  function setDevice(w) {
    stageBox.dataset.device = String(w || 0);
    stageBox.querySelector('.wv-page').style.width = w ? w + 'px' : '';
    Array.prototype.forEach.call(view.querySelectorAll('.wv-devs .icon-btn'), function (b, i) {
      b.classList.toggle('is-active', [0, 820, 390][i] === (w || 0));
    });
  }

  /* ================================================== hablar con el marco */

  var calls = {}, seq = 0, onReady = null;

  function call(cmd, arg) {
    if (!frame || !frame.contentWindow) return Promise.reject(new Error('la página no está cargada'));
    var id = ++seq;
    return new Promise(function (resolve, reject) {
      calls[id] = { resolve: resolve, reject: reject };
      frame.contentWindow.postMessage({ wb: 'cmd', id: id, cmd: cmd, arg: arg || {} }, ORIGIN);
      setTimeout(function () {
        if (calls[id]) { delete calls[id]; reject(new Error('la página no contesta')); }
      }, 8000);
    });
  }

  window.addEventListener('message', function (ev) {
    if (!frame || ev.source !== frame.contentWindow) return;
    var m = ev.data || {};
    if (m.wb === 'reply') {
      var c = calls[m.id];
      if (!c) return;
      delete calls[m.id];
      if (m.error) c.reject(new Error(m.error)); else c.resolve(m.value);
    } else if (m.wb === 'ready') {
      W.page = m.path;
      W.sel = null;
      paintInspect();
      paintFiles();
      pathLbl.textContent = W.page + (m.title ? '  ·  ' + m.title : '');
      call('mode', { edit: W.mode === 'edit' }).catch(function () {});
      if (onReady) { var f = onReady; onReady = null; f(); }
    } else if (m.wb === 'dirty') {
      W.dirty[m.path] = true;
      syncDirty();
    } else if (m.wb === 'sel') {
      W.sel = m.info;
      paintInspect();
    } else if (m.wb === 'nav') {
      go(m.href).catch(WB.ui.fail);
    } else if (m.wb === 'key' && m.key === 'save') {
      W.save().catch(WB.ui.fail);
    }
  });

  /* ========================================================== cargar === */

  function url(page) {
    return ORIGIN + '/' + String(page || 'index.html').split('/').map(encodeURIComponent).join('/');
  }

  /** Pasa a Rust lo cambiado en el marco (la pagina que se ve). */
  function stagePage() {
    if (!W.dirty[W.page] || W.mode !== 'edit') return Promise.resolve();
    var page = W.page;
    return call('get').then(function (html) {
      return WB.invoke('web_stage', { path: page, text: html });
    }).then(function () {
      delete W.dirty[page];
      return call('saved').catch(function () {});
    }).then(refreshPending);
  }

  function load(page, keepScroll) {
    var y = 0;
    var before = keepScroll && W.page === page ? call('scroll').then(function (v) { y = v || 0; }, function () {}) : Promise.resolve();
    return before.then(function () {
      return new Promise(function (resolve) {
        onReady = function () {
          if (y) call('scroll', { y: y }).catch(function () {});
          resolve();
        };
        frame.src = url(page) + '?wb=' + Date.now();
        setTimeout(function () { if (onReady) { onReady = null; resolve(); } }, 6000);
      });
    });
  }

  function reload(keep) {
    return stagePage().then(function () { return load(W.page, keep !== false); });
  }

  /** Ctrl+clic en un enlace de la web. */
  function go(href) {
    var u;
    try { u = new URL(href); } catch (e) { return Promise.resolve(); }
    if (u.origin !== ORIGIN) {
      WB.ui.status('enlace a otra web: ' + href + ' (no se abre desde el editor)');
      return Promise.resolve();
    }
    var page = decodeURIComponent(u.pathname).replace(/^\/+/, '') || 'index.html';
    if (/\/$/.test(page)) page += 'index.html';
    return stagePage().then(function () { return load(page); });
  }

  function setMode(m) {
    if (m === W.mode) return;
    var leaveCode = W.mode === 'code' && W.codeDirty
      ? WB.dlg.confirm('Código sin aplicar', 'Hay cambios en «' + W.codeFile + '» que no se han aplicado. ¿Aplicarlos antes de cambiar de modo?').then(function (yes) { return yes ? applyCode() : null; })
      : Promise.resolve();
    return leaveCode.then(stagePage).then(function () {
      W.mode = m;
      Object.keys(modeBtns).forEach(function (k) { modeBtns[k].classList.toggle('is-active', k === m); });
      view.dataset.mode = m;
      codeBox.hidden = m !== 'code';
      return WB.invoke('web_mode', { edit: m === 'edit' });
    }).then(function () {
      if (m === 'code') openCode(W.codeFile || W.page);
      return load(W.page, true);
    }).catch(WB.ui.fail);
  }

  /* ========================================================== archivos == */

  function refreshFiles() {
    return WB.invoke('web_files').then(function (list) { W.files = list || []; paintFiles(); });
  }

  function refreshPending() {
    return WB.invoke('web_pending').then(function (n) { W.pending = n || 0; syncDirty(); }).catch(function () {});
  }

  function isDirty() { return W.pending > 0 || Object.keys(W.dirty).length > 0 || W.codeDirty; }

  function syncDirty() {
    var on = isDirty();
    WB.ui.markDirty(on);
    if (saveBtn) saveBtn.classList.toggle('is-attn', on);
  }

  function paintFiles() {
    if (!fileList) return;
    fileList.textContent = '';
    var pages = W.files.filter(function (f) { return isHtml(f.path) && f.path.indexOf('/') < 0; });
    if (pages.length) {
      fileList.appendChild(h('div', { class: 'wv-group', text: 'Páginas' }));
      pages.forEach(function (f) { fileList.appendChild(fileRow(f, true)); });
    }
    fileList.appendChild(h('div', { class: 'wv-group', text: 'Todos los archivos (' + W.files.length + ')' }));
    // primero los de la raiz, luego carpeta por carpeta
    var sorted = W.files.slice().sort(function (a, b) {
      var da = a.path.indexOf('/') > -1, db = b.path.indexOf('/') > -1;
      if (da !== db) return da ? 1 : -1;
      return a.path.toLowerCase() < b.path.toLowerCase() ? -1 : 1;
    });
    var lastDir = '';
    sorted.forEach(function (f) {
      var dir = f.path.indexOf('/') > -1 ? f.path.replace(/\/[^/]*$/, '') : '';
      if (dir && dir !== lastDir) fileList.appendChild(h('div', { class: 'wv-dir', text: dir + '/' }));
      lastDir = dir;
      fileList.appendChild(fileRow(f, false));
    });
  }

  function fileRow(f, asPage) {
    var name = asPage ? f.path : f.path.replace(/^.*\//, '');
    var row = h('button', { type: 'button', class: 'wv-file' + (f.path === W.page && asPage ? ' is-current' : '') + (f.path === W.codeFile && W.mode === 'code' && !asPage ? ' is-current' : '') + (f.changed ? ' is-changed' : ''), title: f.path + ' · ' + fmtSize(f.size) }, [
      ic(isHtml(f.path) ? 'ic-globe' : /\.css$/i.test(f.path) ? 'ic-palette' : /\.m?js$/i.test(f.path) ? 'ic-code' : /\.(png|jpe?g|gif|webp|svg|avif|ico|bmp)$/i.test(f.path) ? 'ic-image' : 'ic-para'),
      h('span', { class: 'wv-file-name', text: name }),
      f.changed ? h('span', { class: 'wv-file-dot', title: 'cambiado sin guardar', text: '●' }) : null
    ]);
    row.addEventListener('click', function () {
      if (asPage || (isHtml(f.path) && W.mode !== 'code')) { stagePage().then(function () { return load(f.path); }).catch(WB.ui.fail); return; }
      if (isText(f.path)) {
        if (W.mode !== 'code') setMode('code').then(function () { openCode(f.path); });
        else openCode(f.path);
        return;
      }
      WB.ui.status(f.path + ' · ' + fmtSize(f.size));
    });
    return row;
  }

  function newFile() {
    return WB.dlg.prompt('Archivo nuevo', 'Nombre del archivo, con su carpeta si va dentro de una. Por ejemplo: contacto.html, css/extra.css o js/menu.js', '', 'pagina.html').then(function (name) {
      if (!name) return;
      name = name.trim().replace(/\\/g, '/').replace(/^\/+/, '');
      if (!name) return;
      var text = isHtml(name) ? starterPage(name) : /\.css$/i.test(name) ? '/* ' + name + ' */\n' : /\.js$/i.test(name) ? "'use strict';\n" : '';
      return WB.invoke('web_stage', { path: name, text: text }).then(refreshFiles).then(refreshPending).then(function () {
        if (isHtml(name)) return stagePage().then(function () { return load(name); });
        return setMode('code').then(function () { openCode(name); });
      });
    }).catch(WB.ui.fail);
  }

  function starterPage(name) {
    var depth = name.split('/').length - 1, up = new Array(depth + 1).join('../');
    var css = W.files.filter(function (f) { return /\.css$/i.test(f.path) && f.path.indexOf('wb-') < 0; })[0];
    return '<!DOCTYPE html>\n<html lang="es">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>' + name.replace(/^.*\//, '').replace(/\.html?$/i, '') + '</title>\n' +
      (css ? '  <link rel="stylesheet" href="' + up + css.path + '">\n' : '') +
      '</head>\n<body>\n  <main>\n    <h1>Página nueva</h1>\n    <p>Escribe aquí.</p>\n  </main>\n</body>\n</html>\n';
  }

  /* ============================================================ codigo == */

  function openCode(path) {
    if (!path) return;
    var go2 = W.codeDirty && path !== W.codeFile
      ? WB.dlg.confirm('Código sin aplicar', 'Hay cambios en «' + W.codeFile + '» sin aplicar. ¿Aplicarlos?').then(function (y) { return y ? applyCode() : null; })
      : Promise.resolve();
    go2.then(function () { return W.page === path ? stagePage() : null; }).then(function () {
      return WB.invoke('web_read', { path: path });
    }).then(function (text) {
      W.codeFile = path;
      W.codeDirty = false;
      codeArea.value = text;
      codeArea.scrollTop = 0;
      codeArea.scrollLeft = 0;
      paintCode();
      codeName.textContent = path;
      codeName.classList.remove('is-dirty');
      paintFiles();
    }).catch(WB.ui.fail);
  }

  function applyCode() {
    if (!W.codeFile) return Promise.resolve();
    return WB.invoke('web_stage', { path: W.codeFile, text: codeArea.value }).then(function () {
      W.codeDirty = false;
      codeName.classList.remove('is-dirty');
      return refreshFiles();
    }).then(refreshPending).then(function () { return load(isHtml(W.codeFile) ? W.codeFile : W.page, true); });
  }

  function discardCode() {
    if (!W.codeFile) return Promise.resolve();
    return WB.invoke('web_discard', { path: W.codeFile }).then(function () {
      W.codeDirty = false;
      return refreshFiles();
    }).then(refreshPending).then(function () { openCode(W.codeFile); return load(W.page, true); });
  }

  // colores de sintaxis (js/resaltado.js)
  var paintTimer = 0;
  function paintCode() {
    clearTimeout(paintTimer);
    if (WB.resaltado) WB.resaltado.pintar(codeHl, codeArea.value + '\n', WB.resaltado.lenguaje(W.codeFile));
    else codeHl.textContent = codeArea.value + '\n';
    syncCodeScroll();
  }
  function paintCodeSoon() {
    clearTimeout(paintTimer);
    paintTimer = setTimeout(paintCode, codeArea.value.length > 60000 ? 120 : 15);
  }
  function syncCodeScroll() {
    var pre = codeHl.parentNode;
    pre.scrollTop = codeArea.scrollTop;
    pre.scrollLeft = codeArea.scrollLeft;
  }

  // tabulador y Ctrl+S en el editor de codigo
  function codeKeys(ev) {
    if (ev.key === 'Tab') {
      ev.preventDefault();
      var a = codeArea, s = a.selectionStart, e = a.selectionEnd;
      a.setRangeText('  ', s, e, 'end');
      W.codeDirty = true;
      codeName.classList.add('is-dirty');
      paintCodeSoon();
    } else if ((ev.ctrlKey || ev.metaKey) && (ev.key || '').toLowerCase() === 'enter') {
      ev.preventDefault();
      applyCode().catch(WB.ui.fail);
    }
  }

  /* ========================================================= inspector == */

  function paintInspect() {
    if (!inspect) return;
    inspect.textContent = '';
    if (W.mode !== 'edit') {
      inspect.appendChild(h('div', { class: 'wv-empty', text: W.mode === 'live'
        ? 'Vista viva: la web funciona como en el navegador, con sus scripts. Para cambiarla, pasa a «Editar» o a «Código».'
        : 'Código: escribe a la izquierda y pulsa «Aplicar» (o Ctrl+Intro) para verlo en la página.' }));
      return;
    }
    var s = W.sel;
    if (!s || s.isBody) {
      inspect.appendChild(h('div', { class: 'wv-empty', text: 'Haz clic en algo de la página para seleccionarlo. Se puede escribir directamente en ella; Ctrl+clic en un enlace abre esa página.' }));
      inspect.appendChild(section('Insertar', blockGrid()));
      return;
    }
    inspect.appendChild(h('div', { class: 'wv-sel' }, [
      h('div', { class: 'wv-sel-tag', text: '<' + s.tag + (s.id ? ' #' + s.id : '') + '>' }),
      h('div', { class: 'wv-sel-path', text: s.path }),
      s.text ? h('div', { class: 'wv-sel-text', text: '«' + s.text + '»' }) : null
    ]));
    inspect.appendChild(h('div', { class: 'wv-row' }, [
      iconBtn('ic-parent', 'Seleccionar lo que lo contiene (padre)', function () { cmd('parent'); }),
      iconBtn('ic-up', 'Subir', function () { cmd('up'); }),
      iconBtn('ic-down', 'Bajar', function () { cmd('down'); }),
      iconBtn('ic-copy', 'Duplicar', function () { cmd('dup'); }),
      iconBtn('ic-trash', 'Eliminar', function () { cmd('delete'); })
    ]));

    inspect.appendChild(section('Texto', h('div', { class: 'wv-row wv-wrap' }, [
      txtBtn('N', 'Negrita', 'bold'), txtBtn('K', 'Cursiva', 'italic'), txtBtn('S', 'Subrayado', 'underline'),
      txtBtn('T1', 'Título grande', 'formatBlock', 'h1'), txtBtn('T2', 'Título', 'formatBlock', 'h2'), txtBtn('T3', 'Subtítulo', 'formatBlock', 'h3'), txtBtn('¶', 'Párrafo', 'formatBlock', 'p'),
      iconBtn('ic-align-left', 'Alinear a la izquierda', function () { exec('justifyLeft'); }),
      iconBtn('ic-align-center', 'Centrar', function () { exec('justifyCenter'); }),
      iconBtn('ic-align-right', 'Alinear a la derecha', function () { exec('justifyRight'); }),
      iconBtn('ic-list', 'Lista', function () { exec('insertUnorderedList'); }),
      iconBtn('ic-link', 'Enlace…', function () { link(); }),
      iconBtn('ic-clear', 'Quitar el formato', function () { exec('removeFormat'); })
    ])));

    var fx = h('div', { class: 'wv-fx' }, [
      h('div', { class: 'wv-fx-now', text: s.fx ? s.fx.replace(/wbfx-/g, '').replace(/\s+/g, ' · ') : 'sin efecto' }),
      h('div', { class: 'wv-row wv-wrap' }, [
        btn('Elegir efecto…', 'ic-sparkle', function () { pickEffect(); }, 'btn-primary'),
        s.fx ? btn('Ver otra vez', 'ic-refresh', function () { cmd('replay'); }) : null,
        s.fx ? btn('Quitar', 'ic-close', function () { cmd('fx-clear'); }) : null
      ])
    ]);
    var vars = (WB.efectos && WB.efectos.variants) || [];
    if (s.fx && vars.length) {
      var groups = {};
      vars.forEach(function (v) { (groups[v.group || 'Más'] = groups[v.group || 'Más'] || []).push(v); });
      Object.keys(groups).forEach(function (g) {
        var all = groups[g].map(function (v) { return v.cls; });
        fx.appendChild(h('div', { class: 'wv-vgroup', text: g }));
        fx.appendChild(h('div', { class: 'wv-chips' }, groups[g].map(function (v) {
          var on = (' ' + s.fx + ' ').indexOf(' ' + v.cls + ' ') > -1;
          return h('button', { type: 'button', class: 'chip' + (on ? ' is-on' : ''), text: v.name, onclick: function () { cmd('variant', { cls: v.cls, remove: all }); } });
        })));
      });
    }
    inspect.appendChild(section('Efecto', fx));

    if (s.tag === 'img') {
      inspect.appendChild(section('Imagen', h('div', { class: 'wv-row wv-wrap' }, [
        btn('Cambiar imagen…', 'ic-image', function () { addImage(true); }),
        btn('Texto alternativo…', 'ic-para', function () {
          WB.dlg.prompt('Texto alternativo', 'Lo que describe la imagen (para buscadores y lectores de pantalla).', s.alt || '', '').then(function (v) { if (v !== null && v !== undefined) cmd('attr', { name: 'alt', value: v }); });
        })
      ])));
    }
    if (s.tag === 'a') {
      inspect.appendChild(section('Enlace', h('div', { class: 'wv-row wv-wrap' }, [
        h('div', { class: 'wv-sel-text', text: s.href || '(sin dirección)' }),
        btn('Cambiar dirección…', 'ic-link', function () {
          WB.dlg.prompt('Dirección del enlace', 'Una página de la web (contacto.html) o una dirección completa (https://…).', s.href || '', '').then(function (v) { if (v !== null && v !== undefined) cmd('attr', { name: 'href', value: v }); });
        })
      ])));
    }
    inspect.appendChild(section('Insertar después', blockGrid()));
  }

  function section(title, body) {
    return h('div', { class: 'wv-sec' }, [h('div', { class: 'wv-sec-title', text: title }), body]);
  }

  function txtBtn(label, title, name, value) {
    return h('button', { type: 'button', class: 'icon-btn wv-txt', title: title, text: label, onclick: function () { exec(name, value); } });
  }

  function exec(name, value) {
    return call('exec', { name: name, value: value }).catch(WB.ui.fail);
  }

  function cmd(name, arg) {
    return call(name, arg).then(function (info) {
      if (info && typeof info === 'object') { W.sel = info; paintInspect(); }
      return info;
    }).catch(WB.ui.fail);
  }

  function link() {
    WB.dlg.prompt('Enlace', 'Dirección: una página de la web (contacto.html) o completa (https://…). Selecciona antes el texto del enlace.', 'https://', '').then(function (v) {
      if (v) exec('createLink', v);
    });
  }

  /* =========================================================== efectos == */

  function pickEffect() {
    if (W.mode !== 'edit') { WB.ui.status('los efectos se ponen en el modo «Editar»'); return; }
    if (!W.sel || W.sel.isBody) { WB.dlg.toast('Haz clic antes en un elemento de la página', 'info', 2200); return; }
    if (!WB.efectos || !WB.efectos.picker) { WB.ui.fail('la biblioteca de efectos no está cargada'); return; }
    WB.efectos.picker({ title: 'Efecto para <' + W.sel.tag + '>', current: W.sel.fx || '', sample: W.sel.text ? W.sel.text.slice(0, 28) : undefined, allowNone: !!W.sel.fx }).then(function (r) {
      if (!r) return;
      if (!r.cls) return cmd('fx-clear');
      var js = /wbfx-scroll/.test(r.cls) || !!(r.effect && r.effect.js);
      W.needs['wb-efectos.css'] = true;
      if (js) W.needs['wb-efectos.js'] = true;
      return cmd('fx', { cls: r.cls, js: js });
    }).catch(WB.ui.fail);
  }

  /* =========================================================== bloques == */

  // Contenido web listo para insertar. Los estilos van en wb-bloques.css (se
  // copia a la web al guardar) y todos usan clases wbw-, para no pisar los
  // de la web.
  var BLOCKS = [
    { id: 'hero', name: 'Portada', icon: 'ic-masthead', html: '<section class="wbw-hero"><div class="wbw-wrap"><p class="wbw-kicker">Bienvenido</p><h1 class="wbw-hero-title">Un título que se lea desde lejos</h1><p class="wbw-lead">Una frase que cuente de qué va esta web en pocas palabras.</p><p><a class="wbw-btn" href="#">Empezar</a> <a class="wbw-btn wbw-btn-ghost" href="#">Saber más</a></p></div></section>' },
    { id: 'text', name: 'Sección de texto', icon: 'ic-para', html: '<section class="wbw-section"><div class="wbw-wrap"><h2>Título de la sección</h2><p>Escribe aquí el texto. Puedes seleccionarlo y cambiarlo directamente en la página.</p></div></section>' },
    { id: 'cols2', name: 'Dos columnas', icon: 'ic-columns', html: '<section class="wbw-section"><div class="wbw-wrap wbw-cols wbw-cols-2"><div><h3>Primera</h3><p>Texto de la primera columna.</p></div><div><h3>Segunda</h3><p>Texto de la segunda columna.</p></div></div></section>' },
    { id: 'cols3', name: 'Tres columnas', icon: 'ic-columns3', html: '<section class="wbw-section"><div class="wbw-wrap wbw-cols wbw-cols-3"><div><h3>Uno</h3><p>Texto.</p></div><div><h3>Dos</h3><p>Texto.</p></div><div><h3>Tres</h3><p>Texto.</p></div></div></section>' },
    { id: 'cards', name: 'Tarjetas', icon: 'ic-cards', html: '<section class="wbw-section"><div class="wbw-wrap wbw-cards"><article class="wbw-card"><h3>Tarjeta uno</h3><p>Una descripción corta.</p><a href="#">Ver más →</a></article><article class="wbw-card"><h3>Tarjeta dos</h3><p>Una descripción corta.</p><a href="#">Ver más →</a></article><article class="wbw-card"><h3>Tarjeta tres</h3><p>Una descripción corta.</p><a href="#">Ver más →</a></article></div></section>' },
    { id: 'features', name: 'Ventajas con iconos', icon: 'ic-specs', html: '<section class="wbw-section"><div class="wbw-wrap wbw-cols wbw-cols-3 wbw-features"><div><span class="wbw-icon">★</span><h3>Rápido</h3><p>Explica la primera ventaja.</p></div><div><span class="wbw-icon">♥</span><h3>Cercano</h3><p>Explica la segunda ventaja.</p></div><div><span class="wbw-icon">✓</span><h3>Fiable</h3><p>Explica la tercera ventaja.</p></div></div></section>' },
    { id: 'stats', name: 'Cifras', icon: 'ic-stats', html: '<section class="wbw-section wbw-stats"><div class="wbw-wrap wbw-cols wbw-cols-3"><div><b>250+</b><span>clientes</span></div><div><b>12</b><span>años</span></div><div><b>98 %</b><span>contentos</span></div></div></section>' },
    { id: 'quote', name: 'Cita', icon: 'ic-quote', html: '<section class="wbw-section"><blockquote class="wbw-quote"><p>«Una frase que alguien dijo y merece estar aquí.»</p><cite>— Nombre Apellido</cite></blockquote></section>' },
    { id: 'gallery', name: 'Galería', icon: 'ic-gallery', html: '<section class="wbw-section"><div class="wbw-wrap wbw-gallery"><figure><div class="wbw-ph">Imagen 1</div></figure><figure><div class="wbw-ph">Imagen 2</div></figure><figure><div class="wbw-ph">Imagen 3</div></figure><figure><div class="wbw-ph">Imagen 4</div></figure></div></section>' },
    { id: 'cta', name: 'Llamada a la acción', icon: 'ic-button', html: '<section class="wbw-cta"><div class="wbw-wrap"><h2>¿Hablamos?</h2><p>Cuéntanos qué necesitas y te contestamos enseguida.</p><a class="wbw-btn" href="#">Escríbenos</a></div></section>' },
    { id: 'button', name: 'Botón', icon: 'ic-button', html: '<p class="wbw-center"><a class="wbw-btn" href="#">Un botón</a></p>' },
    { id: 'faq', name: 'Preguntas frecuentes', icon: 'ic-accordion', html: '<section class="wbw-section"><div class="wbw-wrap wbw-faq"><h2>Preguntas frecuentes</h2><details><summary>¿Primera pregunta?</summary><p>Respuesta a la primera pregunta.</p></details><details><summary>¿Segunda pregunta?</summary><p>Respuesta a la segunda pregunta.</p></details></div></section>' },
    { id: 'contact', name: 'Formulario de contacto', icon: 'ic-dialog', html: '<section class="wbw-section"><form class="wbw-wrap wbw-form" action="#" method="post"><h2>Contacto</h2><label>Nombre<input type="text" name="nombre"></label><label>Correo<input type="email" name="correo"></label><label>Mensaje<textarea name="mensaje" rows="4"></textarea></label><button class="wbw-btn" type="submit">Enviar</button></form></section>' },
    { id: 'video', name: 'Vídeo', icon: 'ic-video', html: '<section class="wbw-section"><div class="wbw-wrap"><div class="wbw-video"><iframe src="https://www.youtube-nocookie.com/embed/" title="Vídeo" allowfullscreen></iframe></div></div></section>' },
    { id: 'divider', name: 'Separador', icon: 'ic-divider', html: '<hr class="wbw-divider">' },
    { id: 'footer', name: 'Pie de página', icon: 'ic-section', html: '<footer class="wbw-footer"><div class="wbw-wrap"><p>© ' + new Date().getFullYear() + ' · Tu nombre</p><p><a href="#">Aviso legal</a> · <a href="#">Contacto</a></p></div></footer>' },
    { id: 'image', name: 'Imagen…', icon: 'ic-image', image: true }
  ];

  function blockGrid() {
    return h('div', { class: 'wv-blocks' }, BLOCKS.map(function (b) {
      return h('button', { type: 'button', class: 'wv-block', title: b.name, onclick: function () { insertBlock(b); } }, [ic(b.icon), h('span', { text: b.name })]);
    }));
  }

  function blockMenu(anchor) {
    WB.ui.popup([{ group: 'Insertar en la página' }].concat(BLOCKS.map(function (b) {
      return { icon: b.icon, label: b.name, action: 'web-block:' + b.id };
    })), anchor);
  }
  X['web-block'] = function (id) {
    var b = BLOCKS.filter(function (x) { return x.id === id; })[0];
    if (b) insertBlock(b);
  };

  function insertBlock(b) {
    if (W.mode !== 'edit') { setMode('edit'); WB.ui.status('pasa a «Editar» para insertar; vuelve a pulsar el bloque'); return; }
    if (b.image) { addImage(false, true); return; }
    W.needs['wb-bloques.css'] = true;
    call('insert', { html: b.html, css: ['wb-bloques.css'] }).catch(WB.ui.fail);
  }

  /* ========================================================= imagenes === */

  function addImage(replace, insert) {
    return WB.invoke('pick_open', { start: W.folder }).then(function (path) {
      if (!path) return;
      if (!/\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i.test(path)) throw new Error('eso no es una imagen');
      var name = baseName(path).toLowerCase().replace(/[^a-z0-9._-]+/g, '-');
      var inside = path.replace(/\\/g, '/').toLowerCase().indexOf(W.folder.replace(/\\/g, '/').toLowerCase() + '/') === 0;
      var rel = inside ? path.replace(/\\/g, '/').slice(W.folder.length + 1) : 'img/' + name;
      var put = inside ? Promise.resolve() : WB.invoke('read_b64', { path: path }).then(function (b64) {
        return WB.invoke('web_stage_b64', { path: rel, data: b64 });
      });
      return put.then(refreshFiles).then(refreshPending).then(function () {
        if (!replace && !insert) { WB.dlg.toast('Imagen añadida: ' + rel, 'ok', 2200); return; }
        return call('root').then(function (up) {
          var src = up + rel.split('/').map(encodeURIComponent).join('/');
          if (replace) return cmd('attr', { name: 'src', value: src });
          W.needs['wb-bloques.css'] = true;
          return call('insert', { html: '<figure class="wbw-figure"><img src="' + src + '" alt=""><figcaption>Pie de foto</figcaption></figure>', css: ['wb-bloques.css'] });
        });
      });
    }).catch(WB.ui.fail);
  }

  /* ========================================================== guardar === */

  /** Los archivos de weBlogger que usa la web (efectos, bloques) van con ella. */
  function stageOwnFiles() {
    var need = Object.keys(W.needs).filter(function (f) {
      return !W.files.some(function (x) { return x.path === f; });
    });
    return need.reduce(function (p, f) {
      return p.then(function () {
        return fetch('web/' + f).then(function (r) { if (!r.ok) throw new Error('falta ' + f); return r.text(); })
          .then(function (text) { return WB.invoke('web_stage', { path: f, text: text }); });
      });
    }, Promise.resolve());
  }

  W.save = function () {
    if (!W.active) return Promise.resolve();
    var code = W.mode === 'code' && W.codeDirty ? applyCode() : Promise.resolve();
    return code.then(stagePage).then(stageOwnFiles).then(function () {
      return WB.invoke('web_pending');
    }).then(function (n) {
      if (!n) { WB.ui.status('no hay cambios que guardar'); return null; }
      WB.ui.status('guardando la web…');
      return WB.invoke('web_save', { stamp: stamp() });
    }).then(function (r) {
      if (!r) return;
      W.needs = {};
      W.dirty = {};
      return refreshFiles().then(refreshPending).then(function () {
        WB.ui.status('guardado: ' + r.written + ' archivo' + (r.written === 1 ? '' : 's') + ' en ' + W.folder);
        if (r.backup) {
          return WB.dlg.alert('Web guardada', 'Antes de guardar por primera vez se ha hecho una copia de seguridad de la carpeta entera, tal como estaba:\n\n' + r.backup, 'ok');
        }
        WB.dlg.toast('Web guardada', 'ok', 1800);
      });
    });
  };

  /* ===================================================== abrir y cerrar */

  /** Abre una carpeta como web. page: la pagina que se ve primero. */
  W.open = function (folder, page) {
    return A.confirmDiscard().then(function (ok) {
      if (!ok) return;
      if (WB.ed.idoc && A.closeDoc) A.closeDoc();
      if (!window.__TAURI_INTERNALS__) throw new Error('el modo web solo funciona en la aplicación de escritorio');
      build();
      return Promise.resolve(closing).then(function () {
        closing = null;
        return WB.invoke('web_open', { folder: folder });
      }).then(function (list) {
        W.active = true;
        W.folder = folder;
        W.files = list || [];
        W.dirty = {};
        W.needs = {};
        W.codeFile = '';
        W.codeDirty = false;
        W.sel = null;
        W.mode = 'edit';
        var first = page || (W.files.some(function (f) { return f.path === 'index.html'; }) ? 'index.html'
          : (W.files.filter(function (f) { return isHtml(f.path) && f.path.indexOf('/') < 0; })[0] || {}).path || 'index.html');
        W.page = first;
        Object.keys(modeBtns).forEach(function (k) { modeBtns[k].classList.toggle('is-active', k === 'edit'); });
        view.dataset.mode = 'edit';
        codeBox.hidden = true;
        setDevice(0);
        A.setView('web');
        view.hidden = false;
        paintFiles();
        paintInspect();
        refreshPending();
        WB.invoke('win_title', { title: baseName(folder) + ' (web) — weBlogger' }).catch(function () {});
        WB.ui.status('web abierta: ' + folder + ' · ' + W.files.length + ' archivos');
        return WB.invoke('web_mode', { edit: true }).then(function () { return load(first); });
      });
    });
  };

  /** ¿Se puede dejar la web? (cambios sin guardar). Si si, la cierra. */
  W.confirmLeave = function () {
    var code = W.mode === 'code' && W.codeDirty ? applyCode().catch(function () {}) : Promise.resolve();
    return code.then(function () { return stagePage().catch(function () {}); }).then(function () {
      return WB.invoke('web_pending').catch(function () { return 0; });
    }).then(function (n) {
      if (!n) return true;
      return WB.dlg.show({
        kind: 'ask',
        title: 'La web tiene cambios sin guardar',
        message: 'Hay ' + n + ' archivo' + (n === 1 ? '' : 's') + ' de «' + baseName(W.folder) + '» con cambios que no se han guardado.',
        buttons: [
          { id: 'cancel', label: 'Cancelar', isCancel: true },
          { id: 'no', label: 'No guardar', variant: 'danger' },
          { id: 'yes', label: 'Guardar', variant: 'primary', isDefault: true }
        ]
      }).then(function (id) {
        if (id === 'yes') return W.save().then(function () { return true; });
        return id === 'no';
      });
    }).then(function (ok) {
      if (ok) shut();
      return ok;
    });
  };

  var closing = null;

  function shut() {
    W.active = false;
    W.folder = '';
    W.dirty = {};
    W.pending = 0;
    W.codeDirty = false;
    if (frame) frame.src = 'about:blank';
    if (view) view.hidden = true;
    // abrir otra web tiene que esperar a que esta se haya cerrado en Rust
    closing = WB.invoke('web_close').catch(function () {});
    WB.ui.markDirty(false);
    WB.invoke('win_title', { title: 'weBlogger' }).catch(function () {});
  }

  W.close = function () { return A.showLibrary(); };

  function openInBrowser() {
    var p = WB.join(W.folder, W.page.replace(/\//g, '\\'));
    return WB.invoke('open_external', { path: p }).catch(WB.ui.fail);
  }

  /* ====================================== abrir una carpeta: ¿que es? === */

  W.openSmart = function (folder) {
    return WB.invoke('folder_kind', { folder: folder }).then(function (fk) {
      if (fk.kind === 'articulo') return A.openFolder(folder);
      if (fk.kind === 'web') return W.open(folder);
      if (fk.kind === 'documentos') return chooseDoc(folder, fk.docs);
      return WB.dlg.show({
        kind: 'info',
        title: 'Carpeta vacía',
        message: 'En «' + baseName(folder) + '» no hay ninguna página web ni ningún documento que se pueda abrir. ¿Empezar aquí una web nueva?',
        buttons: [{ id: 'no', label: 'No', isCancel: true }, { id: 'yes', label: 'Crear una web aquí', variant: 'primary', isDefault: true }]
      }).then(function (id) { if (id === 'yes') return createSite(folder, baseName(folder)); });
    }).catch(WB.ui.fail);
  };

  function chooseDoc(folder, docs) {
    var picked = null;
    var list = h('div', { class: 'wv-choose' }, docs.map(function (d) {
      var b = h('button', { type: 'button', class: 'wv-file', onclick: function () {
        picked = d;
        Array.prototype.forEach.call(list.children, function (c) { c.classList.toggle('is-current', c === b); });
      } }, [ic('ic-para'), h('span', { class: 'wv-file-name', text: d })]);
      return b;
    }));
    return WB.dlg.show({
      kind: 'ask',
      title: 'Documentos en la carpeta',
      message: 'En «' + baseName(folder) + '» no hay una web, pero sí ' + docs.length + ' documento' + (docs.length === 1 ? '' : 's') + '. ¿Cuál abro?',
      body: list,
      buttons: [{ id: 'cancel', label: 'Cancelar', isCancel: true }, { id: 'open', label: 'Abrir', variant: 'primary', isDefault: true }]
    }).then(function (id) {
      if (id !== 'open') return;
      var d = picked || docs[0];
      return WB.importer.openPath(WB.join(folder, d));
    });
  }

  /* ======================================================== web nueva === */

  X['new-web'] = function () {
    return A.confirmDiscard().then(function (ok) {
      if (!ok) return null;
      return WB.dlg.prompt('Sitio web nuevo', 'Nombre de la web. De él sale el nombre de la carpeta, en la biblioteca.', '', 'Por ejemplo: Panadería Sol');
    }).then(function (name) {
      if (name === null || name === undefined) return;
      name = name.trim() || 'Mi web';
      return A.freeFolder(WB.doc.slug(name)).then(function (folder) { return createSite(folder, name); });
    }).catch(WB.ui.fail);
  };

  function createSite(folder, name) {
    var esc = WB.esc;
    var files = {
      'index.html': '<!DOCTYPE html>\n<html lang="es">\n<head>\n  <meta charset="utf-8">\n  <meta name="viewport" content="width=device-width, initial-scale=1">\n  <title>' + esc(name) + '</title>\n  <link rel="stylesheet" href="css/estilos.css">\n  <link rel="stylesheet" href="wb-bloques.css">\n  <link rel="stylesheet" href="wb-efectos.css">\n  <script src="wb-efectos.js" defer></script>\n  <script src="js/app.js" defer></script>\n</head>\n<body>\n' +
        '  <header class="cabecera">\n    <a class="marca" href="index.html">' + esc(name) + '</a>\n    <nav><a href="index.html">Inicio</a> <a href="#servicios">Servicios</a> <a href="#contacto">Contacto</a></nav>\n  </header>\n' +
        '  <main>\n' +
        '    <section class="wbw-hero"><div class="wbw-wrap"><p class="wbw-kicker">Bienvenido</p><h1 class="wbw-hero-title">' + esc(name) + '</h1><p class="wbw-lead">Cuenta aquí, en una frase, de qué va tu web.</p><p><a class="wbw-btn" href="#servicios">Ver más</a></p></div></section>\n' +
        '    <section class="wbw-section" id="servicios"><div class="wbw-wrap wbw-cards"><article class="wbw-card"><h3>Primero</h3><p>Una descripción corta.</p></article><article class="wbw-card"><h3>Segundo</h3><p>Una descripción corta.</p></article><article class="wbw-card"><h3>Tercero</h3><p>Una descripción corta.</p></article></div></section>\n' +
        '    <section class="wbw-cta" id="contacto"><div class="wbw-wrap"><h2>¿Hablamos?</h2><p>Escríbenos y te contestamos enseguida.</p><a class="wbw-btn" href="mailto:hola@ejemplo.com">Escríbenos</a></div></section>\n' +
        '  </main>\n' +
        '  <footer class="wbw-footer"><div class="wbw-wrap"><p>© ' + new Date().getFullYear() + ' ' + esc(name) + '</p></div></footer>\n' +
        '</body>\n</html>\n',
      'css/estilos.css': '/* Estilos de la web. Los bloques de weBlogger usan wb-bloques.css y los\n   efectos, wb-efectos.css: lo de aqui manda sobre ellos. */\n:root { --color: #6d3fd1; --texto: #1d1b22; --fondo: #ffffff; }\nbody { margin: 0; font-family: system-ui, "Segoe UI", sans-serif; color: var(--texto); background: var(--fondo); line-height: 1.6; }\n.cabecera { display: flex; align-items: center; justify-content: space-between; gap: 20px; padding: 16px 5vw; border-bottom: 1px solid #0001; position: sticky; top: 0; background: #fffe; backdrop-filter: blur(8px); z-index: 10; }\n.marca { font-weight: 800; font-size: 1.2rem; color: var(--color); text-decoration: none; }\n.cabecera nav a { margin-left: 18px; color: inherit; text-decoration: none; }\n.cabecera nav a:hover { color: var(--color); }\n',
      'js/app.js': "// Scripts de la web. Corren en la «Vista viva» y en el navegador;\n// mientras se edita no corren, para que se guarde el HTML tal cual.\n'use strict';\n"
    };
    var paths = Object.keys(files);
    return paths.reduce(function (p, rel) {
      return p.then(function () { return WB.invoke('write_text', { path: WB.join(folder, rel.replace(/\//g, '\\')), text: files[rel] }); });
    }, Promise.resolve()).then(function () {
      return ['wb-bloques.css', 'wb-efectos.css', 'wb-efectos.js'].reduce(function (p, f) {
        return p.then(function () {
          return fetch('web/' + f).then(function (r) { return r.ok ? r.text() : ''; }).then(function (t) {
            if (t) return WB.invoke('write_text', { path: WB.join(folder, f), text: t });
          });
        });
      }, Promise.resolve());
    }).then(function () { return W.open(folder); });
  }

  /* ================================================= el resto de la app == */

  // Guardar, Cerrar y Subir con la web abierta
  var baseSave = X.save, baseClose = X.close;
  X.save = function () { return W.active ? W.save() : baseSave.apply(this, arguments); };
  X.close = function () { return W.active ? W.close() : baseClose.apply(this, arguments); };
  var baseUploadFolder = WB.uploadFolder;
  WB.uploadFolder = function () {
    if (W.active) return W.folder;
    return baseUploadFolder ? baseUploadFolder() : (WB.doc && WB.doc.s && WB.doc.s.path);
  };
  ['web-upload', 'web-zip'].forEach(function (name) {
    var base = X[name];
    if (!base) return;
    X[name] = function () {
      if (!W.active) return base.apply(this, arguments);
      // lo que se sube es lo guardado: antes, guardar
      var args = arguments, self = this;
      return stagePage().then(function () { return WB.invoke('web_pending'); }).then(function (n) {
        if (!n) return base.apply(self, args);
        return WB.dlg.confirm('Guardar antes', 'La web tiene cambios sin guardar y se sube lo que está guardado. ¿Guardar ahora?').then(function (yes) {
          return (yes ? W.save() : Promise.resolve()).then(function () { return base.apply(self, args); });
        });
      });
    };
  });

  WB.ui.checks.webmode = function (v) { return W.active && W.mode === v; };
})();
