/* ==========================================================================
   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
   weBlogger - archivos de Office antiguos (formato OLE / Compound File).

   Word 97-2003 (.doc) y Publisher (.pub) son "archivos compuestos": un
   pequeno sistema de archivos dentro del archivo, con sus carpetas y sus
   flujos. Aqui se lee esa estructura y se saca el texto:
   - .doc: el flujo WordDocument y su tabla de piezas (Clx), que dice donde
     esta cada trozo del texto y si va en 8 o en 16 bits.
   - .pub: el flujo Quill/QuillSub/CONTENTS guarda el texto de todos los
     cuadros en UTF-16; la maqueta y las imagenes estan en un formato cerrado
     que no se puede reconstruir, asi que solo se recupera el texto.
   ========================================================================== */
(function () {
  'use strict';

  var END = 0xfffffffe, FREE = 0xffffffff;

  function u16(b, o) { return b[o] | (b[o + 1] << 8); }
  function u32(b, o) { return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0; }

  function isOle(b) {
    return b && b.length > 512 && b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0 &&
      b[4] === 0xa1 && b[5] === 0xb1 && b[6] === 0x1a && b[7] === 0xe1;
  }

  /** Lee el archivo compuesto: { paths: [...], get(ruta) -> Uint8Array|null } */
  function open(b) {
    if (!isOle(b)) throw new Error('no es un archivo de Office antiguo');
    var ss = 1 << u16(b, 0x1e), mss = 1 << u16(b, 0x20);
    var cutoff = u32(b, 0x38);
    var sectorAt = function (n) { return (n + 1) * ss; };

    // la FAT: sus sectores vienen en la DIFAT (109 en la cabecera y el resto en cadena)
    var fatSecs = [];
    for (var i = 0; i < 109; i++) { var s = u32(b, 0x4c + i * 4); if (s !== FREE && s !== END) fatSecs.push(s); }
    var dif = u32(b, 0x44), ndif = u32(b, 0x48), per = ss / 4 - 1;
    for (var k = 0; k < ndif && dif !== END && dif !== FREE && k < 10000; k++) {
      var o = sectorAt(dif);
      for (var j = 0; j < per; j++) { var s2 = u32(b, o + j * 4); if (s2 !== FREE && s2 !== END) fatSecs.push(s2); }
      dif = u32(b, o + per * 4);
    }
    var fat = new Uint32Array(fatSecs.length * ss / 4);
    fatSecs.forEach(function (sec, n) {
      var o = sectorAt(sec);
      for (var j = 0; j < ss / 4 && o + j * 4 + 4 <= b.length; j++) fat[n * ss / 4 + j] = u32(b, o + j * 4);
    });

    function chain(start, table) {
      var out = [], seen = 0, n = start;
      while (n !== END && n !== FREE && n < table.length && seen++ < 2000000) { out.push(n); n = table[n]; }
      return out;
    }
    function readChain(start, size) {
      var secs = chain(start, fat), out = new Uint8Array(size === undefined ? secs.length * ss : size), at = 0;
      for (var i = 0; i < secs.length && at < out.length; i++) {
        var o = sectorAt(secs[i]), len = Math.min(ss, out.length - at, b.length - o);
        if (len <= 0) break;
        out.set(b.subarray(o, o + len), at);
        at += len;
      }
      return out;
    }

    // el directorio
    var dir = readChain(u32(b, 0x30));
    var entries = [];
    for (var e = 0; e + 128 <= dir.length; e += 128) {
      var nl = u16(dir, e + 0x40), name = '';
      for (var c = 0; c + 1 < nl - 2 && c < 64; c += 2) name += String.fromCharCode(u16(dir, e + c));
      entries.push({
        name: name, type: dir[e + 0x42],
        left: u32(dir, e + 0x44), right: u32(dir, e + 0x48), child: u32(dir, e + 0x4c),
        start: u32(dir, e + 0x74), size: u32(dir, e + 0x78)
      });
    }
    var root = entries[0];
    if (!root) throw new Error('el archivo no tiene directorio');

    // el mini flujo (los flujos pequenos van alli, en trozos de 64 bytes)
    var mini = root.start !== END ? readChain(root.start, root.size) : new Uint8Array(0);
    var minifat = new Uint32Array(0);
    var mfStart = u32(b, 0x3c);
    if (mfStart !== END && mfStart !== FREE) {
      var mf = readChain(mfStart);
      minifat = new Uint32Array(mf.length / 4);
      for (var m = 0; m < minifat.length; m++) minifat[m] = u32(mf, m * 4);
    }

    function readEntry(en) {
      if (en.size < cutoff) {
        var secs = chain(en.start, minifat), out = new Uint8Array(en.size), at = 0;
        for (var i = 0; i < secs.length && at < out.length; i++) {
          var o = secs[i] * mss, len = Math.min(mss, out.length - at, mini.length - o);
          if (len <= 0) break;
          out.set(mini.subarray(o, o + len), at);
          at += len;
        }
        return out;
      }
      return readChain(en.start, en.size);
    }

    // rutas: cada carpeta tiene un arbol de hermanos (izquierda/derecha)
    var paths = {};
    function walk(id, prefix, depth) {
      if (id === FREE || id >= entries.length || depth > 64) return;
      var en = entries[id];
      if (!en || en.seen) return;
      en.seen = true;
      walk(en.left, prefix, depth + 1);
      var p = prefix + en.name;
      if (en.type === 2) paths[p.toLowerCase()] = en;
      if (en.type === 1) walk(en.child, p + '/', depth + 1);
      walk(en.right, prefix, depth + 1);
    }
    walk(root.child, '', 0);

    return {
      paths: Object.keys(paths),
      get: function (p) { var en = paths[String(p).toLowerCase()]; return en ? readEntry(en) : null; }
    };
  }

  /** ¿Que es? 'doc', 'pub', 'xls', 'ppt' o '' */
  function kind(b) {
    if (!isOle(b)) return '';
    try {
      var f = open(b), has = function (p) { return f.paths.indexOf(p) > -1; };
      if (has('worddocument')) return 'doc';
      if (has('quill/quillsub/contents') || has('contents') && has('escher/escherstm')) return 'pub';
      if (has('workbook') || has('book')) return 'xls';
      if (has('powerpoint document')) return 'ppt';
    } catch (e) { /* no se reconoce */ }
    return '';
  }

  /* ======================================================== Word 97 === */

  var CP1252 = new TextDecoder('windows-1252');

  /** Texto de un .doc, en parrafos. */
  function docText(b) {
    var f = open(b);
    var wd = f.get('WordDocument');
    if (!wd || u16(wd, 0) !== 0xa5ec) throw new Error('el .doc no tiene el texto donde se espera (¿es de Word 6 o anterior?)');
    var flags = u16(wd, 0x0a);
    if (flags & 0x0100) throw new Error('el documento de Word está protegido con contraseña');
    var table = f.get((flags & 0x0200) ? '1Table' : '0Table');
    if (!table) throw new Error('al .doc le falta su tabla');
    var ccpText = u32(wd, 76);
    var fcClx = u32(wd, 0x1a2), lcbClx = u32(wd, 0x1a6);
    var text = '';
    if (lcbClx && fcClx + lcbClx <= table.length) {
      var o = fcClx, end = fcClx + lcbClx;
      while (o < end && table[o] === 0x01) o += 3 + u16(table, o + 1);   // Prc: propiedades, se saltan
      if (table[o] === 0x02) {
        var lcb = u32(table, o + 1), plc = o + 5, n = (lcb - 4) / 12;
        for (var i = 0; i < n; i++) {
          var cp0 = u32(table, plc + i * 4), cp1 = u32(table, plc + (i + 1) * 4);
          var pcd = plc + (n + 1) * 4 + i * 8;
          var fc = u32(table, pcd + 2), comp = (fc & 0x40000000) !== 0, len = cp1 - cp0;
          fc &= 0x3fffffff;
          if (comp) {
            var s = fc / 2;
            text += CP1252.decode(wd.subarray(s, s + len));
          } else {
            var part = '';
            for (var c = 0; c < len && fc + c * 2 + 1 < wd.length; c++) part += String.fromCharCode(u16(wd, fc + c * 2));
            text += part;
          }
          if (text.length >= ccpText) break;
        }
      }
    }
    if (!text) throw new Error('no se ha encontrado el texto del documento de Word');
    text = text.slice(0, ccpText || text.length);
    // campos: de \x13codigo\x14resultado\x15 se queda el resultado
    text = text.replace(/\x13[^\x13\x14\x15]*\x14([^\x13\x15]*)\x15/g, '$1').replace(/\x13[^\x13\x15]*\x15/g, '');
    return text
      .replace(/\x07\x07/g, '\r').replace(/\x07/g, '\t')
      .replace(/[\x01\x08\x02\x05\x13\x14\x15]/g, '')
      .split(/\r|\x0c/).map(function (p) { return p.replace(/\x0b/g, '\n').replace(/\u00a0/g, ' '); });
  }

  /* ====================================================== Publisher === */

  function printable(c) {
    return c === 0x0d || c === 0x0b || c === 0x09 ||
      (c >= 0x20 && c < 0x7f) || (c >= 0xa0 && c < 0x250) || (c >= 0x370 && c < 0x530) ||
      (c >= 0x2000 && c < 0x2070) || c === 0x20ac || c === 0x2122;
  }

  /** Texto de un .pub: los tramos largos de UTF-16 del flujo de texto. */
  function pubText(b) {
    var f = open(b);
    var src = f.get('Quill/QuillSub/CONTENTS');
    if (!src) throw new Error('este .pub no tiene texto que se pueda leer');
    var runs = [];
    for (var align = 0; align < 2; align++) {
      var cur = '', start = align;
      for (var o = align; o + 1 < src.length; o += 2) {
        var c = u16(src, o);
        if (printable(c)) { if (!cur) start = o; cur += String.fromCharCode(c); }
        else {
          if (cur.length >= 12 && /[A-Za-zÀ-ÿ]{3}/.test(cur)) runs.push({ at: start, text: cur });
          cur = '';
        }
      }
      if (cur.length >= 12 && /[A-Za-zÀ-ÿ]{3}/.test(cur)) runs.push({ at: start, text: cur });
    }
    runs.sort(function (a, b2) { return a.at - b2.at; });
    var text = runs.map(function (r) { return r.text; }).join('\r');
    return text.split('\r').map(function (p) { return p.replace(/\x0b/g, '\n').trim(); }).filter(function (p, i, all) {
      return p || (i > 0 && all[i - 1]);
    });
  }

  WB.ole = { isOle: isOle, open: open, kind: kind, docText: docText, pubText: pubText };
})();
