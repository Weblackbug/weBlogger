/* ==========================================================================
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
   weBlogger - marco del modo web.

   Va inyectado (lo pone src-tauri/src/web.rs) en cada pagina de la web que se
   esta editando y habla con la aplicacion por postMessage, porque la web se
   sirve desde otro origen (wbweb.localhost) y la aplicacion no puede tocar su
   documento directamente.

   En edicion: el cuerpo se puede escribir, un clic selecciona un elemento
   (marco violeta), Ctrl+clic en un enlace va a esa pagina, y la aplicacion le
   pide cosas: el HTML para guardar, poner un efecto, insertar un bloque...
   En la vista viva (los scripts de la web corren) solo dice en que pagina esta.

   Todo lo que pone este marco (su script, su estilo, sus atributos data-wb*)
   se quita al sacar el HTML: lo que se guarda es la pagina tal cual.
   ========================================================================== */
(function () {
  'use strict';

  if (window.__wbMarco) return;
  window.__wbMarco = true;
  if (window.parent === window) return;   // abierta fuera de weBlogger

  var MINE_ATTR = ['data-wbsel', 'data-wbhov'];
  var edit = false, sel = null, hov = null, quiet = 0, dirtySent = false, bodyAttrs = null;

  function post(msg) { try { window.parent.postMessage(msg, '*'); } catch (e) { /* nada */ } }

  /* ------------------------------------------------------------ rutas --- */

  /** De esta pagina a la raiz de la web: '' o '../' o '../../'... */
  function toRoot() {
    var parts = decodeURIComponent(location.pathname).replace(/^\/+/, '').split('/');
    var n = Math.max(0, parts.length - 1), s = '';
    for (var i = 0; i < n; i++) s += '../';
    return s;
  }

  function pagePath() {
    var p = decodeURIComponent(location.pathname).replace(/^\/+/, '');
    if (!p || /\/$/.test(p)) p += 'index.html';
    return p;
  }

  /* ------------------------------------------------------- silencioso --- */

  // los cambios que hace el propio marco (marcos de seleccion, etc.) no
  // cuentan como cambios de la pagina
  function q(fn) { quiet++; try { return fn(); } finally { setTimeout(function () { quiet--; }, 0); } }

  function changed() {
    if (dirtySent) return;
    dirtySent = true;
    post({ wb: 'dirty', path: pagePath() });
  }

  var mo = new MutationObserver(function (list) {
    if (quiet || !edit) return;
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      if (m.type === 'attributes' && (MINE_ATTR.indexOf(m.attributeName) > -1 || (m.target === document.body && (m.attributeName === 'contenteditable' || m.attributeName === 'spellcheck')))) continue;
      if (isMine(m.target)) continue;
      changed();
      return;
    }
  });

  function isMine(n) {
    for (; n; n = n.parentNode) if (n.id === 'wb-marco' || n.id === 'wb-marco-css') return true;
    return false;
  }

  /* ------------------------------------------------------------ estilo -- */

  function addStyle() {
    if (document.getElementById('wb-marco-css')) return;
    var st = document.createElement('style');
    st.id = 'wb-marco-css';
    st.textContent =
      '[data-wbhov]{outline:1px dashed rgba(150,110,240,.75)!important;outline-offset:1px!important}' +
      '[data-wbsel]{outline:2px solid #8a5ad6!important;outline-offset:2px!important}' +
      'body[contenteditable]{outline:none!important}' +
      'body[contenteditable] a{cursor:text}' +
      // en edicion los efectos de scroll se ven sin esperar al scroll
      '.wbfx-scroll{animation-play-state:running!important}';
    (document.head || document.documentElement).appendChild(st);
  }

  /* --------------------------------------------------------- seleccion -- */

  function describe(el) {
    if (!el) return null;
    var path = [], n = el;
    while (n && n.nodeType === 1 && n !== document.documentElement) {
      var s = n.tagName.toLowerCase();
      if (n.id) s += '#' + n.id;
      else if (n.classList.length) s += '.' + Array.prototype.filter.call(n.classList, function (c) { return c.indexOf('wbfx-') !== 0; }).slice(0, 2).join('.');
      path.unshift(s.replace(/\.$/, ''));
      n = n.parentElement;
    }
    var cls = Array.prototype.slice.call(el.classList);
    return {
      tag: el.tagName.toLowerCase(),
      id: el.id || '',
      cls: cls.filter(function (c) { return c.indexOf('wbfx-') !== 0; }).join(' '),
      fx: cls.filter(function (c) { return c.indexOf('wbfx-') === 0 && c !== 'wbfx-in'; }).join(' '),
      path: path.join(' › '),
      text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120),
      src: el.getAttribute('src') || '',
      href: el.getAttribute('href') || '',
      alt: el.getAttribute('alt') || '',
      style: el.getAttribute('style') || '',
      isBody: el === document.body
    };
  }

  function select(el) {
    q(function () {
      if (sel && sel !== el) sel.removeAttribute('data-wbsel');
      sel = el && el !== document.documentElement ? el : null;
      if (sel && sel !== document.body) sel.setAttribute('data-wbsel', '');
    });
    post({ wb: 'sel', info: describe(sel) });
  }

  function hover(el) {
    if (el === hov) return;
    q(function () {
      if (hov) hov.removeAttribute('data-wbhov');
      hov = el && el !== document.body && el !== document.documentElement && el !== sel ? el : null;
      if (hov) hov.setAttribute('data-wbhov', '');
    });
  }

  /* ------------------------------------------------------------ edicion - */

  function setEdit(on) {
    edit = !!on;
    if (!document.body) return;
    q(function () {
      if (on) {
        if (!bodyAttrs) bodyAttrs = { ce: document.body.getAttribute('contenteditable'), sp: document.body.getAttribute('spellcheck') };
        document.body.setAttribute('contenteditable', 'true');
        document.body.setAttribute('spellcheck', 'true');
        addStyle();
        Array.prototype.forEach.call(document.querySelectorAll('.wbfx-scroll'), function (e) { e.classList.add('wbfx-in'); });
      }
    });
  }

  document.addEventListener('click', function (ev) {
    if (!edit) return;
    var a = ev.target.closest && ev.target.closest('a[href]');
    if (a && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      post({ wb: 'nav', href: a.href });
      return;
    }
    if (a) ev.preventDefault();
    select(ev.target.nodeType === 1 ? ev.target : ev.target.parentElement);
  }, true);

  document.addEventListener('submit', function (ev) { if (edit) ev.preventDefault(); }, true);

  document.addEventListener('mousemove', function (ev) {
    if (edit) hover(ev.target.nodeType === 1 ? ev.target : null);
  }, true);
  document.addEventListener('mouseleave', function () { hover(null); }, true);

  document.addEventListener('keydown', function (ev) {
    var k = (ev.key || '').toLowerCase();
    if ((ev.ctrlKey || ev.metaKey) && k === 's') { ev.preventDefault(); post({ wb: 'key', key: 'save' }); }
    if (ev.key === 'Escape' && edit) select(null);
  }, true);

  /* ------------------------------------------------- sacar el HTML ------ */

  function doctype() {
    var d = document.doctype;
    if (!d) return '';
    var s = '<!DOCTYPE ' + d.name;
    if (d.publicId) s += ' PUBLIC "' + d.publicId + '"';
    if (d.systemId) s += (d.publicId ? '' : ' SYSTEM') + ' "' + d.systemId + '"';
    return s + '>\n';
  }

  function serialize() {
    var root = document.documentElement.cloneNode(true);
    Array.prototype.forEach.call(root.querySelectorAll('#wb-marco, #wb-marco-css'), function (e) { e.parentNode.removeChild(e); });
    MINE_ATTR.forEach(function (a) {
      Array.prototype.forEach.call(root.querySelectorAll('[' + a + ']'), function (e) { e.removeAttribute(a); });
    });
    Array.prototype.forEach.call(root.querySelectorAll('.wbfx-in'), function (e) {
      e.classList.remove('wbfx-in');
      if (!e.getAttribute('class')) e.removeAttribute('class');
    });
    var body = root.querySelector('body');
    if (body && bodyAttrs) {
      if (bodyAttrs.ce === null) body.removeAttribute('contenteditable'); else body.setAttribute('contenteditable', bodyAttrs.ce);
      if (bodyAttrs.sp === null) body.removeAttribute('spellcheck'); else body.setAttribute('spellcheck', bodyAttrs.sp);
    }
    return doctype() + root.outerHTML + '\n';
  }

  /* ------------------------------------------- lo que pone weBlogger ---- */

  /** Enlaza en <head> una hoja (o script) de la raiz de la web si no esta. */
  function ensureLink(file) {
    var isJs = /\.js$/.test(file);
    var want = toRoot() + file;
    var sel0 = isJs ? 'script[src]' : 'link[rel~="stylesheet"][href]';
    var have = Array.prototype.some.call(document.querySelectorAll(sel0), function (e) {
      return (e.getAttribute(isJs ? 'src' : 'href') || '').split('?')[0].replace(/^.*\//, '') === file;
    });
    if (have) return false;
    var head = document.head || document.documentElement;
    var el = document.createElement(isJs ? 'script' : 'link');
    if (isJs) { el.setAttribute('src', want); el.setAttribute('defer', ''); }
    else { el.setAttribute('rel', 'stylesheet'); el.setAttribute('href', want); }
    head.appendChild(document.createTextNode('  '));
    head.appendChild(el);
    head.appendChild(document.createTextNode('\n'));
    return true;
  }

  function replay(el) {
    if (!el) return;
    q(function () {
      var c = el.getAttribute('class') || '';
      el.setAttribute('class', c.replace(/\bwbfx-[\w-]+/g, '').trim());
      void el.offsetWidth;
      el.setAttribute('class', c);
    });
  }

  /** Donde va un bloque nuevo: despues del seleccionado, o al final del contenido. */
  function insertAt(node, where) {
    var t = sel && sel !== document.body ? sel : null;
    if (t && where === 'inside') { t.appendChild(node); return; }
    if (t && where === 'before') { t.parentNode.insertBefore(node, t); return; }
    if (t) { t.parentNode.insertBefore(node, t.nextSibling); return; }
    var host = document.querySelector('main') || document.body;
    var last = host.lastElementChild;
    while (last && /^(SCRIPT|NOSCRIPT|TEMPLATE)$/.test(last.tagName)) last = last.previousElementSibling;
    host.insertBefore(node, last ? last.nextSibling : host.firstChild);
  }

  var CMDS = {
    get: function () { return serialize(); },
    path: function () { return pagePath(); },
    exec: function (a) {
      window.focus();
      try { document.execCommand('styleWithCSS', false, false); } catch (e) { /* nada */ }
      return document.execCommand(a.name, false, a.value === undefined ? null : a.value);
    },
    fx: function (a) {
      if (!sel || sel === document.body) throw new Error('selecciona primero un elemento de la página');
      ensureLink('wb-efectos.css');
      if (/wbfx-scroll/.test(a.cls) || a.js) ensureLink('wb-efectos.js');
      var keep = Array.prototype.filter.call(sel.classList, function (c) { return c.indexOf('wbfx-') !== 0; });
      sel.setAttribute('class', keep.concat(String(a.cls).split(/\s+/).filter(Boolean)).join(' '));
      if (/wbfx-scroll/.test(a.cls)) q(function () { sel.classList.add('wbfx-in'); });
      replay(sel);
      changed();
      return describe(sel);
    },
    variant: function (a) {
      if (!sel || sel === document.body) throw new Error('selecciona primero un elemento de la página');
      (a.remove || []).forEach(function (c) { if (c !== a.cls) sel.classList.remove(c); });
      if (a.cls) sel.classList.toggle(a.cls);
      replay(sel);
      changed();
      return describe(sel);
    },
    'fx-clear': function () {
      if (!sel) return null;
      var keep = Array.prototype.filter.call(sel.classList, function (c) { return c.indexOf('wbfx-') !== 0; });
      if (keep.length) sel.setAttribute('class', keep.join(' ')); else sel.removeAttribute('class');
      changed();
      return describe(sel);
    },
    replay: function () { replay(sel); return true; },
    insert: function (a) {
      (a.css || []).forEach(ensureLink);
      var tpl = document.createElement('template');
      tpl.innerHTML = a.html;
      var first = tpl.content.firstElementChild;
      var frag = tpl.content;
      insertAt(frag, a.where);
      if (first) {
        if (first.classList && Array.prototype.some.call(first.querySelectorAll('.wbfx-scroll'), function () { return true; })) ensureLink('wb-efectos.js');
        q(function () { Array.prototype.forEach.call(first.querySelectorAll('.wbfx-scroll'), function (e) { e.classList.add('wbfx-in'); }); });
        select(first);
        first.scrollIntoView({ block: 'center', behavior: 'smooth' });
      }
      changed();
      return true;
    },
    delete: function () {
      if (!sel || sel === document.body) return false;
      var next = sel.nextElementSibling || sel.previousElementSibling || sel.parentElement;
      sel.parentNode.removeChild(sel);
      sel = null;
      select(next && next !== document.documentElement ? next : null);
      changed();
      return true;
    },
    parent: function () {
      if (sel && sel.parentElement && sel !== document.body) select(sel.parentElement);
      return describe(sel);
    },
    dup: function () {
      if (!sel || sel === document.body) return false;
      var c = sel.cloneNode(true);
      c.removeAttribute('data-wbsel');
      if (c.id) c.removeAttribute('id');
      sel.parentNode.insertBefore(c, sel.nextSibling);
      select(c);
      changed();
      return true;
    },
    up: function () {
      if (!sel || !sel.previousElementSibling) return false;
      sel.parentNode.insertBefore(sel, sel.previousElementSibling);
      changed();
      return true;
    },
    down: function () {
      if (!sel || !sel.nextElementSibling) return false;
      sel.parentNode.insertBefore(sel.nextElementSibling, sel);
      changed();
      return true;
    },
    deselect: function () { select(null); return true; },
    pick: function (a) { var el = document.querySelector(a.css); if (el) select(el); return describe(el); },
    attr: function (a) {
      if (!sel) throw new Error('selecciona primero un elemento de la página');
      if (a.value === null || a.value === '') sel.removeAttribute(a.name); else sel.setAttribute(a.name, a.value);
      changed();
      return describe(sel);
    },
    root: function () { return toRoot(); },
    saved: function () { dirtySent = false; return true; },
    scroll: function (a) { if (a && typeof a.y === 'number') window.scrollTo(0, a.y); return window.scrollY; }
  };

  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent) return;
    var m = ev.data;
    if (!m || m.wb !== 'cmd') return;
    var out = { wb: 'reply', id: m.id };
    try {
      if (m.cmd === 'mode') { setEdit(m.arg && m.arg.edit); out.value = true; }
      else if (CMDS[m.cmd]) out.value = CMDS[m.cmd](m.arg || {});
      else throw new Error('orden desconocida: ' + m.cmd);
    } catch (e) { out.error = String(e && e.message || e); }
    post(out);
  });

  function boot() {
    mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    post({ wb: 'ready', path: pagePath(), title: document.title || '', scroll: window.scrollY });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
