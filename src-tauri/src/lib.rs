#[cfg(desktop)]
mod discord;

use std::path::PathBuf;
use tauri::Manager;

/// Backup file: Documents\Strova\Strova-Sicherung.json (survives reinstalling the app).
fn backup_file(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let docs = app
        .path()
        .document_dir()
        .or_else(|_| app.path().home_dir())
        .map_err(|e| e.to_string())?;
    Ok(docs.join("Strova").join("Strova-Sicherung.json"))
}

/// Writes the backup (atomically: temp file, then rename) and returns its path.
#[tauri::command]
fn backup_write(app: tauri::AppHandle, data: String) -> Result<String, String> {
    serde_json::from_str::<serde_json::Value>(&data).map_err(|_| "Ungültige Daten".to_string())?;
    let file = backup_file(&app)?;
    if let Some(dir) = file.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    let tmp = file.with_extension("json.tmp");
    std::fs::write(&tmp, data.as_bytes()).map_err(|e| e.to_string())?;
    std::fs::rename(&tmp, &file).map_err(|e| e.to_string())?;
    Ok(file.to_string_lossy().into_owned())
}

/// Reads the backup, if there is one.
#[tauri::command]
fn backup_read(app: tauri::AppHandle) -> Result<Option<String>, String> {
    let file = backup_file(&app)?;
    match std::fs::read_to_string(&file) {
        Ok(s) => Ok(Some(s)),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Result of the playback test page (#/diag) → Documents\Strova\Wiedergabe-Test.txt
#[tauri::command]
fn diag_write(app: tauri::AppHandle, text: String) -> Result<String, String> {
    let file = backup_file(&app)?.with_file_name("Wiedergabe-Test.txt");
    if let Some(dir) = file.parent() {
        std::fs::create_dir_all(dir).map_err(|e| e.to_string())?;
    }
    std::fs::write(&file, text.as_bytes()).map_err(|e| e.to_string())?;
    Ok(file.to_string_lossy().into_owned())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        // Native HTTP for the Piped/Invidious APIs (no browser CORS limits)
        .plugin(tauri_plugin_http::init())
        // Opens external links in the system browser
        .plugin(tauri_plugin_opener::init())
        // Restart after an update
        .plugin(tauri_plugin_process::init());

    // Signed in-app updates from GitHub Releases
    #[cfg(desktop)]
    let builder = builder.plugin(tauri_plugin_updater::Builder::new().build());

    // Discord status ("Hört Strova") only exists on desktop
    #[cfg(desktop)]
    let builder = builder.invoke_handler(tauri::generate_handler![
        backup_write,
        backup_read,
        diag_write,
        discord::discord_set,
        discord::discord_clear,
        discord::discord_status
    ]);
    #[cfg(not(desktop))]
    let builder = builder.invoke_handler(tauri::generate_handler![backup_write, backup_read, diag_write]);

    builder
        .run(tauri::generate_context!())
        .expect("Strova konnte nicht gestartet werden");
}
