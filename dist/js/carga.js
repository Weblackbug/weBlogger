/* ==========================================================================
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
   weBlogger - barra de carga del splash.

   Va justo detras del splash en index.html, asi que empieza a moverse antes de
   que se lean los demas scripts. Mientras se leen avanza sola hasta el 30 %;
   despues app.js le dice por donde va el arranque (WBCarga.step). Al llenarse
   llama a `alFinal` (app.js lo usa para desvanecer el splash).
   ========================================================================== */
(function () {
  'use strict';

  var bar = document.getElementById('splashBar');
  var pct = document.getElementById('splashPct');
  var t0 = Date.now();
  var goal = 0, shown = 0, raf = 0, done = false;
  var stages = [];   // [porcentaje, texto]: el texto que se ve es el de la etapa a la que ha llegado la barra

  var C = window.WBCarga = { alFinal: null };

  // En la aplicacion de escritorio el splash va en su propia ventana (arranque.html),
  // que sale en el escritorio antes que esta: aqui no se ensena, solo se le avisa.
  var tauri = window.__TAURI_INTERNALS__;
  if (tauri && tauri.invoke) {
    document.getElementById('splash').hidden = true;
    var last = -1, ended = false;
    C.step = function (p, what) {
      p = Math.min(100, p);
      if (p <= last && !what) return;
      last = Math.max(last, p);
      tauri.invoke('splash_step', { p: p, text: what || null }).catch(function () {});
      if (p >= 100 && !ended) {
        ended = true;
        // un instante para que se vea la barra llena antes de cambiar de ventana
        setTimeout(function () { tauri.invoke('splash_done').catch(function () {}); }, 250);
      }
    };
    return;
  }

  /** Marca por donde va el arranque (0-100) y, si se da, que se esta haciendo. */
  C.step = function (p, what) {
    goal = Math.max(goal, Math.min(100, p));
    if (what) stages.push([p, what]);
    if (!raf) raf = requestAnimationFrame(tick);
  };

  function tick() {
    raf = 0;
    var now = Date.now();
    // mientras se leen los scripts: avanza sola, cada vez mas despacio, hasta el 30 %
    var creep = 30 * (1 - Math.exp(-(now - t0) / 1400));
    var aim = Math.max(shown, goal, creep);   // nunca va hacia atras
    shown += (aim - shown) * 0.25;
    if (aim - shown < 0.4) shown = aim;
    bar.style.width = shown.toFixed(1) + '%';
    var n = Math.floor(shown), text = 'Cargando';
    for (var i = 0; i < stages.length; i++) if (stages[i][0] <= shown) text = stages[i][1];
    pct.textContent = n >= 100 ? 'Listo · 100 %' : text + '…  ' + n + ' %';
    if (shown >= 100) {
      if (!done) {
        done = true;
        setTimeout(function () { if (C.alFinal) C.alFinal(); }, 180);
      }
      return;
    }
    raf = requestAnimationFrame(tick);
  }

  C.step(0, 'Arrancando');
})();
