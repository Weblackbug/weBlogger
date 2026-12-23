/* ==========================================================================
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
   weBlogger - subir la web.

   «Subir web» manda la carpeta abierta (la web o el articulo guardado) a un
   servidor FTP, FTPS o SFTP, con su barra de avance y un boton para parar.
   «Guardar web en ZIP» la mete en un ZIP listo para subir a mano.
   Los datos del servidor (no la contrasena) se recuerdan en Setup.cfg; la
   contrasena, si se pide, la guarda Windows en su Administrador de
   credenciales. La parte de red esta en src-tauri/src/subir.rs.

   Ganchos:
     WB.uploadFolder()  carpeta que se sube (el modo web lo sustituye).
     WB.actions['web-upload'], WB.actions['web-zip'].
   ========================================================================== */
(function () {
  'use strict';

  var WB = window.WB;
  var K_CFG = 'Web Upload';
  var PORTS = { ftp: 21, ftps: 21, sftp: 22 };
  var onProgress = null;

  WB.uploadFolder = WB.uploadFolder || function () { return WB.doc && WB.doc.s && WB.doc.s.path; };

  WB.listen('wb-subir', function (ev) { if (onProgress) onProgress(ev.payload || {}); });

  /* ---- utilidades ---- */

  function h(tag, props, kids) {
    if (WB.panels && WB.panels.h) return WB.panels.h(tag, props, kids);
    var n = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === 'class') n.className = props[k];
      else if (k === 'text') n.textContent = props[k];
      else n[k] = props[k];
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }

  function msg(e) { return (e && e.message) ? e.message : String(e); }
  function baseName(p) { return String(p || '').replace(/[\\/]+$/, '').split(/[\\/]/).pop(); }
  function dirName(p) { return String(p || '').replace(/[\\/]+$/, '').replace(/[\\/][^\\/]*$/, ''); }
  function mb(n) {
    n = n || 0;
    return n >= 1048576 ? (n / 1048576).toFixed(1).replace('.', ',') + ' MB' : (n / 1024).toFixed(0) + ' KB';
  }
  function closeMenus() { if (WB.ui.closeMenus) WB.ui.closeMenus(); }

  /** Ultimos datos del servidor: se guardan como JSON codificado (el ';' de
      Setup.cfg empieza un comentario y cortaria el valor). */
  function loadCfg() {
    var raw = WB.cfg.get(K_CFG, '');
    var o = {};
    if (raw) {
      try { o = JSON.parse(decodeURIComponent(raw)) || {}; } catch (e) { o = {}; }
    }
    return {
      proto: PORTS[o.proto] ? o.proto : 'ftp',
      host: o.host || '',
      port: o.port || '',
      user: o.user || '',
      dir: o.dir || '/',
      remember: o.remember !== false,
      password: ''
    };
  }

  function saveCfg(st) {
    WB.cfg.set(K_CFG, encodeURIComponent(JSON.stringify({
      proto: st.proto, host: st.host, port: st.port, user: st.user, dir: st.dir, remember: st.remember
    })));
  }

  /** Lo que se manda a Rust (struct Servidor). */
  function server(st) {
    var port = parseInt(st.port, 10);
    return {
      proto: st.proto,
      host: st.host,
      port: port > 0 && port < 65536 ? port : null,
      user: st.user,
      remote_dir: st.dir || '/'
    };
  }

  function invalid(st) {
    if (!st.host) return 'Escribe el nombre del servidor (por ejemplo ftp.midominio.com).';
    if (!st.user) return 'Escribe el usuario del servidor.';
    var p = String(st.port || '').trim();
    if (p && !(parseInt(p, 10) > 0 && parseInt(p, 10) < 65536)) return 'El puerto tiene que ser un número entre 1 y 65535.';
    return '';
  }

  /* ---- dialogo de datos ---- */

  function field(label, control, wide) {
    return h('label', { class: 'field' + (wide ? ' c2' : '') }, [h('span', { text: label }), control]);
  }

  function ask(folder, st) {
    var proto = h('select', { class: 'input' }, [
      h('option', { value: 'ftp', text: 'FTP' }),
      h('option', { value: 'ftps', text: 'FTPS (FTP seguro)' }),
      h('option', { value: 'sftp', text: 'SFTP (por SSH)' })
    ]);
    proto.value = st.proto;
    var host = h('input', { class: 'input', type: 'text', value: st.host, placeholder: 'ftp.midominio.com', spellcheck: false });
    var port = h('input', { class: 'input', type: 'number', min: 1, max: 65535, value: st.port || PORTS[st.proto], placeholder: String(PORTS[st.proto]) });
    var user = h('input', { class: 'input', type: 'text', value: st.user, spellcheck: false, autocomplete: 'off' });
    var pass = h('input', { class: 'input', type: 'password', value: st.password || '', autocomplete: 'off' });
    var dir = h('input', { class: 'input', type: 'text', value: st.dir, placeholder: '/public_html', spellcheck: false });
    var remember = h('input', { type: 'checkbox' });
    remember.checked = st.remember;

    var note = h('p', { class: 'upd-txt', text: '' });
    var test = h('button', { class: 'btn', type: 'button', text: 'Probar conexión' });
    var forget = h('button', { class: 'btn btn-ghost', type: 'button', text: 'Olvidar contraseña' });
    forget.hidden = true;

    function read() {
      st.proto = proto.value;
      st.host = host.value.trim();
      st.port = String(port.value || '').trim();
      st.user = user.value.trim();
      st.password = pass.value;
      st.dir = dir.value.trim() || '/';
      st.remember = remember.checked;
      return st;
    }

    function say(text, kind) {
      note.textContent = text;
      note.style.color = kind === 'error' ? 'var(--danger)' : kind === 'ok' ? 'var(--ok)' : '';
    }

    // ¿hay contrasena guardada para estos datos?
    var hasPass = false;
    function checkSaved() {
      read();
      if (!st.host || !st.user) { hasPass = false; pass.placeholder = ''; forget.hidden = true; return; }
      WB.invoke('upload_has_password', { server: server(st) }).then(function (yes) {
        hasPass = !!yes;
        pass.placeholder = yes ? 'guardada' : '';
        forget.hidden = !yes && st.proto !== 'sftp';
      }, function () { hasPass = false; });
    }

    var lastProto = st.proto;
    proto.addEventListener('change', function () {
      var p = String(port.value || '').trim();
      if (!p || p === String(PORTS[lastProto])) port.value = PORTS[proto.value];
      port.placeholder = String(PORTS[proto.value]);
      lastProto = proto.value;
      checkSaved();
    });
    [host, port, user].forEach(function (i) { i.addEventListener('change', checkSaved); });

    test.addEventListener('click', function () {
      read();
      var bad = invalid(st);
      if (bad) { say(bad, 'error'); return; }
      if (!st.password && !hasPass) { say('Escribe la contraseña.', 'error'); pass.focus(); return; }
      test.disabled = true;
      say('Probando la conexión con ' + st.host + '…');
      WB.invoke('upload_test', { server: server(st), password: st.password || null }).then(function (r) {
        say(String(r).replace(/^./, function (c) { return c.toUpperCase(); }), 'ok');
      }, function (e) {
        say(msg(e).replace(/^./, function (c) { return c.toUpperCase(); }), 'error');
      }).then(function () { test.disabled = false; });
    });

    forget.addEventListener('click', function () {
      read();
      WB.invoke('upload_forget', { server: server(st) }).then(function () {
        hasPass = false;
        pass.placeholder = '';
        forget.hidden = true;
        say(st.proto === 'sftp' ? 'Contraseña y huella del servidor olvidadas.' : 'Contraseña olvidada.', 'ok');
      }, function (e) { say(msg(e), 'error'); });
    });

    var row = h('div', { class: 'c2' }, [test, forget]);
    row.style.display = 'flex';
    row.style.gap = '8px';
    row.style.alignItems = 'center';
    row.style.flexWrap = 'wrap';

    var body = h('div', { class: 'wb-form2' }, [
      h('p', { class: 'pnote', text: 'Se subirá todo lo que hay en ' + folder + ' (menos las copias de seguridad y los archivos ocultos).' }),
      field('Protocolo', proto),
      field('Puerto', port),
      field('Servidor', host, true),
      field('Usuario', user),
      field('Contraseña', pass),
      field('Carpeta remota', dir, true),
      h('label', { class: 'field check c2' }, [remember, h('span', { text: 'Recordar la contraseña (la guarda Windows, no weBlogger)' })]),
      row,
      h('div', { class: 'c2' }, [note])
    ]);

    checkSaved();
    // despues del foco que pone el dialogo en su boton por defecto
    setTimeout(function () { (st.host ? (st.user ? pass : user) : host).focus(); }, 40);

    return WB.dlg.show({
      kind: 'info',
      title: 'Subir web: ' + baseName(folder),
      wide: 520,
      body: body,
      buttons: [
        { id: 'cancel', label: 'Cancelar', isCancel: true },
        { id: 'go', label: 'Subir', variant: 'primary', isDefault: true }
      ]
    }).then(function (id) {
      read();
      if (id !== 'go') { saveCfg(st); return; }
      var bad = invalid(st) || (!st.password && !hasPass ? 'Escribe la contraseña.' : '');
      if (bad) { WB.ui.fail(bad); return ask(folder, st); }
      saveCfg(st);
      return send(folder, st);
    });
  }

  /* ---- subida con su avance ---- */

  function send(folder, st) {
    var bar = h('progress', { class: 'upd-bar', max: 100, value: 0 });
    var count = h('p', { class: 'upd-txt', text: 'Conectando con ' + st.host + '…' });
    var file = h('p', { class: 'upd-txt', text: '' });
    file.style.whiteSpace = 'nowrap';
    file.style.overflow = 'hidden';
    file.style.textOverflow = 'ellipsis';
    var body = h('div', { class: 'upd-box' }, [bar, count, file]);
    var finished = false;

    onProgress = function (p) {
      var total = p.total || 0;
      if (total) bar.value = Math.min(100, (p.done || 0) / total * 100);
      count.textContent = (p.done || 0) + ' de ' + total + ' archivos · ' + mb(p.bytes);
      file.textContent = p.file || '';
    };

    var dlg = WB.dlg.show({
      kind: 'info', title: 'Subiendo ' + baseName(folder) + ' a ' + st.host, wide: 480, body: body,
      buttons: [{ id: 'stop', label: 'Parar', variant: 'danger', isCancel: true }]
    });
    dlg.then(function () {
      if (!finished) {
        WB.invoke('upload_cancel').catch(function () {});
        WB.ui.status('parando la subida…');
      }
    });
    function closeDlg() {
      finished = true;
      onProgress = null;
      var b = body.closest('.dialog');
      var btn = b && b.querySelector('.dialog-foot .btn');
      if (btn) btn.click();
      return dlg;
    }

    return WB.invoke('upload_send', {
      server: server(st), password: st.password || null, remember: !!st.remember, folder: folder
    }).then(function (summary) {
      var wasOpen = !finished;
      return (wasOpen ? closeDlg() : Promise.resolve()).then(function () {
        var text = String(summary).replace(/^./, function (c) { return c.toUpperCase(); });
        WB.ui.status(String(summary));
        WB.dlg.toast(text, 'ok', 5000);
      });
    }, function (e) {
      var m = msg(e);
      var wasOpen = !finished;
      return (wasOpen ? closeDlg() : Promise.resolve()).then(function () {
        if (/^subida parada/.test(m)) { WB.ui.status(m); return; }
        // el fallo se ensena y se vuelve a los datos para poder corregirlos
        return WB.dlg.alert('No se pudo subir la web', m.replace(/^./, function (c) { return c.toUpperCase(); }), 'error').then(function () {
          if (/contraseña/.test(m)) st.password = '';
          return ask(folder, st);
        });
      });
    });
  }

  /* ---- acciones ---- */

  WB.actions['web-upload'] = function () {
    closeMenus();
    var folder = WB.uploadFolder();
    if (!folder) { WB.ui.fail('Abre primero una web o un artículo guardado'); return; }
    return ask(folder, loadCfg()).catch(WB.ui.fail);
  };

  WB.actions['web-zip'] = function () {
    closeMenus();
    var folder = WB.uploadFolder();
    if (!folder) { WB.ui.fail('Abre primero una web o un artículo guardado'); return; }
    var name = baseName(folder) || 'web';
    return WB.invoke('pick_save', { name: name + '.zip', ext: 'zip', start: dirName(folder) || null }).then(function (dest) {
      if (!dest) return;
      WB.ui.status('haciendo el ZIP de ' + name + '…');
      return WB.invoke('upload_zip', { folder: folder, dest: dest }).then(function (n) {
        WB.ui.status('ZIP guardado en ' + dest);
        WB.dlg.toast('ZIP listo: ' + n + (n === 1 ? ' archivo' : ' archivos'), 'ok', 4000);
      });
    }).catch(WB.ui.fail);
  };
})();
