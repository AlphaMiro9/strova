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

#[cfg(windows)]
fn open_pipe() -> Option<Box<dyn Pipe>> {
    for i in 0..10 {
        let path = format!(r"\\?\pipe\discord-ipc-{i}");
        if let Ok(f) = std::fs::OpenOptions::new().read(true).write(true).open(&path) {
            return Some(Box::new(f));
        }
    }
    None
}

#[cfg(unix)]
fn open_pipe() -> Option<Box<dyn Pipe>> {
    let mut dirs: Vec<String> = ["XDG_RUNTIME_DIR", "TMPDIR", "TMP", "TEMP"]
        .iter()
        .filter_map(|k| std::env::var(k).ok())
        .collect();
    dirs.push("/tmp".into());
    for d in dirs {
        let d = d.trim_end_matches('/').to_string();
        // normal install, Flatpak, Snap
        for sub in ["", "/app/com.discordapp.Discord", "/snap.discord"] {
            for i in 0..10 {
                let p = format!("{d}{sub}/discord-ipc-{i}");
                if let Ok(s) = std::os::unix::net::UnixStream::connect(&p) {
                    return Some(Box::new(s));
                }
            }
        }
    }
    None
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

fn connect(client_id: &str) -> Result<Box<dyn Pipe>, String> {
    let mut p = open_pipe().ok_or_else(|| "Discord läuft nicht (oder ist nicht erreichbar)".to_string())?;
    write_frame(p.as_mut(), 0, &json!({ "v": 1, "client_id": client_id })).map_err(|e| e.to_string())?;
    let (_, v) = read_frame(p.as_mut()).map_err(|e| e.to_string())?;
    if v["evt"] != "READY" {
        return Err(format!("Discord lehnt ab: {}", v["data"]["message"].as_str().unwrap_or("unbekannt")));
    }
    Ok(p)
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
    let mut conn: Option<(String, Box<dyn Pipe>)> = None;
    let mut nonce: u64 = 0;
    while let Ok(mut cmd) = rx.recv() {
        // only the newest state matters
        while let Ok(newer) = rx.try_recv() {
            cmd = newer;
        }
        let (id, activity) = match cmd {
            Cmd::Set(id, a) => (id, a),
            Cmd::Clear => match &conn {
                Some((id, _)) => (id.clone(), Value::Null),
                None => continue,
            },
        };
        for attempt in 0..2 {
            if conn.as_ref().map(|(c, _)| c != &id).unwrap_or(true) {
                conn = None;
                match connect(&id) {
                    Ok(p) => conn = Some((id.clone(), p)),
                    Err(e) => {
                        set_status(e);
                        break;
                    }
                }
            }
            nonce += 1;
            let (_, p) = conn.as_mut().unwrap();
            match send_activity(p.as_mut(), activity.clone(), nonce) {
                Ok(()) => {
                    set_status(if activity.is_null() { "verbunden (kein Status)" } else { "verbunden" });
                    break;
                }
                Err(e) => {
                    conn = None; // Discord restarted? → reconnect once
                    if attempt == 1 {
                        set_status(e);
                    }
                }
            }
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
