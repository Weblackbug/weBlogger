/* ==========================================================================
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
   weBlogger - colores de sintaxis para el editor de codigo del modo web.

   WB.resaltado.pintar(destino, texto, lenguaje) llena el nodo destino con el
   texto partido en <span class="sx-..."> segun su papel (etiqueta, atributo,
   cadena, comentario...). Lenguajes: html (con su <style> y su <script>
   dentro), css, js (y json). Cualquier otro se deja tal cual.
   Los colores estan en editor.css (variables --sx-*), segun el tema.
   ========================================================================== */
(function () {
  'use strict';

  var MAX = 600000;   // a partir de aqui no se colorea: el texto va tal cual

  var JS_KW = toSet('break case catch class const continue debugger default delete do else export extends finally for function if import in instanceof let new of return static super switch throw try typeof var void while with yield async await from as get set');
  var JS_LIT = toSet('true false null undefined this NaN Infinity');
  var JS_GLOBAL = toSet('window document console Math JSON Object Array String Number Boolean Promise Date RegExp Error Map Set Symbol localStorage sessionStorage navigator location history fetch setTimeout setInterval clearTimeout clearInterval requestAnimationFrame parseInt parseFloat');

  function toSet(s) { var o = {}; s.split(' ').forEach(function (w) { o[w] = true; }); return o; }

  // acumulador de trozos: junta los seguidos de la misma clase
  function Salida() { this.t = []; }
  Salida.prototype.add = function (cls, s) {
    if (!s) return;
    var u = this.t[this.t.length - 1];
    if (u && u[0] === cls) u[1] += s; else this.t.push([cls, s]);
  };

  /* --------------------------------------------------------------- JS --- */

  function js(src, out) {
    var i = 0, n = src.length, prev = '';   // prev: ultimo trozo significativo, para saber si / es regex
    while (i < n) {
      var c = src[i], d = src[i + 1], j;
      if (c === '/' && d === '/') {
        j = src.indexOf('\n', i); if (j < 0) j = n;
        out.add('sx-com', src.slice(i, j)); i = j; continue;
      }
      if (c === '/' && d === '*') {
        j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2;
        out.add('sx-com', src.slice(i, j)); i = j; continue;
      }
      if (c === '"' || c === "'" || c === '`') {
        j = i + 1;
        while (j < n && src[j] !== c) { if (src[j] === '\\') j++; else if (c !== '`' && src[j] === '\n') break; j++; }
        j = Math.min(n, j + 1);
        out.add('sx-str', src.slice(i, j)); i = j; prev = 'v'; continue;
      }
      if (c === '/' && regexAllowed(prev)) {
        j = i + 1; var clase = false, ok = false;
        while (j < n && src[j] !== '\n') {
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === '[') clase = true; else if (src[j] === ']') clase = false;
          else if (src[j] === '/' && !clase) { ok = true; break; }
          j++;
        }
        if (ok) {
          j++; while (j < n && /[a-z]/i.test(src[j])) j++;
          out.add('sx-re', src.slice(i, j)); i = j; prev = 'v'; continue;
        }
      }
      if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(d || ''))) {
        var m = /^(0[xXbBoO][0-9a-fA-F_]+|[0-9_]*\.?[0-9_]+(?:[eE][+-]?[0-9]+)?)n?/.exec(src.slice(i, i + 40));
        j = i + (m ? m[0].length : 1);
        out.add('sx-num', src.slice(i, j)); i = j; prev = 'v'; continue;
      }
      if (/[A-Za-z_$\u00c0-\uffff]/.test(c)) {
        j = i + 1; while (j < n && /[\w$\u00c0-\uffff]/.test(src[j])) j++;
        var w = src.slice(i, j), antes = lastSig(src, i);
        var k = j; while (k < n && (src[k] === ' ' || src[k] === '\t')) k++;
        var cls = antes === '.' ? (src[k] === '(' ? 'sx-fn' : 'sx-prop')
          : JS_KW[w] ? 'sx-kw'
          : JS_LIT[w] ? 'sx-lit'
          : src[k] === '(' ? 'sx-fn'
          : JS_GLOBAL[w] || /^[A-Z]/.test(w) ? 'sx-type'
          : '';
        out.add(cls, w); i = j; prev = JS_KW[w] && w !== 'this' ? 'k' : 'v'; continue;
      }
      if (/\s/.test(c)) { j = i + 1; while (j < n && /\s/.test(src[j])) j++; out.add('', src.slice(i, j)); i = j; continue; }
      out.add('sx-pun', c); i++;
      prev = c === ')' || c === ']' || c === '}' ? 'v' : 'p';
    }
  }

  function regexAllowed(prev) { return prev === '' || prev === 'p' || prev === 'k'; }
  function lastSig(src, i) { var k = i - 1; while (k >= 0 && /\s/.test(src[k])) k--; return k >= 0 ? src[k] : ''; }

  /* -------------------------------------------------------------- CSS --- */

  function css(src, out) {
    var i = 0, n = src.length, enDecl = false;   // enDecl: entre ':' y ';' de una declaracion
    while (i < n) {
      var c = src[i], j;
      if (c === '/' && src[i + 1] === '*') {
        j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2;
        out.add('sx-com', src.slice(i, j)); i = j; continue;
      }
      if (c === '"' || c === "'") {
        j = i + 1; while (j < n && src[j] !== c && src[j] !== '\n') { if (src[j] === '\\') j++; j++; }
        j = Math.min(n, j + 1);
        out.add('sx-str', src.slice(i, j)); i = j; continue;
      }
      if (/\s/.test(c)) { j = i + 1; while (j < n && /\s/.test(src[j])) j++; out.add('', src.slice(i, j)); i = j; continue; }
      if (c === '{' || c === '}' || c === ';') { out.add('sx-pun', c); i++; enDecl = false; continue; }
      if (enDecl) { i = cssValor(src, i, out); continue; }
      if (c === '@') {
        j = i + 1; while (j < n && /[\w-]/.test(src[j])) j++;
        out.add('sx-kw', src.slice(i, j)); i = j;
        j = finTrozo(src, i, '{;');
        cssValorTodo(src.slice(i, j), out); i = j; continue;
      }
      // selector o propiedad: lo decide lo que llega antes, '{' o ':' ... ';'/'}'
      j = finTrozo(src, i, '{;}');
      if (src[j] === '{') { selector(src.slice(i, j), out); i = j; continue; }
      var dos = src.indexOf(':', i);
      if (dos >= 0 && dos < j) {
        out.add(/^--/.test(src.slice(i)) ? 'sx-var' : 'sx-prop', src.slice(i, dos));
        out.add('sx-pun', ':'); i = dos + 1; enDecl = true; continue;
      }
      out.add('', src.slice(i, j)); i = j;
    }
  }

  // hasta el primer caracter de 'fin' fuera de cadenas, comentarios y parentesis
  function finTrozo(src, i, fin) {
    var n = src.length, par = 0;
    while (i < n) {
      var c = src[i];
      if (c === '"' || c === "'") { var q = c; i++; while (i < n && src[i] !== q && src[i] !== '\n') { if (src[i] === '\\') i++; i++; } i++; continue; }
      if (c === '/' && src[i + 1] === '*') { var k = src.indexOf('*/', i + 2); i = k < 0 ? n : k + 2; continue; }
      if (c === '(') par++; else if (c === ')') par--;
      else if (par <= 0 && fin.indexOf(c) >= 0) return i;
      i++;
    }
    return n;
  }

  function selector(s, out) {
    var re = /(\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|([.#][\w-]+)|(::?[\w-]+)|(\[[^\]]*\])|([a-zA-Z][\w-]*|\*)|([>+~,()])|(\s+)|([\s\S])/g, m;
    while ((m = re.exec(s))) {
      out.add(m[1] ? 'sx-com' : m[2] ? 'sx-str' : m[3] ? (m[3][0] === '.' ? 'sx-cls' : 'sx-id') : m[4] ? 'sx-pseudo'
        : m[5] ? 'sx-attr' : m[6] ? 'sx-tag' : m[7] ? 'sx-pun' : '', m[0]);
    }
  }

  // un trozo de valor (hasta la siguiente cadena, comentario o fin de declaracion)
  function cssValor(src, i, out) {
    var n = src.length, j = i;
    while (j < n && ';{}"\''.indexOf(src[j]) < 0 && !(src[j] === '/' && src[j + 1] === '*')) j++;
    if (j === i) j = i + 1;
    cssValorTodo(src.slice(i, j), out);
    return j;
  }

  function cssValorTodo(s, out) {
    var re = /(\/\*[\s\S]*?\*\/)|("[^"]*"|'[^']*')|(#[0-9a-fA-F]{3,8}\b)|(-?(?:\d+\.?\d*|\.\d+)(?:[a-z%]+)?)|(!important)|(--[\w-]+)|([a-zA-Z-][\w-]*)(?=\()|([a-zA-Z-][\w-]*)|(\s+)|([\s\S])/g, m;
    while ((m = re.exec(s))) {
      out.add(m[1] ? 'sx-com' : m[2] ? 'sx-str' : m[3] ? 'sx-num' : m[4] ? 'sx-num' : m[5] ? 'sx-kw'
        : m[6] ? 'sx-var' : m[7] ? 'sx-fn' : m[8] ? 'sx-val' : m[9] ? '' : 'sx-pun', m[0]);
    }
  }

  /* ------------------------------------------------------------- HTML --- */

  function html(src, out) {
    var i = 0, n = src.length;
    while (i < n) {
      var lt = src.indexOf('<', i), amp = src.indexOf('&', i);
      var next = Math.min(lt < 0 ? n : lt, amp < 0 ? n : amp);
      if (next > i) { out.add('', src.slice(i, next)); i = next; continue; }
      if (src[i] === '&') {
        var m = /^&(#x?[0-9a-fA-F]+|[a-zA-Z][\w]*);/.exec(src.slice(i, i + 40));
        if (m) { out.add('sx-ent', m[0]); i += m[0].length; } else { out.add('', '&'); i++; }
        continue;
      }
      // aqui src[i] === '<'
      if (src.substr(i, 4) === '<!--') {
        var e = src.indexOf('-->', i + 4); e = e < 0 ? n : e + 3;
        out.add('sx-com', src.slice(i, e)); i = e; continue;
      }
      if (src[i + 1] === '!' || src[i + 1] === '?') {
        var e2 = src.indexOf('>', i); e2 = e2 < 0 ? n : e2 + 1;
        out.add('sx-meta', src.slice(i, e2)); i = e2; continue;
      }
      var t = /^<\/?([a-zA-Z][\w:-]*)/.exec(src.slice(i, i + 80));
      if (!t) { out.add('', '<'); i++; continue; }
      var nombre = t[1].toLowerCase(), cierre = src[i + 1] === '/';
      out.add('sx-pun', cierre ? '</' : '<');
      out.add('sx-tag', t[1]);
      i += t[0].length;
      var tipo = '';
      i = atributos(src, i, out, function (k, v) { if (k === 'type') tipo = v.toLowerCase(); });
      if (!cierre && (nombre === 'style' || nombre === 'script')) {
        var fin = src.toLowerCase().indexOf('</' + nombre, i); if (fin < 0) fin = n;
        var dentro = src.slice(i, fin);
        if (nombre === 'style') css(dentro, out);
        else if (!tipo || /javascript|module|json|ecmascript/.test(tipo)) js(dentro, out);
        else out.add('', dentro);
        i = fin;
      }
    }
  }

  // atributos de una etiqueta hasta su '>'; devuelve la posicion de despues
  function atributos(src, i, out, cada) {
    var n = src.length;
    while (i < n) {
      var c = src[i], j;
      if (c === '>') { out.add('sx-pun', '>'); return i + 1; }
      if (c === '/' && src[i + 1] === '>') { out.add('sx-pun', '/>'); return i + 2; }
      if (c === '<') return i;   // etiqueta sin cerrar
      if (/\s/.test(c)) { j = i + 1; while (j < n && /\s/.test(src[j])) j++; out.add('', src.slice(i, j)); i = j; continue; }
      j = i; while (j < n && !/[\s=>\/<]/.test(src[j])) j++;
      if (j === i) { out.add('sx-pun', c); i++; continue; }
      var k = src.slice(i, j);
      out.add('sx-attr', k); i = j;
      var p = i; while (p < n && /\s/.test(src[p])) p++;
      if (src[p] !== '=') continue;
      out.add('', src.slice(i, p)); out.add('sx-pun', '='); i = p + 1;
      while (i < n && /\s/.test(src[i])) { out.add('', src[i]); i++; }
      var q = src[i], v;
      if (q === '"' || q === "'") { j = src.indexOf(q, i + 1); j = j < 0 ? n : j + 1; v = src.slice(i + 1, j - 1); }
      else { j = i; while (j < n && !/[\s>]/.test(src[j])) j++; v = src.slice(i, j); }
      out.add('sx-str', src.slice(i, j)); i = j;
      cada(k.toLowerCase(), v);
    }
    return n;
  }

  /* ------------------------------------------------------------ comun --- */

  function lenguaje(ruta) {
    var e = (String(ruta || '').match(/\.([a-z0-9]+)$/i) || ['', ''])[1].toLowerCase();
    if (/^(html?|xhtml|svg|xml|php)$/.test(e)) return 'html';
    if (/^(css)$/.test(e)) return 'css';
    if (/^(m?js|cjs|json|ts)$/.test(e)) return 'js';
    return '';
  }

  function pintar(destino, texto, leng) {
    destino.textContent = '';
    texto = String(texto || '');
    if (!leng || texto.length > MAX) { destino.textContent = texto; return; }
    var out = new Salida();
    try {
      if (leng === 'html') html(texto, out); else if (leng === 'css') css(texto, out); else js(texto, out);
    } catch (e) { destino.textContent = texto; return; }
    var frag = document.createDocumentFragment();
    out.t.forEach(function (p) {
      if (!p[0]) { frag.appendChild(document.createTextNode(p[1])); return; }
      var s = document.createElement('span');
      s.className = p[0];
      s.textContent = p[1];
      frag.appendChild(s);
    });
    destino.appendChild(frag);
  }

  WB.resaltado = { pintar: pintar, lenguaje: lenguaje };
})();
