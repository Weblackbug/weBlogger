/* ==========================================================================
   weBlogger - actualizaciones.

   Al arrancar (una vez al dia, se puede desactivar en Ayuda) y con
   «Ayuda > Buscar actualizaciones…» se lee la ultima version publicada en
   https://www.canalinformatika.es/weblogger/version.json. Si hay una nueva se ensenan sus novedades y, si se
   quiere, se descarga (con su barra de avance y comprobando su huella
   SHA-256), se cierra weBlogger, se instala y se vuelve a abrir.
   La parte que habla con la red y con Windows esta en src-tauri/src/actualizar.rs.
   ========================================================================== */
(function () {
  'use strict';

  var h = WB.panels.h;
  var K_AUTO = 'Update Auto', K_LAST = 'Update Last', K_SKIP = 'Update Skip';
  var DAY = 20 * 3600 * 1000;
  var busy = false;
  var onProgress = null;

  WB.listen('wb-update-progress', function (ev) { if (onProgress) onProgress(ev.payload || {}); });

  function mb(n) { return (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; }
  function fecha(iso) {
    if (!iso) return '';
    try { return new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return iso.slice(0, 10); }
  }

  /** Las notas de la version (Markdown sencillo) como lista. */
  function notesEl(text) {
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) return h('p', { class: 'pnote', text: 'Sin notas para esta versión.' });
    var items = lines.map(function (l) {
      return h('li', { text: l.replace(/^[-*•]\s+/, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') });
    });
    return h('ul', { class: 'upd-notes' }, items);
  }

  /** Busca. manual: lo ha pedido la persona (dice tambien si esta al dia). */
  function check(manual) {
    if (busy) return Promise.resolve();
    if (!WB.isDesktop) {
      if (manual) WB.dlg.alert('Actualizaciones', 'Las actualizaciones son de la aplicación de escritorio.');
      return Promise.resolve();
    }
    busy = true;
    if (manual) WB.ui.status('buscando actualizaciones…');
    WB.cfg.set(K_LAST, String(Date.now()));
    return WB.invoke('update_check').then(function (info) {
      if (!info.newer) {
        if (manual) WB.dlg.alert('Actualizaciones', 'Tienes la última versión de weBlogger (' + info.current + ').', 'ok');
        else WB.ui.status('weBlogger está al día (' + info.current + ')');
        return;
      }
      if (!manual && WB.cfg.get(K_SKIP, '') === info.latest) return;
      return offer(info, manual);
    }).catch(function (e) {
      if (manual) WB.ui.fail(e);
    }).then(function () { busy = false; });
  }

  function offer(info, manual) {
    var can = !!info.asset && info.mode !== 'dev';
    var body = h('div', { class: 'upd-box' }, [
      h('p', { class: 'upd-vers' }, [
        h('span', { text: 'Tienes la ' + info.current }), h('b', { text: '→  ' + info.latest }),
        info.published ? h('small', { text: 'publicada el ' + fecha(info.published) }) : null
      ]),
      h('h4', { class: 'upd-head', text: 'Novedades' }),
      notesEl(info.notes),
      h('p', { class: 'pnote', text: info.mode === 'dev'
        ? 'Estás en desarrollo: compila la versión nueva en lugar de instalarla.'
        : !info.asset ? 'Esta versión no trae el archivo para tu instalación: descárgala desde la web.'
        : (isMsi(info) ? 'Se descargará el instalador (' : 'Se descargará el ejecutable nuevo (') + mb(info.asset.size) + '), se comprobará que es el publicado y weBlogger se reiniciará con la versión nueva.' })
    ]);
    var buttons = [];
    if (!manual) buttons.push({ id: 'skip', label: 'Omitir esta versión' });
    buttons.push({ id: 'page', label: 'Ver la web' }, { id: 'later', label: 'Más tarde', isCancel: true });
    if (can) buttons.push({ id: 'go', label: 'Actualizar ahora', variant: 'primary', isDefault: true });
    return WB.dlg.show({ kind: 'info', title: 'Hay una versión nueva: ' + info.title, wide: 560, body: body, buttons: buttons }).then(function (id) {
      if (id === 'skip') { WB.cfg.set(K_SKIP, info.latest); WB.ui.status('no se volverá a avisar de la ' + info.latest); }
      else if (id === 'page') WB.invoke('update_open_page', { url: info.page }).catch(WB.ui.fail);
      else if (id === 'go') return install(info);
    });
  }

  function install(info) {
    return WB.app.confirmDiscard().then(function (ok) {
      if (!ok) return;
      var bar = h('progress', { class: 'upd-bar', max: 100, value: 0 });
      var txt = h('p', { class: 'upd-txt', text: 'Conectando…' });
      var body = h('div', { class: 'upd-box' }, [bar, txt]);
      var finished = false;
      onProgress = function (p) {
        var total = p.total || info.asset.size || 0;
        if (total) bar.value = Math.min(100, p.got / total * 100);
        txt.textContent = 'Descargando ' + info.asset.name + ' · ' + mb(p.got || 0) + (total ? ' de ' + mb(total) : '');
      };
      var dlg = WB.dlg.show({ kind: 'info', title: 'Descargando weBlogger ' + info.latest, wide: 480, body: body, buttons: [{ id: 'cancel', label: 'Cancelar', isCancel: true }] });
      dlg.then(function () { if (!finished) WB.invoke('update_cancel'); });
      var closeDlg = function () {
        finished = true;
        var b = body.closest('.dialog');
        var btn = b && b.querySelector('.dialog-foot .btn');
        if (btn) btn.click();
        return dlg;
      };
      return WB.invoke('update_download', { url: info.asset.url, name: info.asset.name, size: info.asset.size, sha256: info.asset.sha256 || null }).then(function (path) {
        onProgress = null;
        return closeDlg().then(function () { return ready(info, path); });
      }, function (e) {
        onProgress = null;
        var cancelled = finished === false && /cancelada/.test(String(e));
        if (!finished) closeDlg();
        if (!cancelled) WB.ui.fail(e); else WB.ui.status('descarga cancelada');
      });
    });
  }

  // el asset es un instalador .msi; si no, es el ejecutable, que se sustituye
  function isMsi(info) { return !!info.asset && /\.msi$/i.test(info.asset.name); }

  function ready(info, path) {
    var msi = isMsi(info);
    return WB.dlg.show({
      kind: 'ok', title: 'weBlogger ' + info.latest + ' está listo',
      message: (msi
        ? 'Se cerrará weBlogger, se instalará la versión nueva (Windows puede pedirte permiso) y se volverá a abrir.'
        : info.mode === 'msi'
          ? 'Se cerrará weBlogger, se sustituirá su ejecutable por el nuevo y se volverá a abrir. Si está en Archivos de programa, Windows te pedirá permiso; si dices que no, se abrirá la versión que tenías.'
          : 'Se cerrará weBlogger, se sustituirá el ejecutable por el nuevo y se volverá a abrir.') +
        (info.asset.sha256 ? ' La descarga coincide con la publicada (SHA-256).' : ''),
      buttons: [{ id: 'later', label: 'Más tarde', isCancel: true }, { id: 'go', label: 'Instalar y reiniciar', variant: 'primary', isDefault: true }]
    }).then(function (id) {
      if (id !== 'go') { WB.ui.status('la actualización está descargada: vuelve a «Buscar actualizaciones» para instalarla'); return; }
      // si guardar los ajustes falla, se instala igual
      return Promise.resolve().then(function () { return WB.cfg.save(); }).catch(function () {}).then(function () {
        return WB.invoke('update_apply', { path: path });
      }).catch(WB.ui.fail);
    });
  }

  /* ---- menu y arranque ---- */

  WB.actions['update-check'] = function () { WB.ui.closeMenus(); return check(true); };
  WB.actions['update-auto'] = function () {
    var on = WB.cfg.get(K_AUTO, 'true') === 'false';
    WB.cfg.set(K_AUTO, on ? 'true' : 'false');
    WB.ui.status(on ? 'se buscarán actualizaciones al arrancar' : 'no se buscarán actualizaciones al arrancar');
  };
  WB.ui.checks.updauto = function () { return WB.cfg.get(K_AUTO, 'true') !== 'false'; };

  // una vez al dia, unos segundos despues de arrancar y sin molestar a un dialogo abierto
  function auto() {
    if (!WB.isDesktop || WB.cfg.get(K_AUTO, 'true') === 'false') return;
    if (Date.now() - (parseInt(WB.cfg.get(K_LAST, '0'), 10) || 0) < DAY) return;
    if (!document.getElementById('dialogLayer').hidden) { setTimeout(auto, 30000); return; }
    check(false);
  }
  setTimeout(auto, 8000);

  WB.update = { check: check };
})();
