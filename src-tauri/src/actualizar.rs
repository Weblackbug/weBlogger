//! Actualizaciones de weBlogger desde las versiones publicadas en GitHub.
//!
//! 1. `update_check` pregunta a la API de GitHub cual es la ultima version y
//!    elige el archivo que toca: el instalador `.msi` si weBlogger esta
//!    instalado, o el `.exe` portable si se usa suelto.
//! 2. `update_download` lo baja a la carpeta temporal avisando del avance
//!    (`wb-update-progress`) y comprueba su huella SHA-256 con la que publica
//!    GitHub. Solo se aceptan descargas de las versiones de este repositorio.
//! 3. `update_apply` deja un pequeño script que espera a que weBlogger se
//!    cierre, instala (o sustituye el ejecutable) y lo vuelve a abrir; y cierra.

use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::Emitter;

const API: &str = "https://api.github.com/repos/Weblackbug/weBlogger/releases/latest";
const DOWNLOADS: &str = "https://github.com/Weblackbug/weBlogger/releases/download/";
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

#[derive(Deserialize)]
struct GhAsset {
    name: String,
    browser_download_url: String,
    size: u64,
    #[serde(default)]
    digest: Option<String>,
}

#[derive(Deserialize)]
struct GhRelease {
    tag_name: String,
    #[serde(default)]
    name: Option<String>,
    #[serde(default)]
    body: Option<String>,
    html_url: String,
    #[serde(default)]
    published_at: Option<String>,
    #[serde(default)]
    assets: Vec<GhAsset>,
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
    let resp = match agent(20)
        .get(API)
        .set("Accept", "application/vnd.github+json")
        .call()
    {
        Ok(r) => r,
        Err(ureq::Error::Status(404, _)) => return Err("todavía no hay ninguna versión publicada".into()),
        Err(ureq::Error::Status(403, _)) | Err(ureq::Error::Status(429, _)) => {
            return Err("GitHub ha limitado las consultas por un rato: prueba más tarde".into())
        }
        Err(e) => return Err(format!("no se pudo consultar GitHub: {e}")),
    };
    let text = resp.into_string().map_err(|e| e.to_string())?;
    let rel: GhRelease = serde_json::from_str(&text).map_err(|e| format!("respuesta de GitHub no válida: {e}"))?;
    let latest = rel.tag_name.trim_start_matches(|c| c == 'v' || c == 'V').to_string();
    let mode = install_mode();
    let want = if mode == "portable" { "_portable.exe" } else { ".msi" };
    let asset = rel
        .assets
        .iter()
        .find(|a| a.name.to_lowercase().ends_with(want) && a.browser_download_url.starts_with(DOWNLOADS))
        .map(|a| Asset {
            name: a.name.clone(),
            url: a.browser_download_url.clone(),
            size: a.size,
            sha256: a
                .digest
                .as_deref()
                .and_then(|d| d.strip_prefix("sha256:"))
                .map(|h| h.to_lowercase()),
        });
    Ok(UpdateInfo {
        newer: is_newer(&latest, &current),
        current,
        title: rel.name.unwrap_or_else(|| format!("weBlogger {latest}")),
        latest,
        notes: rel.body.unwrap_or_default(),
        page: rel.html_url,
        published: rel.published_at.unwrap_or_default(),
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
    if !url.starts_with(DOWNLOADS) {
        return Err("solo se descargan versiones publicadas de weBlogger".into());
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
    if !url.starts_with("https://github.com/Weblackbug/weBlogger/releases") {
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
    let script = write_script(&file, &exe, is_msi, std::process::id(), true)?;
    spawn_script(&script)?;
    app.exit(0);
    Ok(())
}

fn write_script(file: &Path, exe: &Path, is_msi: bool, pid: u32, relaunch: bool) -> Result<PathBuf, String> {
    let f = file.to_string_lossy();
    let x = exe.to_string_lossy();
    // espera a que este proceso se cierre (hasta ~30 s)
    let wait = format!(
        "set n=0\r\n:wait\r\ntasklist /FI \"PID eq {pid}\" 2>nul | find \"{pid}\" >nul || goto ready\r\n\
         set /a n+=1\r\nif %n% GEQ 30 goto ready\r\ntimeout /t 1 /nobreak >nul\r\ngoto wait\r\n:ready\r\n"
    );
    let body = if is_msi {
        format!("msiexec /i \"{f}\" /passive /norestart\r\n")
    } else {
        // el exe portable se sustituye en su sitio; si esta bloqueado, se reintenta
        format!(
            "set m=0\r\n:copy\r\ncopy /Y \"{f}\" \"{x}\" >nul 2>&1 && goto done\r\n\
             set /a m+=1\r\nif %m% GEQ 20 goto done\r\ntimeout /t 1 /nobreak >nul\r\ngoto copy\r\n:done\r\n"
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

    /// Descarga de verdad el instalador publicado y comprueba su huella:
    /// `cargo test --lib descarga_real -- --ignored`
    #[test]
    #[ignore]
    fn descarga_real() {
        let i = check("1.0.0".into()).unwrap();
        let a = i.asset.unwrap();
        let url = a.url.clone();
        let size = a.size;
        let sha = a.sha256.clone();
        // sin AppHandle: se repite el bucle de descarga a mano
        let resp = agent(600).get(&url).call().unwrap();
        let mut r = resp.into_reader();
        let mut hasher = Sha256::new();
        let mut buf = vec![0u8; 65536];
        let mut got = 0u64;
        loop { let n = r.read(&mut buf).unwrap(); if n == 0 { break; } hasher.update(&buf[..n]); got += n as u64; }
        let have: String = hasher.finalize().iter().map(|b| format!("{b:02x}")).collect();
        println!("descargados {got} de {size}; sha {have}");
        assert_eq!(got, size);
        assert_eq!(Some(have), sha);
    }

    /// Consulta de verdad a GitHub: `cargo test --lib actualizar -- --ignored`
    #[test]
    #[ignore]
    fn consulta_real() {
        let i = check("1.0.0".into()).expect("consulta");
        let a = i.asset.as_ref().expect("archivo");
        println!("ultima {} nueva {} modo {} archivo {} {} bytes sha {:?}", i.latest, i.newer, i.mode, a.name, a.size, a.sha256);
        assert!(i.newer);
    }

    #[test]
    fn nombres() {
        assert_eq!(safe_name("weBlogger_1.3.4_x64_es-ES.msi"), "weBlogger_1.3.4_x64_es-ES.msi");
        assert_eq!(safe_name("..\\..\\x.exe"), "weBlogger-update.bin");
        assert_eq!(safe_name("a/b\\c.msi"), "abc.msi");
    }
}
