//! Correccion ortografica por idiomas y datos para partir palabras.
//!
//! ORTOGRAFIA. Los diccionarios son los de Hunspell (los de LibreOffice y
//! Firefox). No van dentro del programa: cada uno se baja la primera vez que se
//! usa su idioma, de una version fija, y se comprueba su huella SHA-256 antes
//! de guardarlo en `%APPDATA%/weBlogger/ortografia`. Desde entonces funciona
//! sin conexion y el texto nunca sale del ordenador.
//!
//! GUIONES. El navegador que lleva la aplicacion guarda en su carpeta de datos
//! los patrones para partir palabras. El que crea los PDF arranca con una
//! carpeta vacia: `seed_hyphens` se los copia para que el PDF parta igual.

use std::collections::{BTreeSet, HashMap};
use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::Duration;

use serde::Serialize;
use sha2::{Digest, Sha256};
use spellbook::Dictionary;

/// Version fija de https://github.com/wooorm/dictionaries
const BASE: &str = "https://raw.githubusercontent.com/wooorm/dictionaries/8cfea406b505e4d7df52d5a19bce525df98c54ab/dictionaries/";

/// (archivo, huella del .aff, huella del .dic)
type Src = (&'static str, &'static str, &'static str);

const ES: Src = ("es", "892039d59db11d747061b81c3a92a52d48ba0e055b5835af1943cbd3c2fba85b", "907f786a8ceb3456722b20ad91dd4dbe99c5c16e45015ea63155e36f26b06d2c");
const EN: Src = ("en", "8ae1f19d4840d957728ad90555d5a8dff6cc5c046279c95ff0c00fc0a0136c7b", "f0b1a234bd178bdd01875b2a392a9647f888b8fe879f79c52aae62c2759b3647");
const EN_GB: Src = ("en-GB", "8ae1f19d4840d957728ad90555d5a8dff6cc5c046279c95ff0c00fc0a0136c7b", "869fe17ba4ee4b5401c60a666ee2d6a3dcc237f460b7294435df1cc6a799aa57");
const FR: Src = ("fr", "05a735d34c912e4e381ff08ee7c747923ccf5cf9dca81d8467982fa1ca51c2b7", "984e933237bc1224a48f42828233be9b03228260ef67aa8e2bdddcd03a26230d");
const PT: Src = ("pt", "a9f3621b94eb4d6838474bf9982027758e77dcb248815f49409b1a4a477dbd27", "32e2edd83541d58613bcc83ef731a79aadf85ed57e977a16c6b5f711a7a36cee");
const PT_PT: Src = ("pt-PT", "975a209fcc892cb382fa5f34a28c391a39668661ce373ae071287809c5fcae24", "fcac21564163586df74ba88cde362bb75560548b35bcaa780558c8f97f43de04");
const CA: Src = ("ca", "bfc7d8412c9450ec63e00d13f2153191a11d04868b14d51cf6c50eace71efdb2", "e272aeff4b2d1a92b428a22b52c685292d04936e34dfe7786e27539175cbef2e");
const GL: Src = ("gl", "e2abc4122548c5f9e914fbbbcbebad3486b1492ac352fef72b95be93e32a0617", "ca5f8d735a13225c1dabab042ddac8c58fd5e820ffba807ba8024d0fa0a68170");
const EU: Src = ("eu", "ba68948c642828c80e5b5fc7ea19876bd38ce6f874f4453c662395adca8fef2a", "2f046ed070c11f9dc6f502577462bdc11a0966be50e0d9750823922a22d9e948");
const IT: Src = ("it", "5770cd3e16d494c045b4a9a4a9fcd7962577e642d0384a7129c020a12cdd2c79", "b1348fbdb6f441ea9dd7e33b2cfcb96ead39ccd5e48bf894972774cd5aa86abb");
const DE: Src = ("de", "57fdd1b16aac2131003c91e0cf2a488becb970382a402a9ce089307301cb3ef0", "b5c781a0cf6f285fb6b9b8ab02fbea104b987104a1efdda8a835837e89e3ec77");

/// Ingles y portugues valen en sus dos normas: la palabra es buena si lo es en una.
fn sources(lang: &str) -> Option<&'static [Src]> {
    Some(match lang {
        "es" => &[ES],
        "en" => &[EN, EN_GB],
        "fr" => &[FR],
        "pt" => &[PT_PT, PT],
        "ca" => &[CA],
        "gl" => &[GL],
        "eu" => &[EU],
        "it" => &[IT],
        "de" => &[DE],
        _ => return None,
    })
}
const LANGS: [&str; 9] = ["es", "ca", "gl", "eu", "en", "fr", "it", "pt", "de"];

fn err<E: std::fmt::Display>(e: E) -> String {
    e.to_string()
}

fn dir() -> PathBuf {
    if let Ok(p) = std::env::var("WEBLOGGER_ORTOGRAFIA") {
        if !p.trim().is_empty() {
            return PathBuf::from(p);
        }
    }
    let base = std::env::var("APPDATA").map(PathBuf::from).unwrap_or_else(|_| std::env::temp_dir());
    base.join("weBlogger").join("ortografia")
}

fn files(s: &Src) -> (PathBuf, PathBuf) {
    (dir().join(format!("{}.aff", s.0)), dir().join(format!("{}.dic", s.0)))
}

fn ready(lang: &str) -> bool {
    sources(lang).is_some_and(|l| l.iter().all(|s| { let (a, d) = files(s); a.is_file() && d.is_file() }))
}

/* ------------------------------------------------------------- descarga -- */

fn hash(b: &[u8]) -> String {
    Sha256::digest(b).iter().map(|x| format!("{x:02x}")).collect()
}

fn fetch(url: &str, want: &str, to: &Path) -> Result<(), String> {
    let agent = ureq::AgentBuilder::new()
        .timeout_connect(Duration::from_secs(10))
        .timeout(Duration::from_secs(120))
        .user_agent("weBlogger")
        .build();
    let r = agent.get(url).call().map_err(|_| "no se ha podido descargar el diccionario: comprueba la conexión".to_string())?;
    let mut b = Vec::new();
    r.into_reader().take(40_000_000).read_to_end(&mut b).map_err(err)?;
    if hash(&b) != want {
        return Err("el diccionario descargado no coincide con el esperado: no se ha guardado".into());
    }
    // primero a un lado: un corte a medias no deja un diccionario roto
    let tmp = to.with_extension("tmp");
    fs::write(&tmp, &b).map_err(err)?;
    fs::rename(&tmp, to).map_err(err)
}

fn download(lang: &str) -> Result<(), String> {
    static ONE: Mutex<()> = Mutex::new(());
    let _g = ONE.lock().map_err(err)?;
    fs::create_dir_all(dir()).map_err(err)?;
    for s in sources(lang).ok_or("no hay corrector para ese idioma")? {
        let (a, d) = files(s);
        if !a.is_file() { fetch(&format!("{BASE}{}/index.aff", s.0), s.1, &a)?; }
        if !d.is_file() { fetch(&format!("{BASE}{}/index.dic", s.0), s.2, &d)?; }
    }
    Ok(())
}

/* ----------------------------------------------------------- comprobar -- */

/// El diccionario gallego lleva una marca mal tecleada («2iñer30») y el motor
/// rechazaria el archivo entero: se quitan las marcas que no son un numero.
fn tidy(dic: &str) -> String {
    let mut out = String::with_capacity(dic.len());
    for line in dic.lines() {
        let b = line.as_bytes();
        let cut = (1..b.len()).find(|&i| b[i] == b'/' && b[i - 1] != b'\\');
        match cut {
            Some(i) => {
                let rest = &line[i + 1..];
                let end = rest.find(char::is_whitespace).unwrap_or(rest.len());
                let ok: Vec<&str> = rest[..end].split(',').filter(|f| !f.is_empty() && f.bytes().all(|c| c.is_ascii_digit())).collect();
                out.push_str(&line[..i]);
                if !ok.is_empty() { out.push('/'); out.push_str(&ok.join(",")); }
                out.push_str(&rest[end..]);
            }
            None => out.push_str(line),
        }
        out.push('\n');
    }
    out
}

type Dicts = Arc<Vec<Dictionary>>;

fn load(lang: &str) -> Result<Dicts, String> {
    static CACHE: OnceLock<Mutex<HashMap<String, Dicts>>> = OnceLock::new();
    let mut c = CACHE.get_or_init(Default::default).lock().map_err(err)?;
    if let Some(d) = c.get(lang) {
        return Ok(d.clone());
    }
    if !ready(lang) {
        return Err("falta el diccionario".into());
    }
    let mut v = Vec::new();
    for s in sources(lang).unwrap_or(&[]) {
        let (a, d) = files(s);
        let (a, d) = (fs::read_to_string(a).map_err(err)?, fs::read_to_string(d).map_err(err)?);
        let d = if a.contains("FLAG num") { tidy(&d) } else { d };
        v.push(Dictionary::new(&a, &d).map_err(|e| format!("diccionario {}: {e}", s.0))?);
    }
    let v = Arc::new(v);
    c.insert(lang.into(), v.clone());
    Ok(v)
}

fn personal_path() -> PathBuf {
    dir().join("mis-palabras.txt")
}
fn personal() -> BTreeSet<String> {
    fs::read_to_string(personal_path())
        .map(|t| t.lines().map(|l| l.trim().to_string()).filter(|l| !l.is_empty()).collect())
        .unwrap_or_default()
}
fn save_personal(p: &BTreeSet<String>) -> Result<(), String> {
    fs::create_dir_all(dir()).map_err(err)?;
    fs::write(personal_path(), p.iter().cloned().collect::<Vec<_>>().join("\n")).map_err(err)
}

fn one(ds: &[Dictionary], w: &str) -> bool {
    ds.iter().any(|d| d.check(w))
}

/// Buena entera, o buenas todas sus partes («franco-alemán», «l’home»).
fn good(ds: &[Dictionary], mine: &BTreeSet<String>, w: &str) -> bool {
    let w = w.replace('’', "'");
    let known = |x: &str| x.is_empty() || mine.contains(x) || mine.contains(&x.to_lowercase()) || one(ds, x);
    if known(&w) {
        return true;
    }
    // un titulo en mayusculas se mira como si fuera en minusculas
    if w.chars().count() > 1 && w == w.to_uppercase() && known(&w.to_lowercase()) {
        return true;
    }
    if w.contains('-') {
        return w.split('-').all(|p| known(p));
    }
    if let Some((a, b)) = w.split_once('\'') {
        return a.chars().count() <= 5 && known(b) && (a.chars().count() <= 2 || known(a) || known(&format!("{a}'")));
    }
    false
}

/// La palabra sin tildes ni dieresis, para comparar («tambien» = «también»).
fn plain(w: &str) -> String {
    w.to_lowercase().chars().map(|c| match c {
        'á' | 'à' | 'â' | 'ä' | 'ã' => 'a',
        'é' | 'è' | 'ê' | 'ë' => 'e',
        'í' | 'ì' | 'î' | 'ï' => 'i',
        'ó' | 'ò' | 'ô' | 'ö' | 'õ' => 'o',
        'ú' | 'ù' | 'û' | 'ü' => 'u',
        'ñ' => 'n',
        'ç' => 'c',
        x => x,
    }).collect()
}

fn suggest(ds: &[Dictionary], w: &str) -> Vec<String> {
    let w = w.replace('’', "'");
    let mut out: Vec<String> = Vec::new();
    // buscar parecidas a una ristra larguisima tarda segundos y no sirve
    if w.chars().count() > 40 { return out; }
    for d in ds {
        let mut v = Vec::new();
        d.suggest(&w, &mut v);
        for s in v {
            if !out.contains(&s) { out.push(s); }
        }
    }
    // las que solo cambian una tilde, delante
    let p = plain(&w);
    out.sort_by_key(|s| plain(s) != p);
    out.truncate(8);
    out
}

#[derive(Serialize)]
pub struct LangState {
    id: String,
    ready: bool,
}

#[tauri::command]
pub fn spell_langs() -> Vec<LangState> {
    LANGS.iter().map(|l| LangState { id: l.to_string(), ready: ready(l) }).collect()
}

/// Baja el diccionario si falta y lo deja cargado.
#[tauri::command]
pub async fn spell_get(lang: String) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || {
        if !ready(&lang) { download(&lang)?; }
        load(&lang).map(|_| ())
    }).await.map_err(err)?
}

/// De `words`, las que estan mal escritas.
#[tauri::command]
pub async fn spell_check(lang: String, words: Vec<String>) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let ds = load(&lang)?;
        let mine = personal();
        Ok(words.into_iter().filter(|w| !good(&ds, &mine, w)).collect())
    }).await.map_err(err)?
}

#[tauri::command]
pub async fn spell_suggest(lang: String, word: String) -> Result<Vec<String>, String> {
    tauri::async_runtime::spawn_blocking(move || Ok(suggest(load(&lang)?.as_slice(), &word))).await.map_err(err)?
}

/// Correccion segura mientras se escribe: solo si la palabra no existe y hay
/// una unica que se diferencia en las tildes. En la duda, nada.
#[tauri::command]
pub async fn spell_fix(lang: String, word: String) -> Result<Option<String>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let ds = load(&lang)?;
        if good(&ds, &personal(), &word) { return Ok(None); }
        let p = plain(&word);
        let mut c: Vec<String> = suggest(&ds, &word).into_iter().filter(|s| plain(s) == p).collect();
        Ok(if c.len() == 1 { c.pop() } else { None })
    }).await.map_err(err)?
}

#[tauri::command]
pub fn spell_words() -> Vec<String> {
    personal().into_iter().collect()
}
#[tauri::command]
pub fn spell_add(word: String) -> Result<(), String> {
    let mut p = personal();
    p.insert(word.trim().replace('’', "'"));
    save_personal(&p)
}
#[tauri::command]
pub fn spell_remove(word: String) -> Result<(), String> {
    let mut p = personal();
    p.remove(&word);
    save_personal(&p)
}

/* -------------------------------------------------------------- guiones -- */

/// Copia al perfil `to` los patrones que tiene la aplicacion. Si aun no los
/// hay (primer arranque), el PDF sale sin partir: no es un error.
pub fn seed_hyphens(to: &Path) {
    let base = std::env::var("WEBVIEW2_USER_DATA_FOLDER").map(PathBuf::from).or_else(|_| {
        std::env::var("LOCALAPPDATA").map(|p| PathBuf::from(p).join("com.weblackbug.weblogger"))
    });
    let Ok(base) = base else { return };
    let from = base.join("EBWebView").join("hyphen-data");
    let Ok(vers) = fs::read_dir(from) else { return };
    for v in vers.flatten().filter(|v| v.path().is_dir()) {
        let out = to.join("hyphen-data").join(v.file_name());
        if fs::create_dir_all(&out).is_err() { continue; }
        for f in fs::read_dir(v.path()).into_iter().flatten().flatten().filter(|f| f.path().is_file()) {
            let _ = fs::copy(f.path(), out.join(f.file_name()));
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Con los diccionarios ya bajados: `WEBLOGGER_ORTOGRAFIA=... cargo test --release idiomas -- --ignored --nocapture`
    #[test]
    #[ignore]
    fn nueve_idiomas() {
        let cases = [
            ("es", "constitución ayuntamiento también franco-alemán periódico AYUNTAMIENTO", "tambien ayuntamineto periodico havía", "tambien", "también"),
            ("ca", "també l'home col·laboració ajuntament d’aigua dona-me’l", "tambe ajuntamnet colaboració", "tambe", "també"),
            ("gl", "tamén concello xornal", "tamen concelo xornall", "tamen", "tamén"),
            ("eu", "egunkaria udala etxea", "egunkarria udalla", "udalla", "udala"),
            ("en", "newspaper colour color don't council", "newspapper recieve", "recieve", "receive"),
            ("fr", "aujourd'hui l’école journal été", "journnal ecole", "ecole", "école"),
            ("it", "l'uomo giornale città perché", "giornalle perche", "perche", "perché"),
            ("pt", "também jornal ação facto", "tambem jornall", "tambem", "também"),
            ("de", "Zeitung Straße für Verfassungsgericht", "Zeitungg fuer Strase", "Strase", "Straße"),
        ];
        let none = BTreeSet::new();
        let mut fails = 0;
        for (l, ok, bad, w, want) in cases {
            let t = std::time::Instant::now();
            let ds = load(l).unwrap();
            let tl = t.elapsed();
            for x in ok.split(' ') { if !good(&ds, &none, x) { fails += 1; println!("{l}: da por mala «{x}»"); } }
            for x in bad.split(' ') { if good(&ds, &none, x) { fails += 1; println!("{l}: da por buena «{x}»"); } }
            let t = std::time::Instant::now();
            let s = suggest(&ds, w);
            println!("{l}: carga {tl:?}, sugerir {:?}: {w} -> {s:?}", t.elapsed());
            if !s.iter().any(|x| x == want) { fails += 1; println!("{l}: falta «{want}»"); }
            // entradas raras: un panic cerraria el programa
            for x in ["", "'", "-", "'''", "--", "a-", "·", "ÑÑÑÑ", "ßßß", "İstanbul", "ﬁn", "e\u{301}l", "日本", "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa", "🙂a", "l'l'l", "Ⅷ", "ŉx"] {
                good(&ds, &none, x);
                suggest(&ds, x);
            }
        }
        assert_eq!(fails, 0);
    }
}
