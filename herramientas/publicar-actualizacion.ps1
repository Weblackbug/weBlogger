# Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
# weBlogger - prepara la carpeta "weblogger" que se sube a la web de
# actualizaciones (https://www.canalinformatika.es/weblogger/).
#
# Despues de compilar (cargo tauri build) se ejecuta:
#
#   powershell -ExecutionPolicy Bypass -File herramientas\publicar-actualizacion.ps1 -Notas "- Novedad uno`n- Novedad dos"
#   (o -NotasArchivo notas.md)
#
# Deja en publicar\weblogger\:
#   weblogger.exe    el programa (sin instalador): con el se actualizan todos
#   version.json     lo que lee weBlogger para saber si hay version nueva
#   index.html       pagina de descarga para personas
# Se sube el contenido de esa carpeta a /weblogger/ de la web: primero
# weblogger.exe y al final version.json.
#
# No hace falta el instalador: basta con  cargo tauri build --no-bundle
param(
    [string]$Notas = '',
    [string]$NotasArchivo = '',
    [string]$Salida = ''
)
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
$tauri = Join-Path $raiz 'src-tauri'
$release = Join-Path $tauri 'target\release'
if (-not $Salida) { $Salida = Join-Path $raiz 'publicar\weblogger' }

$conf = Get-Content (Join-Path $tauri 'tauri.conf.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$ver = $conf.version
if (-not $ver) { throw 'tauri.conf.json no dice la version' }

$exe = Join-Path $release 'weblogger.exe'
if (-not (Test-Path $exe)) { throw "No esta $exe : compila antes con cargo tauri build --no-bundle" }
$edad = (Get-Date) - (Get-Item $exe).LastWriteTime
if ($edad.TotalHours -gt 12) { Write-Warning ("weblogger.exe se compilo hace {0:N0} horas: comprueba que es la {1}" -f $edad.TotalHours, $ver) }

if ($NotasArchivo) { $Notas = Get-Content $NotasArchivo -Raw -Encoding UTF8 }
$Notas = ($Notas -replace '`n', "`n").Trim()

New-Item -ItemType Directory -Force $Salida | Out-Null
# fuera lo de versiones anteriores (msi, portables con nombre de version)
Get-ChildItem $Salida -File | Where-Object { $_.Name -match '^weBlogger_.*\.(msi|exe)$' } | Remove-Item
Copy-Item $exe (Join-Path $Salida 'weblogger.exe') -Force

$f = Get-Item (Join-Path $Salida 'weblogger.exe')
$ficha = [ordered]@{
    archivo = $f.Name
    tamano  = $f.Length
    sha256  = (Get-FileHash $f.FullName -Algorithm SHA256).Hash.ToLower()
}
$fecha = Get-Date -Format 'yyyy-MM-dd'
$datos = [ordered]@{
    version  = $ver
    titulo   = "weBlogger $ver"
    fecha    = $fecha
    notas    = $Notas
    exe      = $ficha
    portable = $ficha      # lo que busca la 1.4.0 portable
}
$utf8 = New-Object System.Text.UTF8Encoding($false)   # sin BOM
[IO.File]::WriteAllText((Join-Path $Salida 'version.json'), ($datos | ConvertTo-Json -Depth 4), $utf8)

# pagina de descarga sencilla
function Get-Html($t) { [System.Net.WebUtility]::HtmlEncode($t) }
$lista = ''
foreach ($l in ($Notas -split "`n")) {
    $l = $l.Trim() -replace '^[-*]\s*', ''
    if ($l) { $lista += "      <li>$(Get-Html $l)</li>`n" }
}
if ($lista) { $lista = "    <h2>Novedades</h2>`n    <ul>`n$lista    </ul>`n" }
$mb = { param($n) ('{0:N1} MB' -f ($n / 1MB)) }
$html = @"
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>weBlogger $ver</title>
  <style>
    body { margin: 0; font: 16px/1.6 system-ui, Segoe UI, sans-serif; background: #12141a; color: #e6e8ee; }
    main { max-width: 640px; margin: 0 auto; padding: 48px 24px; }
    h1 { margin: 0 0 4px; font-size: 30px; }
    .sub { color: #9aa3b2; margin: 0 0 28px; }
    a.bajar { display: block; padding: 14px 18px; margin: 0 0 10px; border: 1px solid #2c313c; border-radius: 8px; color: #e6e8ee; text-decoration: none; background: #1a1d25; }
    a.bajar:hover { border-color: #6ea8fe; }
    a.bajar small { display: block; color: #9aa3b2; }
    h2 { font-size: 18px; margin: 32px 0 8px; }
    code { font-size: 12px; color: #9aa3b2; word-break: break-all; }
  </style>
</head>
<body>
  <main>
    <h1>weBlogger $ver</h1>
    <p class="sub">Editor de blogs, documentos y publicaciones para Windows · $fecha</p>
    <a class="bajar" href="weblogger.exe?v=$ver"><b>Descargar weBlogger $ver para Windows (x64)</b><small>weblogger.exe · $(& $mb $ficha.tamano) · sin instalación, se abre directamente (necesita WebView2, que ya viene en Windows 10 y 11)</small></a>
$lista    <h2>Huella SHA-256</h2>
    <p><code>weblogger.exe<br>$($ficha.sha256)</code></p>
    <p class="sub">Si ya tienes weBlogger, se actualiza solo desde Ayuda › Buscar actualizaciones.</p>
  </main>
</body>
</html>
"@
[IO.File]::WriteAllText((Join-Path $Salida 'index.html'), $html, $utf8)

Write-Host "Listo: $Salida"
Get-ChildItem $Salida | ForEach-Object { Write-Host ('  {0,-40} {1,12:N0} bytes' -f $_.Name, $_.Length) }
Write-Host "Sube a /weblogger/ de https://www.canalinformatika.es primero weblogger.exe y al final version.json"
