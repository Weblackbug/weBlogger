/* ==========================================================================
   weBlogger - indice de los estilos de prensa.

   Clasifica cada ficha para poder filtrarla en la galeria: pais, tipo de
   publicacion, epoca, papel recomendado y color. No hay que escribir nada en
   las fichas: todo sale de su nombre, su referencia, su maqueta y sus
   parametros. Si una ficha trae ya `pais`, `tipo` o `epoca`, se respeta.

   Tambien elige los MODELOS POR DEFECTO, nacionales e internacionales: un
   estilo representativo de cada tipo de publicacion, para empezar con un clic.
   ========================================================================== */
(function () {
  'use strict';

  var S = WB.styles;
  if (!S) return;

  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

  /* ------------------------------------------------------------- pais -- */
  // [pais, continente, expresion sobre nombre + referencia (sin tildes)]
  var PAISES = [
    ['Portugal', 'Europa', /portug|lisbo|\boporto\b|portuense|coimbra|alentej|madeir|azor|algarv|\bminho\b|duriense|\bdo porto\b/],
    ['España', 'Europa', /espan|madril|matritense|barcelon|catalan|valencian|sevillan|andalu|vasc[oa]|bilba|galleg|galicia|asturi|aragon|zaragoz|castellan|santander|montanes|gaditan|cadiz|granadin|malague|mallorq|balear|canari|navarr|riojan|extremen|murcian|alicant|leones|ovetens|donostiarra|vigues|corunes|peninsula|transicion|restauracion|toros|zarzuela/],
    ['Irlanda', 'Europa', /irland|dublin|\bcork\b|galway|belfast|ulster/],
    ['Reino Unido', 'Europa', /britan|londinens|londres|ingles[a]?\b|inglaterra|escoces|escocia|glasgow|edimburgo|gales|gales[a]?\b|cardiff|manchester|liverpool|yorkshire|fleet street|victorian|eduardian|\breino unido\b|midlands|cornualles|birmingham|newcastle|leeds|oxford|cambridge/],
    ['Países nórdicos', 'Europa', /sueco|suecia|estocolm|norueg|oslo|danes|dinamarca|copenhague|finland|finlandes|helsinki|island|nordic|escandinav|gotemburgo|bergen/],
    ['Suiza', 'Europa', /suiz|zurich|ginebr|basilea|berna\b|helvet|lausana|\bvaud\b|tesines|ciudad federal/],
    ['Austria', 'Europa', /austri|viena|vienes|salzburg|tirol/],
    ['Países Bajos', 'Europa', /holand|neerland|amsterdam|roterdam|rotterdam|paises bajos|\bla haya\b|utrecht/],
    ['Bélgica', 'Europa', /belg|brusel|flamenc|valon|amberes/],
    ['Europa central y oriental', 'Europa', /polac|polonia|varsovia|cracovia|checo|praga|hungar|budapest|ruman|bucarest|bulgar|serbi|belgrad|croat|zagreb|esloven|eslovac|ucrani|kiev|ruso|rusia|moscu|moscovit|petersburg|sovietic|baltic|eston|leton|lituan|yugoslav/],
    ['Grecia y Turquía', 'Europa', /grieg|grecia|atenas|atenien|turc|turquia|estambul|bosforo|chipr/],
    ['Francia', 'Europa', /franc[ei]|paris|parisin|lyon|marsell|breton|provenz|burdeos|normand|alsaci|belle epoque|mayo del 68|riviera|costa azul/],
    ['Italia', 'Europa', /italian|italia\b|roman[oa]\b|\broma\b|milan|turin|napolitan|napoles|venecia|venecian|florenti|sicili|palerm|genov|bolon|dolce vita|santa sede|pontific/],
    ['Alemania', 'Europa', /aleman|berlin\b|berlines del imperio|francfort|munich|muniques|hamburg|colonia\b|renan|bavar|baviera|sajon|weimar|leipzig|stuttgart|dusseldorf/],
    ['Canadá', 'América del Norte', /canad|toronto|montreal|quebe|vancouver|winnipeg|ottawa|praderas de|halifax|calgary|bay street/],
    ['México', 'América Latina', /mexic|chilang|tapati|regiomont|guadalajara|monterrey|yucate|veracruz|tijuan|oaxaque|nota roja|rio bravo|telenovela/],
    ['Argentina', 'América Latina', /argentin|porten|buenos aires|cordobes|rosarin|mendocin|rioplat|patagon/],
    ['Brasil', 'América Latina', /brasil|paulist|carioca|\brio de janeiro\b|diario popular de rio|maracana|bahian|gaucho|porto alegre|mineir|recife|brasilia|faria lima|suburbios/],
    ['Chile', 'América Latina', /chilen|santiaguin|valparais|\bchile\b/],
    ['Colombia', 'América Latina', /colombian|bogotan|medellin|antioquen|paisa|calen|barranquill|cartagener/],
    ['Perú', 'América Latina', /peru|limen|\bde lima\b|chicha|cusquen|arequip/],
    ['Uruguay y Paraguay', 'América Latina', /urugu|montevide|batllista|paragu|asuncion/],
    ['Venezuela, Ecuador y Bolivia', 'América Latina', /venezol|caraque|ecuator|quiten|guayaquil|bolivian|pacen|andin[oa]/],
    ['Caribe y Centroamérica', 'América Latina', /cuban|haban|puertorriq|dominican|caribe|centroameric|guatemal|costarric|paname|hondur|salvador|nicarag|jamaic/],
    ['Australia y Nueva Zelanda', 'Oceanía', /australi|sidney|sydney|melbourne|brisbane|perth|adelaida|canberra|auckland|neozeland|nueva zelanda|wellington|outback|interior arido|hobart|tasmania|darwin|top end|isla sur|canterbury|esquilador|ganadero y el triguero|femenino de supermercado/],
    ['Japón', 'Asia', /japon|tokio|osaka|kioto/],
    ['China y Asia oriental', 'Asia', /chin[oa]\b|china\b|pekin|shanghai|hong kong|cantones|corean|corea|seul|taiwan|singapur|malay|indones|yakarta|filipin|tagalo|manila|tailand|bangkok|vietnam/],
    ['India y sur de Asia', 'Asia', /\bindi[oa]\b|\bindia\b|hindi|bombay|mumbai|delhi|calcuta|criquet|pakistan|karachi|lahore|bangla|ceilan|sri lanka|nepal|tren de cercanias/],
    ['Oriente Medio', 'Asia', /arabe|golfo\b(?! de napoles)|dubai|egipci|\bcairo\b|liban|beirut|israel|tel aviv|jerusalen|iran|teheran|saudi|kuwait|qatar|jordan|bagdad|magreb|marroqu|casablanca|tunec|argelin/],
    ['África', 'África', /african|sudafric|johannesburgo|ciudad del cabo|nigeri|lagos\b|kenia|nairobi|ghan|accra|etiop|senegal|dakar|tanzan|ugand|congo|angol|mozamb/],
    ['Estados Unidos', 'América del Norte', /estadounid|neoyorquin|nueva york|chicago|californi|texan|texas|boston|washington|nueva inglaterra|nueva orleans|medio oeste|\bee\. ?uu|norteameric|san francisco|los angeles|hollywood|miami|filadelfia|detroit|seattle|suren[oa]|\bdel sur profundo\b|manhattan|brooklyn|harlem|denver|atlanta|kansas|ohio|far west|oeste american|alaska|rocosas/]
  ];
  var GRUPO_PAIS = {
    iberia: ['España', 'Europa'], britanica: ['Reino Unido', 'Europa'], norteamerica: ['Estados Unidos', 'América del Norte'],
    europa: ['Otros de Europa', 'Europa'], mundo: ['Otros países', 'Resto del mundo'], revistas: ['Internacional', 'Resto del mundo']
  };
  // dentro de cada grupo, los paises que tienen sentido (un «romano» de iberia no es de Italia por un adjetivo suelto)
  var GRUPO_OK = {
    iberia: /^(España|Portugal)$/,
    britanica: /^(Reino Unido|Irlanda)$/,
    norteamerica: /^(Estados Unidos|Canadá|México)$/
  };

  function paisDe(st, text) {
    for (var i = 0; i < PAISES.length; i++) {
      if (!PAISES[i][2].test(text)) continue;
      if (GRUPO_OK[st.grupo] && !GRUPO_OK[st.grupo].test(PAISES[i][0])) continue;
      return [PAISES[i][0], PAISES[i][1]];
    }
    return GRUPO_PAIS[st.grupo] || ['Internacional', 'Resto del mundo'];
  }

  /* ------------------------------------------------------------- tipo -- */
  var TIPOS = [
    ['referencia', 'Diario de referencia', 'Información general seria: política, economía e internacional'],
    ['popular', 'Diario popular (tabloide)', 'Titulares grandes, foto dominante, sucesos, deporte y televisión'],
    ['regional', 'Regional y local', 'El diario de una ciudad o una comarca, y la prensa de proximidad'],
    ['economico', 'Económico y financiero', 'Mercados, empresas y análisis; a menudo en papel salmón'],
    ['deportivo', 'Deportivo', 'Portada de foto y marcador, crónica, clasificaciones'],
    ['corazon', 'Corazón y sociedad', 'Prensa rosa, celebridades y televisión'],
    ['revista', 'Revista y suplemento', 'Semanarios, mensuales, dominicales y reportaje largo'],
    ['cultural', 'Cultura, libros y opinión', 'Suplementos literarios, crítica y pensamiento'],
    ['satirico', 'Satírico y humor', 'Caricatura, viñeta y sátira política'],
    ['digital', 'Nativo digital', 'Medios nacidos en la red'],
    ['especial', 'Especializado y de nicho', 'Profesionales, aficiones, comunidades y boletines']
  ];
  var MAQ_TIPO = {
    sabana: 'referencia', referencia: 'referencia', modular: 'referencia', tabloide: 'popular', local: 'regional',
    financiero: 'economico', deportivo: 'deportivo', rosa: 'corazon', revista: 'revista', reportaje: 'revista',
    cultural: 'cultural', digital: 'digital'
  };
  function tipoDe(st, text) {
    if (/satiric|humor|caricatur|vineta|historieta|tebeo|comic/.test(text)) return 'satirico';
    if (/deportiv|esportiv|futbol|criquet|rugby|beisbol|hockey|ciclis|hipic|boxeo|motor\b/.test(text) && st.maqueta === 'deportivo') return 'deportivo';
    if (/economic|financier|salmon|bolsa|mercantil|negocios|empresa|cotizacion/.test(text) && (st.maqueta === 'financiero' || /^(diario|salmon|economico)/.test(norm(st.name)))) return 'economico';
    if (st.maqueta === 'local' && /parroqui|boletin|gremi|sindic|universit|escolar|estudiant|vecinal|asociacion|hoja de|teleprograma|comunidad/.test(text)) return 'especial';
    if (st.grupo === 'revistas' && /(moda|viaje|coche|motor|cocina|mesa|decoracion|ciencia|tecnolog|musica|cine|foto|jardin|arquitect|interior|pulp|naturaleza|historia|infantil|juvenil)/.test(text) && st.maqueta !== 'rosa') return st.maqueta === 'cultural' ? 'cultural' : 'revista';
    return MAQ_TIPO[st.maqueta] || 'referencia';
  }

  /* ------------------------------------------------------------ epoca -- */
  var EPOCAS = [
    ['historico', 'Histórico (hasta 1939)', 'Prensa de plomo: del XIX a la Segunda Guerra Mundial'],
    ['clasico', 'Clásico (1940-1989)', 'Del huecograbado al offset y la fotocomposición'],
    ['contemporaneo', 'Contemporáneo (1990-hoy)', 'Color, rediseños modulares, compactos y digitales']
  ];
  var DECADAS = { veinte: 1925, treinta: 1935, cuarenta: 1945, cincuenta: 1955, sesenta: 1965, setenta: 1975, ochenta: 1985, noventa: 1995 };
  function epocaDe(st, text) {
    var y = 0, m;
    var re = /\b(1[789]\d\d|20[0-2]\d)\b/g;
    while ((m = re.exec(text))) { if (!y || +m[1] < y) y = +m[1]; }
    if (!y) { m = /(?:anos|de los|del?)\s+(veinte|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)\b/.exec(text); if (m) y = DECADAS[m[1]]; }
    if (!y) {
      if (/decimonon|\bxix\b|siglo xix|restauracion|belle epoque|victorian|eduardian|fin de siglo|modernist|gran guerra|entreguerras|republican[oa] de|weimar|cromolitograf|grabados|linotip|de plomo|telegramas/.test(text)) y = 1900;
      else if (/posguerra|huecograbado|transicion|guerra fria|franquis|maquina de escribir|fotocomposic|contracultur|punk|mayo del 68|fanzine|dolce vita/.test(text)) y = 1960;
      else if (/digital|nativ|en la red|redisen|compacto|infografi|gratuito|online|\bweb\b|datos|newsletter|podcast|contemporane|actual|siglo xxi/.test(text)) y = 2010;
    }
    if (!y) {
      // sin pista en el texto: lo dice el aspecto
      if (st.t.foto === 'bn' && st.t.dens === 'densa' && (st.t.cab === 'gotica' || st.t.filetes === 'dobles')) y = 1900;
      else if (st.t.foto === 'bn') y = 1960;
      else y = 2010;
    }
    return y < 1940 ? 'historico' : (y < 1990 ? 'clasico' : 'contemporaneo');
  }

  /* --------------------------------------------------- papel y color -- */
  var MAQ_PAPEL = {
    sabana: 'sabana', referencia: 'berlines', financiero: 'berlines', modular: 'tabloide', tabloide: 'tabloide', deportivo: 'tabloide',
    local: 'tabloide', digital: 'tabloide', revista: 'revista', rosa: 'revista', reportaje: 'magazine', cultural: 'revista'
  };
  var COLORES = [
    ['bn', 'Blanco y negro', 'Fotos en negro: una sola tinta, la impresión más barata'],
    ['salmon', 'Papel salmón o de color', 'Papel teñido: económicos y deportivos'],
    ['color', 'A todo color', 'Cuatricromía en todas las páginas']
  ];
  function colorDe(st, text) {
    if (/salmon|papel rosa|rosado|papel tenido/.test(text)) return 'salmon';
    var p = String(st.c && st.c[0] || '#ffffff').replace('#', '');
    if (p.length === 6) {
      var r = parseInt(p.substr(0, 2), 16), g = parseInt(p.substr(2, 2), 16), b = parseInt(p.substr(4, 2), 16);
      if (r - b > 34 && r - g > 12 && r > 225) return 'salmon';      // papel claramente rosado o salmon
    }
    return st.t.foto === 'bn' ? 'bn' : 'color';
  }

  /* ---------------------------------------------------------- aplicar -- */
  S.list.forEach(function (st) {
    var text = norm(st.name + ' · ' + st.ref);
    var p = st.pais ? [st.pais, st.continente || ''] : paisDe(st, text);
    st.pais = p[0];
    st.continente = p[1];
    st.tipo = st.tipo || tipoDe(st, text);
    st.epoca = st.epoca || epocaDe(st, text);
    st.papel = st.papel || MAQ_PAPEL[st.maqueta] || 'tabloide';
    st.color = st.color || colorDe(st, text);
    st.serif = /sans|grotesc|palo seco|helvet|inter\b|roboto|oswald|archivo|barlow|montserrat|work sans|ibm plex sans|source sans|fira sans|dm sans|manrope|rubik|poppins|bebas|anton/i.test(st.display) ? 'palo' : 'serifa';
  });

  function count(key) {
    var m = Object.create(null);
    S.list.forEach(function (st) { m[st[key]] = (m[st[key]] || 0) + 1; });
    return m;
  }
  var nPais = count('pais'), nTipo = count('tipo'), nEpoca = count('epoca'), nColor = count('color'), nPapel = count('papel');

  var conts = ['Europa', 'América del Norte', 'América Latina', 'Asia', 'Oceanía', 'África', 'Resto del mundo'];
  var paises = [];
  conts.forEach(function (c) {
    var seen = Object.create(null), items = [];
    S.list.forEach(function (st) {
      if (st.continente !== c || seen[st.pais]) return;
      seen[st.pais] = true;
      items.push({ id: st.pais, name: st.pais, n: nPais[st.pais] });
    });
    // España primero; lo demas, por numero de estilos
    items.sort(function (a, b) { return (b.id === 'España') - (a.id === 'España') || b.n - a.n; });
    if (items.length) paises.push({ group: c, items: items });
  });

  S.facets = {
    pais: paises,
    tipo: TIPOS.filter(function (t) { return nTipo[t[0]]; }).map(function (t) { return { id: t[0], name: t[1], desc: t[2], n: nTipo[t[0]] }; }),
    epoca: EPOCAS.map(function (t) { return { id: t[0], name: t[1], desc: t[2], n: nEpoca[t[0]] || 0 }; }),
    color: COLORES.map(function (t) { return { id: t[0], name: t[1], desc: t[2], n: nColor[t[0]] || 0 }; }),
    papel: nPapel
  };
  S.tipoName = function (id) { var t = TIPOS.filter(function (x) { return x[0] === id; })[0]; return t ? t[1] : id; };
  S.epocaName = function (id) { var t = EPOCAS.filter(function (x) { return x[0] === id; })[0]; return t ? t[1] : id; };

  /* ------------------------------------------------ modelos por defecto -- */
  // Un estilo representativo de cada tipo, elegido del catalogo: contemporaneo
  // y, en lo nacional, de España. `papel` es el que se propone al elegirlo.
  var MODELOS = [
    { tipo: 'referencia', name: 'Diario de referencia', papel: 'berlines', maq: ['referencia', 'modular', 'sabana'] },
    { tipo: 'regional', name: 'Diario regional o local', papel: 'tabloide', maq: ['local', 'modular', 'referencia'] },
    { tipo: 'popular', name: 'Diario popular', papel: 'tabloide', maq: ['tabloide'] },
    { tipo: 'economico', name: 'Económico', papel: 'berlines', maq: ['financiero'] },
    { tipo: 'deportivo', name: 'Deportivo', papel: 'tabloide', maq: ['deportivo'] },
    { tipo: 'revista', name: 'Revista o dominical', papel: 'revista', maq: ['revista', 'reportaje'] },
    { tipo: 'cultural', name: 'Suplemento cultural', papel: 'revista', maq: ['cultural'] },
    { tipo: 'corazon', name: 'Corazón y sociedad', papel: 'revista', maq: ['rosa'] }
  ];
  function elegir(m, test, used) {
    var pool = S.list.filter(function (st) { return st.tipo === m.tipo && test(st) && !used[st.id]; });
    if (m.tipo === 'regional') pool = pool.filter(function (st) { return st.tipo === 'regional'; });
    var by = function (f) { var x = pool.filter(f); if (x.length) pool = x; };
    by(function (st) { return st.epoca === 'contemporaneo'; });
    by(function (st) { return st.maqueta === m.maq[0]; });
    by(function (st) { return st.color !== 'bn'; });
    return pool[0] || null;
  }
  function modelos(test, tag, picks) {
    var used = Object.create(null), out = [];
    // primero los elegidos a mano; si alguno falta en el catalogo, lo suple el algoritmo
    picks.forEach(function (pk) {
      var st = S.byId[pk[0]];
      if (!st) return;
      used[st.id] = true;
      st.recomendado = tag;
      out.push({ id: st.id, name: pk[1], tipo: st.tipo, papel: pk[2] || st.papel, st: st });
    });
    MODELOS.forEach(function (m) {
      if (out.some(function (o) { return o.tipo === m.tipo; })) return;
      var st = elegir(m, test, used);
      if (!st) return;
      used[st.id] = true;
      st.recomendado = tag;
      out.push({ id: st.id, name: m.name, tipo: m.tipo, papel: m.papel, st: st });
    });
    return out;
  }
  S.defaults = {
    nacional: modelos(function (st) { return st.pais === 'España'; }, 'nacional', [
      ['iberia-005', 'Diario de referencia', 'berlines'],
      ['iberia-018', 'Diario regional', 'tabloide'],
      ['iberia-034', 'Comarcal o local', 'tabloide'],
      ['iberia-029', 'Diario popular', 'tabloide'],
      ['iberia-053', 'Gratuito', 'tabloide'],
      ['iberia-051', 'Económico', 'berlines'],
      ['iberia-040', 'Deportivo', 'tabloide'],
      ['iberia-062', 'Dominical o revista', 'magazine'],
      ['iberia-064', 'Suplemento cultural', 'revista'],
      ['iberia-059', 'Corazón y sociedad', 'revista']
    ]),
    internacional: modelos(function (st) { return st.pais !== 'España' && st.pais !== 'Portugal'; }, 'internacional', [
      ['britanica-002', 'Sábana británica', 'sabana'],
      ['norteamerica-001', 'Referencia de EE. UU.', 'sabana'],
      ['europa-002', 'Referencia alemana', 'nordico'],
      ['europa-028', 'Referencia francesa', 'berlines'],
      ['britanica-005', 'Compacto europeo', 'tabloide'],
      ['britanica-009', 'Tabloide popular', 'tabloide'],
      ['britanica-013', 'Financiero salmón', 'sabana'],
      ['europa-050', 'Deportivo en papel rosa', 'berlines'],
      ['norteamerica-062', 'Semanario de noticias', 'magazine'],
      ['norteamerica-068', 'Suplemento de libros', 'tabloide'],
      ['norteamerica-033', 'Revista de celebridades', 'magazine'],
      ['norteamerica-043', 'Semanario local', 'tabloide']
    ])
  };
})();
