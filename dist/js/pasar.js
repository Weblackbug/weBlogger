/* ==========================================================================
   weBlogger - pasar de pagina con la rueda, como en un libro.

   Al llegar con la rueda al final de una pagina, seguir bajando pasa a la
   siguiente (y subir desde arriba, a la anterior). Hay un poco de
   resistencia: hace falta seguir girando un momento y un indicador se va
   llenando, para no pasar de pagina sin querer al llegar al final.
   Con Ctrl la rueda sigue siendo el zoom (js/zoom.js).

   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, pub = WB.pub;
  var stage = document.getElementById('stage');
  var frame = document.getElementById('pageFrame');
  var NEED = 300;          // cuanto hay que seguir girando (pixeles de rueda)
  var IDLE = 700;          // si se para mas que esto, se empieza de cero
  var push = 0, dir = 0, lastT = 0, busy = false, quietUntil = 0, hideT = 0;
  var QUIET = 380;        // tras pasar, la rueda no hace nada hasta que se para este rato

  var pill = document.createElement('div');
  pill.className = 'flip-pill';
  pill.hidden = true;
  var pillText = document.createElement('span');
  var pillBar = document.createElement('i');
  pill.appendChild(pillText);
  pill.appendChild(pillBar);
  stage.appendChild(pill);

  function many() { return E.idoc && pub && pub.pages && pub.pages.length > 1 && document.getElementById('app').dataset.view === 'editor'; }

  function edges() {
    var w = E.idoc.defaultView, root = E.idoc.scrollingElement || E.idoc.documentElement;
    return { top: w.scrollY <= 1, end: w.scrollY + w.innerHeight >= root.scrollHeight - 2 };
  }

  function show(d, frac) {
    clearTimeout(hideT);
    var to = pub.cur + d;
    pillText.textContent = (d > 0 ? '↓ ' : '↑ ') + (frac >= 1 ? '' : 'sigue para ir a ') + pub.nameOf(to) + ' · ' + (to + 1) + ' de ' + pub.pages.length;
    pillBar.style.transform = 'scaleX(' + Math.min(1, frac) + ')';
    pill.classList.toggle('is-up', d < 0);
    pill.hidden = false;
    hideT = setTimeout(function () { pill.hidden = true; push = 0; }, IDLE + 200);
  }

  function flip(d) {
    busy = true;
    push = 0;
    var to = pub.cur + d;
    return pub.go(to).then(function () {
      var w = E.idoc && E.idoc.defaultView;
      if (w) {
        var root = E.idoc.scrollingElement || E.idoc.documentElement;
        w.scrollTo(0, d > 0 ? 0 : root.scrollHeight);
      }
      if (frame.animate) {
        frame.animate([
          { transform: 'translateY(' + (d > 0 ? 36 : -36) + 'px)', opacity: 0.35 },
          { transform: 'none', opacity: 1 }
        ], { duration: 240, easing: 'cubic-bezier(.2,.7,.2,1)' });
      }
    }).catch(WB.ui.fail).then(function () {
      pill.hidden = true;
      busy = false;
      push = 0;
      quietUntil = Date.now() + QUIET;
    });
  }

  function onWheel(ev) {
    if (ev.ctrlKey || ev.metaKey || ev.shiftKey || !many()) return;
    // lo que queda del giro (o la inercia del panel tactil) no desplaza la
    // pagina nueva ni pasa otra: hay que parar un momento
    var t = Date.now();
    if (busy || t < quietUntil) { ev.preventDefault(); if (!busy) quietUntil = t + QUIET; return; }
    var dy = ev.deltaMode === 1 ? ev.deltaY * 40 : ev.deltaMode === 2 ? ev.deltaY * 400 : ev.deltaY;
    if (!dy || Math.abs(ev.deltaX) > Math.abs(dy)) return;
    // una caja con su propia barra de desplazamiento se desplaza ella
    for (var el = ev.target; el && el.nodeType === 1 && el !== el.ownerDocument.body; el = el.parentNode) {
      var cs = el.ownerDocument.defaultView.getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 2) {
        if (dy > 0 ? el.scrollTop + el.clientHeight < el.scrollHeight - 2 : el.scrollTop > 1) return;
      }
    }
    var d = dy > 0 ? 1 : -1, e = edges(), now = Date.now();
    var atEdge = d > 0 ? e.end : e.top, can = d > 0 ? pub.cur < pub.pages.length - 1 : pub.cur > 0;
    if (!atEdge || !can) { push = 0; return; }
    if (d !== dir || now - lastT > IDLE) push = 0;
    dir = d;
    lastT = now;
    push += Math.min(Math.abs(dy), 120);
    show(d, push / NEED);
    if (push >= NEED) flip(d);
  }

  stage.addEventListener('wheel', function (ev) {
    if (ev.target === frame) return;   // lo de dentro de la pagina lo oye el documento
    onWheel(ev);
  }, { passive: false });

  // cada pagina montada es un documento nuevo
  var baseMount = E.mount;
  E.mount = function () {
    return baseMount.apply(this, arguments).then(function (r) {
      var d = E.idoc;
      if (d && !d.__wbFlip) {
        d.__wbFlip = true;
        d.addEventListener('wheel', onWheel, { passive: false });
      }
      return r;
    });
  };

  WB.flip = { next: function () { return flip(1); }, prev: function () { return flip(-1); } };
})();
