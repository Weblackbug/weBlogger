//! Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
//! weBlogger - modo web: editar una web cualquiera (su index.html, css, js...).
//!
//! La carpeta abierta se sirve como un sitio propio, `wbweb://` (en Windows
//! `http://wbweb.localhost/...`), para que la pagina cargue sus hojas de
//! estilo, scripts, imagenes y fuentes con sus rutas relativas de siempre.
//!
//! - Los cambios no van al disco hasta guardar: se quedan en memoria
//!   (`overlay`) y el sitio los sirve ya cambiados, asi que la vista y el
//!   codigo siempre ensenan lo ultimo.
//! - En modo edicion cada pagina lleva inyectado `/__wb/marco.js` (el que
//!   deja editar y habla con la aplicacion) y una cabecera CSP que no deja
//!   correr los scripts de la web: asi lo que se guarda es el HTML tal cual,
//!   sin lo que los scripts hubieran cambiado al ejecutarse. En la vista viva
//!   los scripts corren y solo va el marco, sin editar.
//! - Antes del primer guardado se copia la carpeta entera al lado
//!   (`nombre-copia-AAAAMMDD-HHMMSS`).

use std::borrow::Cow;
use std::collections::HashMap;
use std::fs;
use std::path::{Component, Path, PathBuf};
use std::sync::{Mutex, OnceLock};

use base64::Engine;
use serde::Serialize;
use tauri::http::{Request, Response};

#[derive(Default)]
struct WebState {
    root: Option<PathBuf>,
    /// cambios sin guardar: ruta relativa con `/` -> contenido
    overlay: HashMap<String, Vec<u8>>,
    /// archivos borrados sin guardar
    removed: Vec<String>,
    edit: bool,
    backed_up: bool,
}

fn state() -> &'static Mutex<WebState> {
    static S: OnceLock<Mutex<WebState>> = OnceLock::new();
    S.get_or_init(|| Mutex::new(WebState::default()))
}

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

/// Carpetas que no son de la web: no se listan, no se suben, no se copian.
fn skip_name(name: &str) -> bool {
    name.starts_with('.')
        || name == "node_modules"
        || name.contains("-copia-")
        || name.eq_ignore_ascii_case("Thumbs.db")
        || name.eq_ignore_ascii_case("desktop.ini")
}

/// Ruta relativa limpia (con `/`), sin `..` ni unidades: nunca sale de la carpeta.
fn clean_rel(rel: &str) -> Option<String> {
    let rel = rel.replace('\\', "/");
    let mut parts: Vec<String> = Vec::new();
    for c in Path::new(rel.trim_start_matches('/')).components() {
        match c {
            Component::Normal(s) => parts.push(s.to_string_lossy().into_owned()),
            Component::CurDir => {}
            _ => return None,
        }
    }
    Some(parts.join("/"))
}

fn mime(path: &str) -> &'static str {
    let ext = path.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
    match ext.as_str() {
        "html" | "htm" | "xhtml" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" | "mjs" => "text/javascript; charset=utf-8",
        "json" | "map" => "application/json",
        "svg" => "image/svg+xml",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "ico" => "image/x-icon",
        "bmp" => "image/bmp",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "mp3" => "audio/mpeg",
        "ogg" => "audio/ogg",
        "wav" => "audio/wav",
        "pdf" => "application/pdf",
        "txt" | "md" => "text/plain; charset=utf-8",
        "xml" => "application/xml",
        _ => "application/octet-stream",
    }
}

fn is_html(path: &str) -> bool {
    let p = path.to_ascii_lowercase();
    p.ends_with(".html") || p.ends_with(".htm") || p.ends_with(".xhtml")
}

/// Mete el marco al principio de <head> (o del documento si no tiene).
fn inject(html: &[u8]) -> Vec<u8> {
    let tag = b"<script id=\"wb-marco\" src=\"/__wb/marco.js\"></script>";
    let low: Vec<u8> = html.iter().take(65536).map(|b| b.to_ascii_lowercase()).collect();
    let at = find(&low, b"<head")
        .and_then(|i| low[i..].iter().position(|&b| b == b'>').map(|j| i + j + 1))
        .or_else(|| {
            find(&low, b"<html").and_then(|i| low[i..].iter().position(|&b| b == b'>').map(|j| i + j + 1))
        })
        .unwrap_or(0);
    let mut out = Vec::with_capacity(html.len() + tag.len());
    out.extend_from_slice(&html[..at]);
    out.extend_from_slice(tag);
    out.extend_from_slice(&html[at..]);
    out
}

fn find(hay: &[u8], needle: &[u8]) -> Option<usize> {
    hay.windows(needle.len()).position(|w| w == needle)
}

fn respond(status: u16, mime: &str, body: Vec<u8>, csp: Option<&str>) -> Response<Cow<'static, [u8]>> {
    let mut b = Response::builder()
        .status(status)
        .header("Content-Type", mime)
        .header("Cache-Control", "no-store")
        .header("Access-Control-Allow-Origin", "*");
    if let Some(c) = csp {
        b = b.header("Content-Security-Policy", c);
    }
    b.body(Cow::Owned(body)).unwrap_or_else(|_| Response::new(Cow::Borrowed(&b""[..])))
}

/// Lo que pide la pagina del sitio `wbweb`.
pub fn serve<R: tauri::Runtime>(app: &tauri::AppHandle<R>, req: Request<Vec<u8>>) -> Response<Cow<'static, [u8]>> {
    let raw = req.uri().path().to_string();
    let path = percent_decode(&raw);
    // los archivos propios de weBlogger: el marco y, si la web aun no los
    // tiene, los efectos y los bloques
    if let Some(name) = path.strip_prefix("/__wb/") {
        let asset = match name {
            "marco.js" => "web/wb-marco.js",
            _ => return respond(404, "text/plain", b"no existe".to_vec(), None),
        };
        return match app.asset_resolver().get(asset.to_string()) {
            Some(a) => respond(200, mime(asset), a.bytes().to_vec(), None),
            None => respond(404, "text/plain", b"no existe".to_vec(), None),
        };
    }
    let st = state().lock().unwrap();
    let Some(root) = st.root.clone() else {
        return respond(404, "text/plain", b"no hay ninguna web abierta".to_vec(), None);
    };
    let Some(mut rel) = clean_rel(&path) else {
        return respond(403, "text/plain", b"ruta no valida".to_vec(), None);
    };
    if rel.is_empty() || root.join(&rel).is_dir() {
        rel = if rel.is_empty() { "index.html".into() } else { format!("{rel}/index.html") };
    }
    let body = if let Some(b) = st.overlay.get(&rel) {
        Some(b.clone())
    } else if st.removed.contains(&rel) {
        None
    } else {
        fs::read(root.join(&rel)).ok()
    };
    let edit = st.edit;
    drop(st);
    let body = match body {
        Some(b) => b,
        None => {
            let name = rel.rsplit('/').next().unwrap_or("");
            let own = match name {
                "wb-efectos.css" => Some("web/wb-efectos.css"),
                "wb-efectos.js" => Some("web/wb-efectos.js"),
                "wb-bloques.css" => Some("web/wb-bloques.css"),
                _ => None,
            };
            match own.and_then(|a| app.asset_resolver().get(a.to_string())) {
                Some(a) => a.bytes().to_vec(),
                None => return respond(404, "text/html; charset=utf-8", format!("<!DOCTYPE html><meta charset=utf-8><title>No existe</title><body style=\"font:14px system-ui;padding:40px;color:#555\">No existe <b>{}</b> en esta web.</body>", html_esc(&rel)).into_bytes(), None),
            }
        }
    };
    if is_html(&rel) {
        let csp = if edit {
            // en edicion solo corre el marco: los scripts de la web quedan en
            // el HTML tal cual, sin ejecutarse
            Some("script-src http://wbweb.localhost/__wb/ wbweb://localhost/__wb/; object-src 'none'")
        } else {
            None
        };
        return respond(200, mime(&rel), inject(&body), csp);
    }
    respond(200, mime(&rel), body, None)
}

fn html_esc(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;")
}

fn percent_decode(s: &str) -> String {
    let b = s.as_bytes();
    let mut out = Vec::with_capacity(b.len());
    let mut i = 0;
    while i < b.len() {
        if b[i] == b'%' && i + 2 < b.len() && s.is_char_boundary(i + 1) && s.is_char_boundary(i + 3) {
            if let Ok(v) = u8::from_str_radix(&s[i + 1..i + 3], 16) {
                out.push(v);
                i += 3;
                continue;
            }
        }
        out.push(b[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

/* ------------------------------------------------------------- ordenes -- */

#[derive(Serialize)]
pub struct WebFile {
    path: String,
    size: u64,
    /// cambiado sin guardar
    changed: bool,
}

fn walk(root: &Path, dir: &Path, out: &mut Vec<WebFile>, overlay: &HashMap<String, Vec<u8>>) {
    let Ok(rd) = fs::read_dir(dir) else { return };
    let mut items: Vec<PathBuf> = rd.filter_map(|e| e.ok()).map(|e| e.path()).collect();
    items.sort();
    for p in items {
        if out.len() >= 5000 {
            return;
        }
        let name = p.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_default();
        if skip_name(&name) {
            continue;
        }
        if p.is_dir() {
            walk(root, &p, out, overlay);
        } else if let Ok(rel) = p.strip_prefix(root) {
            let rel = rel.to_string_lossy().replace('\\', "/");
            let size = fs::metadata(&p).map(|m| m.len()).unwrap_or(0);
            out.push(WebFile { changed: overlay.contains_key(&rel), path: rel, size });
        }
    }
}

/// Abre una carpeta como web. Devuelve sus archivos.
#[tauri::command]
pub fn web_open(folder: String) -> Result<Vec<WebFile>, String> {
    let root = PathBuf::from(&folder);
    if !root.is_dir() {
        return Err(format!("no existe la carpeta {folder}"));
    }
    let mut st = state().lock().unwrap();
    *st = WebState { root: Some(root), edit: true, ..Default::default() };
    drop(st);
    web_files()
}

/// Cierra la web abierta (sin guardar lo pendiente).
#[tauri::command]
pub fn web_close() {
    *state().lock().unwrap() = WebState::default();
}

/// Archivos de la web abierta, con los nuevos sin guardar.
#[tauri::command]
pub fn web_files() -> Result<Vec<WebFile>, String> {
    let st = state().lock().unwrap();
    let root = st.root.clone().ok_or("no hay ninguna web abierta")?;
    let mut out = Vec::new();
    walk(&root, &root, &mut out, &st.overlay);
    for (k, v) in st.overlay.iter() {
        if !out.iter().any(|f| &f.path == k) {
            out.push(WebFile { path: k.clone(), size: v.len() as u64, changed: true });
        }
    }
    out.retain(|f| !st.removed.contains(&f.path));
    out.sort_by(|a, b| a.path.to_lowercase().cmp(&b.path.to_lowercase()));
    Ok(out)
}

/// Edicion (el marco deja editar y los scripts no corren) o vista viva.
#[tauri::command]
pub fn web_mode(edit: bool) {
    state().lock().unwrap().edit = edit;
}

/// Texto de un archivo de la web, con los cambios sin guardar.
#[tauri::command]
pub fn web_read(path: String) -> Result<String, String> {
    let rel = clean_rel(&path).ok_or("ruta no valida")?;
    let st = state().lock().unwrap();
    if let Some(b) = st.overlay.get(&rel) {
        return Ok(String::from_utf8_lossy(b).into_owned());
    }
    let root = st.root.clone().ok_or("no hay ninguna web abierta")?;
    drop(st);
    let bytes = fs::read(root.join(&rel)).map_err(|e| format!("{rel}: {e}"))?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

/// Deja un cambio pendiente (texto).
#[tauri::command]
pub fn web_stage(path: String, text: String) -> Result<(), String> {
    stage(path, text.into_bytes())
}

/// Deja un cambio pendiente (binario en base64: imagenes, etc.).
#[tauri::command]
pub fn web_stage_b64(path: String, data: String) -> Result<(), String> {
    let bytes = base64::engine::general_purpose::STANDARD.decode(data).map_err(err)?;
    stage(path, bytes)
}

fn stage(path: String, bytes: Vec<u8>) -> Result<(), String> {
    let rel = clean_rel(&path).filter(|r| !r.is_empty()).ok_or("ruta no valida")?;
    let mut st = state().lock().unwrap();
    st.removed.retain(|r| r != &rel);
    st.overlay.insert(rel, bytes);
    Ok(())
}

/// Borra un archivo (al guardar).
#[tauri::command]
pub fn web_remove(path: String) -> Result<(), String> {
    let rel = clean_rel(&path).filter(|r| !r.is_empty()).ok_or("ruta no valida")?;
    let mut st = state().lock().unwrap();
    st.overlay.remove(&rel);
    if !st.removed.contains(&rel) {
        st.removed.push(rel);
    }
    Ok(())
}

/// ¿Cuantos cambios hay sin guardar?
#[tauri::command]
pub fn web_pending() -> usize {
    let st = state().lock().unwrap();
    st.overlay.len() + st.removed.len()
}

/// Deshace los cambios sin guardar de un archivo (o de todos si no se dice).
#[tauri::command]
pub fn web_discard(path: Option<String>) {
    let mut st = state().lock().unwrap();
    match path.and_then(|p| clean_rel(&p)) {
        Some(rel) => {
            st.overlay.remove(&rel);
            st.removed.retain(|r| r != &rel);
        }
        None => {
            st.overlay.clear();
            st.removed.clear();
        }
    }
}

#[derive(Serialize)]
pub struct Saved {
    written: usize,
    /// carpeta de la copia de seguridad, si se ha hecho ahora
    backup: Option<String>,
}

fn copy_dir(from: &Path, to: &Path) -> Result<(), String> {
    fs::create_dir_all(to).map_err(err)?;
    for e in fs::read_dir(from).map_err(err)? {
        let e = e.map_err(err)?;
        let name = e.file_name().to_string_lossy().into_owned();
        if name.starts_with(".git") || name == "node_modules" || name.contains("-copia-") {
            continue;
        }
        let p = e.path();
        if p.is_dir() {
            copy_dir(&p, &to.join(&name))?;
        } else {
            fs::copy(&p, to.join(&name)).map_err(err)?;
        }
    }
    Ok(())
}

/// Guarda los cambios en la carpeta. Antes del primero, copia de seguridad.
/// `stamp`: fecha y hora local para el nombre de la copia (AAAAMMDD-HHMMSS).
#[tauri::command]
pub async fn web_save(stamp: String) -> Result<Saved, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let (root, overlay, removed, backed_up) = {
            let st = state().lock().unwrap();
            let root = st.root.clone().ok_or("no hay ninguna web abierta")?;
            (root, st.overlay.clone(), st.removed.clone(), st.backed_up)
        };
        let mut backup = None;
        if !backed_up && (!overlay.is_empty() || !removed.is_empty()) {
            let name = root.file_name().map(|n| n.to_string_lossy().into_owned()).unwrap_or_else(|| "web".into());
            let stamp: String = stamp.chars().filter(|c| c.is_ascii_alphanumeric() || *c == '-').collect();
            let parent = root.parent().ok_or("la carpeta no tiene carpeta madre para la copia")?;
            let mut dest = parent.join(format!("{name}-copia-{stamp}"));
            let mut n = 2;
            while dest.exists() {
                dest = parent.join(format!("{name}-copia-{stamp}-{n}"));
                n += 1;
            }
            copy_dir(&root, &dest).map_err(|e| format!("no se ha podido hacer la copia de seguridad: {e}"))?;
            backup = Some(dest.to_string_lossy().into_owned());
            state().lock().unwrap().backed_up = true;
        }
        let mut written = 0;
        for (rel, bytes) in overlay.iter() {
            let p = root.join(rel);
            if let Some(d) = p.parent() {
                fs::create_dir_all(d).map_err(err)?;
            }
            fs::write(&p, bytes).map_err(|e| format!("{rel}: {e}"))?;
            written += 1;
        }
        for rel in removed.iter() {
            let p = root.join(rel);
            if p.is_file() {
                fs::remove_file(&p).map_err(|e| format!("{rel}: {e}"))?;
                written += 1;
            }
        }
        let mut st = state().lock().unwrap();
        // lo que haya cambiado mientras se guardaba se queda pendiente
        for (rel, bytes) in overlay.iter() {
            if st.overlay.get(rel) == Some(bytes) {
                st.overlay.remove(rel);
            }
        }
        st.removed.retain(|r| !removed.contains(r));
        Ok(Saved { written, backup })
    })
    .await
    .map_err(err)?
}

/// ¿Que hay en una carpeta? Para decidir como abrirla.
#[derive(Serialize)]
pub struct FolderKind {
    /// "articulo" (de weBlogger), "web", "documentos" o "vacia"
    kind: String,
    /// paginas .html de la raiz
    pages: Vec<String>,
    /// css, js, imagenes... (cuantos)
    assets: usize,
    /// documentos que se saben abrir (docx, odt, pub, txt...)
    docs: Vec<String>,
}

#[tauri::command]
pub fn folder_kind(folder: String) -> Result<FolderKind, String> {
    let root = PathBuf::from(&folder);
    if !root.is_dir() {
        return Err(format!("no existe la carpeta {folder}"));
    }
    let mut pages = Vec::new();
    let mut docs = Vec::new();
    let mut assets = 0;
    let mut all = Vec::new();
    walk(&root, &root, &mut all, &HashMap::new());
    for f in &all {
        let low = f.path.to_ascii_lowercase();
        let ext = low.rsplit('.').next().unwrap_or("");
        let top = !f.path.contains('/');
        match ext {
            "html" | "htm" | "xhtml" if top => pages.push(f.path.clone()),
            "css" | "js" | "mjs" | "woff" | "woff2" | "ttf" | "svg" | "png" | "jpg" | "jpeg" | "gif" | "webp" | "ico" => assets += 1,
            "docx" | "doc" | "odt" | "rtf" | "pub" | "pdf" | "md" | "txt" | "weblog" if top => docs.push(f.path.clone()),
            _ => {}
        }
    }
    let index = root.join("index.html");
    let is_article = index.is_file()
        && fs::read(&index).map(|b| find(&b[..b.len().min(4096)], b"data-wb-key").is_some()).unwrap_or(false);
    let kind = if is_article {
        "articulo"
    } else if !pages.is_empty() {
        "web"
    } else if !docs.is_empty() {
        "documentos"
    } else {
        "vacia"
    };
    Ok(FolderKind { kind: kind.into(), pages, assets, docs })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rutas() {
        assert_eq!(clean_rel("/css/a.css").as_deref(), Some("css/a.css"));
        assert_eq!(clean_rel("../x").as_deref(), None);
        assert_eq!(clean_rel("a\\b.html").as_deref(), Some("a/b.html"));
        assert_eq!(percent_decode("/mi%20web/%C3%B1.html"), "/mi web/ñ.html");
    }

    #[test]
    fn inyecta() {
        let out = String::from_utf8(inject(b"<!DOCTYPE html><html><HEAD lang=x><title>t</title>")).unwrap();
        assert!(out.contains("<HEAD lang=x><script id=\"wb-marco\""));
        let out = String::from_utf8(inject(b"<p>hola")).unwrap();
        assert!(out.starts_with("<script id=\"wb-marco\""));
    }
}
