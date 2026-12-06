//! Discord Rich Presence ("Hört Strova") over Discord's local IPC pipe.
//! Runs in its own thread: the app only hands over the activity, connecting and
//! reconnecting (Discord started later, restarted, …) happens here.

use serde_json::{json, Value};
use std::io::{Read, Write};
use std::sync::mpsc::{channel, Sender};
use std::sync::{Mutex, OnceLock};

enum Cmd {
    Set(String, Value),
    Clear,
}

trait Pipe: Read + Write + Send {}
impl<T: Read + Write + Send> Pipe for T {}

static TX: OnceLock<Mutex<Sender<Cmd>>> = OnceLock::new();
static STATUS: Mutex<String> = Mutex::new(String::new());

fn set_status(s: impl Into<String>) {
    if let Ok(mut g) = STATUS.lock() {
        *g = s.into();
    }
}

// Several Discords can run at once (Stable, Canary, PTB – each with its own account,
// each with its own pipe). The status goes to all of them, otherwise it lands on
// whichever happens to own discord-ipc-0.

/// Pipes that exist right now (without connecting to them).
#[cfg(windows)]
fn pipe_paths() -> Vec<String> {
    let names: Vec<String> = std::fs::read_dir(r"\\.\pipe\")
        .map(|d| d.filter_map(|e| e.ok()).map(|e| e.file_name().to_string_lossy().into_owned()).collect())
        .unwrap_or_default();
    (0..10)
        .map(|i| format!("discord-ipc-{i}"))
        .filter(|n| names.is_empty() || names.iter().any(|x| x == n))
        .map(|n| format!(r"\\?\pipe\{n}"))
        .collect()
}

#[cfg(windows)]
fn open_path(path: &str) -> Option<Box<dyn Pipe>> {
    std::fs::OpenOptions::new().read(true).write(true).open(path).ok().map(|f| Box::new(f) as Box<dyn Pipe>)
}

#[cfg(unix)]
fn pipe_paths() -> Vec<String> {
    let mut dirs: Vec<String> = ["XDG_RUNTIME_DIR", "TMPDIR", "TMP", "TEMP"]
        .iter()
        .filter_map(|k| std::env::var(k).ok())
        .collect();
    dirs.push("/tmp".into());
    let mut out: Vec<String> = Vec::new();
    for d in dirs {
        let d = d.trim_end_matches('/').to_string();
        // normal install, Flatpak, Snap
        for sub in ["", "/app/com.discordapp.Discord", "/snap.discord"] {
            for i in 0..10 {
                let p = format!("{d}{sub}/discord-ipc-{i}");
                if !out.contains(&p) && std::path::Path::new(&p).exists() {
                    out.push(p);
                }
            }
        }
    }
    out
}

#[cfg(unix)]
fn open_path(path: &str) -> Option<Box<dyn Pipe>> {
    std::os::unix::net::UnixStream::connect(path).ok().map(|s| Box::new(s) as Box<dyn Pipe>)
}

fn write_frame(p: &mut dyn Pipe, op: u32, data: &Value) -> std::io::Result<()> {
    let body = serde_json::to_vec(data)?;
    let mut buf = Vec::with_capacity(8 + body.len());
    buf.extend_from_slice(&op.to_le_bytes());
    buf.extend_from_slice(&(body.len() as u32).to_le_bytes());
    buf.extend_from_slice(&body);
    p.write_all(&buf)?;
    p.flush()
}

fn read_frame(p: &mut dyn Pipe) -> std::io::Result<(u32, Value)> {
    let mut head = [0u8; 8];
    p.read_exact(&mut head)?;
    let op = u32::from_le_bytes([head[0], head[1], head[2], head[3]]);
    let len = u32::from_le_bytes([head[4], head[5], head[6], head[7]]) as usize;
    if len > 1 << 20 {
        return Err(std::io::Error::other("Antwort zu groß"));
    }
    let mut body = vec![0u8; len];
    p.read_exact(&mut body)?;
    let v = serde_json::from_slice(&body).unwrap_or(Value::Null);
    if op == 2 {
        let msg = v["message"].as_str().unwrap_or("Verbindung geschlossen").to_string();
        return Err(std::io::Error::other(msg));
    }
    Ok((op, v))
}

struct Conn {
    path: String,
    user: String,
    pipe: Box<dyn Pipe>,
}

fn connect(path: &str, client_id: &str) -> Result<Conn, String> {
    let mut p = open_path(path).ok_or_else(|| "nicht erreichbar".to_string())?;
    write_frame(p.as_mut(), 0, &json!({ "v": 1, "client_id": client_id })).map_err(|e| e.to_string())?;
    let (_, v) = read_frame(p.as_mut()).map_err(|e| e.to_string())?;
    if v["evt"] != "READY" {
        return Err(format!("Discord lehnt ab: {}", v["data"]["message"].as_str().unwrap_or("unbekannt")));
    }
    let u = &v["data"]["user"];
    let user = u["global_name"].as_str().filter(|s| !s.is_empty()).or(u["username"].as_str()).unwrap_or("Discord").to_string();
    Ok(Conn { path: path.to_string(), user, pipe: p })
}

fn send_activity(p: &mut dyn Pipe, activity: Value, nonce: u64) -> Result<(), String> {
    let msg = json!({
        "cmd": "SET_ACTIVITY",
        "args": { "pid": std::process::id(), "activity": activity },
        "nonce": nonce.to_string(),
    });
    write_frame(p, 1, &msg).map_err(|e| e.to_string())?;
    // read until the answer to our nonce (Discord may send other events in between)
    for _ in 0..5 {
        let (_, v) = read_frame(p).map_err(|e| e.to_string())?;
        if v["nonce"] == nonce.to_string() {
            if v["evt"] == "ERROR" {
                return Err(v["data"]["message"].as_str().unwrap_or("Fehler").to_string());
            }
            return Ok(());
        }
    }
    Ok(())
}

fn worker(rx: std::sync::mpsc::Receiver<Cmd>) {
    let mut conns: Vec<Conn> = Vec::new();
    let mut app_id = String::new();
    let mut last_scan: Option<std::time::Instant> = None;
    let mut nonce: u64 = 0;
    while let Ok(mut cmd) = rx.recv() {
        // only the newest state matters
        while let Ok(newer) = rx.try_recv() {
            cmd = newer;
        }
        let activity = match cmd {
            Cmd::Set(id, a) => {
                if id != app_id {
                    conns.clear();
                    app_id = id;
                    last_scan = None;
                }
                a
            }
            Cmd::Clear => {
                if conns.is_empty() {
                    continue;
                }
                Value::Null
            }
        };
        // look for newly started Discords now and then (not on every update)
        let mut err = String::new();
        if conns.is_empty() || last_scan.map(|t| t.elapsed().as_secs() >= 20).unwrap_or(true) {
            last_scan = Some(std::time::Instant::now());
            for path in pipe_paths() {
                if conns.iter().any(|c| c.path == path) {
                    continue;
                }
                match connect(&path, &app_id) {
                    Ok(c) => conns.push(c),
                    Err(e) => err = e,
                }
            }
        }
        let mut ok: Vec<String> = Vec::new();
        conns.retain_mut(|c| {
            nonce += 1;
            match send_activity(c.pipe.as_mut(), activity.clone(), nonce) {
                Ok(()) => {
                    ok.push(c.user.clone());
                    true
                }
                Err(e) => {
                    err = e; // Discord closed/restarted → reconnect at the next scan
                    last_scan = None;
                    false
                }
            }
        });
        if ok.is_empty() {
            set_status(if err.is_empty() || err == "nicht erreichbar" { "Discord läuft nicht (oder ist nicht erreichbar)".to_string() } else { err });
        } else {
            let who = ok.join(", ");
            set_status(if activity.is_null() { format!("verbunden mit {who} (kein Status)") } else { format!("verbunden mit {who}") });
        }
    }
}

fn sender() -> &'static Mutex<Sender<Cmd>> {
    TX.get_or_init(|| {
        let (tx, rx) = channel();
        std::thread::Builder::new()
            .name("discord-rpc".into())
            .spawn(move || worker(rx))
            .expect("discord thread");
        Mutex::new(tx)
    })
}

/// Shows (or updates) the activity. `client_id` = Application ID from the Discord Developer Portal.
#[tauri::command]
pub fn discord_set(client_id: String, activity: Value) -> Result<(), String> {
    if client_id.is_empty() || !client_id.chars().all(|c| c.is_ascii_digit()) {
        return Err("Ungültige Discord-App-ID".into());
    }
    sender().lock().map_err(|e| e.to_string())?.send(Cmd::Set(client_id, activity)).map_err(|e| e.to_string())
}

/// Removes the activity again (music stopped, feature switched off).
#[tauri::command]
pub fn discord_clear() -> Result<(), String> {
    sender().lock().map_err(|e| e.to_string())?.send(Cmd::Clear).map_err(|e| e.to_string())
}

/// Last connection state, for the settings page.
#[tauri::command]
pub fn discord_status() -> String {
    STATUS.lock().map(|s| s.clone()).unwrap_or_default()
}
