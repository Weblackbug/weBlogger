// Impresora: weBlogger habla directamente con el driver de Windows, sin el
// cuadro de impresion del sistema.
//
// - Lista las impresoras con su estado (sin papel, poca tinta, atasco...).
// - Pregunta al driver lo que sabe hacer: papeles, tipos de papel (normal,
//   fotografico...), bandejas, resoluciones, color, dos caras, copias.
// - Los ajustes se guardan en un DEVMODE: la ficha de ajustes del driver. Su
//   parte privada lleva lo propio de cada fabricante (ahorro de tinta, modo
//   foto...), que se rellena con la ventana del fabricante y se guarda tal cual.
// - Imprime un PDF (la publicacion ya maquetada) dibujandolo a la resolucion
//   de la impresora con el lector de PDF de Windows, por franjas para no
//   gastar memoria, y aplica el ahorro de tinta propio sobre los pixeles.
//
// La vista previa sale del mismo PDF y del mismo dibujo: lo que se ve es lo
// que se imprime.

use base64::Engine;
use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicBool, Ordering};

static CANCEL: AtomicBool = AtomicBool::new(false);

fn b64() -> base64::engine::GeneralPurpose {
    base64::engine::general_purpose::STANDARD
}

/* ------------------------------------------------------------- datos ---- */

#[derive(Serialize, Clone, Debug)]
pub struct Printer {
    pub name: String,
    pub driver: String,
    pub port: String,
    pub location: String,
    pub comment: String,
    /// PRINTER_STATUS_* del spooler
    pub status: u32,
    pub attrs: u32,
    pub jobs: u32,
    pub default: bool,
}

#[derive(Serialize, Clone, Debug)]
pub struct Item {
    pub id: i32,
    pub name: String,
    /// solo papeles: ancho y alto en mm
    pub w: f32,
    pub h: f32,
}

/// Ajustes que weBlogger sabe poner en la ficha del driver. Un 0 deja el
/// valor que ya tenga la ficha.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct Settings {
    /// DMPAPER_*; 256 o mas son formularios propios del driver
    pub paper: i32,
    /// papel a medida, en mm (con paper = 0 y los dos > 0)
    pub paper_w: f32,
    pub paper_h: f32,
    /// 1 vertical, 2 apaisado
    pub orient: i32,
    /// DMMEDIA_* o los tipos propios del driver
    pub media: u32,
    /// -1 borrador, -2 baja, -3 media, -4 alta, o ppp
    pub quality: i32,
    pub yres: i32,
    /// 1 blanco y negro, 2 color
    pub color: i32,
    /// 1 una cara, 2 dos caras (borde largo), 3 dos caras (borde corto)
    pub duplex: i32,
    pub copies: i32,
    /// 1 intercaladas
    pub collate: i32,
    /// bandeja: DMBIN_*
    pub bin: i32,
}

#[derive(Serialize, Debug)]
pub struct Caps {
    pub papers: Vec<Item>,
    pub media: Vec<Item>,
    pub bins: Vec<Item>,
    pub res: Vec<[i32; 2]>,
    pub color: bool,
    pub duplex: bool,
    pub copies: i32,
    pub collate: bool,
    /// lo que tiene puesto ahora la ficha por defecto del usuario
    pub cur: Settings,
    /// la ficha entera (base64) para volver a usarla
    pub devmode: String,
    pub area: Area,
}

/// Hoja fisica y zona que la impresora puede pintar, en mm.
#[derive(Serialize, Debug, Default, Clone)]
pub struct Area {
    pub w: f32,
    pub h: f32,
    pub x: f32,
    pub y: f32,
    pub pw: f32,
    pub ph: f32,
    pub dpi_x: i32,
    pub dpi_y: i32,
}

/// Ahorro de tinta propio, sobre los pixeles: vale para cualquier impresora.
#[derive(Serialize, Deserialize, Clone, Debug, Default)]
#[serde(default)]
pub struct Ink {
    /// pasar a escala de grises
    pub gray: bool,
    /// solo negro puro (texto): umbral 1..254, 0 = no
    pub bw: u8,
    /// aclarar: 0 nada .. 0.7 mucho
    pub save: f32,
}

#[derive(Deserialize, Debug)]
pub struct Job {
    pub pdf: String,
    pub printer: String,
    #[serde(default)]
    pub devmode: String,
    #[serde(default)]
    pub settings: Settings,
    /// paginas del PDF (desde 0) en el orden en que se imprimen
    pub pages: Vec<u32>,
    /// "fit" ajusta a la zona imprimible; "real" a tamaño real
    #[serde(default)]
    pub fit: String,
    #[serde(default)]
    pub ink: Ink,
    /// tope de resolucion al dibujar (ppp): 300 borrador, 600 normal
    #[serde(default)]
    pub dpi: u32,
    /// solo pruebas: imprimir a este archivo
    #[serde(default)]
    pub output: String,
    #[serde(default)]
    pub title: String,
}

#[derive(Serialize, Debug)]
pub struct Report {
    pub pages: u32,
    pub copies: u32,
    pub dpi: [i32; 2],
    pub ms: u128,
}

#[derive(Serialize, Debug)]
pub struct PdfInfo {
    /// tamaño de cada pagina en mm
    pub pages: Vec<[f32; 2]>,
}

/* ------------------------------------------------- ajuste de los pixeles -- */

/// Mismo calculo que la vista previa (js/imprimir.js, inkPixels).
pub fn ink_pixels(px: &mut [u8], o: &Ink) {
    if !o.gray && o.bw == 0 && o.save <= 0.0 {
        return;
    }
    let keep = 1.0 - o.save.clamp(0.0, 0.7);
    for p in px.chunks_exact_mut(4) {
        let (mut b, mut g, mut r) = (p[0] as f32, p[1] as f32, p[2] as f32);
        if o.gray || o.bw > 0 {
            let l = 0.299 * r + 0.587 * g + 0.114 * b;
            let l = if o.bw > 0 { if l >= o.bw as f32 { 255.0 } else { 0.0 } } else { l };
            b = l;
            g = l;
            r = l;
        }
        if keep < 1.0 {
            b = 255.0 - (255.0 - b) * keep;
            g = 255.0 - (255.0 - g) * keep;
            r = 255.0 - (255.0 - r) * keep;
        }
        p[0] = b.round() as u8;
        p[1] = g.round() as u8;
        p[2] = r.round() as u8;
    }
}

/* ------------------------------------------------------ la ficha DEVMODE -- */
// Se trata como bytes: la parte publica tiene una forma fija (220 bytes) y
// detras va la del fabricante.

const O_SIZE: usize = 68;
const O_EXTRA: usize = 70;
const O_FIELDS: usize = 72;
const O_ORIENT: usize = 76;
const O_PAPER: usize = 78;
const O_PLEN: usize = 80;
const O_PWID: usize = 82;
const O_COPIES: usize = 86;
const O_SOURCE: usize = 88;
const O_QUALITY: usize = 90;
const O_COLOR: usize = 92;
const O_DUPLEX: usize = 94;
const O_YRES: usize = 96;
const O_COLLATE: usize = 100;
const O_MEDIA: usize = 196;

const DM_ORIENTATION: u32 = 0x1;
const DM_PAPERSIZE: u32 = 0x2;
const DM_PAPERLENGTH: u32 = 0x4;
const DM_PAPERWIDTH: u32 = 0x8;
const DM_COPIES: u32 = 0x100;
const DM_DEFAULTSOURCE: u32 = 0x200;
const DM_PRINTQUALITY: u32 = 0x400;
const DM_COLOR: u32 = 0x800;
const DM_DUPLEX: u32 = 0x1000;
const DM_YRESOLUTION: u32 = 0x2000;
const DM_COLLATE: u32 = 0x8000;
const DM_FORMNAME: u32 = 0x10000;
const DM_MEDIATYPE: u32 = 0x0200_0000;

fn rd16(b: &[u8], o: usize) -> i16 {
    i16::from_le_bytes([b[o], b[o + 1]])
}
fn wr16(b: &mut [u8], o: usize, v: i16) {
    b[o..o + 2].copy_from_slice(&v.to_le_bytes());
}
fn rd32(b: &[u8], o: usize) -> u32 {
    u32::from_le_bytes([b[o], b[o + 1], b[o + 2], b[o + 3]])
}
fn wr32(b: &mut [u8], o: usize, v: u32) {
    b[o..o + 4].copy_from_slice(&v.to_le_bytes());
}

/// Tamaño total de una ficha (parte publica + la del fabricante).
fn dm_len(b: &[u8]) -> usize {
    if b.len() < O_FIELDS {
        return 0;
    }
    u16::from_le_bytes([b[O_SIZE], b[O_SIZE + 1]]) as usize + u16::from_le_bytes([b[O_EXTRA], b[O_EXTRA + 1]]) as usize
}

pub fn dm_read(b: &[u8]) -> Settings {
    let mut s = Settings::default();
    if b.len() < 220 {
        return s;
    }
    let f = rd32(b, O_FIELDS);
    let on = |m: u32| f & m != 0;
    if on(DM_ORIENTATION) { s.orient = rd16(b, O_ORIENT) as i32; }
    if on(DM_PAPERSIZE) { s.paper = rd16(b, O_PAPER) as i32; }
    if on(DM_PAPERLENGTH) { s.paper_h = rd16(b, O_PLEN) as f32 / 10.0; }
    if on(DM_PAPERWIDTH) { s.paper_w = rd16(b, O_PWID) as f32 / 10.0; }
    if on(DM_COPIES) { s.copies = rd16(b, O_COPIES) as i32; }
    if on(DM_DEFAULTSOURCE) { s.bin = rd16(b, O_SOURCE) as i32; }
    if on(DM_PRINTQUALITY) { s.quality = rd16(b, O_QUALITY) as i32; }
    if on(DM_COLOR) { s.color = rd16(b, O_COLOR) as i32; }
    if on(DM_DUPLEX) { s.duplex = rd16(b, O_DUPLEX) as i32; }
    if on(DM_YRESOLUTION) { s.yres = rd16(b, O_YRES) as i32; }
    if on(DM_COLLATE) { s.collate = rd16(b, O_COLLATE) as i32; }
    if on(DM_MEDIATYPE) { s.media = rd32(b, O_MEDIA); }
    s
}

pub fn dm_write(b: &mut [u8], s: &Settings) {
    if b.len() < 220 {
        return;
    }
    let mut f = rd32(b, O_FIELDS);
    macro_rules! set16 {
        ($b:expr, $o:expr, $m:expr, $v:expr) => {{
            wr16($b, $o, $v as i16);
            f |= $m;
        }};
    }
    if s.orient > 0 { set16!(b, O_ORIENT, DM_ORIENTATION, s.orient); }
    if s.paper > 0 {
        set16!(b, O_PAPER, DM_PAPERSIZE, s.paper);
        f &= !(DM_PAPERLENGTH | DM_PAPERWIDTH | DM_FORMNAME);
    } else if s.paper_w > 0.0 && s.paper_h > 0.0 {
        // a medida: DMPAPER_USER y el tamaño en decimas de mm
        set16!(b, O_PAPER, DM_PAPERSIZE, 256);
        set16!(b, O_PWID, DM_PAPERWIDTH, (s.paper_w * 10.0).round() as i32);
        set16!(b, O_PLEN, DM_PAPERLENGTH, (s.paper_h * 10.0).round() as i32);
        f &= !DM_FORMNAME;
    }
    if s.copies > 0 { set16!(b, O_COPIES, DM_COPIES, s.copies); }
    if s.bin > 0 { set16!(b, O_SOURCE, DM_DEFAULTSOURCE, s.bin); }
    if s.quality != 0 { set16!(b, O_QUALITY, DM_PRINTQUALITY, s.quality); }
    if s.yres > 0 { set16!(b, O_YRES, DM_YRESOLUTION, s.yres); }
    if s.color > 0 { set16!(b, O_COLOR, DM_COLOR, s.color); }
    if s.duplex > 0 { set16!(b, O_DUPLEX, DM_DUPLEX, s.duplex); }
    if s.collate > 0 { set16!(b, O_COLLATE, DM_COLLATE, s.collate); }
    if s.media > 0 {
        wr32(b, O_MEDIA, s.media);
        f |= DM_MEDIATYPE;
    }
    wr32(b, O_FIELDS, f);
}

/* -------------------------------------------------------------- Windows -- */

#[cfg(windows)]
mod win {
    use super::*;
    use std::ffi::c_void;

    pub type Handle = *mut c_void;

    #[repr(C)]
    pub struct PrinterInfo2 {
        pub server: *const u16,
        pub name: *const u16,
        pub share: *const u16,
        pub port: *const u16,
        pub driver: *const u16,
        pub comment: *const u16,
        pub location: *const u16,
        pub devmode: *const u8,
        pub sepfile: *const u16,
        pub processor: *const u16,
        pub datatype: *const u16,
        pub params: *const u16,
        pub security: *const c_void,
        pub attrs: u32,
        pub priority: u32,
        pub def_priority: u32,
        pub start: u32,
        pub until: u32,
        pub status: u32,
        pub jobs: u32,
        pub ppm: u32,
    }

    #[repr(C)]
    pub struct DocInfo {
        pub size: i32,
        pub name: *const u16,
        pub output: *const u16,
        pub datatype: *const u16,
        pub kind: u32,
    }

    #[repr(C)]
    pub struct BmpHeader {
        pub size: u32,
        pub width: i32,
        pub height: i32,
        pub planes: u16,
        pub bits: u16,
        pub compression: u32,
        pub image: u32,
        pub xppm: i32,
        pub yppm: i32,
        pub used: u32,
        pub important: u32,
    }

    #[link(name = "winspool")]
    extern "system" {
        pub fn EnumPrintersW(flags: u32, name: *const u16, level: u32, buf: *mut u8, cb: u32, needed: *mut u32, returned: *mut u32) -> i32;
        pub fn GetDefaultPrinterW(buf: *mut u16, cch: *mut u32) -> i32;
        pub fn OpenPrinterW(name: *const u16, h: *mut Handle, def: *const c_void) -> i32;
        pub fn ClosePrinter(h: Handle) -> i32;
        pub fn DocumentPropertiesW(hwnd: *mut c_void, h: Handle, dev: *const u16, out: *mut u8, inp: *const u8, mode: u32) -> i32;
        pub fn DeviceCapabilitiesW(dev: *const u16, port: *const u16, cap: u16, out: *mut u16, dm: *const u8) -> i32;
    }

    #[link(name = "gdi32")]
    extern "system" {
        pub fn CreateDCW(drv: *const u16, dev: *const u16, port: *const u16, dm: *const u8) -> Handle;
        pub fn CreateICW(drv: *const u16, dev: *const u16, port: *const u16, dm: *const u8) -> Handle;
        pub fn DeleteDC(hdc: Handle) -> i32;
        pub fn GetDeviceCaps(hdc: Handle, idx: i32) -> i32;
        pub fn StartDocW(hdc: Handle, di: *const DocInfo) -> i32;
        pub fn StartPage(hdc: Handle) -> i32;
        pub fn EndPage(hdc: Handle) -> i32;
        pub fn EndDoc(hdc: Handle) -> i32;
        pub fn AbortDoc(hdc: Handle) -> i32;
        pub fn SetStretchBltMode(hdc: Handle, mode: i32) -> i32;
        #[allow(clippy::too_many_arguments)]
        pub fn StretchDIBits(hdc: Handle, xd: i32, yd: i32, wd: i32, hd: i32, xs: i32, ys: i32, ws: i32, hs: i32, bits: *const c_void, bmi: *const BmpHeader, usage: u32, rop: u32) -> i32;
    }

    pub const DC_PAPERS: u16 = 2;
    pub const DC_PAPERSIZE: u16 = 3;
    pub const DC_BINS: u16 = 6;
    pub const DC_DUPLEX: u16 = 7;
    pub const DC_BINNAMES: u16 = 12;
    pub const DC_ENUMRESOLUTIONS: u16 = 13;
    pub const DC_PAPERNAMES: u16 = 16;
    pub const DC_COPIES: u16 = 18;
    pub const DC_COLLATE: u16 = 22;
    pub const DC_COLORDEVICE: u16 = 32;
    pub const DC_MEDIATYPENAMES: u16 = 34;
    pub const DC_MEDIATYPES: u16 = 35;

    pub const HORZRES: i32 = 8;
    pub const VERTRES: i32 = 10;
    pub const LOGPIXELSX: i32 = 88;
    pub const LOGPIXELSY: i32 = 90;
    pub const PHYSICALWIDTH: i32 = 110;
    pub const PHYSICALHEIGHT: i32 = 111;
    pub const PHYSICALOFFSETX: i32 = 112;
    pub const PHYSICALOFFSETY: i32 = 113;

    pub fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    pub unsafe fn from_wide(p: *const u16) -> String {
        if p.is_null() {
            return String::new();
        }
        let mut n = 0;
        while *p.add(n) != 0 {
            n += 1;
        }
        String::from_utf16_lossy(std::slice::from_raw_parts(p, n))
    }

    fn fixed(buf: &[u16]) -> String {
        let n = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
        String::from_utf16_lossy(&buf[..n]).trim().to_string()
    }

    pub struct Open(pub Handle);
    impl Drop for Open {
        fn drop(&mut self) {
            unsafe { ClosePrinter(self.0) };
        }
    }

    pub fn open(name: &str) -> Result<Open, String> {
        let mut h: Handle = std::ptr::null_mut();
        let n = wide(name);
        if unsafe { OpenPrinterW(n.as_ptr(), &mut h, std::ptr::null()) } == 0 || h.is_null() {
            return Err(format!("no se puede abrir la impresora «{name}»"));
        }
        Ok(Open(h))
    }

    pub fn default_name() -> String {
        let mut n: u32 = 0;
        unsafe { GetDefaultPrinterW(std::ptr::null_mut(), &mut n) };
        if n == 0 {
            return String::new();
        }
        let mut buf = vec![0u16; n as usize];
        if unsafe { GetDefaultPrinterW(buf.as_mut_ptr(), &mut n) } == 0 {
            return String::new();
        }
        fixed(&buf)
    }

    pub fn list() -> Result<Vec<Printer>, String> {
        let flags = 2 | 4; // PRINTER_ENUM_LOCAL | PRINTER_ENUM_CONNECTIONS
        let (mut need, mut count) = (0u32, 0u32);
        unsafe { EnumPrintersW(flags, std::ptr::null(), 2, std::ptr::null_mut(), 0, &mut need, &mut count) };
        if need == 0 {
            return Ok(vec![]);
        }
        // alineado a 8 para leer las estructuras
        let mut buf = vec![0u64; (need as usize).div_ceil(8)];
        let ok = unsafe { EnumPrintersW(flags, std::ptr::null(), 2, buf.as_mut_ptr() as *mut u8, need, &mut need, &mut count) };
        if ok == 0 {
            return Err("Windows no da la lista de impresoras".into());
        }
        let def = default_name();
        let infos = unsafe { std::slice::from_raw_parts(buf.as_ptr() as *const PrinterInfo2, count as usize) };
        Ok(infos
            .iter()
            .map(|i| unsafe {
                let name = from_wide(i.name);
                Printer {
                    default: name == def,
                    driver: from_wide(i.driver),
                    port: from_wide(i.port),
                    location: from_wide(i.location),
                    comment: from_wide(i.comment),
                    status: i.status,
                    attrs: i.attrs,
                    jobs: i.jobs,
                    name,
                }
            })
            .collect())
    }

    fn port_of(name: &str) -> String {
        list().ok().and_then(|l| l.into_iter().find(|p| p.name == name)).map(|p| p.port).unwrap_or_default()
    }

    /// La ficha por defecto del usuario, o `base` si es de esta impresora,
    /// con `s` encima y validada por el driver.
    pub fn devmode(name: &str, base: &[u8], s: Option<&Settings>, hwnd: Option<*mut c_void>) -> Result<(Vec<u8>, bool), String> {
        let p = open(name)?;
        let n = wide(name);
        let size = unsafe { DocumentPropertiesW(std::ptr::null_mut(), p.0, n.as_ptr(), std::ptr::null_mut(), std::ptr::null(), 0) };
        if size <= 0 {
            return Err("el driver de la impresora no da sus ajustes".into());
        }
        let size = size as usize;
        let mut cur = vec![0u8; size];
        let r = unsafe { DocumentPropertiesW(std::ptr::null_mut(), p.0, n.as_ptr(), cur.as_mut_ptr(), std::ptr::null(), 2) };
        if r < 0 {
            return Err("el driver de la impresora no da sus ajustes".into());
        }
        // la ficha guardada solo vale si es de este mismo driver (mismo tamaño)
        if !base.is_empty() && dm_len(base) == dm_len(&cur) && base.len() >= dm_len(&cur) {
            cur[..dm_len(base)].copy_from_slice(&base[..dm_len(base)]);
        }
        if let Some(s) = s {
            dm_write(&mut cur, s);
        }
        let mut out = vec![0u8; size];
        // DM_IN_BUFFER | DM_OUT_BUFFER (y DM_IN_PROMPT con ventana)
        let mode = if hwnd.is_some() { 8 | 2 | 4 } else { 8 | 2 };
        let r = unsafe { DocumentPropertiesW(hwnd.unwrap_or(std::ptr::null_mut()), p.0, n.as_ptr(), out.as_mut_ptr(), cur.as_ptr(), mode) };
        if r < 0 {
            return Err("el driver no acepta estos ajustes".into());
        }
        // con la ventana del fabricante: 1 aceptar, 2 cancelar
        Ok((out, hwnd.is_none() || r == 1))
    }

    fn caps_count(n: &[u16], port: &[u16], cap: u16, dm: &[u8]) -> i32 {
        unsafe { DeviceCapabilitiesW(n.as_ptr(), port.as_ptr(), cap, std::ptr::null_mut(), dm.as_ptr()) }
    }

    fn caps_raw<T: Copy + Default>(n: &[u16], port: &[u16], cap: u16, dm: &[u8], per: usize) -> Vec<T> {
        let c = caps_count(n, port, cap, dm);
        if c <= 0 || c > 4096 {
            return vec![];
        }
        let mut v = vec![T::default(); c as usize * per];
        let r = unsafe { DeviceCapabilitiesW(n.as_ptr(), port.as_ptr(), cap, v.as_mut_ptr() as *mut u16, dm.as_ptr()) };
        if r <= 0 {
            return vec![];
        }
        v.truncate(r as usize * per);
        v
    }

    fn names(n: &[u16], port: &[u16], cap: u16, dm: &[u8], width: usize) -> Vec<String> {
        caps_raw::<u16>(n, port, cap, dm, width).chunks(width).map(fixed).collect()
    }

    pub fn area(name: &str, dm: &[u8]) -> Area {
        let n = wide(name);
        let drv = wide("WINSPOOL");
        let dc = unsafe { CreateICW(drv.as_ptr(), n.as_ptr(), std::ptr::null(), dm.as_ptr()) };
        if dc.is_null() {
            return Area::default();
        }
        let g = |i| unsafe { GetDeviceCaps(dc, i) };
        let (dx, dy) = (g(LOGPIXELSX).max(1), g(LOGPIXELSY).max(1));
        let mm = |v: i32, d: i32| (v as f32 * 25.4 / d as f32 * 10.0).round() / 10.0;
        let a = Area {
            w: mm(g(PHYSICALWIDTH), dx),
            h: mm(g(PHYSICALHEIGHT), dy),
            x: mm(g(PHYSICALOFFSETX), dx),
            y: mm(g(PHYSICALOFFSETY), dy),
            pw: mm(g(HORZRES), dx),
            ph: mm(g(VERTRES), dy),
            dpi_x: dx,
            dpi_y: dy,
        };
        unsafe { DeleteDC(dc) };
        a
    }

    pub fn caps(name: &str, base: &[u8]) -> Result<Caps, String> {
        let (dm, _) = devmode(name, base, None, None)?;
        let n = wide(name);
        let port = wide(&port_of(name));
        let ids: Vec<u16> = caps_raw(&n, &port, DC_PAPERS, &dm, 1);
        let pn = names(&n, &port, DC_PAPERNAMES, &dm, 64);
        let sz: Vec<i32> = caps_raw(&n, &port, DC_PAPERSIZE, &dm, 2);
        let papers = ids
            .iter()
            .enumerate()
            .map(|(i, &id)| Item {
                id: id as i32,
                name: pn.get(i).cloned().unwrap_or_default(),
                w: sz.get(i * 2).map(|v| *v as f32 / 10.0).unwrap_or(0.0),
                h: sz.get(i * 2 + 1).map(|v| *v as f32 / 10.0).unwrap_or(0.0),
            })
            .collect();
        let mids: Vec<u32> = caps_raw(&n, &port, DC_MEDIATYPES, &dm, 1);
        let mn = names(&n, &port, DC_MEDIATYPENAMES, &dm, 64);
        let media = mids.iter().enumerate().map(|(i, &id)| Item { id: id as i32, name: mn.get(i).cloned().unwrap_or_default(), w: 0.0, h: 0.0 }).collect();
        let bids: Vec<u16> = caps_raw(&n, &port, DC_BINS, &dm, 1);
        let bn = names(&n, &port, DC_BINNAMES, &dm, 24);
        let bins = bids.iter().enumerate().map(|(i, &id)| Item { id: id as i32, name: bn.get(i).cloned().unwrap_or_default(), w: 0.0, h: 0.0 }).collect();
        let res: Vec<i32> = caps_raw(&n, &port, DC_ENUMRESOLUTIONS, &dm, 2);
        Ok(Caps {
            papers,
            media,
            bins,
            res: res.chunks(2).map(|c| [c[0], c[1]]).collect(),
            color: caps_count(&n, &port, DC_COLORDEVICE, &dm) == 1,
            duplex: caps_count(&n, &port, DC_DUPLEX, &dm) == 1,
            copies: caps_count(&n, &port, DC_COPIES, &dm).max(1),
            collate: caps_count(&n, &port, DC_COLLATE, &dm) == 1,
            cur: dm_read(&dm),
            area: area(name, &dm),
            devmode: b64().encode(&dm),
        })
    }

    /* ------------------------------------------- PDF con el lector de Windows */

    use windows::core::{HSTRING, GUID};
    use windows::Data::Pdf::{PdfDocument, PdfPage, PdfPageRenderOptions};
    use windows::Foundation::Rect;
    use windows::Graphics::Imaging::BitmapEncoder;
    use windows::Storage::StorageFile;
    use windows::Storage::Streams::{DataReader, InMemoryRandomAccessStream};

    fn e(x: windows::core::Error) -> String {
        format!("lector de PDF de Windows: {}", x.message())
    }

    pub fn rt_init() {
        unsafe {
            let _ = windows::Win32::System::WinRT::RoInitialize(windows::Win32::System::WinRT::RO_INIT_MULTITHREADED);
        }
    }

    pub fn pdf_open(path: &str) -> Result<PdfDocument, String> {
        rt_init();
        let full = std::fs::canonicalize(path).map_err(|x| x.to_string())?;
        let s = full.to_string_lossy().trim_start_matches(r"\\?\").to_string();
        let f = StorageFile::GetFileFromPathAsync(&HSTRING::from(s)).map_err(e)?.join().map_err(e)?;
        PdfDocument::LoadFromFileAsync(&f).map_err(e)?.join().map_err(e)
    }

    /// Dibuja una zona de la pagina (en DIP, 1/96 pulgada) a w x h pixeles
    /// y devuelve el archivo de imagen (BMP o PNG).
    pub fn render(page: &PdfPage, src: Rect, w: u32, h: u32, enc: GUID) -> Result<Vec<u8>, String> {
        let o = PdfPageRenderOptions::new().map_err(e)?;
        o.SetSourceRect(src).map_err(e)?;
        o.SetDestinationWidth(w).map_err(e)?;
        o.SetDestinationHeight(h).map_err(e)?;
        o.SetBitmapEncoderId(enc).map_err(e)?;
        let st = InMemoryRandomAccessStream::new().map_err(e)?;
        page.RenderWithOptionsToStreamAsync(&st, &o).map_err(e)?.join().map_err(e)?;
        let n = st.Size().map_err(e)? as u32;
        let rd = DataReader::CreateDataReader(&st.GetInputStreamAt(0).map_err(e)?).map_err(e)?;
        rd.LoadAsync(n).map_err(e)?.join().map_err(e)?;
        let mut buf = vec![0u8; n as usize];
        rd.ReadBytes(&mut buf).map_err(e)?;
        Ok(buf)
    }

    pub fn png_id() -> Result<GUID, String> {
        BitmapEncoder::PngEncoderId().map_err(e)
    }

    /// BMP -> pixeles BGRA de arriba abajo.
    fn bmp_pixels(b: &[u8], w: u32, h: u32) -> Result<Vec<u8>, String> {
        if b.len() < 54 || &b[0..2] != b"BM" {
            return Err("imagen de la pagina no valida".into());
        }
        let off = rd32(b, 10) as usize;
        let bw = i32::from_le_bytes([b[18], b[19], b[20], b[21]]);
        let bh = i32::from_le_bytes([b[22], b[23], b[24], b[25]]);
        let bits = u16::from_le_bytes([b[28], b[29]]);
        if bw as u32 != w || bh.unsigned_abs() != h || (bits != 32 && bits != 24) {
            return Err(format!("imagen de la pagina inesperada ({bw}x{bh}, {bits} bits)"));
        }
        let bpp = bits as usize / 8;
        let stride = (w as usize * bpp).div_ceil(4) * 4;
        let mut out = vec![255u8; w as usize * h as usize * 4];
        for y in 0..h as usize {
            let sy = if bh > 0 { h as usize - 1 - y } else { y };
            let row = off + sy * stride;
            if row + w as usize * bpp > b.len() {
                return Err("imagen de la pagina cortada".into());
            }
            for x in 0..w as usize {
                let s = row + x * bpp;
                let d = (y * w as usize + x) * 4;
                out[d..d + 3].copy_from_slice(&b[s..s + 3]);
                // lo transparente sobre papel blanco
                if bpp == 4 && b[s + 3] < 255 {
                    let a = b[s + 3] as u32;
                    for k in 0..3 {
                        out[d + k] = ((b[s + k] as u32 * a + 255 * (255 - a)) / 255) as u8;
                    }
                }
            }
        }
        Ok(out)
    }

    pub fn run(job: &Job, progress: &dyn Fn(u32, u32)) -> Result<Report, String> {
        let t0 = std::time::Instant::now();
        CANCEL.store(false, Ordering::Relaxed);
        let doc = pdf_open(&job.pdf)?;
        let count = doc.PageCount().map_err(e)?;
        let pages: Vec<u32> = job.pages.iter().copied().filter(|&p| p < count).collect();
        if pages.is_empty() {
            return Err("no hay páginas que imprimir".into());
        }
        let base = b64().decode(job.devmode.as_bytes()).unwrap_or_default();
        let mut s = job.settings.clone();
        let want = s.copies.max(1) as u32;
        let n = wide(&job.printer);
        let port = wide(&port_of(&job.printer));
        // las copias las hace el driver si puede; si no, se repite el trabajo
        let (dm0, _) = devmode(&job.printer, &base, None, None)?;
        let driver_copies = caps_count(&n, &port, DC_COPIES, &dm0) >= want as i32;
        s.copies = if driver_copies { want as i32 } else { 1 };
        let (dm, _) = devmode(&job.printer, &base, Some(&s), None)?;
        let runs = if driver_copies { 1 } else { want };

        let drv = wide("WINSPOOL");
        let enc = BitmapEncoder::BmpEncoderId().map_err(e)?;
        let title = wide(if job.title.is_empty() { "weBlogger" } else { &job.title });
        let out = wide(&job.output);
        let mut dpi = [0, 0];
        for _ in 0..runs {
            let dc = unsafe { CreateDCW(drv.as_ptr(), n.as_ptr(), std::ptr::null(), dm.as_ptr()) };
            if dc.is_null() {
                return Err("no se puede preparar la impresora".into());
            }
            let g = |i| unsafe { GetDeviceCaps(dc, i) };
            let (dx, dy) = (g(LOGPIXELSX).max(1), g(LOGPIXELSY).max(1));
            dpi = [dx, dy];
            let (phw, phh, offx, offy, hz, vt) = (g(PHYSICALWIDTH), g(PHYSICALHEIGHT), g(PHYSICALOFFSETX), g(PHYSICALOFFSETY), g(HORZRES), g(VERTRES));
            let di = DocInfo {
                size: std::mem::size_of::<DocInfo>() as i32,
                name: title.as_ptr(),
                output: if job.output.is_empty() { std::ptr::null() } else { out.as_ptr() },
                datatype: std::ptr::null(),
                kind: 0,
            };
            if unsafe { StartDocW(dc, &di) } <= 0 {
                unsafe { DeleteDC(dc) };
                return Err("la impresora no acepta el trabajo (¿está apagada o sin conexión?)".into());
            }
            unsafe { SetStretchBltMode(dc, 4) }; // HALFTONE
            let cap = if job.dpi == 0 { 600 } else { job.dpi } as i32;
            let rdpi = dx.min(cap).max(72) as f32;
            let fail = |dc: Handle, m: String| {
                unsafe {
                    AbortDoc(dc);
                    DeleteDC(dc);
                }
                m
            };
            for (k, &pi) in pages.iter().enumerate() {
                if CANCEL.load(Ordering::Relaxed) {
                    return Err(fail(dc, "impresión cancelada".into()));
                }
                progress(k as u32 + 1, pages.len() as u32);
                let page = doc.GetPage(pi).map_err(e)?;
                let sz = page.Size().map_err(e)?;
                let (pw, ph) = (sz.Width as f64, sz.Height as f64);
                // tamaño en pixeles de impresora, y donde va (respecto a lo imprimible)
                let (mut f, mut ox, mut oy);
                let dw0 = pw / 96.0 * dx as f64;
                let dh0 = ph / 96.0 * dy as f64;
                if job.fit == "fit" {
                    f = (hz as f64 / dw0).min(vt as f64 / dh0).min(1.0);
                    ox = (hz as f64 - dw0 * f) / 2.0;
                    oy = (vt as f64 - dh0 * f) / 2.0;
                } else {
                    // tamaño real: sobre la hoja fisica; si mide lo mismo, esquina con esquina
                    f = 1.0;
                    ox = (phw as f64 - dw0) / 2.0 - offx as f64;
                    oy = (phh as f64 - dh0) / 2.0 - offy as f64;
                    if (phw as f64 - dw0).abs() < dx as f64 / 10.0 { ox = -offx as f64; }
                    if (phh as f64 - dh0).abs() < dy as f64 / 10.0 { oy = -offy as f64; }
                }
                if !f.is_finite() || f <= 0.0 { f = 1.0; }
                let (dw, dh) = (dw0 * f, dh0 * f);
                let rw = ((pw * f * rdpi as f64 / 96.0).round() as u32).max(1);
                let rh = ((ph * f * rdpi as f64 / 96.0).round() as u32).max(1);
                if unsafe { StartPage(dc) } <= 0 {
                    return Err(fail(dc, "la impresora no empieza la página".into()));
                }
                let band = (40_000_000 / (rw as usize * 4)).clamp(16, rh as usize) as u32;
                let mut r0 = 0u32;
                while r0 < rh {
                    let r1 = (r0 + band).min(rh);
                    let src = Rect { X: 0.0, Y: (r0 as f64 / rh as f64 * ph) as f32, Width: pw as f32, Height: ((r1 - r0) as f64 / rh as f64 * ph) as f32 };
                    let bmp = render(&page, src, rw, r1 - r0, enc).map_err(|m| fail(dc, m))?;
                    let mut px = bmp_pixels(&bmp, rw, r1 - r0).map_err(|m| fail(dc, m))?;
                    ink_pixels(&mut px, &job.ink);
                    let hdr = BmpHeader { size: 40, width: rw as i32, height: -((r1 - r0) as i32), planes: 1, bits: 32, compression: 0, image: 0, xppm: 0, yppm: 0, used: 0, important: 0 };
                    let ya = (oy + r0 as f64 * dh / rh as f64).round() as i32;
                    let yb = (oy + r1 as f64 * dh / rh as f64).round() as i32;
                    let r = unsafe {
                        StretchDIBits(dc, ox.round() as i32, ya, dw.round() as i32, yb - ya, 0, 0, rw as i32, (r1 - r0) as i32, px.as_ptr() as *const c_void, &hdr, 0, 0x00CC_0020)
                    };
                    if r == 0 {
                        return Err(fail(dc, "la impresora no acepta la imagen de la página".into()));
                    }
                    r0 = r1;
                }
                if unsafe { EndPage(dc) } <= 0 {
                    return Err(fail(dc, "la impresora no termina la página".into()));
                }
            }
            unsafe {
                EndDoc(dc);
                DeleteDC(dc);
            }
        }
        Ok(Report { pages: pages.len() as u32, copies: want, dpi, ms: t0.elapsed().as_millis() })
    }

    pub fn pdf_info(path: &str) -> Result<PdfInfo, String> {
        let doc = pdf_open(path)?;
        let n = doc.PageCount().map_err(e)?;
        let mut pages = vec![];
        for i in 0..n {
            let s = doc.GetPage(i).map_err(e)?.Size().map_err(e)?;
            pages.push([s.Width / 96.0 * 25.4, s.Height / 96.0 * 25.4]);
        }
        Ok(PdfInfo { pages })
    }

    pub fn pdf_png(path: &str, index: u32, dpi: u32) -> Result<String, String> {
        let doc = pdf_open(path)?;
        let page = doc.GetPage(index).map_err(e)?;
        let s = page.Size().map_err(e)?;
        let k = dpi.clamp(20, 300) as f32 / 96.0;
        let (w, h) = (((s.Width * k).round() as u32).max(1), ((s.Height * k).round() as u32).max(1));
        let png = render(&page, Rect { X: 0.0, Y: 0.0, Width: s.Width, Height: s.Height }, w, h, png_id()?)?;
        Ok(b64().encode(png))
    }
}

/* ------------------------------------------------------------- ordenes -- */

#[cfg(not(windows))]
fn only_windows<T>() -> Result<T, String> {
    Err("la impresión propia de weBlogger solo está en Windows".into())
}

#[tauri::command]
pub fn printers_list() -> Result<Vec<Printer>, String> {
    #[cfg(windows)]
    return win::list();
    #[cfg(not(windows))]
    only_windows()
}

#[tauri::command]
pub async fn printer_caps(name: String, devmode: Option<String>) -> Result<Caps, String> {
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move || {
        let base = b64().decode(devmode.unwrap_or_default().as_bytes()).unwrap_or_default();
        win::caps(&name, &base)
    })
    .await
    .map_err(|e| e.to_string())?;
    #[cfg(not(windows))]
    {
        let _ = (name, devmode);
        only_windows()
    }
}

#[derive(Serialize, Debug)]
pub struct Applied {
    pub devmode: String,
    pub cur: Settings,
    pub area: Area,
    /// false si se cerro la ventana del fabricante con Cancelar
    pub ok: bool,
}

/// Pone los ajustes en la ficha del driver y devuelve la ficha validada y la
/// zona imprimible del papel resultante.
#[tauri::command]
pub async fn printer_apply(name: String, devmode: Option<String>, settings: Settings) -> Result<Applied, String> {
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move || {
        let base = b64().decode(devmode.unwrap_or_default().as_bytes()).unwrap_or_default();
        let (dm, ok) = win::devmode(&name, &base, Some(&settings), None)?;
        Ok(Applied { cur: dm_read(&dm), area: win::area(&name, &dm), devmode: b64().encode(&dm), ok })
    })
    .await
    .map_err(|e| e.to_string())?;
    #[cfg(not(windows))]
    {
        let _ = (name, devmode, settings);
        only_windows()
    }
}

/// Abre la ventana de ajustes del fabricante (la del driver) sobre la ficha
/// actual; lo que se cambie alli (ahorro de tinta, modo foto...) queda en la
/// ficha devuelta. Va en el hilo de la ventana porque es modal.
#[tauri::command]
pub fn printer_dialog(window: tauri::WebviewWindow, name: String, devmode: Option<String>, settings: Settings) -> Result<Applied, String> {
    #[cfg(windows)]
    {
        let hwnd = window.hwnd().map_err(|e| e.to_string())?.0 as *mut std::ffi::c_void;
        let base = b64().decode(devmode.unwrap_or_default().as_bytes()).unwrap_or_default();
        let (dm, ok) = win::devmode(&name, &base, Some(&settings), Some(hwnd))?;
        Ok(Applied { cur: dm_read(&dm), area: win::area(&name, &dm), devmode: b64().encode(&dm), ok })
    }
    #[cfg(not(windows))]
    {
        let _ = (window, name, devmode, settings);
        only_windows()
    }
}

#[tauri::command]
pub async fn print_pdf_info(pdf: String) -> Result<PdfInfo, String> {
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move || win::pdf_info(&pdf)).await.map_err(|e| e.to_string())?;
    #[cfg(not(windows))]
    {
        let _ = pdf;
        only_windows()
    }
}

/// Una pagina del PDF como PNG (base64) para la vista previa.
#[tauri::command]
pub async fn print_pdf_page(pdf: String, page: u32, dpi: u32) -> Result<String, String> {
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move || win::pdf_png(&pdf, page, dpi)).await.map_err(|e| e.to_string())?;
    #[cfg(not(windows))]
    {
        let _ = (pdf, page, dpi);
        only_windows()
    }
}

#[derive(Serialize, Clone)]
struct Progress {
    page: u32,
    total: u32,
}

#[tauri::command]
pub async fn print_run(app: tauri::AppHandle, job: Job) -> Result<Report, String> {
    #[cfg(windows)]
    return tauri::async_runtime::spawn_blocking(move || {
        use tauri::Emitter;
        win::run(&job, &|page, total| {
            let _ = app.emit("wb-print", Progress { page, total });
        })
    })
    .await
    .map_err(|e| e.to_string())?;
    #[cfg(not(windows))]
    {
        let _ = (app, job);
        only_windows()
    }
}

/// Prepara el PDF que se imprime y se ve en la vista previa: la publicacion
/// ya maquetada (HTML) impresa a PDF por el navegador, en la carpeta temporal.
#[tauri::command]
pub async fn print_prepare(html: String) -> Result<String, String> {
    static N: std::sync::atomic::AtomicU32 = std::sync::atomic::AtomicU32::new(0);
    tauri::async_runtime::spawn_blocking(move || {
        let id = format!("weblogger-imprimir-{}-{}", std::process::id(), N.fetch_add(1, Ordering::Relaxed));
        let dir = std::env::temp_dir();
        let src = dir.join(format!("{id}.html"));
        let pdf = dir.join(format!("{id}.pdf"));
        std::fs::write(&src, html.as_bytes()).map_err(|e| e.to_string())?;
        let r = crate::print_html_file(&src, &pdf);
        let _ = std::fs::remove_file(&src);
        r.map(|_| pdf.to_string_lossy().into_owned())
    })
    .await
    .map_err(|e| e.to_string())?
}

/// Borra el PDF temporal de la impresion (solo los que hace print_prepare).
#[tauri::command]
pub fn print_release(pdf: String) {
    let p = std::path::Path::new(&pdf);
    let ours = p.parent() == Some(std::env::temp_dir().as_path())
        && p.file_name().and_then(|n| n.to_str()).is_some_and(|n| n.starts_with("weblogger-imprimir-") && n.ends_with(".pdf"));
    if ours {
        let _ = std::fs::remove_file(p);
    }
}

#[tauri::command]
pub fn print_cancel() {
    CANCEL.store(true, Ordering::Relaxed);
}

/// Busca el modelo de la impresora en internet, en el navegador: el manual,
/// los drivers o la pagina de soporte del fabricante. Solo se abren estas
/// direcciones; el texto buscado lo pone la persona.
#[tauri::command]
pub fn printer_web(url: String) -> Result<(), String> {
    const OK: [&str; 7] = [
        "https://www.google.com/search?q=",
        "https://support.hp.com/",
        "https://www.epson.es/",
        "https://www.canon.es/support/",
        "https://support.brother.com/",
        "https://www.lexmark.com/",
        "https://www.samsung.com/",
    ];
    if !OK.iter().any(|p| url.starts_with(p)) || url.chars().any(|c| c.is_whitespace() || c == '"') {
        return Err("esa dirección no se abre desde la impresión".into());
    }
    #[cfg(windows)]
    let r = std::process::Command::new("explorer").arg(&url).spawn();
    #[cfg(not(windows))]
    let r = std::process::Command::new("xdg-open").arg(&url).spawn();
    r.map(|_| ()).map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ficha_ida_y_vuelta() {
        let mut b = vec![0u8; 220];
        b[O_SIZE] = 220;
        let s = Settings { paper: 9, orient: 2, media: 259, quality: -4, color: 1, duplex: 2, copies: 3, collate: 1, bin: 7, ..Default::default() };
        dm_write(&mut b, &s);
        let r = dm_read(&b);
        assert_eq!((r.paper, r.orient, r.media, r.quality, r.color, r.duplex, r.copies, r.collate, r.bin), (9, 2, 259, -4, 1, 2, 3, 1, 7));
        let m = Settings { paper_w: 150.0, paper_h: 99.5, ..Default::default() };
        dm_write(&mut b, &m);
        let r = dm_read(&b);
        assert_eq!((r.paper, r.paper_w, r.paper_h), (256, 150.0, 99.5));
    }

    #[test]
    fn ahorro_de_tinta() {
        let mut px = vec![0u8, 0, 255, 255, 255, 255, 255, 255];
        ink_pixels(&mut px, &Ink { gray: true, bw: 0, save: 0.5 });
        // rojo puro -> gris 76 -> aclarado a la mitad
        assert_eq!(&px[0..3], &[166, 166, 166]);
        assert_eq!(&px[4..7], &[255, 255, 255]);
    }

    /// cargo test --release impresora_real -- --ignored --nocapture
    #[cfg(windows)]
    #[test]
    #[ignore]
    fn impresora_real() {
        let l = win::list().unwrap();
        for p in &l {
            println!("{} | {} | {} | estado {:#x} | atr {:#x} | defecto {}", p.name, p.driver, p.port, p.status, p.attrs, p.default);
        }
        for p in l.iter().filter(|p| p.attrs & 0x4000 == 0) {
            match win::caps(&p.name, &[]) {
                Ok(c) => {
                    println!("== {}: {} papeles, medios {:?}, bandejas {:?}, res {:?}, color {} duplex {} copias {} cur {:?} area {:?}",
                        p.name, c.papers.len(), c.media.iter().map(|m| format!("{}={}", m.id, m.name)).collect::<Vec<_>>(),
                        c.bins.iter().map(|m| format!("{}={}", m.id, m.name)).collect::<Vec<_>>(), c.res, c.color, c.duplex, c.copies, c.cur, c.area);
                    println!("   {}", c.papers.iter().take(12).map(|x| format!("{}:{} {}x{}", x.id, x.name, x.w, x.h)).collect::<Vec<_>>().join(" | "));
                }
                Err(e) => println!("== {}: {e}", p.name),
            }
        }
    }

    /// WB_PDF=entrada.pdf WB_OUT=salida.pdf cargo test --release imprimir_a_pdf -- --ignored --nocapture
    #[cfg(windows)]
    #[test]
    #[ignore]
    fn imprimir_a_pdf() {
        let pdf = std::env::var("WB_PDF").unwrap();
        let out = std::env::var("WB_OUT").unwrap();
        let info = win::pdf_info(&pdf).unwrap();
        println!("paginas {:?}", info.pages);
        let png = win::pdf_png(&pdf, 0, 60).unwrap();
        println!("vista previa {} bytes base64", png.len());
        let _ = std::fs::remove_file(&out);
        let job = Job {
            pdf, printer: "Microsoft Print to PDF".into(), devmode: String::new(),
            settings: Settings { paper: 9, copies: 2, ..Default::default() },
            pages: (0..info.pages.len() as u32).collect(), fit: "fit".into(),
            ink: Ink { gray: true, bw: 0, save: 0.3 }, dpi: 300, output: out.clone(), title: "prueba".into(),
        };
        let r = win::run(&job, &|p, t| println!("pagina {p} de {t}")).unwrap();
        println!("{r:?}");
        let n = std::fs::metadata(&out).map(|m| m.len()).unwrap_or(0);
        println!("salida {out}: {n} bytes");
        assert!(n > 1000);
    }
}
