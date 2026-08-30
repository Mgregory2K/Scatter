use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::process::Command;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::menu::{MenuBuilder, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{Emitter, Manager};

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
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .to_lowercase()
}

fn artifact_root(app: &tauri::AppHandle) -> Result<PathBuf, String> {
    let app_data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Could not locate app data directory: {}", e))?;

    Ok(app_data_dir.join("artifacts"))
}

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
        .map_err(|e| format!("Could not write artifact into Scatter storage: {}", e))?;

    Ok(StoredArtifact {
        id,
        file_name: clean_name,
        extension: extension_for(&stored_path),
        stored_path: stored_path.to_string_lossy().to_string(),
        size_bytes,
    })
}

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
            .map_err(|e| format!("Failed to open path: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Failed to open path: {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("Failed to open path: {}", e))?;
    }

    Ok(())
}

/// Reveal a file in its containing folder (Explorer / Finder / file manager),
/// with the file selected where the platform supports it.
#[tauri::command]
fn reveal_artifact_path(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    if !p.exists() {
        return Err(format!("Path does not exist: {}", path));
    }

    #[cfg(target_os = "windows")]
    {
        Command::new("explorer.exe")
            .arg(format!("/select,{}", path))
            .spawn()
            .map_err(|e| format!("Failed to reveal path: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        Command::new("open")
            .args(["-R", &path])
            .spawn()
            .map_err(|e| format!("Failed to reveal path: {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        let parent = p.parent().unwrap_or(p).to_string_lossy().to_string();
        Command::new("xdg-open")
            .arg(parent)
            .spawn()
            .map_err(|e| format!("Failed to reveal path: {}", e))?;
    }

    Ok(())
}

/// Ensures a small PNG exists on disk and returns its absolute path.
/// Used as the drag preview image for `tauri-plugin-drag`, which requires a
/// real file path for the cursor icon during a native drag-out.
#[tauri::command]
fn drag_preview_icon(app: tauri::AppHandle) -> Result<String, String> {
    let dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("Could not locate app data directory: {}", e))?;
    fs::create_dir_all(&dir).map_err(|e| format!("Could not create app data dir: {}", e))?;

    let icon_path = dir.join("drag-preview.png");
    if !icon_path.exists() {
        let bytes = include_bytes!("../icons/32x32.png");
        fs::write(&icon_path, bytes)
            .map_err(|e| format!("Could not write drag preview icon: {}", e))?;
    }

    Ok(icon_path.to_string_lossy().to_string())
}

#[derive(Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct TrayItem {
    id: String,
    title: String,
}

fn tray_menu(
    app: &tauri::AppHandle,
    items: &[TrayItem],
) -> Result<tauri::menu::Menu<tauri::Wry>, tauri::Error> {
    let mut builder = MenuBuilder::new(app).item(&MenuItem::with_id(
        app,
        "show",
        "Show Scatter",
        true,
        None::<&str>,
    )?);

    builder = builder.separator();

    if items.is_empty() {
        builder = builder.item(&MenuItem::with_id(
            app,
            "empty",
            "Board is empty",
            false,
            None::<&str>,
        )?);
    } else {
        builder = builder.item(&MenuItem::with_id(
            app,
            "hdr",
            "On the Board",
            false,
            None::<&str>,
        )?);
        for it in items.iter().take(10) {
            let mut label: String = it.title.chars().take(48).collect();
            if it.title.chars().count() > 48 {
                label.push('…');
            }
            builder = builder.item(&MenuItem::with_id(
                app,
                format!("board::{}", it.id),
                label,
                true,
                None::<&str>,
            )?);
        }
    }

    builder = builder
        .separator()
        .item(&MenuItem::with_id(
            app,
            "quit",
            "Quit Scatter",
            true,
            None::<&str>,
        )?);

    builder.build()
}

fn surface_window(app: &tauri::AppHandle) {
    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }
}

/// Rebuilds the tray menu so it reflects the current board contents.
#[tauri::command]
fn update_tray(app: tauri::AppHandle, items: Vec<TrayItem>) -> Result<(), String> {
    if let Some(tray) = app.tray_by_id("scatter-main") {
        let menu = tray_menu(&app, &items).map_err(|e| e.to_string())?;
        tray.set_menu(Some(menu)).map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn handle_menu_event(app: &tauri::AppHandle, id: &str) {
    match id {
        "show" => surface_window(app),
        "quit" => app.exit(0),
        "hdr" | "empty" => {}
        other => {
            if let Some(item_id) = other.strip_prefix("board::") {
                surface_window(app);
                let _ = app.emit("tray-open-item", item_id.to_string());
            }
        }
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_drag::init())
        .invoke_handler(tauri::generate_handler![
            import_artifact,
            open_artifact_path,
            reveal_artifact_path,
            drag_preview_icon,
            update_tray
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            let menu = tray_menu(&handle, &[])?;
            let mut builder = TrayIconBuilder::with_id("scatter-main")
                .tooltip("Scatter")
                .menu(&menu)
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| {
                    handle_menu_event(app, event.id().as_ref());
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        surface_window(tray.app_handle());
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                builder = builder.icon(icon.clone());
            }

            builder.build(app)?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
