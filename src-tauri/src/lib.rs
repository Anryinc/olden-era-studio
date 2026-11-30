use serde::Serialize;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use tauri::Manager;

#[derive(Serialize)]
struct RmgFileEntry {
    name: String,
    path: String,
}

#[tauri::command]
fn steam_path() -> Option<String> {
    read_steam_path()
}

#[cfg(windows)]
fn read_steam_path() -> Option<String> {
    use winreg::enums::HKEY_CURRENT_USER;
    use winreg::RegKey;
    let hkcu = RegKey::predef(HKEY_CURRENT_USER);
    let key = hkcu.open_subkey("Software\\Valve\\Steam").ok()?;
    let value: String = key.get_value("SteamPath").ok()?;
    let trimmed = value.trim().trim_matches('"').to_string();
    if trimmed.is_empty() { None } else { Some(trimmed) }
}

#[cfg(not(windows))]
fn read_steam_path() -> Option<String> {
    None
}

#[tauri::command]
fn read_text_file(path: String) -> Result<String, String> {
    fs::read_to_string(Path::new(&path)).map_err(io_err)
}

#[tauri::command]
fn write_text_file(path: String, contents: String) -> Result<(), String> {
    ensure_parent(&path)?;
    fs::write(Path::new(&path), contents).map_err(io_err)
}

#[tauri::command]
fn write_binary_file(path: String, contents: Vec<u8>) -> Result<(), String> {
    ensure_parent(&path)?;
    fs::write(Path::new(&path), contents).map_err(io_err)
}

#[tauri::command]
fn file_exists(path: String) -> bool {
    Path::new(&path).exists()
}

#[tauri::command]
fn remove_file(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    if !target.exists() {
        return Ok(());
    }
    fs::remove_file(target).map_err(io_err)
}

/// Keep in sync with SKIP_DIR_NAMES in src/studio/libraryScan.ts.
const SKIP_DIR_NAMES: &[&str] = &[
    ".git",
    "node_modules",
    "target",
    "dist",
    "library",
    "temp",
    "logs",
    "obj",
    "bin",
    "cache",
    "gpucache",
    "code cache",
    "blob_storage",
    "crashdumps",
    "crashes",
    "__pycache__",
    "saves",
    "campaign",
];

const MAX_SCAN_DEPTH: usize = 12;
const MAX_SCAN_FILES: usize = 4000;

fn is_skipped_dir(name: &str) -> bool {
    SKIP_DIR_NAMES.iter().any(|skip| skip.eq_ignore_ascii_case(name))
}

fn walk_rmg(dir: &Path, entries: &mut Vec<RmgFileEntry>, depth: usize) -> Result<(), String> {
    if depth > MAX_SCAN_DEPTH || entries.len() >= MAX_SCAN_FILES {
        return Ok(());
    }
    let listing = match fs::read_dir(dir) {
        Ok(listing) => listing,
        Err(error) if depth == 0 => return Err(io_err(error)),
        Err(_) => return Ok(()),
    };
    for item in listing {
        let item = item.map_err(io_err)?;
        let name = item.file_name().to_string_lossy().to_string();
        if is_skipped_dir(&name) {
            continue;
        }
        let file_type = match item.file_type() {
            Ok(file_type) => file_type,
            Err(_) => continue,
        };
        if file_type.is_symlink() {
            continue;
        }
        let path = item.path();
        if file_type.is_dir() {
            walk_rmg(&path, entries, depth + 1)?;
        } else if file_type.is_file() && name.to_ascii_lowercase().ends_with(".rmg.json") {
            entries.push(RmgFileEntry {
                name,
                path: path.to_string_lossy().to_string(),
            });
        }
    }
    Ok(())
}

#[tauri::command]
fn list_rmg_json(dir: String) -> Result<Vec<RmgFileEntry>, String> {
    let path = PathBuf::from(&dir);
    if !path.is_dir() {
        return Ok(Vec::new());
    }
    let mut entries = Vec::new();
    walk_rmg(&path, &mut entries, 0)?;
    entries.sort_by(|left, right| left.path.to_lowercase().cmp(&right.path.to_lowercase()));
    Ok(entries)
}

/// Player data root. Subfolders (user vs users, my_map_templates vs downloads) are discovered by the recursive scan.
#[tauri::command]
fn user_data_dir() -> Option<String> {
    let home = std::env::var("USERPROFILE").ok()?;
    let trimmed = home.trim().trim_matches('"').to_string();
    if trimmed.is_empty() {
        return None;
    }
    let path = PathBuf::from(trimmed)
        .join("AppData")
        .join("LocalLow")
        .join("Unfrozen")
        .join("HeroesOldenEra");
    Some(path.to_string_lossy().to_string())
}

#[tauri::command]
fn app_index_dir(app: tauri::AppHandle) -> Result<String, String> {
    let dir = app.path().app_data_dir().map_err(|error| error.to_string())?;
    fs::create_dir_all(&dir).map_err(io_err)?;
    Ok(dir.to_string_lossy().to_string())
}

fn ensure_parent(path: &str) -> Result<(), String> {
    if let Some(parent) = Path::new(path).parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent).map_err(io_err)?;
        }
    }
    Ok(())
}

fn io_err(error: io::Error) -> String {
    if error.kind() == io::ErrorKind::PermissionDenied {
        format!("Access is denied (os error 5): {error}")
    } else {
        error.to_string()
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .invoke_handler(tauri::generate_handler![
            steam_path,
            read_text_file,
            write_text_file,
            write_binary_file,
            file_exists,
            remove_file,
            list_rmg_json,
            user_data_dir,
            app_index_dir
        ])
        .run(tauri::generate_context!())
        .expect("error while running Olden Era Studio");
}
