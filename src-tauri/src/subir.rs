//! Codigo por WeBlackbug BitxoSoft Granollers ( n.k-7 )
//! weBlogger - subir una web: a un servidor FTP / FTPS / SFTP, o en un ZIP.
//!
//! - FTP y FTPS (TLS explicito, AUTH TLS) con suppaftp + rustls (sin OpenSSL).
//! - SFTP con russh + russh-sftp (Rust puro, con `ring`).
//! - La contrasena, si se pide, se guarda en el Administrador de credenciales
//!   de Windows (crate keyring): servicio "weBlogger-subir", cuenta
//!   "proto://usuario@servidor:puerto". Nunca se escribe en registros ni eventos.
//! - SFTP: la huella del servidor se acepta la primera vez y se recuerda en
//!   `weblogger-sftp-hosts.json`, junto a Setup.cfg. Si luego cambia, no se
//!   conecta (puede ser un servidor falso); «Olvidar contrasena» la borra.
//! - Lo que no se sube: archivos y carpetas ocultos (.git...), copias de
//!   seguridad (*.weblog-copia*, carpetas con "-copia-"), Thumbs.db, desktop.ini.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::io::BufReader;
use std::net::{SocketAddr, TcpStream, ToSocketAddrs};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;
use tauri::Emitter;

/// Datos del servidor. La contrasena no va aqui: se pasa aparte y, si se
/// pide recordarla, se guarda en el Administrador de credenciales de Windows.
#[derive(Deserialize, Clone)]
pub struct Servidor {
    /// "ftp", "ftps" o "sftp"
    pub proto: String,
    pub host: String,
    pub port: Option<u16>,
    pub user: String,
    /// carpeta remota donde va la web (por ejemplo "/public_html")
    pub remote_dir: String,
}

const SERVICE: &str = "weBlogger-subir";
const CONNECT_TIMEOUT: Duration = Duration::from_secs(20);
const IO_TIMEOUT: Duration = Duration::from_secs(60);

static CANCEL: AtomicBool = AtomicBool::new(false);
static BUSY: AtomicBool = AtomicBool::new(false);

/* ------------------------------------------------------------ datos ----- */

/// Servidor limpio: protocolo en minusculas, sin "ftp://" delante, puerto
/// por defecto y carpeta remota con barras normales.
#[derive(Clone)]
struct Destino {
    proto: String,
    host: String,
    port: u16,
    user: String,
    dir: String,
}

fn limpiar(s: &Servidor) -> Result<Destino, String> {
    let proto = s.proto.trim().to_ascii_lowercase();
    if !matches!(proto.as_str(), "ftp" | "ftps" | "sftp") {
        return Err(format!("protocolo desconocido: «{}»", s.proto));
    }
    let mut host = s.host.trim().to_string();
    for pre in ["ftp://", "ftps://", "sftp://", "http://", "https://"] {
        if host.to_ascii_lowercase().starts_with(pre) {
            host = host[pre.len()..].to_string();
        }
    }
    if let Some(i) = host.find('/') {
        host.truncate(i);
    }
    if let Some(i) = host.rfind('@') {
        host = host[i + 1..].to_string();
    }
    if host.is_empty() {
        return Err("falta el nombre del servidor".into());
    }
    let user = s.user.trim().to_string();
    if user.is_empty() {
        return Err("falta el usuario".into());
    }
    let port = s
        .port
        .filter(|p| *p != 0)
        .unwrap_or(if proto == "sftp" { 22 } else { 21 });
    let mut dir = s.remote_dir.trim().replace('\\', "/");
    while dir.len() > 1 && dir.ends_with('/') {
        dir.pop();
    }
    if dir.is_empty() {
        dir = "/".into();
    }
    Ok(Destino { proto, host, port, user, dir })
}

impl Destino {
    fn cuenta(&self) -> String {
        format!("{}://{}@{}:{}", self.proto, self.user, self.host, self.port)
    }
    /// "ftp.ejemplo.com/public_html"
    fn donde(&self) -> String {
        if self.dir.starts_with('/') {
            format!("{}{}", self.host, if self.dir == "/" { "" } else { &self.dir })
        } else {
            format!("{}/{}", self.host, self.dir)
        }
    }
}

/// Une la carpeta remota con una ruta relativa ("css/a.css").
fn unir(base: &str, rel: &str) -> String {
    if rel.is_empty() {
        return base.to_string();
    }
    if base == "/" {
        format!("/{rel}")
    } else if base.is_empty() || base == "." {
        rel.to_string()
    } else {
        format!("{}/{}", base.trim_end_matches('/'), rel)
    }
}

/// Carpetas desde la raiz hasta `dir`: "/a/b" -> ["/a", "/a/b"].
fn escalones(dir: &str) -> Vec<String> {
    let abs = dir.starts_with('/');
    let mut acc = String::new();
    let mut out = Vec::new();
    for part in dir.split('/').filter(|p| !p.is_empty() && *p != ".") {
        if acc.is_empty() {
            acc = if abs { format!("/{part}") } else { part.to_string() };
        } else {
            acc = format!("{acc}/{part}");
        }
        out.push(acc.clone());
    }
    out
}

fn tamano(n: u64) -> String {
    let (v, u) = if n >= 1024 * 1024 {
        (n as f64 / 1048576.0, "MB")
    } else {
        (n as f64 / 1024.0, "KB")
    };
    format!("{:.1} {}", v, u).replace('.', ",")
}

/* ---------------------------------------------------------- recorrer ---- */

struct Archivo {
    abs: PathBuf,
    rel: String,
    size: u64,
}

/// Lo que nunca se sube ni se mete en el ZIP.
fn se_salta(name: &str, is_dir: bool) -> bool {
    let low = name.to_ascii_lowercase();
    name.starts_with('.')
        || low.contains(".weblog-copia")
        || (is_dir && low.contains("-copia-"))
        || low == "thumbs.db"
        || low == "desktop.ini"
}

/// Recorre la carpeta: devuelve las subcarpetas (padres antes que hijas) y
/// los archivos, con rutas relativas con "/".
fn recorrer(root: &Path, evitar: Option<&Path>) -> Result<(Vec<String>, Vec<Archivo>), String> {
    if !root.is_dir() {
        return Err(format!("no existe la carpeta {}", root.display()));
    }
    let mut dirs = Vec::new();
    let mut files = Vec::new();
    let mut pend: Vec<(PathBuf, String)> = vec![(root.to_path_buf(), String::new())];
    while let Some((dir, rel)) = pend.pop() {
        let rd = std::fs::read_dir(&dir).map_err(|e| format!("no se puede leer {}: {e}", dir.display()))?;
        let mut items: Vec<_> = rd.filter_map(|e| e.ok()).collect();
        items.sort_by_key(|e| e.file_name());
        let mut subs = Vec::new();
        for it in items {
            let name = it.file_name().to_string_lossy().into_owned();
            let ft = match it.file_type() {
                Ok(t) => t,
                Err(_) => continue,
            };
            if ft.is_symlink() {
                continue;
            }
            let r = if rel.is_empty() { name.clone() } else { format!("{rel}/{name}") };
            if ft.is_dir() {
                if !se_salta(&name, true) {
                    subs.push((it.path(), r));
                }
            } else if ft.is_file() && !se_salta(&name, false) {
                let p = it.path();
                if evitar.map_or(false, |e| e == p.as_path()) {
                    continue;
                }
                let size = it.metadata().map(|m| m.len()).unwrap_or(0);
                files.push(Archivo { abs: p, rel: r, size });
            }
        }
        for s in subs.into_iter().rev() {
            dirs.push(s.1.clone());
            pend.push(s);
        }
    }
    dirs.sort();
    files.sort_by(|a, b| a.rel.cmp(&b.rel));
    Ok((dirs, files))
}

/* ------------------------------------------------------- contrasenas ---- */

fn entrada(d: &Destino) -> Result<keyring::Entry, String> {
    keyring::Entry::new(SERVICE, &d.cuenta()).map_err(|e| format!("no se puede usar el almacén de contraseñas de Windows: {e}"))
}

fn guardada(d: &Destino) -> Option<String> {
    entrada(d).ok()?.get_password().ok().filter(|p| !p.is_empty())
}

/// La contrasena escrita o, si no hay, la guardada.
fn contrasena(d: &Destino, password: Option<String>, remember: bool) -> Result<String, String> {
    match password.filter(|p| !p.is_empty()) {
        Some(p) => {
            if remember {
                entrada(d)?
                    .set_password(&p)
                    .map_err(|e| format!("no se pudo guardar la contraseña en Windows: {e}"))?;
            }
            Ok(p)
        }
        None => guardada(d).ok_or_else(|| "falta la contraseña".to_string()),
    }
}

/* --------------------------------------------------- huellas de SFTP ---- */

fn hosts_path() -> PathBuf {
    let cfg = crate::cfg_path();
    cfg.parent()
        .map(|p| p.to_path_buf())
        .unwrap_or_else(|| PathBuf::from("."))
        .join("weblogger-sftp-hosts.json")
}

fn hosts_leer() -> BTreeMap<String, String> {
    std::fs::read_to_string(hosts_path())
        .ok()
        .and_then(|t| serde_json::from_str(&t).ok())
        .unwrap_or_default()
}

fn hosts_escribir(m: &BTreeMap<String, String>) {
    let p = hosts_path();
    if let Some(dir) = p.parent() {
        let _ = std::fs::create_dir_all(dir);
    }
    if let Ok(t) = serde_json::to_string_pretty(m) {
        let _ = std::fs::write(p, t);
    }
}

fn host_id(d: &Destino) -> String {
    format!("{}:{}", d.host.to_ascii_lowercase(), d.port)
}

/* ------------------------------------------------------- resolver --------- */

fn direcciones(d: &Destino) -> Result<Vec<SocketAddr>, String> {
    let v: Vec<SocketAddr> = (d.host.as_str(), d.port)
        .to_socket_addrs()
        .map_err(|_| format!("no se encuentra el servidor «{}»: revisa el nombre y que haya Internet", d.host))?
        .collect();
    if v.is_empty() {
        return Err(format!("no se encuentra el servidor «{}»", d.host));
    }
    Ok(v)
}

fn io_err(e: &std::io::Error, d: &Destino) -> String {
    use std::io::ErrorKind::*;
    match e.kind() {
        TimedOut | WouldBlock => "el servidor no responde (se agotó el tiempo de espera)".into(),
        ConnectionRefused => format!(
            "el servidor «{}» rechaza la conexión en el puerto {}: ¿son correctos el puerto y el protocolo?",
            d.host, d.port
        ),
        ConnectionReset | ConnectionAborted | BrokenPipe | UnexpectedEof => "el servidor ha cortado la conexión".into(),
        PermissionDenied => "Windows o el cortafuegos no deja conectar".into(),
        _ => format!("no se pudo conectar: {e}"),
    }
}

/* ---------------------------------------------------------------- FTP ---- */

use suppaftp::types::FileType;
use suppaftp::{FtpError, RustlsConnector, RustlsFtpStream};

fn ftp_err(e: FtpError, d: &Destino, que: &str) -> String {
    match e {
        // rustls da los fallos del certificado como error de E/S en el primer intercambio
        FtpError::ConnectionError(io) => cert_err(&io.to_string(), d).unwrap_or_else(|| io_err(&io, d)),
        FtpError::SecureError(s) => {
            cert_err(&s, d).unwrap_or_else(|| format!("falló la conexión segura (FTPS): {s}"))
        }
        FtpError::UnexpectedResponse(r) => {
            let code = r.status.code();
            let msg = String::from_utf8_lossy(&r.body).trim().to_string();
            match code {
                530 if que == "login" => "usuario o contraseña incorrectos".into(),
                530 => format!("el servidor no deja entrar: {msg}"),
                500 | 502 | 504 | 534 if que == "tls" => {
                    "el servidor no admite FTPS (conexión segura): prueba con FTP o SFTP".into()
                }
                421 => "el servidor ha cerrado la conexión (quizá hay demasiadas abiertas): inténtalo en un rato".into(),
                425 | 426 => "no se pudo abrir la conexión de datos: el cortafuegos o el servidor lo impide".into(),
                450 | 550 | 553 => format!("permiso denegado o carpeta inexistente al {que}: {msg}"),
                452 | 552 => "el servidor no tiene sitio libre (cuota llena)".into(),
                _ => format!("el servidor ha respondido «{msg}» al {que}"),
            }
        }
        FtpError::BadResponse => "el servidor da respuestas que no se entienden: ¿es de verdad un servidor FTP?".into(),
        FtpError::InvalidAddress(_) => format!("dirección no válida: {}", d.host),
    }
}

fn cert_err(s: &str, d: &Destino) -> Option<String> {
    let l = s.to_ascii_lowercase();
    if !(l.contains("certificate") || l.contains("issuer") || l.contains("notvalidforname") || l.contains("expired")) {
        return None;
    }
    let por = if l.contains("unknownissuer") {
        "lo ha firmado él mismo o una autoridad desconocida"
    } else if l.contains("notvalidforname") {
        "es de otro nombre de servidor"
    } else if l.contains("expired") {
        "ha caducado"
    } else {
        "no se puede comprobar"
    };
    Some(format!(
        "el certificado de seguridad de «{}» no es válido: {por}. Usa el nombre de servidor que da tu hosting para FTPS, o prueba con SFTP",
        d.host
    ))
}

fn tls_config() -> Arc<rustls::ClientConfig> {
    let roots = rustls::RootCertStore { roots: webpki_roots::TLS_SERVER_ROOTS.to_vec() };
    let cfg = rustls::ClientConfig::builder_with_provider(Arc::new(rustls::crypto::ring::default_provider()))
        .with_safe_default_protocol_versions()
        .expect("protocolos TLS")
        .with_root_certificates(roots)
        .with_no_client_auth();
    Arc::new(cfg)
}

fn ftp_abrir(d: &Destino, pass: &str) -> Result<RustlsFtpStream, String> {
    let mut last = String::new();
    let mut ftp = None;
    for a in direcciones(d)? {
        match RustlsFtpStream::connect_timeout(a, CONNECT_TIMEOUT) {
            Ok(f) => {
                ftp = Some(f);
                break;
            }
            Err(e) => last = ftp_err(e, d, "conectar"),
        }
    }
    let ftp = ftp.ok_or(last)?;
    let _ = ftp.get_ref().set_read_timeout(Some(IO_TIMEOUT));
    let _ = ftp.get_ref().set_write_timeout(Some(IO_TIMEOUT));
    let mut ftp = ftp.passive_stream_builder(|addr: SocketAddr| {
        let s = TcpStream::connect_timeout(&addr, CONNECT_TIMEOUT).map_err(FtpError::ConnectionError)?;
        let _ = s.set_read_timeout(Some(IO_TIMEOUT));
        let _ = s.set_write_timeout(Some(IO_TIMEOUT));
        Ok(s)
    });
    // si el servidor esta detras de un router y anuncia una IP privada,
    // se usa la misma IP de la conexion de control
    ftp.set_passive_nat_workaround(true);
    if d.proto == "ftps" {
        ftp = ftp
            .into_secure(RustlsConnector::from(tls_config()), &d.host)
            .map_err(|e| ftp_err(e, d, "tls"))?;
    }
    ftp.login(d.user.as_str(), pass).map_err(|e| ftp_err(e, d, "login"))?;
    ftp.transfer_type(FileType::Binary).map_err(|e| ftp_err(e, d, "pasar a binario"))?;
    Ok(ftp)
}

/// Crea la carpeta remota (y las de encima) si no estan; los "ya existe" se ignoran.
fn ftp_crear(ftp: &mut RustlsFtpStream, dir: &str) {
    for s in escalones(dir) {
        let _ = ftp.mkdir(&s);
    }
}

fn ftp_probar(d: &Destino, pass: &str) -> Result<String, String> {
    let mut ftp = ftp_abrir(d, pass)?;
    ftp_crear(&mut ftp, &d.dir);
    ftp.cwd(&d.dir).map_err(|e| ftp_err(e, d, "entrar en la carpeta remota"))?;
    let n = ftp.nlst(None).map(|v| v.len()).unwrap_or(0);
    let pwd = ftp.pwd().unwrap_or_else(|_| d.dir.clone());
    let _ = ftp.quit();
    Ok(format!("conexión correcta: {n} elementos en {pwd}"))
}

fn ftp_subir(av: &Avance, d: &Destino, pass: &str, dirs: &[String], files: &[Archivo]) -> Result<u64, String> {
    let mut ftp = ftp_abrir(d, pass)?;
    ftp_crear(&mut ftp, &d.dir);
    ftp.cwd(&d.dir).map_err(|e| ftp_err(e, d, "entrar en la carpeta remota"))?;
    for r in dirs {
        let _ = ftp.mkdir(unir(&d.dir, r));
    }
    let mut bytes = 0u64;
    for (i, f) in files.iter().enumerate() {
        if CANCEL.load(Ordering::SeqCst) {
            let _ = ftp.quit();
            return Err(parada(i, files.len()));
        }
        av(i, &f.rel, bytes);
        let file = std::fs::File::open(&f.abs).map_err(|e| format!("no se puede leer {}: {e}", f.rel))?;
        let mut rd = BufReader::with_capacity(64 * 1024, file);
        ftp.put_file(unir(&d.dir, &f.rel), &mut rd)
            .map_err(|e| ftp_err(e, d, &format!("subir {}", f.rel)))?;
        bytes += f.size;
    }
    let _ = ftp.quit();
    Ok(bytes)
}

/* --------------------------------------------------------------- SFTP ---- */

use russh::client;
use russh::keys::{HashAlg, PublicKey};
use russh_sftp::client::SftpSession;
use tokio::io::AsyncWriteExt;

struct Cliente {
    conocida: Option<String>,
    vista: Arc<Mutex<Option<String>>>,
}

impl client::Handler for Cliente {
    type Error = russh::Error;

    async fn check_server_key(&mut self, key: &PublicKey) -> Result<bool, Self::Error> {
        let fp = key.fingerprint(HashAlg::Sha256).to_string();
        if let Ok(mut v) = self.vista.lock() {
            *v = Some(fp.clone());
        }
        Ok(match &self.conocida {
            Some(k) => *k == fp,
            None => true,
        })
    }
}

fn ssh_err(e: russh::Error, d: &Destino) -> String {
    match e {
        russh::Error::IO(io) => io_err(&io, d),
        russh::Error::UnknownKey => format!(
            "¡Cuidado! la huella de seguridad de «{}» no es la de la última vez: podría ser un servidor falso. \
             Si has cambiado de hosting, pulsa «Olvidar contraseña» y vuelve a probar",
            d.host
        ),
        russh::Error::ConnectionTimeout | russh::Error::InactivityTimeout => {
            "el servidor no responde (se agotó el tiempo de espera)".into()
        }
        russh::Error::Disconnect | russh::Error::HUP => "el servidor ha cortado la conexión".into(),
        russh::Error::NoCommonAlgo { .. } => "el servidor SFTP usa un cifrado que weBlogger no conoce".into(),
        other => format!("falló la conexión SFTP: {other}"),
    }
}

fn sftp_err(e: russh_sftp::client::error::Error, d: &Destino, que: &str) -> String {
    let s = e.to_string();
    let l = s.to_ascii_lowercase();
    if l.contains("permission denied") {
        format!("permiso denegado al {que}: comprueba la carpeta remota ({})", d.dir)
    } else if l.contains("no such file") {
        format!("no existe la carpeta remota al {que} ({})", d.dir)
    } else if l.contains("timeout") {
        "el servidor no responde (se agotó el tiempo de espera)".into()
    } else {
        format!("error del servidor SFTP al {que}: {s}")
    }
}

async fn sftp_abrir(d: &Destino, pass: &str) -> Result<(client::Handle<Cliente>, SftpSession), String> {
    let id = host_id(d);
    let conocida = hosts_leer().get(&id).cloned();
    let vista = Arc::new(Mutex::new(None));
    let cfg = Arc::new(client::Config {
        inactivity_timeout: Some(IO_TIMEOUT),
        ..Default::default()
    });
    let addrs = tokio::task::spawn_blocking({
        let d = d.clone();
        move || direcciones(&d)
    })
    .await
    .map_err(|e| e.to_string())??;
    let handler = Cliente { conocida: conocida.clone(), vista: vista.clone() };
    let mut h = tokio::time::timeout(CONNECT_TIMEOUT, client::connect(cfg, &addrs[..], handler))
        .await
        .map_err(|_| "el servidor no responde (se agotó el tiempo de espera)".to_string())?
        .map_err(|e| ssh_err(e, d))?;

    let user = d.user.clone();
    let mut ok = h
        .authenticate_password(user.clone(), pass.to_string())
        .await
        .map_err(|e| ssh_err(e, d))?
        .success();
    if !ok {
        // algunos hostings solo admiten «keyboard-interactive»
        if let Ok(mut r) = h.authenticate_keyboard_interactive_start(user.clone(), None).await {
            for _ in 0..4 {
                match r {
                    client::KeyboardInteractiveAuthResponse::Success => {
                        ok = true;
                        break;
                    }
                    client::KeyboardInteractiveAuthResponse::Failure { .. } => break,
                    client::KeyboardInteractiveAuthResponse::InfoRequest { ref prompts, .. } => {
                        let resp = prompts.iter().map(|_| pass.to_string()).collect();
                        match h.authenticate_keyboard_interactive_respond(resp).await {
                            Ok(n) => r = n,
                            Err(_) => break,
                        }
                    }
                }
            }
        }
    }
    if !ok {
        return Err("usuario o contraseña incorrectos".into());
    }
    // la primera vez se recuerda la huella del servidor
    if conocida.is_none() {
        if let Some(fp) = vista.lock().ok().and_then(|v| v.clone()) {
            let mut m = hosts_leer();
            m.insert(id, fp);
            hosts_escribir(&m);
        }
    }
    let ch = h.channel_open_session().await.map_err(|e| ssh_err(e, d))?;
    ch.request_subsystem(true, "sftp").await.map_err(|e| ssh_err(e, d))?;
    let sftp = SftpSession::new(ch.into_stream())
        .await
        .map_err(|e| format!("el servidor no ofrece SFTP: {e}"))?;
    sftp.set_timeout(IO_TIMEOUT.as_secs());
    Ok((h, sftp))
}

async fn sftp_cerrar(h: client::Handle<Cliente>, sftp: SftpSession) {
    let _ = sftp.close().await;
    let _ = h.disconnect(russh::Disconnect::ByApplication, "", "es").await;
}

async fn sftp_crear(sftp: &SftpSession, dir: &str) {
    for s in escalones(dir) {
        if !sftp.try_exists(s.clone()).await.unwrap_or(false) {
            let _ = sftp.create_dir(s).await;
        }
    }
}

async fn sftp_probar(d: &Destino, pass: &str) -> Result<String, String> {
    let (h, sftp) = sftp_abrir(d, pass).await?;
    let r = async {
        sftp_crear(&sftp, &d.dir).await;
        let rd = sftp.read_dir(d.dir.clone()).await.map_err(|e| sftp_err(e, d, "leer la carpeta remota"))?;
        let n = rd.filter(|e| e.file_name() != "." && e.file_name() != "..").count();
        let full = sftp.canonicalize(d.dir.clone()).await.unwrap_or_else(|_| d.dir.clone());
        Ok(format!("conexión correcta: {n} elementos en {full}"))
    }
    .await;
    sftp_cerrar(h, sftp).await;
    r
}

async fn sftp_subir(av: &Avance, d: &Destino, pass: &str, dirs: &[String], files: &[Archivo]) -> Result<u64, String> {
    let (h, sftp) = sftp_abrir(d, pass).await?;
    let r = async {
        sftp_crear(&sftp, &d.dir).await;
        for r in dirs {
            let p = unir(&d.dir, r);
            if !sftp.try_exists(p.clone()).await.unwrap_or(false) {
                let _ = sftp.create_dir(p).await;
            }
        }
        let mut bytes = 0u64;
        for (i, f) in files.iter().enumerate() {
            if CANCEL.load(Ordering::SeqCst) {
                return Err(parada(i, files.len()));
            }
            av(i, &f.rel, bytes);
            let que = format!("subir {}", f.rel);
            let local = tokio::fs::File::open(&f.abs)
                .await
                .map_err(|e| format!("no se puede leer {}: {e}", f.rel))?;
            let mut rd = tokio::io::BufReader::with_capacity(64 * 1024, local);
            let mut remote = sftp.create(unir(&d.dir, &f.rel)).await.map_err(|e| sftp_err(e, d, &que))?;
            tokio::io::copy_buf(&mut rd, &mut remote)
                .await
                .map_err(|e| format!("falló al {que}: {e}"))?;
            remote.shutdown().await.map_err(|e| format!("falló al {que}: {e}"))?;
            bytes += f.size;
        }
        Ok(bytes)
    }
    .await;
    sftp_cerrar(h, sftp).await;
    r
}

/* ------------------------------------------------------------ avisos ---- */

#[derive(Serialize, Clone)]
struct Aviso<'a> {
    done: usize,
    total: usize,
    file: &'a str,
    bytes: u64,
}

fn aviso(app: &tauri::AppHandle, done: usize, total: usize, file: &str, bytes: u64) {
    let _ = app.emit("wb-subir", Aviso { done, total, file, bytes });
}

/// Avance de la subida: (archivos ya subidos, el que empieza, bytes ya subidos).
type Avance = dyn Fn(usize, &str, u64) + Send + Sync;

fn parada(hechos: usize, total: usize) -> String {
    format!("subida parada: se subieron {hechos} de {total} archivos")
}

/// Suelta BUSY al salir, pase lo que pase.
struct Ocupado;
impl Drop for Ocupado {
    fn drop(&mut self) {
        BUSY.store(false, Ordering::SeqCst);
    }
}

/* ----------------------------------------------------------- ordenes ---- */

/// Prueba la conexion: entra, va a la carpeta remota y sale.
#[tauri::command]
pub async fn upload_test(server: Servidor, password: Option<String>) -> Result<String, String> {
    let d = limpiar(&server)?;
    let pass = contrasena(&d, password, false)?;
    if d.proto == "sftp" {
        sftp_probar(&d, &pass).await
    } else {
        tauri::async_runtime::spawn_blocking(move || ftp_probar(&d, &pass))
            .await
            .map_err(|e| e.to_string())?
    }
}

/// Sube la carpeta entera. Emite "wb-subir" con { done, total, file, bytes }:
/// antes de cada archivo (done = los ya subidos, file = el que empieza) y uno
/// final con done = total y file vacio.
#[tauri::command]
pub async fn upload_send(
    app: tauri::AppHandle,
    server: Servidor,
    password: Option<String>,
    remember: bool,
    folder: String,
) -> Result<String, String> {
    let d = limpiar(&server)?;
    if BUSY.swap(true, Ordering::SeqCst) {
        return Err("ya hay una subida en marcha".into());
    }
    let _busy = Ocupado;
    CANCEL.store(false, Ordering::SeqCst);
    let pass = contrasena(&d, password, remember)?;
    let root = PathBuf::from(&folder);
    let (dirs, files) = tauri::async_runtime::spawn_blocking(move || recorrer(&root, None))
        .await
        .map_err(|e| e.to_string())??;
    if files.is_empty() {
        return Err("la carpeta no tiene nada que subir".into());
    }
    let total = files.len();
    aviso(&app, 0, total, "", 0);
    let bytes = if d.proto == "sftp" {
        let app2 = app.clone();
        let av = move |i: usize, f: &str, b: u64| aviso(&app2, i, total, f, b);
        sftp_subir(&av, &d, &pass, &dirs, &files).await?
    } else {
        let (app2, d2) = (app.clone(), d.clone());
        let av = move |i: usize, f: &str, b: u64| aviso(&app2, i, total, f, b);
        tauri::async_runtime::spawn_blocking(move || ftp_subir(&av, &d2, &pass, &dirs, &files))
            .await
            .map_err(|e| e.to_string())??
    };
    aviso(&app, total, total, "", bytes);
    Ok(format!(
        "subidos {total} {} ({}) a {}",
        if total == 1 { "archivo" } else { "archivos" },
        tamano(bytes),
        d.donde()
    ))
}

/// Para la subida en curso.
#[tauri::command]
pub fn upload_cancel() {
    CANCEL.store(true, Ordering::SeqCst);
}

/// ¿Hay contrasena guardada para este servidor?
#[tauri::command]
pub fn upload_has_password(server: Servidor) -> bool {
    limpiar(&server).ok().and_then(|d| guardada(&d)).is_some()
}

/// Borra la contrasena guardada (y, en SFTP, la huella recordada del servidor).
#[tauri::command]
pub fn upload_forget(server: Servidor) -> Result<(), String> {
    let d = limpiar(&server)?;
    if d.proto == "sftp" {
        let mut m = hosts_leer();
        if m.remove(&host_id(&d)).is_some() {
            hosts_escribir(&m);
        }
    }
    match entrada(&d)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(format!("no se pudo borrar la contraseña: {e}")),
    }
}

/// Hace un ZIP de la carpeta en `dest`. Devuelve cuantos archivos lleva.
#[tauri::command]
pub async fn upload_zip(folder: String, dest: String) -> Result<u32, String> {
    tauri::async_runtime::spawn_blocking(move || hacer_zip(Path::new(&folder), Path::new(&dest)))
        .await
        .map_err(|e| e.to_string())?
}

fn hacer_zip(folder: &Path, dest: &Path) -> Result<u32, String> {
    use zip::write::SimpleFileOptions;
    use zip::CompressionMethod;
    // si el ZIP se guarda dentro de la propia carpeta, que no se meta a si mismo
    let dest_abs = std::fs::canonicalize(dest.parent().unwrap_or(Path::new(".")))
        .map(|p| p.join(dest.file_name().unwrap_or_default()))
        .ok();
    let root = std::fs::canonicalize(folder).map_err(|_| format!("no existe la carpeta {}", folder.display()))?;
    let (_, files) = recorrer(&root, dest_abs.as_deref())?;
    if files.is_empty() {
        return Err("la carpeta no tiene nada que meter en el ZIP".into());
    }
    let tmp = dest.with_extension("zip.part");
    let out = std::fs::File::create(&tmp).map_err(|e| format!("no se puede crear {}: {e}", dest.display()))?;
    let mut zw = zip::ZipWriter::new(std::io::BufWriter::new(out));
    let res = (|| -> Result<(), String> {
        for f in &files {
            let ext = f.rel.rsplit('.').next().unwrap_or("").to_ascii_lowercase();
            // lo que ya va comprimido se guarda tal cual: es igual de pequeno y mas rapido
            let ya = matches!(
                ext.as_str(),
                "jpg" | "jpeg" | "png" | "gif" | "webp" | "avif" | "mp4" | "webm" | "mp3" | "ogg" | "woff" | "woff2" | "zip" | "gz" | "7z"
            );
            let opts = SimpleFileOptions::default()
                .compression_method(if ya { CompressionMethod::Stored } else { CompressionMethod::Deflated })
                .large_file(f.size > u32::MAX as u64);
            zw.start_file(f.rel.as_str(), opts).map_err(|e| format!("ZIP: {e}"))?;
            let mut rd = std::fs::File::open(&f.abs).map_err(|e| format!("no se puede leer {}: {e}", f.rel))?;
            std::io::copy(&mut rd, &mut zw).map_err(|e| format!("ZIP: {e}"))?;
        }
        zw.finish().map_err(|e| format!("ZIP: {e}"))?;
        Ok(())
    })();
    if let Err(e) = res {
        let _ = std::fs::remove_file(&tmp);
        return Err(e);
    }
    let _ = std::fs::remove_file(dest);
    std::fs::rename(&tmp, dest).map_err(|e| format!("no se puede guardar {}: {e}", dest.display()))?;
    Ok(files.len() as u32)
}

/* ------------------------------------------------------------ pruebas ---- */

#[cfg(test)]
mod tests {
    use super::*;

    fn destino(proto: &str, port: u16, dir: &str) -> Destino {
        limpiar(&Servidor {
            proto: proto.into(),
            host: std::env::var("WB_FTP_HOST").unwrap_or_else(|_| "127.0.0.1".into()),
            port: Some(port),
            user: std::env::var("WB_FTP_USER").unwrap_or_else(|_| "prueba".into()),
            remote_dir: dir.into(),
        })
        .unwrap()
    }

    #[test]
    fn rutas() {
        assert_eq!(unir("/", "a/b.css"), "/a/b.css");
        assert_eq!(unir("/public_html", "a.css"), "/public_html/a.css");
        assert_eq!(unir("www", "a.css"), "www/a.css");
        assert_eq!(escalones("/a/b"), vec!["/a", "/a/b"]);
        assert!(escalones("/").is_empty());
        assert!(se_salta(".git", true));
        assert!(se_salta("index.weblog-copia-1.html", false));
        assert!(se_salta("web-copia-2024", true));
        assert!(!se_salta("index.html", false));
        let d = limpiar(&Servidor { proto: "FTP".into(), host: "ftp://ftp.x.com/".into(), port: None, user: "u".into(), remote_dir: "/public_html/".into() }).unwrap();
        assert_eq!(d.donde(), "ftp.x.com/public_html");
        assert_eq!(d.port, 21);
    }

    fn prueba_subir(d: &Destino, pass: &str) {
        let dir = std::env::var("WB_FTP_DIR").unwrap();
        let (dirs, files) = recorrer(Path::new(&dir), None).unwrap();
        let n = files.len();
        let av = move |i: usize, f: &str, b: u64| println!("  {i}/{n} {f} ({b} bytes)");
        let bytes = if d.proto == "sftp" {
            tauri::async_runtime::block_on(sftp_subir(&av, d, pass, &dirs, &files)).unwrap()
        } else {
            ftp_subir(&av, d, pass, &dirs, &files).unwrap()
        };
        println!("{} archivos, {} carpetas, {}", files.len(), dirs.len(), tamano(bytes));
    }

    /// Necesita un servidor FTP local: WB_FTP_PORT, WB_FTP_PASS y WB_FTP_DIR (carpeta local a subir).
    #[test]
    fn ftp_local() {
        let (Ok(port), Ok(pass), Ok(_)) = (std::env::var("WB_FTP_PORT"), std::env::var("WB_FTP_PASS"), std::env::var("WB_FTP_DIR")) else {
            eprintln!("sin servidor FTP de prueba");
            return;
        };
        let d = destino("ftp", port.parse().unwrap(), "/sitio/web");
        let bad = ftp_probar(&d, "mala").unwrap_err();
        assert_eq!(bad, "usuario o contraseña incorrectos");
        println!("{}", ftp_probar(&d, &pass).unwrap());
        prueba_subir(&d, &pass);
        println!("{}", ftp_probar(&d, &pass).unwrap());
        println!("{}", ftp_probar(&destino("ftp", 1, "/"), &pass).unwrap_err());
        let mut nohost = d.clone();
        nohost.host = "no-existe.invalid".into();
        println!("{}", ftp_probar(&nohost, &pass).unwrap_err());
    }

    /// FTPS con certificado propio: tiene que dar el error del certificado.
    #[test]
    fn ftps_local() {
        let (Ok(port), Ok(pass)) = (std::env::var("WB_FTPS_PORT"), std::env::var("WB_FTP_PASS")) else { return };
        let d = destino("ftps", port.parse().unwrap(), "/");
        let e = ftp_probar(&d, &pass).unwrap_err();
        println!("{e}");
        assert!(e.contains("certificado"));
        // y un FTP normal al que se le pide FTPS
        if let Ok(p) = std::env::var("WB_FTP_PORT") {
            println!("{}", ftp_probar(&destino("ftps", p.parse().unwrap(), "/"), &pass).unwrap_err());
        }
    }

    /// SFTP: WB_SFTP_PORT (usuario "prueba", contrasena WB_FTP_PASS).
    #[test]
    fn sftp_local() {
        let (Ok(port), Ok(pass), Ok(_)) = (std::env::var("WB_SFTP_PORT"), std::env::var("WB_FTP_PASS"), std::env::var("WB_FTP_DIR")) else { return };
        let d = destino("sftp", port.parse().unwrap(), "/sitio/sftp");
        let bad = tauri::async_runtime::block_on(sftp_probar(&d, "mala")).unwrap_err();
        println!("{bad}");
        assert_eq!(bad, "usuario o contraseña incorrectos");
        println!("{}", tauri::async_runtime::block_on(sftp_probar(&d, &pass)).unwrap());
        prueba_subir(&d, &pass);
        println!("{}", tauri::async_runtime::block_on(sftp_probar(&d, &pass)).unwrap());
    }

    /// Guarda, mira y borra una contrasena de prueba en el Administrador de credenciales.
    #[test]
    fn llavero() {
        if std::env::var("WB_FTP_PASS").is_err() {
            return;
        }
        let sv = Servidor { proto: "sftp".into(), host: "127.0.0.1".into(), port: Some(2222), user: "prueba".into(), remote_dir: "/".into() };
        let d = limpiar(&sv).unwrap();
        upload_forget(sv.clone()).unwrap();
        assert!(!hosts_leer().contains_key(&host_id(&d)));
        assert!(!upload_has_password(sv.clone()));
        assert_eq!(contrasena(&d, None, false).unwrap_err(), "falta la contraseña");
        contrasena(&d, Some("secreto".into()), true).unwrap();
        assert!(upload_has_password(sv.clone()));
        assert_eq!(contrasena(&d, None, false).unwrap(), "secreto");
        upload_forget(sv.clone()).unwrap();
        assert!(!upload_has_password(sv));
    }

    #[test]
    fn zip_local() {
        let Ok(dir) = std::env::var("WB_FTP_DIR") else { return };
        let out = std::env::temp_dir().join("wb-subir-prueba.zip");
        let n = hacer_zip(Path::new(&dir), &out).unwrap();
        println!("zip: {n} archivos en {}", out.display());
        assert!(n > 0);
    }
}
