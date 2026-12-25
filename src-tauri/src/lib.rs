use serde::Serialize;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Manager, PhysicalPosition, PhysicalSize, WindowEvent};

static FITTING_WINDOW: AtomicBool = AtomicBool::new(false);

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

/// Keep in sync with OFFICIAL_TEMPLATE_NAMES in src/studio/officialTemplateNames.ts.
const OFFICIAL_TEMPLATE_STEMS: &[&str] = &[
    "All Around",
    "Anarchy",
    "Arcade",
    "Blitz",
    "Chosen One",
    "Christmas Tree",
    "Crossroads",
    "Diamond",
    "Exodus",
    "Exodus Classic",
    "Expanse",
    "Eye of the Storm",
    "Fair'n Square",
    "Flashback",
    "Full Hire",
    "Hallway",
    "Hard Place",
    "Harmony",
    "Helltide",
    "Highway",
    "Ikarus",
    "Infinity",
    "Jebus Cross",
    "Jebus Cross Classic",
    "Jebus Outcast",
    "Junction",
    "Kerberos",
    "King of the Hill",
    "Last Fortress",
    "Last Stand",
    "Madness",
    "Maneuvers",
    "Massacre",
    "Maze",
    "Mini-Nostalgia",
    "Miracle",
    "Nuclear",
    "OctoJebus",
    "One for All",
    "Overthrow",
    "Pyramid",
    "Sand Clover",
    "Shamrock",
    "Showdown",
    "Spider",
    "Sprint",
    "Staircase",
    "Sworn",
    "Symmetry",
    "Symphony",
    "Trinity",
    "Universe",
    "Vendetta",
    "Wastelands",
    "Yin Yang",
    "Zookeeper",
];

fn is_official_template_path(path: &Path) -> bool {
    let Some(name) = path.file_name().and_then(|value| value.to_str()) else {
        return false;
    };
    let lower = name.to_ascii_lowercase();
    let Some(stem) = lower.strip_suffix(".rmg.json") else {
        return false;
    };
    OFFICIAL_TEMPLATE_STEMS
        .iter()
        .any(|official| official.eq_ignore_ascii_case(stem))
}

#[tauri::command]
fn remove_file(path: String) -> Result<(), String> {
    let target = Path::new(&path);
    if is_official_template_path(target) {
        return Err("Официальные шаблоны игры нельзя удалить.".into());
    }
    if !target.exists() {
        return Ok(());
    }
    fs::remove_file(target).map_err(io_err)
}

fn constrain_window_to_work_area(window: &tauri::WebviewWindow) {
    if FITTING_WINDOW.swap(true, Ordering::SeqCst) {
        return;
    }
    let fitted = (|| {
        let monitor = window.current_monitor().ok().flatten()?;
        let work = monitor.work_area();
        let size = window.outer_size().ok()?;
        let position = window.outer_position().ok()?;
        let work_right = work.position.x.saturating_add(work.size.width as i32);
        let work_bottom = work.position.y.saturating_add(work.size.height as i32);
        let window_right = position.x.saturating_add(size.width as i32);
        let window_bottom = position.y.saturating_add(size.height as i32);
        // Windows maximized frames can sit a few pixels outside the work area
        // because of invisible resize borders. A covered taskbar is a much larger miss.
        const BORDER_SLACK: i32 = 16;
        let overflows = size.width > work.size.width.saturating_add(BORDER_SLACK as u32)
            || size.height > work.size.height.saturating_add(BORDER_SLACK as u32)
            || position.x < work.position.x.saturating_sub(BORDER_SLACK)
            || position.y < work.position.y.saturating_sub(BORDER_SLACK)
            || window_right > work_right.saturating_add(BORDER_SLACK)
            || window_bottom > work_bottom.saturating_add(BORDER_SLACK);
        if !overflows {
            return Some(());
        }
        let maximized = window.is_maximized().unwrap_or(false);
        if maximized {
            let _ = window.unmaximize();
        }
        let next_width = if maximized { work.size.width } else { size.width.min(work.size.width) };
        let next_height = if maximized { work.size.height } else { size.height.min(work.size.height) };
        let max_x = work_right.saturating_sub(next_width as i32);
        let max_y = work_bottom.saturating_sub(next_height as i32);
        let next_x = if maximized { work.position.x } else { position.x.clamp(work.position.x, max_x.max(work.position.x)) };
        let next_y = if maximized { work.position.y } else { position.y.clamp(work.position.y, max_y.max(work.position.y)) };
        let _ = window.set_position(PhysicalPosition::new(next_x, next_y));
        let _ = window.set_size(PhysicalSize::new(next_width, next_height));
        Some(())
    })();
    let _ = fitted;
    FITTING_WINDOW.store(false, Ordering::SeqCst);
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
        .setup(|app| {
            if let Some(window) = app.get_webview_window("main") {
                constrain_window_to_work_area(&window);
                let handle = window.clone();
                window.on_window_event(move |event| {
                    if matches!(
                        event,
                        WindowEvent::Resized(_)
                            | WindowEvent::Moved(_)
                            | WindowEvent::ScaleFactorChanged { .. }
                            | WindowEvent::Focused(true)
                    ) {
                        constrain_window_to_work_area(&handle);
                    }
                });
            }
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Olden Era Studio");
}
