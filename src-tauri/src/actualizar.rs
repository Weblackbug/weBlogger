//! Actualizaciones de weBlogger desde la web propia:
//! https://www.canalinformatika.es/weblogger/
//!
//! En esa carpeta estan `version.json` (lo hace `herramientas/publicar-actualizacion.ps1`)
//! y `weblogger.exe`. El json dice la ultima version, sus novedades y el
//! tamano y la huella SHA-256 del exe:
//!
//! ```json
//! { "version": "1.4.1", "fecha": "2026-12-23", "notas": "- Novedad...",
//!   "exe": { "archivo": "weblogger.exe", "tamano": 9104896, "sha256": "..." } }
//! ```
//!
//! (Tambien se entienden "msi" y "portable", como en la 1.4.0: si hay "msi",
//! los instalados lo usan.)
//!
//! 1. `update_check` lee ese json y elige el archivo que toca.
//! 2. `update_download` lo baja a la carpeta temporal avisando del avance
//!    (`wb-update-progress`) y comprueba su tamano y su huella SHA-256 con las
//!    del json; sin huella no se instala. Solo se descarga de esa carpeta.
//! 3. `update_apply` deja un pequeño script que espera a que weBlogger se
//!    cierre, instala (o sustituye el ejecutable) y lo vuelve a abrir; y cierra.
//!    Si la carpeta del ejecutable no deja escribir (Archivos de programa),
//!    el script se lanza con permiso de administrador (Windows lo pregunta) y
//!    weBlogger se vuelve a abrir con los permisos normales; si se dice que
//!    no, se abre la version de antes.

use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::Emitter;

/// La carpeta de la web con las versiones. Todo lo que se descarga sale de aqui.
const BASE: &str = "https://www.canalinformatika.es/weblogger/";
const MANIFEST: &str = "version.json";
const EV_PROGRESS: &str = "wb-update-progress";

static CANCEL: AtomicBool = AtomicBool::new(false);

fn agent(timeout: u64) -> ureq::Agent {
    ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(10))
        .timeout(Duration::from_secs(timeout))
        .redirects(8)
        .user_agent(concat!("weBlogger-updater/", env!("CARGO_PKG_VERSION")))
        .build()
}

/* ------------------------------------------------------------ versiones -- */

/// "v1.3.10" -> [1, 3, 10]. Lo que no es numero cuenta como 0.
fn parse_version(v: &str) -> Vec<u64> {
    v.trim()
        .trim_start_matches(|c| c == 'v' || c == 'V')
        .split(|c| c == '.' || c == '-' || c == '+')
        .take(3)
        .map(|p| p.parse::<u64>().unwrap_or(0))
        .collect()
}

fn is_newer(latest: &str, current: &str) -> bool {
    let (mut a, mut b) = (parse_version(latest), parse_version(current));
    a.resize(3, 0);
    b.resize(3, 0);
    a > b
}

/// Como se esta usando weBlogger: "msi" (instalado), "portable" o "dev".
fn install_mode() -> &'static str {
    let exe = match std::env::current_exe() {
        Ok(e) => e,
        Err(_) => return "dev",
    };
    if exe.components().any(|c| c.as_os_str() == "target") {
        return "dev";
    }
    let low = exe.to_string_lossy().to_lowercase();
    let installed = ["ProgramFiles", "ProgramFiles(x86)", "ProgramW6432"]
        .iter()
        .filter_map(|k| std::env::var(k).ok())
        .chain(std::env::var("LOCALAPPDATA").ok().map(|l| format!("{l}\\Programs")))
        .any(|dir| !dir.is_empty() && low.starts_with(&dir.to_lowercase()));
    if installed {
        "msi"
    } else {
        "portable"
    }
}

/* --------------------------------------------------------------- buscar -- */

/// Un archivo de la version en el json.
#[derive(Deserialize)]
struct WebFile {
    #[serde(alias = "file")]
    archivo: String,
    #[serde(default, alias = "size")]
    tamano: u64,
    #[serde(default)]
    sha256: Option<String>,
}

/// version.json
#[derive(Deserialize)]
struct WebRelease {
    version: String,
    #[serde(default, alias = "title")]
    titulo: Option<String>,
    #[serde(default, alias = "notes")]
    notas: Option<String>,
    #[serde(default, alias = "date")]
    fecha: Option<String>,
    #[serde(default)]
    msi: Option<WebFile>,
    #[serde(default)]
    portable: Option<WebFile>,
    #[serde(default)]
    exe: Option<WebFile>,
}

/// Direccion completa de un archivo de la carpeta; None si se sale de ella.
fn file_url(name: &str) -> Option<String> {
    let n = name.trim();
    let url = if n.starts_with("https://") { n.to_string() } else { format!("{BASE}{}", n.trim_start_matches('/')) };
    let rest = &url[url.len().min(BASE.len())..];
    let path = rest.split('?').next().unwrap_or("");
    if url.starts_with(BASE) && !rest.contains("..") && !path.is_empty() && !path.contains('\\') {
        Some(url)
    } else {
        None
    }
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Asset {
    name: String,
    url: String,
    size: u64,
    sha256: Option<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateInfo {
    current: String,
    latest: String,
    newer: bool,
    title: String,
    notes: String,
    page: String,
    published: String,
    mode: String,
    asset: Option<Asset>,
}

#[tauri::command]
pub async fn update_check(app: tauri::AppHandle) -> Result<UpdateInfo, String> {
    let current = app.package_info().version.to_string();
    tauri::async_runtime::spawn_blocking(move || check(current))
        .await
        .map_err(|e| e.to_string())?
}

fn check(current: String) -> Result<UpdateInfo, String> {
    // la hora en la direccion para que ningun cache de por medio de un json viejo
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let resp = match agent(20)
        .get(&format!("{BASE}{MANIFEST}?t={stamp}"))
        .set("Cache-Control", "no-cache")
        .call()
    {
        Ok(r) => r,
        Err(ureq::Error::Status(404, _)) => return Err("todavía no hay ninguna versión publicada en la web".into()),
        Err(ureq::Error::Status(code, _)) => return Err(format!("la web de actualizaciones ha contestado con un error {code}: prueba más tarde")),
        Err(e) => return Err(format!("no se pudo consultar la web de actualizaciones: {e}")),
    };
    let text = resp.into_string().map_err(|e| e.to_string())?;
    parse_release(&text, current, install_mode())
}

fn parse_release(text: &str, current: String, mode: &str) -> Result<UpdateInfo, String> {
    let rel: WebRelease = serde_json::from_str(text.trim_start_matches('\u{feff}'))
        .map_err(|e| format!("el version.json de la web no es válido: {e}"))?;
    let latest = rel.version.trim().trim_start_matches(|c| c == 'v' || c == 'V').to_string();
    if parse_version(&latest).iter().all(|n| *n == 0) {
        return Err("el version.json de la web no dice qué versión es".into());
    }
    let file = if mode == "portable" {
        rel.portable.as_ref().or(rel.exe.as_ref())
    } else {
        rel.msi.as_ref().or(rel.exe.as_ref()).or(rel.portable.as_ref())
    };
    let asset = file.and_then(|f| {
        let url = file_url(&f.archivo)?;
        let name = url.rsplit('/').next().unwrap_or("").to_string();
        // el exe se llama siempre igual: la version en la direccion evita que
        // un cache de por medio de el de antes
        let url = format!("{url}?v={latest}");
        Some(Asset {
            name,
            url,
            size: f.tamano,
            sha256: f.sha256.as_deref().map(|h| h.trim().to_lowercase()).filter(|h| h.len() == 64),
        })
    });
    Ok(UpdateInfo {
        newer: is_newer(&latest, &current),
        current,
        title: rel.titulo.unwrap_or_else(|| format!("weBlogger {latest}")),
        latest,
        notes: rel.notas.unwrap_or_default(),
        page: BASE.to_string(),
        published: rel.fecha.unwrap_or_default(),
        mode: mode.into(),
        asset,
    })
}

/* ------------------------------------------------------------- descargar -- */

#[derive(Serialize, Clone)]
struct Progress {
    got: u64,
    total: u64,
}

fn update_dir() -> PathBuf {
    std::env::temp_dir().join("weBlogger-actualizacion")
}

/// Nombre de archivo sin rutas ni caracteres raros.
fn safe_name(name: &str) -> String {
    let n: String = name
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
        .collect();
    if n.is_empty() || n.starts_with('.') {
        "weBlogger-update.bin".into()
    } else {
        n
    }
}

#[tauri::command]
pub async fn update_download(
    app: tauri::AppHandle,
    url: String,
    name: String,
    size: u64,
    sha256: Option<String>,
) -> Result<String, String> {
    if file_url(&url).as_deref() != Some(url.as_str()) {
        return Err("solo se descargan versiones publicadas de weBlogger".into());
    }
    if sha256.as_deref().map(|h| h.len() != 64).unwrap_or(true) {
        return Err("la versión publicada no trae su huella SHA-256: no se descarga".into());
    }
    CANCEL.store(false, Ordering::Relaxed);
    tauri::async_runtime::spawn_blocking(move || download(&app, &url, &name, size, sha256))
        .await
        .map_err(|e| e.to_string())?
}

fn download(app: &tauri::AppHandle, url: &str, name: &str, size: u64, sha256: Option<String>) -> Result<String, String> {
    let dir = update_dir();
    fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
    let path = dir.join(safe_name(name));
    let part = path.with_extension("part");
    let resp = agent(600).get(url).call().map_err(|e| format!("no se pudo descargar la actualización: {e}"))?;
    let total = resp
        .header("Content-Length")
        .and_then(|v| v.parse::<u64>().ok())
        .unwrap_or(size);
    let mut reader = resp.into_reader();
    let mut file = fs::File::create(&part).map_err(|e| e.to_string())?;
    let mut hasher = Sha256::new();
    let mut buf = vec![0u8; 64 * 1024];
    let (mut got, mut told) = (0u64, 0u64);
    loop {
        if CANCEL.load(Ordering::Relaxed) {
            drop(file);
            let _ = fs::remove_file(&part);
            return Err("descarga cancelada".into());
        }
        let n = reader.read(&mut buf).map_err(|e| format!("la descarga se ha cortado: {e}"))?;
        if n == 0 {
            break;
        }
        file.write_all(&buf[..n]).map_err(|e| e.to_string())?;
        hasher.update(&buf[..n]);
        got += n as u64;
        if got - told >= 256 * 1024 || got == total {
            told = got;
            let _ = app.emit(EV_PROGRESS, Progress { got, total });
        }
    }
    file.flush().map_err(|e| e.to_string())?;
    drop(file);
    let _ = app.emit(EV_PROGRESS, Progress { got, total: got.max(total) });

    let fail = |msg: String| {
        let _ = fs::remove_file(&part);
        Err(msg)
    };
    if size > 0 && got != size {
        return fail(format!("la descarga no está completa ({got} de {size} bytes)"));
    }
    if let Some(want) = sha256.filter(|h| !h.is_empty()) {
        let have: String = hasher.finalize().iter().map(|b| format!("{b:02x}")).collect();
        if have != want.to_lowercase() {
            return fail("el archivo descargado no coincide con el publicado (huella SHA-256 distinta): no se instala".into());
        }
    }
    let _ = fs::remove_file(&path);
    fs::rename(&part, &path).map_err(|e| e.to_string())?;
    Ok(path.to_string_lossy().into_owned())
}

#[tauri::command]
pub fn update_cancel() {
    CANCEL.store(true, Ordering::Relaxed);
}

/// Abre en el navegador la pagina de una version publicada.
#[tauri::command]
pub fn update_open_page(url: String) -> Result<(), String> {
    if !url.starts_with(BASE) {
        return Err("solo se abren las páginas de las versiones de weBlogger".into());
    }
    #[cfg(windows)]
    let r = std::process::Command::new("explorer").arg(&url).spawn();
    #[cfg(not(windows))]
    let r = std::process::Command::new("xdg-open").arg(&url).spawn();
    r.map(|_| ()).map_err(|e| e.to_string())
}

/* --------------------------------------------------------------- instalar -- */

/// Deja el script que instala con weBlogger cerrado, lo lanza y cierra.
#[tauri::command]
pub fn update_apply(app: tauri::AppHandle, path: String) -> Result<(), String> {
    let file = PathBuf::from(&path);
    // solo lo que se acaba de descargar en la carpeta de actualizaciones
    if file.parent() != Some(update_dir().as_path()) || !file.is_file() {
        return Err("no se encuentra la actualización descargada".into());
    }
    let mode = install_mode();
    if mode == "dev" {
        return Err("en desarrollo no se instala nada: compila la versión nueva".into());
    }
    let exe = std::env::current_exe().map_err(|e| e.to_string())?;
    let is_msi = file.extension().map(|e| e.eq_ignore_ascii_case("msi")).unwrap_or(false);
    if !is_msi && !dir_writable(exe.parent()) {
        // Archivos de programa: el cambio se hace con permiso de administrador
        let script = write_script(&file, &exe, false, std::process::id(), false)?;
        spawn_elevated(&script, &exe)?;
    } else {
        let script = write_script(&file, &exe, is_msi, std::process::id(), true)?;
        spawn_script(&script)?;
    }
    app.exit(0);
    Ok(())
}

/// Se puede escribir en la carpeta (se prueba creando un archivo).
fn dir_writable(dir: Option<&Path>) -> bool {
    let Some(dir) = dir else { return false };
    let probe = dir.join(format!(".weblogger-prueba-{}", std::process::id()));
    match fs::OpenOptions::new().write(true).create_new(true).open(&probe) {
        Ok(f) => {
            drop(f);
            let _ = fs::remove_file(&probe);
            true
        }
        Err(_) => false,
    }
}

/// Un PowerShell sin ventana pide permiso para el script, espera a que acabe y
/// vuelve a abrir weBlogger sin permisos de administrador (tambien si se dijo que no).
fn write_elevated(script: &Path, exe: &Path) -> Result<PathBuf, String> {
    let q = |p: &Path| p.to_string_lossy().replace('\'', "''");
    let text = format!(
        "$ErrorActionPreference = 'SilentlyContinue'\r\n\
         $s = '{s}'\r\n\
         try {{ Start-Process -FilePath \"$env:SystemRoot\\System32\\cmd.exe\" -ArgumentList '/C', ('\"' + $s + '\"') -Verb RunAs -WindowStyle Hidden -Wait }} catch {{ Remove-Item -LiteralPath $s }}\r\n\
         Start-Process -FilePath '{x}'\r\n\
         Remove-Item -LiteralPath $MyInvocation.MyCommand.Path\r\n",
        s = q(script),
        x = q(exe)
    );
    let ps1 = update_dir().join("instalar-weblogger.ps1");
    // con BOM, para que PowerShell 5 lea bien las rutas con acentos
    let mut bytes = vec![0xEF, 0xBB, 0xBF];
    bytes.extend_from_slice(text.as_bytes());
    fs::write(&ps1, bytes).map_err(|e| e.to_string())?;
    Ok(ps1)
}

#[cfg(windows)]
fn spawn_elevated(script: &Path, exe: &Path) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    let ps1 = write_elevated(script, exe)?;
    let ps = std::env::var("SystemRoot")
        .map(|r| PathBuf::from(r).join("System32\\WindowsPowerShell\\v1.0\\powershell.exe"))
        .unwrap_or_else(|_| PathBuf::from("powershell.exe"));
    std::process::Command::new(ps)
        .args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-WindowStyle", "Hidden", "-File"])
        .arg(&ps1)
        .creation_flags(CREATE_NO_WINDOW)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("no se pudo pedir permiso para instalar: {e}"))
}

#[cfg(not(windows))]
fn spawn_elevated(_script: &Path, _exe: &Path) -> Result<(), String> {
    Err("la actualización automática es solo para Windows".into())
}

fn write_script(file: &Path, exe: &Path, is_msi: bool, pid: u32, relaunch: bool) -> Result<PathBuf, String> {
    let f = file.to_string_lossy();
    let x = exe.to_string_lossy();
    // espera a que este proceso se cierre (hasta ~30 s)
    let wait = format!(
        "set n=0\r\n:wait\r\n\"%SystemRoot%\\System32\\tasklist.exe\" /FI \"PID eq {pid}\" 2>nul | \"%SystemRoot%\\System32\\find.exe\" \"{pid}\" >nul || goto ready\r\n\
         set /a n+=1\r\nif %n% GEQ 30 goto ready\r\n\"%SystemRoot%\\System32\\PING.EXE\" -n 2 127.0.0.1 >nul\r\ngoto wait\r\n:ready\r\n"
    );
    let body = if is_msi {
        format!("msiexec /i \"{f}\" /passive /norestart\r\n")
    } else {
        // el exe portable se sustituye en su sitio; si esta bloqueado, se reintenta
        format!(
            "set m=0\r\n:copy\r\ncopy /Y \"{f}\" \"{x}\" >nul 2>&1 && goto done\r\n\
             set /a m+=1\r\nif %m% GEQ 20 goto done\r\n\"%SystemRoot%\\System32\\PING.EXE\" -n 2 127.0.0.1 >nul\r\ngoto copy\r\n:done\r\n"
        )
    };
    let start = if relaunch { format!("start \"\" \"{x}\"\r\n") } else { String::new() };
    let text = format!(
        "@echo off\r\nchcp 65001 >nul\r\n{wait}{body}{start}del \"{f}\" >nul 2>&1\r\n(goto) 2>nul & del \"%~f0\"\r\n"
    );
    let script = update_dir().join("instalar-weblogger.cmd");
    fs::write(&script, text).map_err(|e| e.to_string())?;
    Ok(script)
}

#[cfg(windows)]
fn spawn_script(script: &Path) -> Result<(), String> {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    const DETACHED_PROCESS: u32 = 0x0000_0008;
    std::process::Command::new("cmd")
        .arg("/C")
        .arg(script)
        .creation_flags(CREATE_NO_WINDOW | DETACHED_PROCESS)
        .spawn()
        .map(|_| ())
        .map_err(|e| format!("no se pudo lanzar el instalador: {e}"))
}

#[cfg(not(windows))]
fn spawn_script(_script: &Path) -> Result<(), String> {
    Err("la actualización automática es solo para Windows".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn versiones() {
        assert!(is_newer("1.3.4", "1.3.3"));
        assert!(is_newer("v1.10.0", "1.9.9"));
        assert!(is_newer("2.0", "1.99.99"));
        assert!(!is_newer("1.3.3", "1.3.3"));
        assert!(!is_newer("v1.3.2", "1.3.3"));
    }

    /// El script del portable sustituye el exe y se borra (sin reabrir nada).
    #[cfg(windows)]
    #[test]
    fn script_portable() {
        let dir = update_dir();
        fs::create_dir_all(&dir).unwrap();
        let new = dir.join("prueba_portable.exe");
        let old = std::env::temp_dir().join("weblogger-prueba-viejo.exe");
        fs::write(&new, b"nuevo").unwrap();
        fs::write(&old, b"viejo").unwrap();
        // un proceso que no existe: no hay que esperar
        let script = write_script(&new, &old, false, 4_000_000_000, false).unwrap();
        let st = std::process::Command::new("cmd").arg("/C").arg(&script).status().unwrap();
        assert!(st.success());
        assert_eq!(fs::read(&old).unwrap(), b"nuevo");
        assert!(!new.exists(), "la descarga se borra");
        std::thread::sleep(Duration::from_millis(300));
        assert!(!script.exists(), "el script se borra solo");
        let _ = fs::remove_file(&old);
    }

    #[test]
    fn json_de_la_web() {
        let j = r#"{ "version": "v1.4.0", "fecha": "2026-12-23", "notas": "- Uno",
            "msi": { "archivo": "weBlogger_1.4.0_x64_es-ES.msi", "tamano": 10, "sha256": "AA00000000000000000000000000000000000000000000000000000000000000" },
            "portable": { "archivo": "weBlogger_1.4.0_x64_portable.exe", "tamano": 20, "sha256": "bb00000000000000000000000000000000000000000000000000000000000000" } }"#;
        let i = parse_release(j, "1.3.10".into(), "msi").unwrap();
        assert!(i.newer);
        assert_eq!(i.latest, "1.4.0");
        let a = i.asset.unwrap();
        assert_eq!(a.url, "https://www.canalinformatika.es/weblogger/weBlogger_1.4.0_x64_es-ES.msi?v=1.4.0");
        assert_eq!(a.size, 10);
        assert!(a.sha256.unwrap().starts_with("aa"));
        let p = parse_release(j, "1.4.0".into(), "portable").unwrap();
        assert!(!p.newer);
        assert_eq!(p.asset.unwrap().name, "weBlogger_1.4.0_x64_portable.exe");
        // con BOM delante (Bloc de notas) tambien vale
        assert!(parse_release(&format!("\u{feff}{j}"), "1.0.0".into(), "msi").is_ok());
        assert!(parse_release("{}", "1.0.0".into(), "msi").is_err());
    }

    #[test]
    fn json_solo_exe() {
        let j = r#"{ "version": "1.4.1", "notas": "- Uno",
            "exe": { "archivo": "weblogger.exe", "tamano": 30, "sha256": "cc00000000000000000000000000000000000000000000000000000000000000" } }"#;
        for mode in ["msi", "portable"] {
            let a = parse_release(j, "1.4.0".into(), mode).unwrap().asset.expect(mode);
            assert_eq!(a.name, "weblogger.exe");
            assert_eq!(a.url, "https://www.canalinformatika.es/weblogger/weblogger.exe?v=1.4.1");
            assert_eq!(file_url(&a.url).as_deref(), Some(a.url.as_str()), "la descarga la acepta");
        }
    }

    #[test]
    fn carpeta_escribible() {
        assert!(dir_writable(Some(&std::env::temp_dir())));
        assert!(!dir_writable(Some(Path::new("C:\\no-existe-weblogger\\x"))));
        if let Ok(pf) = std::env::var("ProgramFiles") {
            // sin ser administrador, Archivos de programa no deja escribir
            println!("Archivos de programa escribible: {}", dir_writable(Some(Path::new(&pf))));
        }
    }

    #[test]
    fn script_elevado() {
        fs::create_dir_all(update_dir()).unwrap();
        let ps1 = write_elevated(Path::new("C:\\T\\it's\\a.cmd"), Path::new("C:\\Program Files\\weBlogger\\weblogger.exe")).unwrap();
        let t = String::from_utf8(fs::read(&ps1).unwrap()[3..].to_vec()).unwrap();
        assert!(t.contains("$s = 'C:\\T\\it''s\\a.cmd'"), "{t}");
        assert!(t.contains("-Verb RunAs"));
        assert!(t.contains("Start-Process -FilePath 'C:\\Program Files\\weBlogger\\weblogger.exe'"));
        let _ = fs::remove_file(&ps1);
    }

    /// El PowerShell del permiso de administrador, sin pedir permiso (se quita
    /// -Verb RunAs): corre el script, que sustituye el exe, y luego reabre.
    #[cfg(windows)]
    #[test]
    fn script_elevado_corre() {
        let dir = update_dir();
        fs::create_dir_all(&dir).unwrap();
        let tmp = std::env::temp_dir().join("weblogger prueba elevado");
        fs::create_dir_all(&tmp).unwrap();
        let new = dir.join("prueba3_weblogger.exe");
        let old = tmp.join("viejo.exe");
        let marca = tmp.join("reabierto.txt");
        let _ = fs::remove_file(&marca);
        fs::write(&new, b"nuevo").unwrap();
        fs::write(&old, b"viejo").unwrap();
        // "reabrir" es un .cmd que deja una marca
        let reabrir = tmp.join("reabrir.cmd");
        fs::write(&reabrir, format!("@echo ok> \"{}\"\r\n", marca.display())).unwrap();
        let script = write_script(&new, &old, false, 4_000_000_000, false).unwrap();
        let ps1 = write_elevated(&script, &reabrir).unwrap();
        let t = fs::read(&ps1).unwrap();
        let t = String::from_utf8_lossy(&t).replace(" -Verb RunAs", "");
        fs::write(&ps1, t.trim_start_matches('\u{feff}').as_bytes()).unwrap();
        let st = std::process::Command::new("powershell").args(["-NoProfile", "-ExecutionPolicy", "Bypass", "-File"]).arg(&ps1).status().unwrap();
        assert!(st.success());
        for _ in 0..50 { if marca.exists() { break; } std::thread::sleep(Duration::from_millis(100)); }
        assert_eq!(fs::read(&old).unwrap(), b"nuevo", "sustituido");
        assert!(marca.exists(), "reabierto");
        assert!(!ps1.exists(), "el ps1 se borra solo");
        let _ = fs::remove_dir_all(&tmp);
    }

    #[test]
    fn solo_de_la_carpeta() {
        assert_eq!(file_url("a.msi").unwrap(), "https://www.canalinformatika.es/weblogger/a.msi");
        assert_eq!(file_url("https://www.canalinformatika.es/weblogger/v/a.exe").unwrap(), "https://www.canalinformatika.es/weblogger/v/a.exe");
        assert!(file_url("https://otra.com/a.exe").is_none());
        assert!(file_url("https://www.canalinformatika.es/weblogger-falsa/a.exe").is_none());
        assert!(file_url("../a.exe").is_none());
        assert!(file_url("").is_none());
    }

    /// Consulta de verdad la web: `cargo test --lib consulta_real -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn consulta_real() {
        let i = check("1.0.0".into()).expect("consulta");
        println!("ultima {} nueva {} modo {} archivo {:?}", i.latest, i.newer, i.mode, i.asset.as_ref().map(|a| (&a.url, a.size)));
    }

    /// El script espera a que se cierre el proceso antes de sustituir el exe.
    #[cfg(windows)]
    #[test]
    fn script_espera() {
        let dir = update_dir();
        fs::create_dir_all(&dir).unwrap();
        let new = dir.join("prueba2_portable.exe");
        let old = std::env::temp_dir().join("weblogger-prueba2-viejo.exe");
        fs::write(&new, b"nuevo").unwrap();
        fs::write(&old, b"viejo").unwrap();
        // un proceso que vive unos 3 s
        let mut child = std::process::Command::new("ping").args(["-n", "4", "127.0.0.1"]).stdout(std::process::Stdio::null()).spawn().unwrap();
        let t0 = std::time::Instant::now();
        let script = write_script(&new, &old, false, child.id(), false).unwrap();
        let st = std::process::Command::new("cmd").arg("/C").arg(&script).stdin(std::process::Stdio::null()).status().unwrap();
        let _ = child.wait();
        assert!(st.success());
        assert!(t0.elapsed() >= Duration::from_millis(2500), "no ha esperado: {:?}", t0.elapsed());
        assert_eq!(fs::read(&old).unwrap(), b"nuevo");
        let _ = fs::remove_file(&old);
    }

    #[test]
    fn nombres() {
        assert_eq!(safe_name("weBlogger_1.3.4_x64_es-ES.msi"), "weBlogger_1.3.4_x64_es-ES.msi");
        assert_eq!(safe_name("..\\..\\x.exe"), "weBlogger-update.bin");
        assert_eq!(safe_name("a/b\\c.msi"), "abc.msi");
    }
}
