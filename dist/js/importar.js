/* ==========================================================================
   weBlogger - abrir archivos de otros programas.

   Archivo > Abrir > Abrir archivo… (Ctrl+O), soltar un archivo en la ventana o
   abrirlo con weBlogger desde el explorador. Cada formato se convierte en
   un documento nuevo (o en una publicacion, el PDF) que se guarda como
   .weblog en la biblioteca; el archivo original no se toca.

     .weblog                 se abre tal cual
     .docx .docm .dotx       Word: titulos, parrafos, negrita, listas, tablas,
                             enlaces, imagenes, alineacion y saltos de pagina
     .odt .ott               LibreOffice / OpenOffice, lo mismo
     .rtf                    texto enriquecido (WordPad), con sus imagenes
     .html .htm              una pagina web (un articulo de weBlogger se abre
                             como articulo)
     .md .markdown           Markdown
     .txt .text .csv .log    texto sin formato
     .png .jpg .gif .webp…   una imagen, en un documento
     .pdf                    cada pagina, una hoja de una publicacion (como
                             imagen: el texto de un PDF no se puede editar)

   Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
   ========================================================================== */
(function () {
  'use strict';

  var E = WB.ed, D = WB.doc, A = WB.app, Ed = WB.edition, pub = WB.pub;
  var esc = WB.esc;

  var IMG_EXT = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp', avif: 'image/avif', ico: 'image/x-icon' };
  var KINDS = {
    weblog: 'weblog',
    docx: 'docx', docm: 'docx', dotx: 'docx', dotm: 'docx',
    odt: 'odt', ott: 'odt', fodt: 'fodt',
    rtf: 'rtf',
    html: 'html', htm: 'html', xhtml: 'html',
    md: 'md', markdown: 'md', mdown: 'md',
    txt: 'txt', text: 'txt', csv: 'txt', log: 'txt', ini: 'txt',
    pdf: 'pdf',
    doc: 'doc', dot: 'doc',
    pub: 'pub'
  };
  Object.keys(IMG_EXT).forEach(function (k) { KINDS[k] = 'img'; });

  function extOf(name) { return ((/\.([a-z0-9]+)$/i.exec(name || '') || [])[1] || '').toLowerCase(); }
  function stemOf(name) { return String(name || '').replace(/^.*[\\/]/, '').replace(/\.[^.]+$/, ''); }
  function dirOf(path) { var i = Math.max(path.lastIndexOf('\\'), path.lastIndexOf('/')); return i > 0 ? path.slice(0, i) : ''; }
  function kindOf(name) { return KINDS[extOf(name)] || ''; }

  /** De que se trata de verdad, mirando los primeros bytes (y no solo la
      extension): un .doc que en realidad es un .docx, un archivo sin
      extension, un Publisher, una web guardada como .txt... */
  function sniff(b, name) {
    var ext = kindOf(name);
    if (!b || !b.length) return ext;
    var at = function (i, s) { for (var k = 0; k < s.length; k++) if (b[i + k] !== s.charCodeAt(k)) return false; return true; };
    if (WB.ole && WB.ole.isOle(b)) return WB.ole.kind(b) || ext;
    if (at(0, 'PK\x03\x04')) {
      var head = new TextDecoder('latin1').decode(b.subarray(0, Math.min(b.length, 65536)));
      if (/mimetypeapplication\/vnd\.oasis\.opendocument\.text/.test(head)) return 'odt';
      if (/word\/document\.xml|\[Content_Types\]\.xml/.test(head) && ext !== 'odt') return ext === 'docx' ? 'docx' : (/word\//.test(head) ? 'docx' : ext);
      return ext;
    }
    if (at(0, '%PDF')) return 'pdf';
    if (at(0, '{\\rtf')) return 'rtf';
    if (at(0, '\x89PNG') || at(0, 'GIF8') || (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) || (at(0, 'RIFF') && at(8, 'WEBP'))) return 'img';
    if (ext) return ext;
    // sin extension conocida: texto, html o markdown por lo que contiene
    var t = new TextDecoder('utf-8').decode(b.subarray(0, Math.min(b.length, 4096)));
    if (/\uFFFD/.test(t) && /[\x00-\x08]/.test(t)) return '';
    if (/<!doctype html|<html[\s>]/i.test(t)) return 'html';
    if (/^#{1,6} \S/m.test(t) && /\n\n/.test(t)) return 'md';
    return 'txt';
  }

  function b64ToBytes(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /** Texto de unos bytes: UTF-8 si lo es (con o sin BOM), si no Windows-1252. */
  function decodeText(bytes) {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes);
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes);
    try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, ''); }
    catch (e) { return new TextDecoder('windows-1252').decode(bytes); }
  }

  /* ================================================================ zip === */

  /** Lee un .zip (docx, odt): { nombre: function () -> Promise<Uint8Array> }. */
  function unzip(bytes) {
    var v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var end = -1;
    for (var i = bytes.length - 22; i >= Math.max(0, bytes.length - 65558); i--) {
      if (v.getUint32(i, true) === 0x06054b50) { end = i; break; }
    }
    if (end < 0) throw new Error('el archivo está dañado o no es un documento (no es un ZIP)');
    var count = v.getUint16(end + 10, true), at = v.getUint32(end + 16, true), files = {};
    var dec = new TextDecoder('utf-8');
    for (var n = 0; n < count && v.getUint32(at, true) === 0x02014b50; n++) {
      var method = v.getUint16(at + 10, true), size = v.getUint32(at + 20, true);
      var nameLen = v.getUint16(at + 28, true), extraLen = v.getUint16(at + 30, true), comLen = v.getUint16(at + 32, true);
      var local = v.getUint32(at + 42, true);
      var name = dec.decode(bytes.subarray(at + 46, at + 46 + nameLen));
      files[name] = reader(local, size, method);
      at += 46 + nameLen + extraLen + comLen;
    }
    function reader(local, size, method) {
      return function () {
        var start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
        var raw = bytes.subarray(start, start + size);
        if (method === 0) return Promise.resolve(raw);
        if (method !== 8) return Promise.reject(new Error('compresión no admitida'));
        var stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
        return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
      };
    }
    return files;
  }

  function zipText(files, name) {
    var f = files[name];
    return f ? f().then(function (b) { return new TextDecoder('utf-8').decode(b); }) : Promise.resolve('');
  }
  function xml(text) {
    if (!text) return null;
    var doc = new DOMParser().parseFromString(text, 'application/xml');
    return doc.getElementsByTagName('parsererror').length ? null : doc;
  }

  /* ---- ayudas para XML con espacios de nombres ---- */
  function kids(el, name) {
    var out = [];
    if (!el) return out;
    for (var c = el.firstElementChild; c; c = c.nextElementSibling) if (!name || c.localName === name) out.push(c);
    return out;
  }
  function kid(el, name) { return kids(el, name)[0] || null; }
  function desc(el, name) { return el ? el.getElementsByTagNameNS('*', name)[0] || null : null; }
  function at(el, name) { return el ? el.getAttribute(name) : null; }

  /* ===================================================== las imagenes === */

  // mientras se convierte, las imagenes llevan src="wbimp:N"; al abrir el
  // documento nuevo se registran como imagenes suyas (D.addAsset)
  function Images() { this.list = []; }
  Images.prototype.add = function (bytes, name, type) {
    var ext = extOf(name);
    if (ext === 'emf' || ext === 'wmf' || ext === 'tif' || ext === 'tiff') return '';   // el navegador no las sabe pintar
    this.list.push({ blob: new Blob([bytes], { type: type || IMG_EXT[ext] || 'application/octet-stream' }), name: name || 'imagen.png' });
    return 'wbimp:' + (this.list.length - 1);
  };

  /* ================================================== bloques a HTML === */

  /**
   * blocks: [{ t: 'p'|'h1'..'h4'|'quote'|'pre'|'li'|'raw'|'break', html, align, level, ordered }]
   * Las listas seguidas se juntan (con sus niveles).
   */
  function blocksHtml(blocks, isDoc) {
    var out = '', stack = [];
    function closeTo(n) { while (stack.length > n) out += '</li></' + stack.pop() + '>'; }
    blocks.forEach(function (b) {
      if (b.t !== 'li') closeTo(0);
      var st = b.align ? ' style="text-align:' + b.align + '"' : '';
      if (b.t === 'li') {
        var lvl = Math.max(0, Math.min(6, b.level || 0)), tag = b.ordered ? 'ol' : 'ul';
        closeTo(lvl + 1);
        if (stack.length === lvl + 1 && stack[lvl] !== tag) closeTo(lvl);
        if (stack.length === lvl + 1) out += '</li><li' + st + '>';
        // los niveles que faltan se abren dentro del elemento abierto
        while (stack.length < lvl + 1) {
          var last = stack.length === lvl;
          out += '<' + (last ? tag : 'ul') + '><li' + (last ? st : '') + '>';
          stack.push(last ? tag : 'ul');
        }
        out += b.html;
        return;
      }
      if (b.t === 'break') { out += isDoc ? '<div class="wd-break"></div>' : ''; return; }
      if (b.t === 'raw') { out += b.html; return; }
      if (b.t === 'quote') { out += '<blockquote' + st + '><p>' + b.html + '</p></blockquote>'; return; }
      if (b.t === 'pre') { out += '<pre><code>' + b.html + '</code></pre>'; return; }
      out += '<' + b.t + st + '>' + b.html + '</' + b.t + '>';
    });
    closeTo(0);
    return out;
  }

  function figure(src, alt, pct) {
    return '<figure class="media-figure"' + (pct && pct < 98 ? ' style="width:' + Math.max(15, Math.round(pct)) + '%"' : '') +
      '><img src="' + esc(src) + '" alt="' + esc(alt || '') + '" /></figure>';
  }
  function table(rows) {
    if (!rows.length) return '';
    var head = rows[0].head ? rows.shift() : null;
    function row(r, tag) {
      return '<tr>' + r.cells.map(function (c) {
        return '<' + tag + (c.colspan > 1 ? ' colspan="' + c.colspan + '"' : '') + (c.rowspan > 1 ? ' rowspan="' + c.rowspan + '"' : '') + '>' + c.html + '</' + tag + '>';
      }).join('') + '</tr>';
    }
    return '<div class="wb-table-wrap"><table class="wb-table">' + (head ? '<thead>' + row(head, 'th') + '</thead>' : '') +
      '<tbody>' + rows.map(function (r) { return row(r, 'td'); }).join('') + '</tbody></table></div>';
  }

  function wrapFmt(html, f) {
    if (!html) return '';
    if (f.sup) html = '<sup>' + html + '</sup>';
    if (f.sub) html = '<sub>' + html + '</sub>';
    if (f.s) html = '<s>' + html + '</s>';
    if (f.u) html = '<u>' + html + '</u>';
    if (f.i) html = '<em>' + html + '</em>';
    if (f.b) html = '<strong>' + html + '</strong>';
    return html;
  }
  function textHtml(t) { return esc(t).replace(/\t/g, '&emsp;').replace(/ {2}/g, ' &nbsp;'); }

  /* =============================================================== docx === */

  function docx(bytes) {
    var z = unzip(bytes), imgs = new Images();
    if (!z['word/document.xml']) throw new Error('no es un documento de Word (.docx)');
    return Promise.all([
      zipText(z, 'word/document.xml'), zipText(z, 'word/_rels/document.xml.rels'),
      zipText(z, 'word/numbering.xml'), zipText(z, 'word/styles.xml')
    ]).then(function (r) {
      var doc = xml(r[0]), rels = {}, nums = {}, styles = {};
      if (!doc) throw new Error('el documento de Word está dañado');
      var rx = xml(r[1]);
      if (rx) kids(rx.documentElement, 'Relationship').forEach(function (e) { rels[at(e, 'Id')] = { target: at(e, 'Target'), ext: at(e, 'TargetMode') === 'External' }; });
      var nx = xml(r[2]);
      if (nx) {
        var abs = {};
        kids(nx.documentElement, 'abstractNum').forEach(function (a) {
          var lv = {};
          kids(a, 'lvl').forEach(function (l) { lv[at(l, 'w:ilvl')] = at(kid(l, 'numFmt'), 'w:val') || 'bullet'; });
          abs[at(a, 'w:abstractNumId')] = lv;
        });
        kids(nx.documentElement, 'num').forEach(function (n) { nums[at(n, 'w:numId')] = abs[at(kid(n, 'abstractNumId'), 'w:val')] || {}; });
      }
      var sx = xml(r[3]);
      if (sx) kids(sx.documentElement, 'style').forEach(function (s) {
        var nm = (at(kid(s, 'name'), 'w:val') || '').toLowerCase(), ppr = kid(s, 'pPr');
        var outline = ppr ? at(kid(ppr, 'outlineLvl'), 'w:val') : null;
        styles[at(s, 'w:styleId')] = { name: nm, outline: outline, based: at(kid(s, 'basedOn'), 'w:val') };
      });

      // las imagenes que se usan, leidas antes de convertir
      var media = {}, want = [];
      Array.prototype.forEach.call(doc.getElementsByTagNameNS('*', 'blip'), function (b) { want.push(at(b, 'r:embed')); });
      Array.prototype.forEach.call(doc.getElementsByTagNameNS('*', 'imagedata'), function (b) { want.push(at(b, 'r:id')); });
      return Promise.all(want.filter(Boolean).map(function (id) {
        var rel = rels[id];
        if (!rel || rel.ext || media[id]) return null;
        var p = rel.target.replace(/^\//, '');
        p = p.indexOf('word/') === 0 ? p : 'word/' + p.replace(/^\.\//, '');
        var f = z[p];
        return f ? f().then(function (b) { media[id] = imgs.add(b, p.replace(/^.*\//, '')); }) : null;
      })).then(function () { return { doc: doc, rels: rels, nums: nums, styles: styles, media: media }; });
    }).then(function (c) {
      var body = desc(c.doc.documentElement, 'body');
      var sect = desc(body, 'sectPr'), pg = desc(sect, 'pgSz'), mar = desc(sect, 'pgMar');
      var pageW = pg ? +at(pg, 'w:w') : 11906, pageH = pg ? +at(pg, 'w:h') : 16838;
      var marL = mar ? +at(mar, 'w:left') : 1440, marR = mar ? +at(mar, 'w:right') : 1440;
      var contentPx = (pageW - marL - marR) / 1440 * 96;

      function heading(id) {
        for (var guard = 0; id && c.styles[id] && guard < 8; guard++, id = c.styles[id].based) {
          var s = c.styles[id], m = /^(heading|título|titulo|encabezado)\s*(\d)$/.exec(s.name);
          if (s.name === 'title' || s.name === 'título' || s.name === 'titulo') return 'h1';
          if (s.name === 'subtitle' || s.name === 'subtítulo') return 'h3';
          if (m) return 'h' + Math.min(4, +m[2] + 1);
          if (s.outline !== null && s.outline !== undefined && /^\d$/.test(s.outline)) return 'h' + Math.min(4, +s.outline + 2);
          if (/quote|cita/.test(s.name)) return 'quote';
        }
        return '';
      }
      function on(el) { if (!el) return false; var v = at(el, 'w:val'); return !(v === '0' || v === 'false' || v === 'none'); }

      var pageBreak = false;
      function image(el) {
        var b = desc(el, 'blip'), id = b ? at(b, 'r:embed') : at(desc(el, 'imagedata'), 'r:id');
        var src = c.media[id];
        if (!src) return null;
        var ext = desc(el, 'extent'), pr = desc(el, 'docPr');
        var px = ext ? +at(ext, 'cx') / 9525 : 0;
        return { src: src, px: px, alt: pr ? at(pr, 'descr') || '' : '' };
      }
      function runs(el, out) {
        kids(el).forEach(function (k) {
          var n = k.localName;
          if (n === 'r') {
            var rp = kid(k, 'rPr') || null, va = rp ? at(kid(rp, 'vertAlign'), 'w:val') : '';
            var f = rp ? { b: on(kid(rp, 'b')), i: on(kid(rp, 'i')), u: on(kid(rp, 'u')), s: on(kid(rp, 'strike')) || on(kid(rp, 'dstrike')), sup: va === 'superscript', sub: va === 'subscript' } : {};
            var html = '';
            kids(k).forEach(function (x) {
              var m = x.localName;
              if (m === 't') html += textHtml(x.textContent);
              else if (m === 'tab' || m === 'ptab') html += '&emsp;';
              else if (m === 'br' || m === 'cr') { if (at(x, 'w:type') === 'page') pageBreak = true; else html += '<br>'; }
              else if (m === 'noBreakHyphen') html += '‑';
              else if (m === 'drawing' || m === 'pict' || m === 'object') {
                var im = image(x);
                if (im) { out.html += wrapFmt(html, f); html = ''; out.imgs.push(im); out.html += '\u0000' + (out.imgs.length - 1) + '\u0000'; }
              }
            });
            out.html += wrapFmt(html, f);
          } else if (n === 'hyperlink') {
            var rel = c.rels[at(k, 'r:id')], href = rel && rel.ext ? rel.target : '';
            var sub = { html: '', imgs: out.imgs };
            runs(k, sub);
            out.html += href && /^(https?:|mailto:)/i.test(href) ? '<a href="' + esc(href) + '">' + sub.html + '</a>' : sub.html;
          } else if (n === 'ins' || n === 'smartTag' || n === 'customXml' || n === 'fldSimple' || n === 'sdt' || n === 'sdtContent') {
            runs(n === 'sdt' ? kid(k, 'sdtContent') : k, out);
          }
        });
        return out;
      }

      function para(p, blocks, inCell) {
        var pp = kid(p, 'pPr'), sid = pp ? at(kid(pp, 'pStyle'), 'w:val') : '';
        var jc = pp ? at(kid(pp, 'jc'), 'w:val') : '';
        var align = { center: 'center', right: 'right', end: 'right', both: 'justify', distribute: 'justify' }[jc] || '';
        if (pp && on(kid(pp, 'pageBreakBefore'))) blocks.push({ t: 'break' });
        pageBreak = false;
        var out = runs(p, { html: '', imgs: [] });
        var plain = out.html.replace(/\u0000\d+\u0000/g, '').replace(/<[^>]+>|&nbsp;|&emsp;|\s/g, '');
        var b;
        if (!inCell && out.imgs.length && !plain) {
          out.imgs.forEach(function (im) { blocks.push({ t: 'raw', html: figure(im.src, im.alt, im.px / contentPx * 100) }); });
        } else {
          var html = out.html.replace(/\u0000(\d+)\u0000/g, function (m, i) {
            var im = out.imgs[+i];
            return '<img src="' + esc(im.src) + '" alt="' + esc(im.alt) + '"' + (im.px ? ' style="width:' + Math.round(im.px) + 'px;max-width:100%"' : '') + ' />';
          });
          var np = pp ? kid(pp, 'numPr') : null, numId = np ? at(kid(np, 'numId'), 'w:val') : null;
          var h = heading(sid);
          if (numId && numId !== '0' && !/^h/.test(h)) {
            var lvl = +(at(kid(np, 'ilvl'), 'w:val') || 0), fmt = (c.nums[numId] || {})[lvl] || 'bullet';
            b = { t: 'li', html: html, level: lvl, ordered: fmt !== 'bullet' && fmt !== 'none', align: align };
          } else b = { t: h || 'p', html: html, align: align };
          blocks.push(b);
        }
        if (pageBreak) blocks.push({ t: 'break' });
      }

      function tbl(t) {
        var rows = [], spans = {};
        kids(t, 'tr').forEach(function (tr, ri) {
          var trp = kid(tr, 'trPr'), r = { cells: [], head: ri === 0 && !!(trp && kid(trp, 'tblHeader')) }, col = 0;
          kids(tr, 'tc').forEach(function (tc) {
            var tcp = kid(tc, 'tcPr'), span = tcp ? +(at(kid(tcp, 'gridSpan'), 'w:val') || 1) : 1;
            var vm = tcp ? kid(tcp, 'vMerge') : null, vmv = vm ? at(vm, 'w:val') : null;
            if (vm && vmv !== 'restart') {
              if (spans[col]) spans[col].rowspan++;
              col += span;
              return;
            }
            var inner = [];
            kids(tc).forEach(function (x) { if (x.localName === 'p') para(x, inner, true); else if (x.localName === 'tbl') inner.push({ t: 'raw', html: tbl(x) }); });
            var cell = { colspan: span, rowspan: 1, html: inner.map(function (b) { return b.html; }).filter(Boolean).join('<br>') };
            if (vm) spans[col] = cell; else delete spans[col];
            r.cells.push(cell);
            col += span;
          });
          rows.push(r);
        });
        if (!rows.some(function (r) { return r.head; }) && rows.length > 1) {
          // primera fila en negrita en todas sus celdas: cabecera
          if (rows[0].cells.every(function (c) { return /^<strong>[\s\S]*<\/strong>$/.test(c.html); })) {
            rows[0].head = true;
            rows[0].cells.forEach(function (c) { c.html = c.html.replace(/^<strong>|<\/strong>$/g, ''); });
          }
        }
        return table(rows);
      }

      var blocks = [];
      (function walk(el) {
        kids(el).forEach(function (k) {
          if (k.localName === 'p') para(k, blocks, false);
          else if (k.localName === 'tbl') blocks.push({ t: 'raw', html: tbl(k) });
          else if (k.localName === 'sdt') walk(kid(k, 'sdtContent'));
          else if (k.localName === 'customXml') walk(k);
        });
      })(body);
      while (blocks.length && blocks[blocks.length - 1].t === 'p' && !blocks[blocks.length - 1].html) blocks.pop();
      return {
        kind: 'documento', imgs: imgs, html: blocksHtml(blocks, true),
        page: { w: pageW / 1440 * 25.4, h: pageH / 1440 * 25.4, m: marL / 1440 * 25.4 }
      };
    });
  }

  /* ================================================================ odt === */

  function odt(bytes, flat) {
    var z = flat ? null : unzip(bytes), imgs = new Images();
    if (z && !z['content.xml']) throw new Error('no es un documento de OpenDocument (.odt)');
    var get = flat ? Promise.resolve([decodeText(bytes), '']) : Promise.all([zipText(z, 'content.xml'), zipText(z, 'styles.xml')]);
    return get.then(function (r) {
      var doc = xml(r[0]);
      if (!doc) throw new Error('el documento está dañado');
      var st = {}, lists = {};
      function readStyles(root) {
        if (!root) return;
        Array.prototype.forEach.call(root.getElementsByTagNameNS('*', 'style'), function (s) {
          if (s.namespaceURI && !/style:1\.0$/.test(s.namespaceURI)) return;
          var tp = kid(s, 'text-properties'), pp = kid(s, 'paragraph-properties');
          st[at(s, 'style:name')] = {
            parent: at(s, 'style:parent-style-name'), level: at(s, 'style:default-outline-level'),
            b: tp && /bold|[6-9]00/.test(at(tp, 'fo:font-weight') || ''), i: tp && /italic|oblique/.test(at(tp, 'fo:font-style') || ''),
            u: tp && (at(tp, 'style:text-underline-style') || 'none') !== 'none', s: tp && (at(tp, 'style:text-line-through-style') || 'none') !== 'none',
            pos: tp ? at(tp, 'style:text-position') || '' : '',
            align: pp ? at(pp, 'fo:text-align') : null, brk: pp && at(pp, 'fo:break-before') === 'page', brkA: pp && at(pp, 'fo:break-after') === 'page'
          };
        });
        Array.prototype.forEach.call(root.getElementsByTagNameNS('*', 'list-style'), function (l) {
          var lv = {};
          kids(l).forEach(function (x) { lv[(+at(x, 'text:level') || 1) - 1] = x.localName === 'list-level-style-number'; });
          lists[at(l, 'style:name')] = lv;
        });
      }
      readStyles(xml(r[1]));
      readStyles(doc);
      function style(name) {
        var out = {};
        if (name && /^(Heading|Title|Subtitle|Quotations|Encabezado|T[ií]tulo)/i.test(name)) out.named = name;
        for (var g = 0; name && st[name] && g < 8; g++, name = st[name].parent) {
          var s = st[name];
          ['b', 'i', 'u', 's', 'pos', 'align', 'level', 'brk', 'brkA'].forEach(function (k) { if (out[k] === undefined && s[k]) out[k] = s[k]; });
          if (out.name === undefined) out.name = name;
          if (/^(Heading|Title|Subtitle|Quotations|Encabezado|T[ií]tulo)/i.test(name) && !out.named) out.named = name;
        }
        return out;
      }

      var want = [];
      Array.prototype.forEach.call(doc.getElementsByTagNameNS('*', 'image'), function (im) {
        var href = at(im, 'xlink:href');
        var bin = kid(im, 'binary-data');
        if (bin) want.push({ el: im, p: Promise.resolve(b64ToBytes(bin.textContent.replace(/\s+/g, ''))), name: 'imagen.png' });
        else if (href && z && z[href]) want.push({ el: im, p: z[href](), name: href.replace(/^.*\//, '') });
      });
      return Promise.all(want.map(function (w) { return w.p.then(function (b) { w.el.__src = imgs.add(b, w.name); }); })).then(function () {
        var body = desc(doc.documentElement, 'text');
        var pageW = 170;
        function spans(el, f) {
          var html = '';
          for (var n = el.firstChild; n; n = n.nextSibling) {
            if (n.nodeType === 3) { html += wrapFmt(textHtml(n.nodeValue.replace(/[\r\n]+/g, ' ')), f); continue; }
            if (n.nodeType !== 1) continue;
            var ln = n.localName;
            if (ln === 's') html += new Array((+at(n, 'text:c') || 1) + 1).join('&nbsp;');
            else if (ln === 'tab') html += '&emsp;';
            else if (ln === 'line-break') html += '<br>';
            else if (ln === 'span') {
              var s = style(at(n, 'text:style-name')), g = {};
              ['b', 'i', 'u', 's'].forEach(function (k) { g[k] = f[k] || s[k]; });
              g.sup = /^super|^\d/.test(s.pos || '') && !/^0/.test(s.pos); g.sub = /^sub|^-/.test(s.pos || '');
              html += spans(n, g);
            } else if (ln === 'a') {
              var href = at(n, 'xlink:href') || '', inner = spans(n, f);
              html += /^(https?:|mailto:)/i.test(href) ? '<a href="' + esc(href) + '">' + inner + '</a>' : inner;
            } else if (ln === 'frame') {
              var im = desc(n, 'image');
              if (im && im.__src) html += '\u0000' + JSON.stringify({ src: im.__src, w: at(n, 'svg:width') || '' }) + '\u0000';
            } else if (ln === 'note' || ln === 'annotation' || ln === 'bookmark-start' || ln === 'bookmark-end' || ln === 'soft-page-break') continue;
            else html += spans(n, f);
          }
          return html;
        }
        function toPx(len) {
          var m = /^([\d.]+)(cm|mm|in|pt|px)$/.exec(len || '');
          if (!m) return 0;
          return +m[1] * { cm: 37.8, mm: 3.78, in: 96, pt: 4 / 3, px: 1 }[m[2]];
        }
        function para(p, blocks, inCell, li) {
          var s = style(at(p, 'text:style-name'));
          if (s.brk) blocks.push({ t: 'break' });
          var f = { b: s.b, i: s.i, u: s.u, s: s.s };
          var html = spans(p, f), imgsIn = [];
          html = html.replace(/\u0000([^\u0000]+)\u0000/g, function (m, j) { imgsIn.push(JSON.parse(j)); return '\u0001' + (imgsIn.length - 1) + '\u0001'; });
          var plain = html.replace(/\u0001\d+\u0001|<[^>]+>|&nbsp;|&emsp;|\s/g, '');
          var align = { center: 'center', right: 'right', end: 'right', justify: 'justify' }[s.align] || '';
          if (!inCell && !li && imgsIn.length && !plain) {
            imgsIn.forEach(function (im) { blocks.push({ t: 'raw', html: figure(im.src, '', toPx(im.w) / (pageW * 3.78) * 100) }); });
          } else {
            html = html.replace(/\u0001(\d+)\u0001/g, function (m, i) {
              var im = imgsIn[+i], px = toPx(im.w);
              return '<img src="' + esc(im.src) + '" alt=""' + (px ? ' style="width:' + Math.round(px) + 'px;max-width:100%"' : '') + ' />';
            });
            var t = 'p';
            if (p.localName === 'h') t = 'h' + Math.min(4, (+at(p, 'text:outline-level') || 1) + 1);
            else if (s.named) {
              var nm = s.named;
              if (/^(Title|T[ií]tulo)$/i.test(nm)) t = 'h1';
              else if (/^Subtitle/i.test(nm)) t = 'h3';
              else if (/Quotations/i.test(nm)) t = 'quote';
              else if (/Heading_20_(\d)|Heading (\d)/.exec(nm)) t = 'h' + Math.min(4, +RegExp.$1 + 1 || 2);
            }
            if (li) blocks.push({ t: 'li', html: html, level: li.level, ordered: li.ordered, align: align });
            else blocks.push({ t: t, html: html, align: align });
          }
          if (s.brkA) blocks.push({ t: 'break' });
        }
        function list(l, blocks, level, styleName) {
          styleName = at(l, 'text:style-name') || styleName;
          var ordered = !!(lists[styleName] || {})[level];
          kids(l, 'list-item').concat(kids(l, 'list-header')).forEach(function (it) {
            kids(it).forEach(function (x) {
              if (x.localName === 'p' || x.localName === 'h') para(x, blocks, false, { level: level, ordered: ordered });
              else if (x.localName === 'list') list(x, blocks, level + 1, styleName);
            });
          });
        }
        function tbl(t) {
          var rows = [];
          var trs = [];
          (function collect(el) {
            kids(el).forEach(function (x) {
              if (x.localName === 'table-row') trs.push({ el: x, head: el.localName === 'table-header-rows' });
              else if (/^table-(rows|header-rows|row-group)$/.test(x.localName)) collect(x);
            });
          })(t);
          trs.forEach(function (tr, ri) {
            var r = { cells: [], head: tr.head && ri === 0 };
            kids(tr.el).forEach(function (tc) {
              if (tc.localName !== 'table-cell') return;
              var inner = [];
              kids(tc).forEach(function (x) {
                if (x.localName === 'p' || x.localName === 'h') para(x, inner, true);
                else if (x.localName === 'list') list(x, inner, 0);
              });
              r.cells.push({ colspan: +at(tc, 'table:number-columns-spanned') || 1, rowspan: +at(tc, 'table:number-rows-spanned') || 1, html: inner.map(function (b) { return b.html; }).filter(Boolean).join('<br>') });
            });
            rows.push(r);
          });
          return table(rows);
        }
        var blocks = [];
        (function walk(el) {
          kids(el).forEach(function (k) {
            var n = k.localName;
            if (n === 'p' || n === 'h') para(k, blocks, false);
            else if (n === 'list') list(k, blocks, 0);
            else if (n === 'table') blocks.push({ t: 'raw', html: tbl(k) });
            else if (n === 'section' || n === 'index-body' || /-index$|^table-of-content$/.test(n)) walk(n === 'section' || n === 'index-body' ? k : kid(k, 'index-body') || k);
          });
        })(body);
        while (blocks.length && blocks[blocks.length - 1].t === 'p' && !blocks[blocks.length - 1].html) blocks.pop();
        return { kind: 'documento', imgs: imgs, html: blocksHtml(blocks, true) };
      });
    });
  }

  /* ================================================================ rtf === */

  var RTF_SKIP = /^(fonttbl|colortbl|stylesheet|info|header[lrf]?|footer[lrf]?|footnote|listtable|listoverridetable|rsidtbl|generator|xmlnstbl|themedata|colorschememapping|latentstyles|datastore|pgdsctbl|mmathPr|filetbl|revtbl|object|fldinst|nonshppict|bkmkstart|bkmkend|field_skip|template|comment|annotation|atnid|atnauthor|private)$/;

  function rtf(bytes) {
    var src = new TextDecoder('latin1').decode(bytes);
    if (!/^\{\\rtf/.test(src)) throw new Error('no es un archivo RTF');
    var imgs = new Images(), cp = 'windows-1252', i = 0, len = src.length;
    var st = { b: 0, i: 0, u: 0, s: 0, sup: 0, sub: 0, skip: 0, uc: 1, pict: null, depth: 0 }, stack = [];
    var blocks = [], segs = [], para = { align: '', h: '', intbl: false };
    var row = [], rows = [], pendingBytes = [], ucSkip = 0;
    function flushBytes() {
      if (!pendingBytes.length) return;
      var t;
      try { t = new TextDecoder(cp).decode(new Uint8Array(pendingBytes)); } catch (e) { t = new TextDecoder('windows-1252').decode(new Uint8Array(pendingBytes)); }
      pendingBytes = [];
      addText(t, true);
    }
    function addText(t, decoded) {
      if (!decoded) flushBytes();
      if (st.skip || !t) return;
      var last = segs[segs.length - 1], f = { b: st.b, i: st.i, u: st.u, s: st.s, sup: st.sup, sub: st.sub };
      if (last && !last.raw && JSON.stringify(last.f) === JSON.stringify(f)) last.t += t;
      else segs.push({ t: t, f: f });
    }
    function addRaw(html) { flushBytes(); if (!st.skip) segs.push({ raw: html }); }
    function segHtml() {
      flushBytes();
      var h = segs.map(function (s) { return s.raw !== undefined ? s.raw : wrapFmt(textHtml(s.t), s.f); }).join('');
      segs = [];
      return h;
    }
    function endPara() {
      var html = segHtml();
      if (para.intbl) { row.cur = (row.cur ? row.cur + '<br>' : '') + html; return; }
      flushTable();
      var onlyImg = /^(<img [^>]+>)+$/.test(html);
      if (onlyImg) html.replace(/<img src="([^"]+)"[^>]*>/g, function (m, s) { blocks.push({ t: 'raw', html: figure(s, '', 0) }); });
      else blocks.push({ t: para.h || 'p', html: html, align: para.align });
    }
    function flushTable() {
      if (!rows.length) return;
      blocks.push({ t: 'raw', html: table(rows) });
      rows = [];
    }
    while (i < len) {
      var ch = src[i];
      if (ch === '{') {
        flushBytes();
        stack.push(st); st = Object.assign({}, st, { depth: st.depth + 1 }); i++;
        if (src.substr(i, 2) === '\\*') { st.skip = 1; i += 2; }
        continue;
      }
      if (ch === '}') {
        flushBytes();
        if (st.pict && st.pict.depth === st.depth) {
          var pc = st.pict, hex = pc.hex.replace(/[^0-9a-f]/gi, '');
          if (pc.type && hex.length > 16) {
            var b = new Uint8Array(hex.length >> 1);
            for (var k = 0; k < b.length; k++) b[k] = parseInt(hex.substr(k * 2, 2), 16);
            var id = imgs.add(b, 'imagen.' + pc.type);
            st = stack.pop() || st;
            if (id) addRaw('<img src="' + id + '" alt=""' + (pc.w ? ' style="width:' + Math.round(pc.w) + 'px;max-width:100%"' : '') + ' />');
            i++;
            continue;
          }
        }
        st = stack.pop() || st; i++;
        continue;
      }
      if (ch === '\\') {
        var nx = src[i + 1];
        if (nx === '\'') {
          var byte = parseInt(src.substr(i + 2, 2), 16);
          i += 4;
          if (ucSkip > 0) { ucSkip--; continue; }
          if (!st.skip && !isNaN(byte)) pendingBytes.push(byte);
          continue;
        }
        var m = /^\\([a-zA-Z]{1,32})(-?\d{1,10})? ?/.exec(src.substr(i, 48));
        if (!m) {
          // simbolo de control
          i += 2;
          if (nx === '~') addText('\u00a0');
          else if (nx === '_') addText('‑');
          else if (nx === '\\' || nx === '{' || nx === '}') addText(nx);
          else if (nx === '\n' || nx === '\r') endPara();
          continue;
        }
        i += m[0].length;
        var w = m[1], n = m[2] === undefined ? null : +m[2];
        if (st.pict && st.pict.depth === st.depth) {
          if (w === 'pngblip') st.pict.type = 'png';
          else if (w === 'jpegblip') st.pict.type = 'jpg';
          else if (w === 'picwgoal') st.pict.w = n / 15;
          else if (w === 'bin') { i += n || 0; }
          continue;
        }
        if (RTF_SKIP.test(w)) { st.skip = 1; continue; }
        if (w === 'pict') { st.pict = { depth: st.depth, hex: '', type: '', w: 0 }; st.skip = 1; continue; }
        if (ucSkip > 0 && w !== 'u') { ucSkip--; continue; }
        switch (w) {
          case 'ansicpg': cp = 'windows-' + n; break;
          case 'par': case 'sect': endPara(); break;
          case 'line': addRaw('<br>'); break;
          case 'tab': addRaw('&emsp;'); break;
          case 'page': endPara(); blocks.push({ t: 'break' }); break;
          case 'pard': para = { align: '', h: '', intbl: false }; break;
          case 'plain': st.b = st.i = st.u = st.s = st.sup = st.sub = 0; break;
          case 'b': st.b = n !== 0; break;
          case 'i': st.i = n !== 0; break;
          case 'ul': st.u = n !== 0; break;
          case 'ulnone': st.u = 0; break;
          case 'strike': case 'striked': st.s = n !== 0; break;
          case 'super': st.sup = 1; st.sub = 0; break;
          case 'sub': st.sub = 1; st.sup = 0; break;
          case 'nosupersub': st.sup = st.sub = 0; break;
          case 'qc': para.align = 'center'; break;
          case 'qr': para.align = 'right'; break;
          case 'qj': para.align = 'justify'; break;
          case 'ql': para.align = ''; break;
          case 'outlinelevel': para.h = 'h' + Math.min(4, (n || 0) + 2); break;
          case 'intbl': para.intbl = true; break;
          case 'cell': endPara(); row.push({ colspan: 1, rowspan: 1, html: row.cur || '' }); row.cur = ''; break;
          case 'row': rows.push({ cells: row.slice() }); row = []; row.cur = ''; break;
          case 'trowd': row = []; row.cur = ''; break;
          case 'uc': st.uc = n || 0; break;
          case 'u': addText(String.fromCharCode(n < 0 ? n + 65536 : n)); ucSkip = st.uc; break;
          case 'emdash': addText('—'); break;
          case 'endash': addText('–'); break;
          case 'bullet': addText('•'); break;
          case 'lquote': addText('‘'); break;
          case 'rquote': addText('’'); break;
          case 'ldblquote': addText('“'); break;
          case 'rdblquote': addText('”'); break;
          case 'emspace': case 'enspace': addText(' '); break;
        }
        continue;
      }
      if (ch === '\r' || ch === '\n') { i++; continue; }
      if (st.pict && st.pict.depth <= st.depth && st.skip) {
        if (st.pict.depth === st.depth) st.pict.hex += ch;
        i++;
        continue;
      }
      if (ucSkip > 0) { ucSkip--; i++; continue; }
      var j = i;
      while (j < len && !/[\\{}\r\n]/.test(src[j])) j++;
      addText(src.slice(i, j));
      i = j;
    }
    if (segs.length) endPara();
    flushTable();
    while (blocks.length && blocks[blocks.length - 1].t === 'p' && !blocks[blocks.length - 1].html) blocks.pop();
    return Promise.resolve({ kind: 'documento', imgs: imgs, html: blocksHtml(blocks, true) });
  }

  /* =============================================================== html === */

  var KEEP = /^(P|H1|H2|H3|H4|H5|H6|UL|OL|LI|A|B|STRONG|I|EM|U|S|STRIKE|DEL|INS|SUB|SUP|BR|HR|BLOCKQUOTE|PRE|CODE|TABLE|THEAD|TBODY|TFOOT|TR|TD|TH|CAPTION|IMG|FIGURE|FIGCAPTION|SPAN|MARK|SMALL|DL|DT|DD|ABBR|CITE|Q|KBD)$/;
  var BLOCKY = /^(DIV|SECTION|ARTICLE|MAIN|HEADER|FOOTER|ASIDE|NAV|CENTER|ADDRESS|DETAILS|SUMMARY)$/;

  /** Lo que se queda de una pagina web: el texto con su estructura, sin scripts ni estilos. */
  function cleanHtml(root, imgs, fetchRel) {
    var jobs = [];
    (function clean(el) {
      Array.prototype.slice.call(el.childNodes).forEach(function (n) {
        if (n.nodeType === 8) { n.remove(); return; }
        if (n.nodeType !== 1) return;
        var tag = n.tagName.toUpperCase();
        if (/^(SCRIPT|STYLE|NOSCRIPT|TEMPLATE|IFRAME|OBJECT|EMBED|FORM|INPUT|BUTTON|SELECT|TEXTAREA|SVG|CANVAS|VIDEO|AUDIO|LINK|META|TITLE|HEAD|NAV|ASIDE|FOOTER|DIALOG)$/.test(tag)) { n.remove(); return; }
        clean(n);
        if (BLOCKY.test(tag)) {
          // un contenedor sin bloques dentro es un parrafo; si los tiene, se deshace
          var hasBlock = Array.prototype.some.call(n.children, function (c) { return /^(P|H\d|UL|OL|TABLE|BLOCKQUOTE|PRE|FIGURE|DIV|HR|DL|SECTION|ARTICLE)$/i.test(c.tagName); });
          var p;
          if (!hasBlock && n.textContent.trim()) {
            p = n.ownerDocument.createElement('p');
            while (n.firstChild) p.appendChild(n.firstChild);
            n.replaceWith(p);
            n = p;
          } else { n.replaceWith.apply(n, Array.prototype.slice.call(n.childNodes)); return; }
        } else if (!KEEP.test(tag)) { n.replaceWith.apply(n, Array.prototype.slice.call(n.childNodes)); return; }
        var align = (n.getAttribute('align') || (n.style && n.style.textAlign) || '').toLowerCase();
        Array.prototype.slice.call(n.attributes).forEach(function (a) {
          var keep = (a.name === 'href' && n.tagName === 'A') || (n.tagName === 'IMG' && (a.name === 'src' || a.name === 'alt')) || a.name === 'colspan' || a.name === 'rowspan';
          if (!keep) n.removeAttribute(a.name);
        });
        if (/^(center|right|justify)$/.test(align) && /^(P|H\d|LI|TD|TH)$/.test(n.tagName)) n.style.textAlign = align;
        if (n.tagName === 'A' && !/^(https?:|mailto:|#)/i.test(n.getAttribute('href') || '')) { n.replaceWith.apply(n, Array.prototype.slice.call(n.childNodes)); return; }
        if (n.tagName === 'H1' || n.tagName === 'H5' || n.tagName === 'H6') {
          var hn = n.ownerDocument.createElement(n.tagName === 'H1' ? 'h1' : 'h4');
          while (n.firstChild) hn.appendChild(n.firstChild);
          n.replaceWith(hn);
        }
        if (n.tagName === 'TABLE') {
          n.className = 'wb-table';
          var wrap = n.ownerDocument.createElement('div');
          wrap.className = 'wb-table-wrap';
          n.replaceWith(wrap);
          wrap.appendChild(n);
        }
        if (n.tagName === 'FIGURE') n.className = 'media-figure';
        if (n.tagName === 'IMG') {
          var s = n.getAttribute('src') || '';
          if (/^data:image\//i.test(s)) {
            var m = /^data:([^;,]+)(;base64)?,(.*)$/i.exec(s);
            if (m) {
              var bytes = m[2] ? b64ToBytes(m[3]) : new TextEncoder().encode(decodeURIComponent(m[3]));
              n.setAttribute('src', imgs.add(bytes, 'imagen.' + (m[1].split('/')[1] || 'png').replace('svg+xml', 'svg'), m[1]) || '');
            }
          } else if (s && !/^(https?:|blob:)/i.test(s) && !fetchRel) {
            n.setAttribute('src', '');   // soltado: no se sabe de que carpeta viene
          } else if (s && !/^(https?:|blob:)/i.test(s)) {
            var img = n;
            jobs.push(fetchRel(s.split(/[?#]/)[0]).then(function (b) { img.setAttribute('src', b ? imgs.add(b, s.replace(/^.*\//, '')) : ''); }));
          }
        }
      });
    })(root);
    return Promise.all(jobs).then(function () {
      root.querySelectorAll('img:not([src]), img[src=""]').forEach(function (im) { im.remove(); });
      // imagenes sueltas entre bloques: como figuras
      Array.prototype.slice.call(root.children).forEach(function (c) {
        if (c.tagName === 'IMG') c.outerHTML = figure(c.getAttribute('src'), c.getAttribute('alt'), 0);
        else if (c.tagName === 'P' && c.children.length === 1 && c.firstElementChild.tagName === 'IMG' && !c.textContent.trim()) c.outerHTML = figure(c.firstElementChild.getAttribute('src'), c.firstElementChild.getAttribute('alt'), 0);
      });
      // texto suelto en la raiz: en parrafos
      var out = '', inline = '';
      Array.prototype.forEach.call(root.childNodes, function (n) {
        var block = n.nodeType === 1 && /^(P|H\d|UL|OL|DIV|BLOCKQUOTE|PRE|FIGURE|HR|DL|TABLE)$/.test(n.tagName);
        if (block) { if (inline.trim()) out += '<p>' + inline.trim() + '</p>'; inline = ''; out += n.outerHTML; }
        else inline += n.nodeType === 1 ? n.outerHTML : esc(n.nodeValue || '');
      });
      if (inline.trim()) out += '<p>' + inline.trim() + '</p>';
      return out;
    });
  }

  function html(bytes, src) {
    var text = decodeText(bytes), imgs = new Images();
    var doc = new DOMParser().parseFromString(text, 'text/html');
    var main = doc.querySelector('article .article-content, article, main, [role=main]') || doc.body;
    return cleanHtml(main, imgs, src.fetchRel).then(function (out) {
      return { kind: 'documento', imgs: imgs, html: out || '<p></p>', title: (doc.title || '').trim() };
    });
  }

  /* =========================================================== markdown === */

  function mdInline(t) {
    var codes = [];
    t = t.replace(/`([^`]+)`/g, function (m, c) { codes.push('<code>' + esc(c) + '</code>'); return '\u0002' + (codes.length - 1) + '\u0002'; });
    t = esc(t);
    t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, '<img src="$2" alt="$1" />')
      .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, function (m, label, href) {
        return /^(https?:|mailto:|#)/i.test(href) ? '<a href="' + href + '">' + label + '</a>' : label;
      })
      .replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '<strong>$2</strong>')
      .replace(/(^|[^\w*])\*(?=\S)([^*]*?\S)\*(?!\*)/g, '$1<em>$2</em>')
      .replace(/(^|[^\w_])_(?=\S)([^_]*?\S)_(?!\w)/g, '$1<em>$2</em>')
      .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<s>$1</s>')
      .replace(/ {2,}$/g, '<br>')
      .replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2">$2</a>');
    return t.replace(/\u0002(\d+)\u0002/g, function (m, i) { return codes[+i]; });
  }

  function markdown(bytes, src) {
    var lines = decodeText(bytes).replace(/\r\n?/g, '\n').split('\n'), imgs = new Images();
    var blocks = [], i = 0;
    // al principio, la cabecera YAML no se ve
    if (lines[0] === '---') { var e = lines.indexOf('---', 1); if (e > 0) i = e + 1; }
    var paraBuf = [];
    function flush() { if (paraBuf.length) { blocks.push({ t: 'p', html: mdInline(paraBuf.join(' ').trim()) }); paraBuf = []; } }
    for (; i < lines.length; i++) {
      var l = lines[i], m;
      if (/^\s*$/.test(l)) { flush(); continue; }
      if ((m = /^(```|~~~)/.exec(l))) {
        flush();
        var code = [];
        for (i++; i < lines.length && lines[i].indexOf(m[1]) !== 0; i++) code.push(lines[i]);
        blocks.push({ t: 'pre', html: esc(code.join('\n')) });
        continue;
      }
      if ((m = /^(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l))) { flush(); blocks.push({ t: 'h' + Math.min(4, m[1].length), html: mdInline(m[2]) }); continue; }
      if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(l)) { flush(); blocks.push({ t: 'raw', html: '<hr>' }); continue; }
      if (i + 1 < lines.length && paraBuf.length === 0 && /^\s*(=+|-+)\s*$/.test(lines[i + 1]) && l.trim()) {
        blocks.push({ t: /=/.test(lines[i + 1]) ? 'h1' : 'h2', html: mdInline(l.trim()) }); i++; continue;
      }
      if ((m = /^\s*>\s?(.*)$/.exec(l))) {
        flush();
        var q = [m[1]];
        while (i + 1 < lines.length && (m = /^\s*>\s?(.*)$/.exec(lines[i + 1]))) { q.push(m[1]); i++; }
        blocks.push({ t: 'quote', html: mdInline(q.join(' ').trim()) });
        continue;
      }
      if ((m = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/.exec(l))) {
        flush();
        var task = /^\[([ xX])\]\s+(.*)$/.exec(m[3]);
        blocks.push({ t: 'li', level: Math.floor(m[1].replace(/\t/g, '    ').length / 2), ordered: /\d/.test(m[2]), html: task ? (task[1] === ' ' ? '☐ ' : '☑ ') + mdInline(task[2]) : mdInline(m[3]) });
        continue;
      }
      if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
        flush();
        var cells = function (s) { return s.trim().replace(/^\||\|$/g, '').split('|').map(function (c) { return { colspan: 1, rowspan: 1, html: mdInline(c.trim()) }; }); };
        var rows = [{ cells: cells(l), head: true }];
        i++;
        while (i + 1 < lines.length && /^\s*\|.*\|\s*$/.test(lines[i + 1])) { rows.push({ cells: cells(lines[i + 1]) }); i++; }
        blocks.push({ t: 'raw', html: table(rows) });
        continue;
      }
      if (paraBuf.length && /\s{2,}$/.test(paraBuf[paraBuf.length - 1])) paraBuf[paraBuf.length - 1] = paraBuf[paraBuf.length - 1].replace(/\s+$/, '') + '  ';
      paraBuf.push(l.replace(/^\s+/, ''));
    }
    flush();
    // las imagenes con ruta relativa se leen de su carpeta
    var tmp = document.createElement('div');
    tmp.innerHTML = blocksHtml(blocks, true);
    return cleanHtml(tmp, imgs, src.fetchRel).then(function (out) { return { kind: 'documento', imgs: imgs, html: out }; });
  }

  /* ========================================================= texto plano === */

  function plain(bytes) {
    var text = decodeText(bytes).replace(/\r\n?/g, '\n').replace(/\s+$/, '');
    var out = [], blank = 0;
    text.split('\n').forEach(function (l) {
      if (!l.trim()) { if (++blank === 1) out.push('<p></p>'); return; }
      blank = 0;
      if (l === '\f') { out.push('<div class="wd-break"></div>'); return; }
      out.push('<p>' + textHtml(l).replace(/^ /, '&nbsp;') + '</p>');
    });
    return Promise.resolve({ kind: 'documento', imgs: new Images(), html: out.join('') || '<p></p>' });
  }

  function image(bytes, src) {
    var imgs = new Images(), id = imgs.add(bytes, src.name);
    return Promise.resolve({ kind: 'documento', imgs: imgs, html: figure(id, stemOf(src.name), 0) + '<p></p>' });
  }

  /* ================================================================ pdf === */

  var PDF_MAX = 60;

  function pdf(src) {
    if (!src.path) return Promise.reject(new Error('un PDF se abre con Archivo > Abrir > Abrir archivo… (soltado en la ventana no se puede leer)'));
    return WB.invoke('print_pdf_info', { pdf: src.path }).then(function (info) {
      var pages = (info && info.pages) || [];
      if (!pages.length) throw new Error('el PDF no tiene páginas');
      var n = Math.min(PDF_MAX, pages.length), imgs = new Images(), ids = [];
      WB.ui.status('leyendo el PDF: ' + n + ' páginas…');
      var chain = Promise.resolve();
      for (var k = 0; k < n; k++) (function (k) {
        chain = chain.then(function () {
          WB.ui.status('leyendo el PDF: página ' + (k + 1) + ' de ' + n + '…');
          return WB.invoke('print_pdf_page', { pdf: src.path, page: k, dpi: 150 }).then(function (b64) {
            ids.push(imgs.add(b64ToBytes(b64), stemOf(src.name) + '-pagina-' + (k + 1) + '.png', 'image/png'));
          });
        });
      })(k);
      return chain.then(function () {
        return { kind: 'publisher', imgs: imgs, pages: ids, page: { w: pages[0][0], h: pages[0][1], m: 0 }, more: pages.length - n };
      });
    });
  }

  /* ============================================ Word 97-2003 y Publisher === */

  function wordOld(bytes) {
    var paras = WB.ole.docText(bytes);
    var out = [], blank = 0;
    paras.forEach(function (p) {
      if (!p.trim()) { if (++blank === 1) out.push('<p></p>'); return; }
      blank = 0;
      out.push('<p>' + p.split('\t').map(textHtml).join(' ').split('\n').join('<br>') + '</p>');
    });
    return Promise.resolve({ kind: 'documento', imgs: new Images(), html: out.join('') || '<p></p>' });
  }

  // De un .pub solo se recupera el texto: va en cuadros de texto, en hojas A4,
  // para recolocarlo como se quiera.
  var PUB_SHEET = 2600;
  function publisherText(bytes, src) {
    var paras = WB.ole.pubText(bytes);
    if (!paras.length) throw new Error('no se ha encontrado texto en el archivo de Publisher');
    var sheets = [], cur = [], size = 0;
    paras.forEach(function (p) {
      cur.push(p ? '<p>' + textHtml(p).split('\n').join('<br>') + '</p>' : '<p></p>');
      size += p.length + 40;
      if (size > PUB_SHEET) { sheets.push(cur.join('')); cur = []; size = 0; }
    });
    if (cur.length) sheets.push(cur.join(''));
    return Promise.resolve({ kind: 'publisher', imgs: new Images(), sheets: sheets, title: stemOf(src.name), fromPub: true });
  }

  /* ========================================================== el papel === */

  /** El papel de la lista mas parecido a unas medidas en mm. */
  function paperFor(page) {
    if (!page || !page.w || !page.h) return { paper: 'a4', orient: 'v' };
    var land = page.w > page.h, w = Math.min(page.w, page.h), h = Math.max(page.w, page.h), best = 'a4', diff = 1e9;
    ['a3', 'a4', 'a5', 'carta'].forEach(function (id) {
      var p = Ed.rawPaper(id);
      if (!p || p.id !== id) return;
      var d = Math.abs(p.mm[0] - w) + Math.abs(p.mm[1] - h);
      if (d < diff) { diff = d; best = id; }
    });
    return { paper: best, orient: land ? 'h' : 'v' };
  }

  /* ========================================================= abrir === */

  /** Lee y convierte. src: { name, path?, bytes, fetchRel? } */
  function convert(src) {
    var k = src.kind || sniff(src.bytes, src.name);
    switch (k) {
      case 'doc': return wordOld(src.bytes);
      case 'pub': return publisherText(src.bytes, src);
      case 'docx': return docx(src.bytes);
      case 'odt': return odt(src.bytes, false);
      case 'fodt': return odt(src.bytes, true);
      case 'rtf': return rtf(src.bytes);
      case 'html': return html(src.bytes, src);
      case 'md': return markdown(src.bytes, src);
      case 'txt': return plain(src.bytes);
      case 'img': return image(src.bytes, src);
      case 'pdf': return pdf(src);
      case 'xls': return Promise.reject(new Error('es una hoja de cálculo de Excel: weBlogger no abre hojas de cálculo'));
      case 'ppt': return Promise.reject(new Error('es una presentación de PowerPoint: weBlogger no abre presentaciones'));
    }
    return Promise.reject(new Error('weBlogger no sabe abrir archivos .' + extOf(src.name)));
  }

  /** Pone las imagenes convertidas como imagenes del documento abierto. */
  function placeImages(imgs) {
    if (!imgs.list.length) return;
    var urls = imgs.list.map(function (im) { return D.addAsset(im.blob, im.name); });
    var fix = function (s) { return String(s).replace(/wbimp:(\d+)/g, function (m, i) { return urls[+i] || ''; }); };
    if (E.idoc) E.idoc.querySelectorAll('img[src^="wbimp:"]').forEach(function (im) { im.setAttribute('src', fix(im.getAttribute('src'))); });
    (pub.pages || []).forEach(function (p) { if (p.body && p.body.indexOf('wbimp:') > -1) p.body = fix(p.body); });
    // las miniaturas de las hojas se pintaron antes de tener las imagenes
    if (E.changed) E.changed();
    if (pub.render) pub.render();
    if (WB.hist && WB.hist.reset) WB.hist.reset();
  }

  function finish(src, r) {
    var title = (r.title && r.title.length < 90 ? r.title : '') || stemOf(src.name);
    var fit = paperFor(r.page), o = { title: title, paper: fit.paper, orient: fit.orient, typeName: 'importado' };
    if (r.kind === 'publisher' && r.sheets) {
      o.build = function (name, ctx) {
        return r.sheets.map(function (html) {
          return ctx.sheet('<div class="pb-frame pb-text" data-wb-slot style="left:15mm;top:15mm;width:' + Math.max(40, ctx.w - 30) + 'mm">' + html + '</div>');
        });
      };
      o.pageNames = r.sheets.map(function (_, i) { return 'Página ' + (i + 1); });
    } else if (r.kind === 'publisher') {
      o.margin = 0;
      o.build = function (name, ctx) {
        return r.pages.map(function (id) {
          return ctx.sheet('<div class="pb-frame pb-img" style="left:0mm;top:0mm;width:' + ctx.w + 'mm;height:' + ctx.h + 'mm"><img src="' + id + '" alt="" style="object-fit:contain" /></div>');
        });
      };
      o.pageNames = r.pages.map(function (_, i) { return 'Página ' + (i + 1); });
    } else {
      if (r.page && r.page.m) o.margin = Math.round(r.page.m);
      o.build = function (name, ctx) { return [ctx.doc(r.html || '<p></p>')]; };
    }
    return Ed.newBlank(r.kind, o).then(function () {
      if (!E.idoc || D.s.title !== title) return;   // no se ha abierto (cancelado)
      placeImages(r.imgs);
      if (E.idoc) {
        var first = E.idoc.querySelector('.wd-body > p, .wd-body > h1, .wd-body > h2');
        if (first) { E.select(first); }
      }
      WB.ui.markDirty(true);
      var what = { doc: 'Word 97-2003', pub: 'Publisher', docx: 'Word', odt: 'OpenDocument', fodt: 'OpenDocument', rtf: 'RTF', html: 'página web', md: 'Markdown', txt: 'texto', img: 'imagen', pdf: 'PDF' }[src.kind || kindOf(src.name)] || 'documento';
      WB.ui.status('abierto ' + src.name + ' (' + what + ')' + (r.fromPub ? ' · de Publisher se recupera el texto, en cuadros que se pueden mover; la maqueta y las imágenes no' : r.kind === 'publisher' ? ' · cada página del PDF es una hoja; el texto se ve pero no se puede cambiar' : '') +
        (r.more > 0 ? ' · solo las ' + r.pages.length + ' primeras páginas' : '') + ' · se guardará en ' + D.s.path);
    });
  }

  /** Abre un archivo del disco (desde el dialogo o el explorador). Antes se
      mira de que se trata por dentro, no solo por la extension. */
  function openPath(path) {
    var name = path.replace(/^.*[\\/]/, ''), k0 = kindOf(name);
    if (k0 === 'weblog') return A.openFolder(path);
    var dir = dirOf(path);
    return WB.invoke('read_b64', { path: path }).then(b64ToBytes).then(function (bytes) {
      var k = sniff(bytes, name);
      if (!k) throw new Error('weBlogger no reconoce el archivo «' + name + '»');
      if (k !== 'html') return openConverted(name, path, dir, bytes, k);
      // una pagina html: ¿es un articulo de weBlogger, o parte de una web?
      var text = decodeText(bytes.subarray(0, Math.min(bytes.length, 262144)));
      if (/^index\.html?$/i.test(name) && /data-wb-key/.test(text.slice(0, 4096))) return A.openFolder(dir);
      if (WB.web && hasLocalAssets(text)) {
        return WB.dlg.show({
          kind: 'ask',
          title: 'Una página de una web',
          message: '«' + name + '» usa sus propias hojas de estilo, scripts o imágenes de la carpeta: es parte de una web. ¿Cómo la abro?',
          buttons: [
            { id: 'cancel', label: 'Cancelar', isCancel: true },
            { id: 'doc', label: 'Solo el texto, como documento' },
            { id: 'web', label: 'La web entera, para editarla', variant: 'primary', isDefault: true }
          ]
        }).then(function (id) {
          if (id === 'web') return WB.web.open(dir, name);
          if (id === 'doc') return openConverted(name, path, dir, bytes, k);
        });
      }
      return openConverted(name, path, dir, bytes, k);
    });
  }

  /** ¿Enlaza archivos de su carpeta? (css, js, imagenes con ruta relativa) */
  function hasLocalAssets(text) {
    var rel = /^(?![a-z][a-z0-9+.-]*:|\/\/|#|data:)/i;
    var re = /<(?:link[^>]+href|script[^>]+src|img[^>]+src)\s*=\s*["']([^"']+)["']/gi, m, n = 0;
    while ((m = re.exec(text)) && n < 400) {
      n++;
      if (rel.test(m[1].trim())) return true;
    }
    return false;
  }

  function openConverted(name, path, dir, bytes, k) {
    return convert({
      name: name, path: path, bytes: bytes, kind: k,
      fetchRel: function (rel) {
        if (/^[a-z]+:/i.test(rel) && !/^[a-z]:[\\/]/i.test(rel)) return Promise.resolve(null);
        var p = /^([a-z]:)?[\\/]/i.test(rel) ? rel : WB.join(dir, decodeURIComponent(rel));
        return WB.invoke('read_b64', { path: p }).then(b64ToBytes, function () { return null; });
      }
    }).then(function (r) { return finish({ name: name, path: path, kind: k }, r); });
  }

  /** Abre un archivo soltado en la ventana (sin ruta). */
  function openFile(file) {
    if (kindOf(file.name) === 'weblog') return Promise.reject(new Error('los archivos .weblog se abren con Archivo > Abrir > Abrir archivo… (Ctrl+O)'));
    return file.arrayBuffer().then(function (b) {
      var bytes = new Uint8Array(b), k = sniff(bytes, file.name);
      if (!k) throw new Error('weBlogger no reconoce el archivo «' + file.name + '»');
      if (k === 'pdf') throw new Error('un PDF se abre con Archivo > Abrir > Abrir archivo… (Ctrl+O)');
      return convert({ name: file.name, bytes: bytes, kind: k }).then(function (r) { return finish({ name: file.name, kind: k }, r); });
    });
  }

  /* ======================================================== acciones === */

  WB.actions['open-file'] = function () {
    var start = D.s && D.s.path ? dirOf(D.s.path) : (A.root ? A.root() : '');
    return WB.invoke('pick_open', { start: start }).then(function (path) {
      if (path) return openPath(path);
    }).catch(WB.ui.fail);
  };

  // soltar un documento en la ventana, fuera de la pagina (la pagina tiene lo suyo)
  function droppable(ev) {
    var dt = ev.dataTransfer;
    return dt && Array.prototype.indexOf.call(dt.types || [], 'Files') > -1;
  }
  document.addEventListener('dragover', function (ev) {
    if (!droppable(ev) || ev.defaultPrevented) return;
    ev.preventDefault();
    ev.dataTransfer.dropEffect = 'copy';
  });
  document.addEventListener('drop', function (ev) {
    if (!droppable(ev) || ev.defaultPrevented) return;
    var f = ev.dataTransfer.files && ev.dataTransfer.files[0];
    if (!f) return;
    ev.preventDefault();
    // una imagen soltada con un documento abierto va a la pagina, no a un documento nuevo
    if (kindOf(f.name) === 'img' && E.idoc) { WB.ui.status('suelta la imagen sobre la hoja para ponerla en el documento'); return; }
    openFile(f).catch(WB.ui.fail);
  });

  WB.importer = { openPath: openPath, openFile: openFile, convert: convert, kindOf: kindOf, sniff: sniff, KINDS: KINDS, unzip: unzip };
})();
