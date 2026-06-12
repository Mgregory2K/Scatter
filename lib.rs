use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct StoredArtifact {
    id: String,
    file_name: String,
    stored_path: String,
    extension: String,
    size_bytes: u64,
}

fn safe_file_name(name: &str) -> String {
    let cleaned: String = name
        .chars()
        .map(|ch| match ch {
            '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*' => '_',
            ch if ch.is_control() => '_',
            _ => ch,
        })
        .collect();
    let trimmed = cleaned.trim();
    if trimmed.is_empty() {
        "scatter-file".to_string()
    } else {
        trimmed.chars().take(180).collect()
    }
}

fn artifact_id() -> Result<String, String> {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|e| format!("System clock error: {}", e))?;
    Ok(format!("{}", now.as_nanos()))
}

fn extension_for(path: &Path) -> String {
    path.extension()
        .and_then(|v| v.to_str())
        .unwrap_or("")
        .to_lowercase()
}

fn artifact_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Could not locate app data directory: {}", e))?;
    Ok(dir.join("artifacts"))
}

/// Import a file into Scatter-owned storage.
/// File is copied to AppData/Scatter/artifacts/<nanosecond-id>/<filename>.
/// Returns metadata for the frontend to store on the card.
#[tauri::command]
fn import_artifact(
    app: tauri::AppHandle,
    file_name: String,
    bytes: Vec<u8>,
) -> Result<StoredArtifact, String> {
    if bytes.is_empty() {
        return Err("Cannot import empty file.".to_string());
    }

    let clean_name = safe_file_name(&file_name);
    let id = artifact_id()?;
    let root = artifact_root(&app)?;
    let item_dir = root.join(&id);

    fs::create_dir_all(&item_dir)
        .map_err(|e| format!("Could not create artifact directory: {}", e))?;

    let stored_path = item_dir.join(&clean_name);
    let size_bytes = bytes.len() as u64;

    fs::write(&stored_path, bytes)
        .map_err(|e| format!("Could not write artifact: {}", e))?;

    Ok(StoredArtifact {
        id,
        file_name: clean_name,
        extension: extension_for(&stored_path),
        stored_path: stored_path.to_string_lossy().to_string(),
        size_bytes,
    })
}

/// Open a stored artifact path with the OS native application.
/// Windows: explorer.exe
/// macOS: open
/// Linux: xdg-open
#[tauri::command]
fn open_artifact_path(path: String) -> Result<(), String> {
    if !Path::new(&path).exists() {
        return Err(format!("Path does not exist: {}", path));
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer.exe")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Failed to open: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Failed to open: {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Failed to open: {}", e))?;
    }

    Ok(())
}

/// Validate that a stored artifact path still exists on disk.
/// Called before opening so the frontend can show a clear message if the file was deleted.
#[tauri::command]
fn validate_artifact_exists(path: String) -> bool {
    Path::new(&path).exists()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            import_artifact,
            open_artifact_path,
            validate_artifact_exists,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
