# weBlogger

Editor visual de artículos de blog sobre el entorno **n.k-7**: Rust + Tauri 2,
con el frontend en HTML, CSS y JavaScript plano (sin bundler ni Node).

## Descargar

- **[Instalador MSI para Windows (x64)](https://github.com/Weblackbug/weBlogger/releases/download/v1.4.0/weBlogger_1.4.0_x64_es-ES.msi)**: se instala con su acceso directo y abre los archivos `.weblog`.
- [Ejecutable portable](https://github.com/Weblackbug/weBlogger/releases/download/v1.4.0/weBlogger_1.4.0_x64_portable.exe): no necesita instalación (requiere WebView2, incluido en Windows 10/11).

Todas las versiones: [Releases](https://github.com/Weblackbug/weBlogger/releases). Descarga y actualizaciones: [canalinformatika.es/weblogger](https://www.canalinformatika.es/weblogger/).

### Actualizaciones

Desde la 1.3.4 weBlogger se actualiza solo. Al arrancar (una vez al día) y con
*Ayuda → Buscar actualizaciones…* lee la última versión publicada en
`https://www.canalinformatika.es/weblogger/version.json`; si hay una nueva
enseña sus novedades y, con *Actualizar ahora*, descarga `weblogger.exe` de esa
carpeta, comprueba que su tamaño y su huella SHA-256 son los publicados, cierra
weBlogger, sustituye su ejecutable por el nuevo y lo vuelve a abrir. Si
weBlogger está en *Archivos de programa*, Windows pide permiso para
sustituirlo; si se dice que no, se abre la versión que había. *Omitir esta
versión* deja de avisar de esa versión, y *Ayuda → Buscar actualizaciones al
arrancar* lo desactiva.

Para publicar una versión:

1. Subir el número en `src-tauri/tauri.conf.json` y `src-tauri/Cargo.toml`.
2. Compilar: `cargo tauri build --no-bundle` (dentro de `src-tauri`); no hace
   falta el instalador.
3. Escribir las novedades en un archivo (una por línea, con `- ` delante) y
   preparar la carpeta:

   ```
   powershell -ExecutionPolicy Bypass -File herramientas\publicar-actualizacion.ps1 -NotasArchivo notas.md
   ```

   Deja en `publicar\weblogger\` el `weblogger.exe`, el `version.json` y una
   página `index.html` de descarga.
4. Subir esos archivos a `/weblogger/` de la web (por FTP, o con el propio
   weBlogger: *Archivo → Abrir carpeta* y *Subir…*): primero `weblogger.exe` y
   al final `version.json`, que es el que avisa.

El `version.json`:

```json
{
  "version": "1.4.1",
  "titulo": "weBlogger 1.4.1",
  "fecha": "2026-12-23",
  "notas": "- Novedad uno\n- Novedad dos",
  "exe":      { "archivo": "weblogger.exe", "tamano": 9113600, "sha256": "…" },
  "portable": { "archivo": "weblogger.exe", "tamano": 9113600, "sha256": "…" }
}
```

(`portable` repite `exe` para que lo encuentre la 1.4.0.) Sin `sha256` no se
instala nada, y solo se descarga lo que está dentro de esa carpeta de la web.

Cada artículo es **una carpeta** lista para publicar:

```
mi-articulo/
├─ index.html
├─ css/estilos.css
├─ js/app.js
└─ imagenes/            las fotos que hayas puesto + creditos-imagenes.txt
```

No hay archivo de proyecto aparte. La paleta, las fuentes y los idiomas se
vuelven a leer de esos mismos archivos, así que weBlogger abre también los
artículos hechos a mano con esa estructura.

## Arrancar

```bash
cd src-tauri
cargo tauri dev                 # desarrollo
cargo tauri build --no-bundle   # ejecutable: target/release/weblogger.exe
cargo tauri build               # instaladores .exe (NSIS) y .msi
cargo test --lib                # pruebas del backend
```

Hace falta Rust estable y la CLI de Tauri 2 (`cargo install tauri-cli --version "^2" --locked`).

## Cómo se usa

1. **Biblioteca.** Al abrir se ven las plantillas (en blanco, diario y los tres
   reportajes de ejemplo) y los artículos de la carpeta de la biblioteca, que
   por defecto es `Documentos/weBlogger` y se cambia desde ahí mismo.
2. **Escribir.** El artículo se ve tal como quedará. Se hace clic en cualquier
   texto y se escribe encima: `Intro` abre un párrafo nuevo y `Mayús+Intro` un
   salto de línea. Pegar varios párrafos crea varios párrafos.
3. **Arrastrar a la página.** La pestaña *Elementos* del panel tiene secciones,
   columnas, ventanas, ventanas modales, pestañas, acordeones, cajas, titulares,
   citas, listas, texto artístico, imágenes, galerías, vídeo, tablas, tarjetas,
   cronologías… Se arrastran al sitio (una línea azul marca dónde caen) o se
   pulsan para añadirlos debajo de lo seleccionado.
4. **Imágenes.** Doble clic para cambiarla, o se arrastra un archivo desde el
   explorador encima. En *Propiedades*: alto, encuadre, zoom, volteo, filtros,
   pie, crédito y si se amplía al pulsarla. La imagen original no se toca.
5. **Formato.** La cinta de arriba hace de procesador de textos: estilo de
   párrafo, fuente, tamaño, negrita, color, resaltado, alineación, listas,
   enlaces, interlineado, 27 efectos con muestra (sombra, relieve 3D, neón,
   roto, rotado, espejo, fuego, oro, cómic…) y
   símbolos. *Propiedades* añade a cualquier bloque caja, bordes, sombra, giro
   y perspectiva 3D.
   La selección puede abarcar varios párrafos del mismo cuadro o de la misma
   hoja: arrastrando, con `Mayús`+clic, `Mayús`+flechas o `Ctrl+A`. No pasa de
   un cuadro de texto a otro.
6. **Texto artístico.** Curvado en arco, onda o círculo, con degradado,
   contorno, volumen e inclinación 3D. Se puede convertir un título en uno.
   La **galería de estilos** trae 508 (neón, bloque 3D, metálico, cómic,
   sello, retro, elegante, cabecera de prensa, graffiti, terror, infantil,
   tecnológico, sombra larga… cada uno en 25 colores) con buscador sin tildes,
   filtro por categorías y miniaturas con el texto propio; un clic lo prueba
   y doble clic lo aplica y cierra.
7. **Página.** Paleta (claro y oscuro), fuentes, esquinas, idiomas, y qué
   partes lleva: cabecera, portada, tira de datos, índice lateral, pie.
8. **Vista previa (F5).** La página funcionando de verdad dentro de la
   aplicación, a ancho de escritorio, tableta o móvil.

### Idiomas

Se marcan en *Página → Idiomas*. El idioma base va escrito en `index.html`; los
demás se guardan en `js/app.js`. Para traducir se elige el idioma en la barra
(o en el selector de la propia página) y se escribe encima. Lo que no esté
traducido se ve en el idioma base.

## Blog o periódico

Cada edición nueva (`Ctrl+Mayús+N`) empieza eligiendo qué se va a publicar:

| | Blog | Periódico o revista |
|---|---|---|
| Para | la web | imprimir |
| Se maqueta | a lo ancho de la pantalla | sobre la hoja, a su tamaño real, con la línea de corte de cada hoja |
| Se lee | todas las páginas seguidas, deslizando (`Ver todas` o F5) | hoja a hoja |
| Se guarda | carpeta con su web: `index.html` con las páginas seguidas, `css/`, `js/`, `imagenes/`; con varias páginas, las páginas para editar van en `fuentes/` | un solo archivo `.weblog` |
| Se exporta | PDF, Word, EPUB, HTML, Markdown, texto | **PDF del tamaño del papel** y **Word**, además del resto |

Tamaños de papel: tabloide (280×430 mm), berlinés (315×470), sábana (375×597),
revista A4, revista grande (230×300) y A3. Se cambian en *Artículo → Tamaño del
papel* o en la barra de páginas. Una publicación puede pasar de blog a periódico
y al revés en *Artículo → Tipo de publicación*.

El formato `.weblog` es un ZIP sin comprimir con `manifest.json` (formato,
papel, título y lista de páginas), cada página en `paginas/N.html` con su hoja
y su script, y las imágenes en `imagenes/`. El instalador asocia los `.weblog`
a weBlogger: doble clic en el Explorador y se abren.

## Abrir archivos de otros programas

*Archivo → Abrir → Abrir archivo…* (`Ctrl+O`), el botón de abrir de la barra o soltar
el archivo en la ventana. El archivo se convierte en un documento nuevo que se
guarda como `.weblog` en la biblioteca; el original no se toca.

Antes de abrirlo se mira **de qué se trata por dentro**, no solo por la
extensión: un `.doc` que en realidad es un `.docx`, un archivo sin extensión,
un Publisher, una web guardada como `.txt`... Las hojas de Excel y las
presentaciones de PowerPoint se reconocen y se avisa de que no se abren.

| Formato | Qué se conserva |
|---|---|
| Word `.docx` (y `.docm`, `.dotx`) | títulos, párrafos, negrita, cursiva, subrayado, tachado, listas, tablas, enlaces, imágenes, alineación, saltos de página y tamaño del papel |
| Word 97-2003 `.doc` | el texto, párrafo a párrafo (sin formato ni imágenes) |
| Publisher `.pub` | el texto de todos los cuadros, en cuadros de texto que se pueden mover, en hojas A4; la maqueta y las imágenes de Publisher están en un formato cerrado y no se recuperan (para tenerlas, exportar antes a PDF desde Publisher) |
| OpenDocument `.odt` (LibreOffice) | lo mismo |
| Texto enriquecido `.rtf` (WordPad) | párrafos, formato, alineación, tablas e imágenes PNG y JPEG |
| Página web `.html` | si usa sus propias hojas de estilo, scripts o imágenes, pregunta si abrir **la web entera** (en el modo web) o solo el texto como documento; el `index.html` de un artículo de weBlogger se abre como artículo |
| Markdown `.md` | títulos, listas, citas, código, tablas, enlaces e imágenes |
| Texto `.txt` | cada línea, un párrafo |
| Imágenes | un documento con la imagen |
| PDF | una publicación con cada página como una hoja; el texto se ve pero no se puede cambiar |

Los `.doc` protegidos con contraseña o de Word 6 y anteriores no se abren. Las
imágenes EMF y WMF de Word no se ven.

## Abrir una carpeta: artículo, web o documentos

*Archivo → Abrir → Abrir carpeta…* mira qué hay dentro:

- **un artículo de weBlogger** se abre como siempre;
- **una web cualquiera** (sus `.html`, `.css`, `.js`, imágenes, fuentes) se abre en el **modo web**;
- **una carpeta con documentos** (Word, Publisher, PDF, texto...) deja elegir cuál abrir;
- **una carpeta vacía** ofrece empezar ahí una web nueva.

## Modo web

La web se abre tal cual, con sus estilos y sus scripts, servida desde la propia
aplicación (`src-tauri/src/web.rs`). A la izquierda sus páginas y todos sus
archivos; en el centro la página; a la derecha lo seleccionado. Tres modos:

- **Editar**: se escribe directamente en la página; un clic selecciona un
  elemento (padre, subir, bajar, duplicar, eliminar, negrita, títulos, enlaces,
  imagen...). Ctrl+clic en un enlace abre esa página. Los scripts de la web no
  corren mientras se edita, para que lo que se guarda sea el HTML tal cual y no
  lo que los scripts hubieran cambiado.
- **Vista viva**: la web funciona como en el navegador, con sus scripts.
- **Código**: el texto de cualquier archivo (html, css, js...) al lado de la
  página, con colores de sintaxis como en un editor de programación (HTML,
  CSS y JavaScript, también el CSS y el JS que van dentro del HTML);
  *Aplicar* (`Ctrl+Intro`) lo enseña al momento.

Con **Insertar** se añaden bloques listos (portada, columnas, tarjetas, cifras,
cita, galería, preguntas, formulario, vídeo, pie, imagen...) y con **Efecto…**
cientos de animaciones CSS: aparecer, deslizar, zoom, giros 3D, rebotes,
latidos, bucles, al pasar el ratón, al hacer scroll, textos y fondos animados.
Sus estilos van en `wb-bloques.css`, `wb-efectos.css` y `wb-efectos.js`, que se
copian a la web al guardar, todos con clases `wbw-` y `wbfx-` para no pisar los
de la web. *Archivo → Nuevo → Sitio web…* crea una web desde cero.

Los cambios se quedan en memoria hasta **Guardar** (`Ctrl+S`), que escribe en
la misma carpeta. Antes del primer guardado se hace una **copia de seguridad**
de la carpeta entera al lado (`nombre-copia-AAAAMMDD-HHMMSS`).

### Subir la web

*Archivo → Subir a la web* (o *Subir…* en el modo web) sube la carpeta por
**FTP**, **FTPS** o **SFTP** a la carpeta del servidor que se diga, con una
barra de progreso y un botón para pararla. *Probar conexión* comprueba los
datos antes. La contraseña, si se pide recordarla, se guarda en el
Administrador de credenciales de Windows, nunca en un archivo. Las huellas de
los servidores SFTP se guardan la primera vez (`weblogger-sftp-hosts.json`) y,
si cambian, se avisa y no se sube. *Preparar un ZIP* deja la web en un `.zip`
para subirla a mano. No se suben las copias de seguridad ni las carpetas
ocultas (`.git`...). También sirve para subir un artículo de blog guardado.

## Documentos y publicaciones

Además de blog y periódico, hay dos hojas en blanco para imprimir:

- **Documento en blanco**, como en un procesador de textos: un folio (A4, A5,
  Carta u Oficio, vertical o apaisado) con sus márgenes y texto corrido. Las
  hojas se cortan solas, `Ctrl+Intro` pone un salto de página y el PDF sale
  numerado. *Artículo → Configurar página…* cambia papel, orientación,
  márgenes, numeración y encabezado.
- **Publicación en blanco**, como en un programa de autoedición: cada página
  es una hoja donde se colocan marcos libres (cuadros de texto, imágenes,
  rectángulos, elipses y líneas) que se mueven por el borde, se estiran con
  sus tiradores (ajuste a 1 mm; `Alt` afina a décimas) y se empujan con las
  flechas.

Y nueve **tipos ya maquetados** sobre esas dos hojas (*Archivo → Nuevo → De un
tipo*, la tarjeta «De un tipo» de la biblioteca o *Nueva edición*), con textos
de ejemplo para cambiar por los propios:

| Documentos | Publicaciones |
|---|---|
| Carta formal · Currículum · Informe con portada · Acta de reunión | Cartel A3 · Folleto tríptico · Tarjeta de visita (85×55 mm) · Invitación o postal (A6) · Diploma |

Se guardan en `.weblog` y se exportan a PDF del tamaño del papel, Word, EPUB,
HTML, Markdown y texto.

### Girar imágenes y rodearlas de texto

Como en Publisher y en Word, cada imagen o marco se gira y el texto la rodea, como en las páginas de un periódico:

- **Girar**: en una publicación, con el tirador verde que sale encima del marco (con `Mayús`, de 15 en 15 grados; se pega a recto y a los cuartos de vuelta). Con el marco girado, los tiradores lo estiran en su propio eje sin mover el lado de enfrente. En el panel *Propiedades* hay además un deslizador, ↺ 90°, ↻ 90°, «Recto» y voltear en horizontal o en vertical. También se gira desde *Formato → Girar*.
- **Ajuste del texto** (*Propiedades* o *Formato → Imagen y marco → Ajuste del texto*):
  - En una publicación, el texto de los cuadros que pisa el marco lo esquiva por el lado más ancho. *Cuadrado* sigue el rectángulo que lo encierra; *Estrecho* sigue su forma, girada o redonda; *Arriba y abajo* no deja texto a sus lados. *Detrás del texto* y *Delante del texto* no apartan nada. La *distancia al texto* se ajusta en milímetros. Las imágenes nuevas llegan con *Cuadrado*.
  - En un documento o un periódico, la imagen flota a la izquierda o a la derecha de su columna (*Cuadrado* o *Estrecho*) o queda centrada con el texto arriba y abajo, con su ancho en %.
- Lo que se ve en pantalla es lo que sale en el PDF, en la impresora y en el HTML exportado.

### Maquetar como en un programa profesional

**La hoja, como en Word**:

- **Panel de páginas** a la izquierda (*Ver → Panel de páginas*): una miniatura numerada por hoja. Un clic lleva a ella; arrastrándola arriba o abajo se cambia el orden de las páginas (en un documento, el de las secciones); con el botón derecho se añade, duplica, mueve o quita. Su **buscador** marca las hojas donde sale lo buscado y lo resalta en amarillo en la página; `Intro` salta a la siguiente.
- **Color y tipo de hoja** (*Formato → Color y tipo de hoja…*): lisa, rayada, de cuaderno con margen, cuadriculada, de 5 mm, milimetrada, punteada, de pentagramas o isométrica, con el paso y el color de las líneas. Sale igual en el PDF y al imprimir.
- **Tamaños de papel normalizados**: A0 a A6, B4 a B6, B5 japonés, folio, cuartilla, Carta, Oficio, Executive, Statement, Tabloid, sobres DL, C4, C5 y C6, fotos de 10 × 15 y 13 × 18, cuadrado y **a medida**. El sangrado para imprenta, con marcas de corte, está en *Exportar → PDF para imprenta*.
- **Párrafo** (botón ¶ de la cinta o *Formato → Párrafo → Sangría, espaciado, interlineado…*): sangría izquierda, derecha, de primera línea y francesa; espacio antes y después; interlineado sencillo, 1,15, 1,5, doble, múltiple o exacto; separación de letras y espacio entre palabras, con vista previa. En la cinta: reducir y aumentar la sangría y la separación de letras.
- Los párrafos no llevan recuadros al escribir y un documento o cuadro de texto nuevo empieza vacío.

**Formas y esquemas** (panel *Elementos* de una publicación, o *Insertar*):

- 65 formas: básicas (rectángulos, elipse, polígonos, cruz, corazón, nube, cilindro, cubo…), flechas, estrellas y sellos, bocadillos y todas las del **diagrama de flujo** (proceso, decisión, inicio y fin, datos, documento, base de datos, subrutina, preparación, retraso, conectores de página…).
- Llevan texto dentro (doble clic para escribir) y tienen relleno, borde, grosor, trazo continuo, discontinuo o punteado, sombra y transparencia. Se estiran, se giran y se alinean como cualquier marco.
- **Conectores**: flecha, línea, flecha doble, en ángulo y curvo, con puntas de flecha, círculo, rombo o barra. Cada extremo se arrastra con su tirador: soltado sobre una forma queda pegado a ella y la sigue al moverla. *Formato → Conectar dos formas* los pone con dos clics.

**Todo se estira con el ratón**, como en Word y Publisher:

- **Cuadros de texto**: mientras se escribe dentro, el marco sigue a la vista (en discontinuo) con sus tiradores; se estira y se mueve por el borde sin perder el cursor.
- **Imágenes del texto** (documentos, blogs y periódicos): ocho tiradores y el verde de girar. Las esquinas y los lados cambian el ancho, en % de la columna para que se adapte a cualquier pantalla; arriba y abajo cambian el alto de la foto, que se recorta sin deformarse. Doble clic en un tirador: tamaño original (o sin giro).
- **Tablas**: los bordes de las celdas se arrastran para cambiar el ancho de cada columna y el alto de cada fila; el último borde y los tiradores de los lados cambian el ancho de toda la tabla. `Tab` pasa a la celda siguiente y en la última añade una fila; `Mayús+Tab`, a la anterior. Con el botón derecho sobre una celda: insertar filas y columnas a cualquier lado, eliminarlas, igualar columnas, ajustar al contenido y fila de títulos.
- **Vídeos y HTML incrustado**: el ancho con los tiradores.

**Reglas, guías e imán** (*Ver → Reglas y guías*):

- Reglas en milímetros arriba y a la izquierda, contadas desde el borde del papel, con los márgenes en gris y la posición del ratón marcada.
- **Guías**: se sacan arrastrando desde una regla hasta la hoja. Se mueven arrastrándolas, se quitan devolviéndolas a la regla y con doble clic se escribe su posición exacta.
- *Guías de columnas y filas…* reparte la zona de dentro de los márgenes en columnas y filas con su separación.
- Las guías son de toda la publicación, como las de la página maestra de Publisher, y se guardan con ella.
- **Imán**: al mover o estirar un marco, se pega a las guías, a los márgenes, al centro de la hoja y a los bordes y centros de los demás marcos, y se ve en rosa la línea a la que se ha pegado. Con `Alt` se suelta (y se afina a décimas de milímetro).

**Varios marcos a la vez y grupos** (*Editar → Organizar marcos*):

- Para seleccionar varios marcos: `Mayús`+clic en cada uno, o arrastrar un recuadro sobre la hoja vacía. Los seleccionados se mueven juntos con el ratón y las flechas, y `Supr` los borra.
- **Agrupar** (`Ctrl+G`): el grupo se mueve, se estira y se gira entero. **Desagrupar** (`Ctrl+Mayús+G`) devuelve cada marco a su sitio, con el giro del grupo sumado al suyo.
- **Alinear** a la izquierda, al centro, a la derecha, arriba, en medio o abajo: entre ellos o, con uno solo, con los márgenes. **Distribuir** a lo ancho o a lo alto con el mismo espacio entre ellos.

**Cuadros de texto enlazados**, como en Publisher e InDesign (panel *Propiedades* o *Formato → Formas y marcos*):

- *Enlazar con otro cuadro…* y clic en el cuadro donde debe seguir el texto, en la misma página o en otra. *Seguir en una página nueva* crea la página y el cuadro de una vez.
- El texto que no cabe pasa al siguiente cuadro y el párrafo se parte por la palabra exacta. Se escriba en el cuadro que se escriba, el texto vuelve a repartirse y el cursor sigue en su sitio.
- Si el último cuadro no da para todo, se marca en rojo con «A…», como en Publisher, y no se pierde nada.
- Opcional, como en los periódicos: «Sigue en la página N» al pie y «Viene de la página N» arriba.
- *Romper el enlace* devuelve el texto al cuadro; borrar un cuadro de la historia pasa su texto al anterior.

**Estilos de párrafo** (*Formato → Párrafo → Estilos de párrafo…*, el selector de estilo de la barra o el panel *Propiedades*):

- Cada estilo guarda la etiqueta (párrafo, título, cita), la letra, el cuerpo, el grosor, la cursiva, el color, el interlineado, el espaciado, la alineación, la sangría, los espacios antes y después, las mayúsculas, la letra capital y el **estilo siguiente** al pulsar Intro (Titular → Subtítulo → Entradilla → Cuerpo).
- Al cambiar un estilo, cambian a la vez todos los párrafos que lo usan. Lo puesto a mano encima manda, como en Word.
- *Nuevo a partir del párrafo* copia el formato del párrafo del cursor; *Actualizar el estilo con este párrafo* hace lo contrario.
- *Añadir los estilos de prensa* crea un juego completo: Titular, Subtítulo, Entradilla, Cuerpo con capital, Cuerpo de texto, Ladillo, Cita destacada, Pie de foto y Firma.
- Los estilos son de toda la publicación y viajan en su CSS: se guardan, se exportan y se imprimen.

**Letra capital** (*Formato → Párrafo → Letra capital…*): en el texto, en el margen o elevada. Se eligen las líneas que ocupa, su letra, su color y la distancia al texto, y la letra cae exactamente sobre esas líneas.

## Plantillas de blog

La tarjeta **Blog** de la biblioteca (o *Archivo → Nuevo → Blog con plantilla…*)
abre el selector: **286 plantillas originales**, con buscador y filtro por
colección. Fichas con miniatura a la izquierda y la página de verdad, a escala,
a la derecha. Clic para verla, doble clic o *Crear el blog* para usarla.

- 34 escritas a mano (tabla de abajo).
- **252 de colección**: 28 temas (huerto, panadería, vino, café, montaña,
  ciclismo, correr, yoga, crianza, mascotas, fotografía, cine, música,
  videojuegos, programación, emprendimiento, finanzas, decoración, arquitectura,
  historia local, astronomía, medio ambiente, motor, artesanía, idiomas, teatro,
  mar y vela, viajes en furgoneta) × 9 estructuras (clásica, portada a toda
  pantalla, columna de lectura, guía práctica, revista, cuaderno, ficha técnica,
  crónica, álbum de fotos, boletín). Cada tema trae sus textos, cifras, pasos y
  preguntas; cada plantilla, su paleta a medida, su pareja de fuentes y su fondo.
- Las que captures de la web (abajo), en *Capturadas de la web*.

| Grupo | Plantillas |
|---|---|
| Básicas | En blanco |
| BitxoSOFT | Patrimonio · Huerta y tradición · Casa y familia: la estructura de los blogs de BitxoSOFT (cabecera con emblema, portada con insignia y foto enmarcada, tira de cifras, índice lateral, tarjetas, cronología o fichas, cita, galería y pie firmado) |
| Con fondo | Viajes y Cultura (foto a toda la portada) · Naturaleza y Crónica urbana (imagen quieta detrás de la página) · Cocina (papel) · Diario personal (cuaderno de renglones) · Tecnología (cuadrícula y aurora, en oscuro) · Minimal (puntos) |
| Lectura y opinión | Ensayo de lectura larga · Boletín por correo · Entrevista · Escritorio del escritor |
| Revista y medios | Revista digital · Directo minuto a minuto · Ensayo fotográfico · Episodio de pódcast · Crónica deportiva |
| Prácticas y guías | Receta con ficha · Guía de viaje · Tutorial técnico · Lista de consejos · Análisis de producto · Bricolaje paso a paso · Explicador ilustrado |
| Temáticas | Moda y estilo · Portafolio de estudio · Reseña de libro · Divulgación científica · Boda y eventos · Aula e infantil |

Las de los cuatro últimos grupos siguen los formatos de los blogs más leídos (el ensayo largo, el boletín por correo, el análisis con «nuestra elección», el directo, la receta con ficha…): solo la idea del formato; nombres, textos, colores, ilustraciones y fondos son propios.

En cualquier blog, **Artículo → Fondo de la página…** (o la pestaña *Página*)
abre el **catálogo de 125 fondos** con su índice: papel y folios (blanco,
marfil, cuadriculado, milimetrado, pautado, kraft, pergamino…), maderas (roble,
nogal, pino, cerezo, ébano, tarimas…), telas, piedra y mármol, pizarras y
corcho, metales, naturaleza, cielo y noche, geométricos (con los colores de la
paleta, valen en claro y oscuro), retro, degradados e infantil. Se generan con
SVG y CSS, sin imágenes de nadie. Al hacer clic se ven en la página al momento;
*Cancelar* lo deja como estaba. También se puede poner una imagen propia con
su **velo** para que se lea el texto. Seleccionando la portada, *Propiedades → Diseño de la
portada* cambia entre foto al lado, **foto a toda la portada** con el titular
encima, o portada centrada sin foto.

## Capturar estilo de página

*Archivo → Nuevo → Capturar estilo de página…* (o el botón del selector de plantillas):
se pega un enlace y weBlogger

1. descarga el HTML, sus hojas CSS (con sus `@import`) y sus scripts;
2. maqueta la página en un marco aislado, con su CSS pero **sin ejecutar su
   JavaScript**, y la enseña a la izquierda;
3. mide lo que se ve: fondo, texto, color de acento (enlaces y botones), los
   colores más usados, fuentes y tamaños de titulares y texto, peso,
   mayúsculas, interletra, esquinas, sombras, ancho de la columna, cabecera,
   menú, tipo de portada, barra lateral, tarjetas, galerías, citas, tablas,
   vídeos y suscripción;
4. lee los scripts para saber qué usa (sliders, animaciones, visor de fotos,
   modo oscuro, WordPress, estadísticas…) y dice su equivalente en weBlogger;
5. compone a la derecha **un blog muy parecido**: misma paleta (y su versión
   oscura o clara), fuentes equivalentes del catálogo, misma portada y
   estructura, y reglas CSS propias que imitan los rasgos medidos.

*Crear blog con este estilo* lo abre para escribir; *Guardar como plantilla*
lo deja en el selector (se guarda en `plantillas-capturadas.json` dentro de la
biblioteca). Se toma el estilo, no el contenido: los textos, las fotos, los
logotipos y el JavaScript de la web no se copian. Las webs que se dibujan solo
con JavaScript se analizan sobre todo por sus hojas CSS. Necesita la aplicación
de escritorio (la descarga la hace Rust, `src-tauri/src/captura.rs`).

## Barra de carga

Todo lo que tarda (abrir, guardar, componer un estilo o una plantilla, añadir
páginas, exportar, el PDF de imprenta) enseña una barra arriba y, si pasa de
medio segundo, una tarjeta con lo que está haciendo, el porcentaje de archivos
escritos o leídos y los segundos. No sale mientras hay un diálogo esperando.

## Imprimir

*Archivo → Imprimir → Imprimir…* (`Ctrl+P`, o el botón de la impresora en la barra) abre el cuadro de impresión propio de weBlogger, que habla directamente con el driver de la impresora en Windows, sin el cuadro del sistema:

- **Impresora**: las de Windows con su estado (lista, sin tinta, poca tinta, sin papel, atasco, sin conexión…), su driver y su puerto. Los faxes van aparte.
- **Ajustes del fabricante…** abre la ventana del propio driver (ahorro de tinta, modo foto, sin bordes… lo que tenga la impresora); lo que se cambie allí se guarda para esa impresora y se usa en cada impresión.
- **Buscar el modelo…**: el manual y los drivers, los cartuchos, las especificaciones de papel o la página de soporte de la marca (HP, Epson, Canon, Brother, Lexmark, Samsung), en el navegador.
- **Perfiles**: *Borrador económico* (gris, poca tinta, a dos caras), *Documento normal*, *Solo texto en negro*, *Presentación* y *Foto máxima calidad* (papel fotográfico y la mayor resolución), y los que se guarden con *+ Guardar perfil* (botón derecho para quitarlos).
- **Papel**: los tamaños que admite la impresora agrupados por normas (DIN A y B de ISO 216, sobres de ISO 269 y americanos, Norteamérica ANSI, JIS, fotos y tarjetas), con el del documento marcado; orientación; tipo de papel (normal, fotográfico, grueso… como los llame el driver) y bandeja.
- **Calidad** (borrador, normal, alta, máxima), **color** (color, escala de grises o solo negro) y **ahorro de tinta** propio: weBlogger aclara la página antes de enviarla, así que vale para cualquier impresora.
- **Páginas**: todas, un intervalo (`1-3, 5, 8-`), solo impares o solo pares (para dos caras a mano) y orden inverso; copias intercaladas; dos caras por el borde largo o el corto; ajustar a la zona imprimible o tamaño real.
- **Vista previa**: el mismo PDF que se envía, dibujado igual, sobre la hoja elegida, con rayado en la franja que la impresora no puede pintar, el aviso si algo se corta, la resolución real, y la **tinta estimada** de cada página (cobertura y su equivalencia en páginas ISO/IEC 24711 del 5 %).

La página se imprime a la resolución de la impresora con el lector de PDF de Windows, por franjas para no gastar memoria (`src-tauri/src/impresora.rs`). *Archivo → Imprimir → Cancelar la impresión en curso* la detiene; *Cuadro de Windows…* abre el de siempre. Fuera de Windows se usa el cuadro del sistema. Los documentos, publicaciones y periódicos salen a su tamaño de papel; un blog, en A4.

## PDF para imprenta

*Archivo → Imprimir → PDF para imprenta…* (`Ctrl+Mayús+P`, también el primero de *Exportar*)
prepara un PDF para rotativa o imprenta digital:

- **Formato final y sangrado** de 3, 4 o 5 mm. Cada hoja mide el formato más el
  sangrado más 10 mm de zona de marcas, con sus cajas `TrimBox` y `BleedBox`.
- **Marcas de corte** en las cuatro esquinas, **dianas de registro** en el
  centro de cada lado y **barra de color** (C, M, Y, K al 100 % y al 50 %, gris
  al 25 %), todo en color de registro y sin texto.
- **CMYK**: todos los colores, degradados, imágenes y grupos de transparencia
  pasan a CMYK; el texto negro sale a una sola tinta (K 100 %) y la carga total
  de tinta se limita al 300 %. Es una conversión genérica, sin perfil ICC.
- **Fuentes incrustadas** (subconjuntos), comprobadas una a una.
- **Color del papel**: por defecto el fondo no lleva tinta, porque el color lo
  da el papel; se puede imprimir si se quiere simular sobre papel blanco.

Al terminar, un informe de comprobación previa dice cuántas páginas y hojas
salen, si todas las fuentes van incrustadas y si queda algo en RGB. Lo hace el
backend (`src-tauri/src/imprenta.rs`): imprime cada página con Edge o Chrome sin
ventana y postprocesa el PDF.

## Normas de edición e imprenta

No existe una única «ISO del periódico»: un diario profesional cumple varias normas a la vez. **Artículo › Revisar normas de edición e imprenta…** (o el botón **Normas** de la barra de páginas) abre un panel que no bloquea, con cada aviso, un botón **Ir** que salta al sitio y, cuando tiene arreglo automático, su botón.

| Qué revisa | Norma o regla |
|---|---|
| Carga máxima de tinta del PDF: 240 % en papel prensa, 300 % en estucado | ISO 12647-3 / ISO 12647-2 |
| Resolución de las fotos al tamaño impreso (150 ppp prensa, 225 ppp revista) | ISO 12647-3 / -2 |
| Texto por debajo de 6 pt, texto fino en negativo o en color | práctica de rotativa (WAN-IFRA) |
| Formatos de papel: A4, A3; berlinés, renano y nórdico | ISO 216 / DIN 16604 |
| Pliegos de 4 hojas y hojas que ocupa cada página | imposición |
| Cuerpo de lectura (8–10,5 pt), letras por línea e interlineado | tipografía de prensa |
| Cabecera, fecha, folio y **mancheta** (pie de imprenta con depósito legal e ISSN) | ISO 3297 y ley de prensa |
| Titulares sin punto final, pies de foto, textos de muestra sin sustituir | libro de estilo |
| Comillas « », raya, puntos suspensivos, espacio antes de %, espacios dobles | ortotipografía del español |

Un periódico nuevo nace ya con **tipografía de prensa** (cuerpo de 9,5 pt e interlineado del 130 %). El bloque **Mancheta** está en Elementos › Diario. El código está en `dist/js/normas.js`.

Lo que **no** hace: el PDF no es un PDF/X certificado (ISO 15930), porque no incrusta un perfil ICC; la imprenta aplica el suyo al recibirlo.

### Ortografía, idiomas y guiones de fin de línea

Todo está en el menú **Revisar**.

- **Ortografía** en nueve idiomas: español, catalán, gallego, euskera, inglés, francés, italiano, portugués y alemán. Las faltas se subrayan en rojo; las palabras repetidas y los signos `¿` `¡` sin abrir, en azul. Nada de eso se guarda en el artículo.
- **Botón derecho** sobre una falta: sugerencias, añadir a tu diccionario, ignorar o cambiar el idioma del párrafo. **`F7`** repasa toda la publicación, falta a falta.
- **Corregir al escribir**: solo cambia lo que no tiene duda, una palabra que no existe y que con una tilde sí («tambien» → «también»). `Ctrl+Z` la deja como estaba y ya no se vuelve a tocar.
- **Idioma** de la publicación o de un solo párrafo: manda en la ortografía, en los guiones y en la ortotipografía de *Normas* (comillas « », “ ” o „ “, espacio fijo del francés, `l·l` del catalán…).
- Cada diccionario se descarga la primera vez que se usa su idioma. Después funciona sin conexión, y el texto no sale del ordenador. Son los de Hunspell, con la licencia de cada uno: [wooorm/dictionaries](https://github.com/wooorm/dictionaries).
- **Partir palabras con guion**: en columnas y cuadros de texto (de serie), en todo el texto, nunca, o solo en un párrafo. El guion no forma parte del texto: aparece y desaparece según caiga la línea. Los titulares no se parten.
- Los guiones usan los datos de partición de Microsoft Edge WebView2, que se descargan solos poco después del primer arranque. No los hay para el catalán.

### Filtros y modelos por defecto

Los 504 estilos de prensa se clasifican solos (`dist/js/estilos-indice.js`) por **país** (34, agrupados por continente), **tipo de publicación** (referencia, popular, regional, económico, deportivo, corazón, revista, cultural, satírico, digital, especializado), **época**, **color** y **papel**. La galería filtra por todos ellos. En «Nueva edición» hay **modelos por defecto** nacionales e internacionales para empezar con un clic.

## Cortes de hoja

En modo periódico, el editor marca dónde corta cada hoja tal como lo hará el
PDF: una línea de texto nunca se parte (pasa entera a la hoja siguiente), un
párrafo nunca deja menos de tres líneas sueltas a un lado del corte, y las
fotos, titulares, citas y breves pasan enteros. Como cada columna corta por su
sitio, el corte se dibuja a trozos: en rojo, sobre cada columna, a la altura
real; rayado, lo que sube a la hoja siguiente; y la regla fija de la hoja, en
línea tenue.

## Redacción

- **Saltos de página**: *Elementos → Diario → Sigue en la página / Viene de la
  página*. Se elige la página de destino en Propiedades; el número se escribe
  solo y se corrige si las páginas cambian de orden.
- **Estado de cada página**: borrador, en corrección o cerrada, con
  responsable y hora de cierre (*Página → Redacción*, o el botón derecho sobre
  la pestaña). Se ve como un punto de color en la pestaña, y la barra dice
  cuántas páginas están cerradas.
- **Medida de la pieza**: al seleccionar algo, la barra de estado dice los
  caracteres, palabras, líneas y milímetros de alto de su pieza. En
  Propiedades se le pone un objetivo de caracteres y avisa en rojo si se pasa.

## Estilos de prensa, varias páginas y exportación

**Galería de estilos** (*Archivo → Nueva desde la galería de estilos*, `Ctrl+Mayús+N`):
504 estilos de prensa repartidos en seis tradiciones (España y Portugal; Reino
Unido e Irlanda, con la prensa escocesa, galesa e irlandesa; Estados Unidos y
Canadá; Europa continental; revistas, prensa del corazón y suplementos;
Australia, América Latina, Asia y África). Se buscan por nombre, ciudad, época
o rasgo («tabloide», «glasgow», «salmón», «gótica»…) y se filtran por tradición
o por maqueta.

Un estilo no es una plantilla dibujada: es una ficha de parámetros (cabecera,
filetes, titulares, densidad, tratamiento de fotos, etiquetas, capitular,
papel, colores y tres fuentes) que se aplica sobre una de las doce maquetas
(sábana, referencia, tabloide, modular, semanario, reportaje, corazón,
económico, deportivo, cultural, local y digital). Por eso se puede **cambiar el
estilo de una página sin tocar lo escrito**. Ningún estilo lleva el nombre de
un periódico real: las cabeceras son inventadas.

**Varias páginas**: cada publicación tiene tantas páginas como se quiera, cada
una con su estilo. Están en la barra de abajo: un clic cambia de página, doble
clic la renombra, el botón derecho la duplica, la mueve o la quita, y
*Página* añade otra. Al guardar, la primera es `index.html` y las demás
`pagina-2.html`, `pagina-3.html`…, cada una con su hoja y su script, y todas
con un paginador para pasar de una a otra.

**Exportar** (*Archivo → Exportar* o el botón de la barra de páginas):

| Formato | Qué conserva |
|---|---|
| PDF A3 | la maqueta de periódico de cada página, en hojas A3 (lo imprime Edge o Chrome sin ventana) |
| PDF A4 | lo mismo en A4 |
| Word (.docx) | el texto en orden de lectura, con estilos de párrafo, negritas, listas, tablas, imágenes y enlaces; cada página en hoja nueva |
| Word 97-2003 (.doc) | lo mismo, para versiones antiguas de Word |
| EPUB | libro electrónico, una página por capítulo |
| HTML en un archivo | todas las páginas con su maqueta, imágenes incluidas |
| Markdown y texto | el contenido limpio |

La carpeta guardada ya es la web en HTML + CSS + JavaScript. Microsoft
Publisher (.pub) no se puede generar: es un formato cerrado; Publisher sí abre
los documentos de Word.

Para ampliar el motor (fichas, maquetas, textos de muestra, conversores) el
contrato está en `herramientas/CONTRATOS.md`, con un comprobador para cada pieza.

## Atajos

| Tecla | Acción |
|---|---|
| `Ctrl+N` / `Ctrl+Mayús+N` | documento nuevo en blanco / periódico o revista |
| `Ctrl+O` / `Ctrl+Mayús+O` | abrir archivo (Word, PDF, RTF…) / biblioteca |
| `Ctrl+S` / `Ctrl+Mayús+S` | guardar / guardar como |
| `Ctrl+Z` / `Ctrl+Y` | deshacer / rehacer |
| `Ctrl+B` `Ctrl+I` `Ctrl+U` | negrita, cursiva, subrayado |
| `Ctrl+K` | enlace |
| `Ctrl+D` | duplicar el bloque |
| `Alt+↑` / `Alt+↓` | subir / bajar el bloque |
| `Supr` | borrar el bloque (sin el cursor en un texto) |
| `Esc` | salir del texto y seleccionar el bloque (sale su marco y su barra) / seleccionar el contenedor |
| `Ctrl+Intro` | salto de página (documentos y periódicos) |
| `Ctrl+rueda` | zoom hacia donde está el ratón (también pellizcando en el panel táctil); solo amplía: los renglones y las columnas no cambian |
| rueda al final de la página | sigue girando y pasa a la página siguiente (y desde arriba, a la anterior), como en un libro |
| `Ctrl++` / `Ctrl+-` / `Ctrl+0` | ampliar / reducir / 100 % |
| `Ctrl+P` / `Ctrl+Mayús+P` | imprimir / PDF para imprenta |
| `Mayús`+clic | añadir o quitar un marco de la selección (publicaciones); en el cuadro donde se escribe, ampliar la selección del texto |
| `Ctrl+G` / `Ctrl+Mayús+G` | agrupar / desagrupar marcos |
| `Tab` / `Mayús+Tab` en una tabla | celda siguiente (en la última, fila nueva) / anterior |
| flechas (`Mayús`: 5 mm) | mover los marcos seleccionados 1 mm |
| `Alt` al arrastrar | sin imán, a décimas de milímetro |
| `F5` | vista previa |
| `F7` | revisar la ortografía de toda la publicación |
| `F9` | plegar el panel |
| `F11` | pantalla completa |

## Estructura

```
weBlogger/
├─ Setup.cfg                    tema, panel y carpeta de la biblioteca (se crea solo)
├─ dist/                        frontend
│  ├─ index.html                armazón n.k-7 + sprite de iconos
│  ├─ css/tokens.css            variables y temas (dark, metal, blue, violet y light)
│  ├─ css/base.css              ventana, menú, barras, dock (n.k-7)
│  ├─ css/components.css        botones, diálogos, avisos (n.k-7)
│  ├─ css/editor.css            cinta, escenario, marcos, paneles, biblioteca
│  ├─ plantilla/estilos.css     hoja de estilos que lleva cada artículo
│  ├─ plantilla/app.js          JavaScript que lleva cada artículo
│  ├─ plantilla/editor-frame.css  solo dentro del editor, no se exporta
│  ├─ web/wb-marco.js           va dentro de la web que se edita y habla con la aplicación
│  ├─ web/wb-bloques.css        estilos de los bloques que se insertan en una web
│  ├─ web/wb-efectos.css .js    los efectos (se copian a la web que los usa)
│  ├─ arranque.html             ventana de arranque con la barra de carga
│  └─ js/
│     ├─ env.js                 puente con Rust y Setup.cfg
│     ├─ dialogs.js  ui.js      diálogos, menús, dock, tema (n.k-7)
│     ├─ bloques.js             catálogo: tipos, elementos, fuentes, paletas
│     ├─ plantillas.js          plantillas de blog (BitxoSOFT y con fondo)
│     ├─ plantillas-mas.js      22 plantillas con formatos de blog conocidos
│     ├─ plantillas-gen.js      252 plantillas de colección (28 temas × 9)
│     ├─ captura.js             capturar el estilo de una página
│     ├─ fondos-catalogo.js     125 fondos generados (papel, madera, piedra…)
│     ├─ fondos.js              selector de plantillas y de fondos, portada
│     ├─ ocupado.js             barra de carga (se carga la última)
│     ├─ documento.js           leer y escribir la carpeta del artículo
│     ├─ editor.js              selección, escritura, arrastrar, deshacer
│     ├─ formato.js             cinta de texto, texto artístico, imágenes
│     ├─ arte.js                galería de 508 estilos de texto artístico y su buscador
│     ├─ maqueta.js             el texto rodea las imágenes (ajuste del texto) y su giro
│     ├─ reglas.js              reglas, guías e imán
│     ├─ grupos.js              varios marcos: agrupar, alinear, distribuir
│     ├─ cadenas.js             cuadros de texto enlazados
│     ├─ estilos-parrafo.js     estilos de párrafo y letra capital
│     ├─ tiradores.js           tiradores de imágenes, tablas y vídeos; columnas y filas de tabla
│     ├─ seleccion.js           selección de texto a través de varios párrafos
│     ├─ ortografia.js          ortografía por idiomas, corrección al escribir y guiones de fin de línea
│     ├─ hoja.js                color y tipo de hoja, panel de páginas con buscador
│     ├─ parrafo.js             sangrías, espaciado, interlineado y separación de letras
│     ├─ formas.js              formas, diagramas de flujo y conectores
│     ├─ imprimir.js            cuadro de impresión: impresora, perfiles, papel, tinta, vista previa
│     ├─ paneles.js             elementos, propiedades, página, esquema
│     ├─ importar.js            abrir Word, ODT, RTF, PDF, HTML, Markdown, texto e imágenes (mira de qué se trata por dentro)
│     ├─ ole.js                 Word 97-2003 (.doc) y Publisher (.pub): su texto
│     ├─ web.js                 modo web: abrir y editar una web cualquiera, bloques, guardar con copia
│     ├─ resaltado.js           colores de sintaxis del editor de código (HTML, CSS, JS)
│     ├─ efectos-web.js         catálogo y selector de los efectos CSS para webs
│     ├─ subir.js               subir la web por FTP, FTPS o SFTP, o en un ZIP
│     └─ app.js                 biblioteca, archivo, vista previa, menús
├─ src-tauri/src/idiomas.rs     diccionarios (descarga, comprobar, sugerir) y guiones del PDF
├─ src-tauri/src/impresora.rs   driver de la impresora (papeles, tipos, ajustes) e impresión del PDF
├─ src-tauri/src/web.rs         modo web: sirve la web abierta, cambios sin guardar y copia de seguridad
├─ src-tauri/src/subir.rs       subir por FTP, FTPS y SFTP, contraseñas en Windows, ZIP
└─ src-tauri/src/lib.rs         archivos, selector de carpetas, ventanas
```

### Cómo añadir cosas

- **Un elemento arrastrable**: una entrada en `WB.CATALOG` (`bloques.js`) con su
  HTML, su tipo en `WB.TYPES`, y sus reglas en `plantilla/estilos.css`.
- **Una plantilla de blog**: una entrada en `WB.TEMPLATES` (`plantillas.js`)
  con `build(titular)` y su `thumb` para la miniatura.
- **Un fondo**: una línea `add(categoría, id, nombre, tono, css)` en
  `fondos-catalogo.js`; el tono `theme` usa los colores de la paleta.
- **Una paleta**: una entrada en `WB.PALETTES` (`bloques.js`).
- **Una fuente**: una línea en `WB.FONTS` con los pesos que existen de verdad en
  Google Fonts (un peso inexistente hace fallar la hoja entera).
- **Un tema de la aplicación**: un bloque `[data-theme]` en `tokens.css` y su
  nombre en `THEMES` (`ui.js`).

`Setup.cfg` vive en la raíz del proyecto en desarrollo; instalado, en `%APPDATA%/weBlogger` (o junto al ejecutable si ya hay uno allí: modo portable).
La variable de entorno `WEBLOGGER_CONFIG` tiene prioridad, útil para pruebas.
