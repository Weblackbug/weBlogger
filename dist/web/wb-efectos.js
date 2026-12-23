/* weBlogger - efectos para webs (wb-efectos.js)
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
   wbfx-scroll: queda oculto hasta verse en pantalla y entonces anade wbfx-in
   (la animacion empieza en ese momento; wbfx-repetir la repite cada vez).
   wbfx-escribir (maquina de escribir), wbfx-contar (contador) y
   wbfx-letras (efectos letra a letra) necesitan este archivo. */
(function () {
  'use strict';
  var w = window, d = document;
  if (w.wbfx) return;
  var root = d.documentElement;
  root.classList.add('wbfx-js');
  var calma = !!(w.matchMedia && w.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var io = null;

  function tiene(el, c) { return (' ' + (el.getAttribute('class') || '') + ' ').indexOf(' ' + c + ' ') > -1; }
  function soloTexto(el) { return !el.children.length && (el.textContent || '').trim() !== ''; }

  // letra a letra: palabras en .wbfx-w y letras en .wbfx-l con su indice
  function partir(el) {
    if (el.__wbfxL || !soloTexto(el)) return;
    el.__wbfxL = 1;
    var txt = el.textContent, n = 0;
    el.setAttribute('aria-label', txt);
    el.textContent = '';
    txt.split(/(\s+)/).forEach(function (p) {
      if (!p) return;
      if (/^\s+$/.test(p)) { el.appendChild(d.createTextNode(p)); return; }
      var pw = d.createElement('span');
      pw.className = 'wbfx-w';
      pw.setAttribute('aria-hidden', 'true');
      for (var i = 0; i < p.length; i++) {
        var l = d.createElement('span');
        l.className = 'wbfx-l';
        l.style.setProperty('--wbfx-li', n++);
        l.textContent = p.charAt(i);
        pw.appendChild(l);
      }
      el.appendChild(pw);
    });
  }

  function escribir(el) {
    if (el.__wbfxE) return;
    el.__wbfxE = 1;
    if (calma || !soloTexto(el)) { el.classList.add('wbfx-tec'); return; }
    var txt = el.textContent, i = 0, borrar = false;
    var vel = +el.getAttribute('data-wbfx-vel') || 60;
    var t = d.createTextNode(''), c = d.createElement('span');
    c.className = 'wbfx-caret';
    c.setAttribute('aria-hidden', 'true');
    el.setAttribute('aria-label', txt);
    el.textContent = '';
    el.appendChild(t);
    el.appendChild(c);
    el.classList.add('wbfx-tec');
    (function paso() {
      if (!borrar) {
        t.nodeValue = txt.slice(0, ++i);
        if (i < txt.length) return setTimeout(paso, vel);
        if (!tiene(el, 'wbfx-bucle')) return;
        borrar = true;
        return setTimeout(paso, 1600);
      }
      t.nodeValue = txt.slice(0, --i);
      if (i > 0) return setTimeout(paso, vel / 2);
      borrar = false;
      setTimeout(paso, 500);
    })();
  }

  // contador: el primer numero del texto sube desde 0 con el mismo formato
  function contar(el, ya) {
    var m = (el.textContent || '').match(/\d[\d.,]*/);
    if (!m) return;
    if (!el.__wbfxC) {
      var s = m[0], sep = (s.match(/[.,]/) || [''])[0];
      el.__wbfxC = { pre: el.textContent.slice(0, m.index), post: el.textContent.slice(m.index + s.length), fin: +s.replace(/\D/g, ''), sep: sep };
    }
    var C = el.__wbfxC;
    function fmt(v) {
      var r = String(Math.round(v));
      if (C.sep) r = r.replace(/\B(?=(\d{3})+(?!\d))/g, C.sep);
      return C.pre + r + C.post;
    }
    if (!ya) { if (!calma) el.textContent = fmt(0); return; }
    if (calma) { el.textContent = fmt(C.fin); return; }
    var t0 = 0, dur = +el.getAttribute('data-wbfx-dur') || 1800;
    function f(ts) {
      if (!t0) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      el.textContent = fmt(C.fin * (1 - Math.pow(1 - p, 3)));
      if (p < 1) w.requestAnimationFrame(f);
    }
    w.requestAnimationFrame(f);
  }

  function entra(el) {
    if (tiene(el, 'wbfx-escribir')) escribir(el);
    if (tiene(el, 'wbfx-contar') && !el.__wbfxCd) { el.__wbfxCd = 1; contar(el, true); }
    el.classList.add('wbfx-in');
  }

  // vuelve a empezar la animacion (wbfx.repetir); con wbfx-scroll basta quitar wbfx-in
  function reiniciar(el) {
    el.classList.remove('wbfx-in');
    if (tiene(el, 'wbfx-scroll')) return;
    var ls = [el].concat([].slice.call(el.querySelectorAll('.wbfx-l')));
    ls.forEach(function (x) { x.style.animationName = 'none'; });
    void el.offsetWidth;
    ls.forEach(function (x) { x.style.animationName = ''; });
  }

  function mirar(el) {
    if (el.__wbfxS) return;
    el.__wbfxS = 1;
    if (tiene(el, 'wbfx-contar')) contar(el, false);
    if (!io || calma) { entra(el); return; }
    io.observe(el);
  }

  function buscar(base) {
    base = base || d;
    if (!base.querySelectorAll) return;
    [].forEach.call(base.querySelectorAll('.wbfx-letras'), partir);
    [].forEach.call(base.querySelectorAll('.wbfx-scroll,.wbfx-escribir,.wbfx-contar'), mirar);
  }

  if ('IntersectionObserver' in w) {
    io = new w.IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var el = e.target;
        if (e.isIntersecting) {
          entra(el);
          if (!tiene(el, 'wbfx-repetir')) io.unobserve(el);
        } else if (tiene(el, 'wbfx-repetir') && tiene(el, 'wbfx-in')) {
          el.classList.remove('wbfx-in');
        }
      });
    }, { threshold: 0, rootMargin: '0px 0px -8% 0px' });
  }

  var tm = 0;
  function luego() { clearTimeout(tm); tm = setTimeout(function () { buscar(d); }, 120); }

  function arrancar() {
    buscar(d);
    if ('MutationObserver' in w && d.body) {
      new w.MutationObserver(luego).observe(d.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
    }
  }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', arrancar);
  else arrancar();

  w.wbfx = {
    buscar: buscar,
    repetir: function (el) { reiniciar(el); el.__wbfxS = 0; mirar(el); }
  };
})();
