/* ==========================================================================
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
   weBlogger - barra de la ventana de arranque.

   La ventana principal carga escondida y va diciendo por donde va (orden
   `splash_step` en Rust, que lo reenvia aqui como evento `wb-carga`). Mientras
   no llega nada la barra avanza sola, cada vez mas despacio, hasta el 30 %.
   Rust la deja a la vista al menos 1,6 s desde que arranca el programa; la
   barra se reparte ese rato para no quedarse parada al 100 % esperando.
   ========================================================================== */
(function () {
  'use strict';

  var bar = document.getElementById('arrBar');
  var pct = document.getElementById('arrPct');
  var FILL_MS = 1000;   // esta pagina sale ~0,55 s despues de arrancar: llena hacia 1,55 s
  var t0 = Date.now(), goal = 0, shown = 0;
  var stages = [[0, 'Arrancando']];   // [porcentaje, texto]: se ve el de la etapa a la que ha llegado la barra

  function tick() {
    var creep = 30 * (1 - Math.exp(-(Date.now() - t0) / 1400));
    var byTime = Math.min(100, (Date.now() - t0) / FILL_MS * 100);
    var aim = Math.max(shown, Math.min(Math.max(goal, creep), Math.max(byTime, creep)));   // nunca va hacia atras
    shown += (aim - shown) * 0.25;
    if (aim - shown < 0.4) shown = aim;
    bar.style.width = shown.toFixed(1) + '%';
    var n = Math.floor(shown), text = 'Arrancando';
    for (var i = 0; i < stages.length; i++) if (stages[i][0] <= shown) text = stages[i][1];
    pct.textContent = n >= 100 ? 'Listo · 100 %' : text + '…  ' + n + ' %';
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  var T = window.__TAURI__;
  if (T && T.event) {
    T.event.listen('wb-carga', function (ev) {
      var d = ev.payload || {};
      if (typeof d.p === 'number') goal = Math.max(goal, Math.min(100, d.p));
      if (d.text && typeof d.p === 'number') stages.push([d.p, d.text]);
    });
  }
})();
