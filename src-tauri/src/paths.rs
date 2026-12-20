use std::path::{Path, PathBuf};
use std::process::Command;

use tauri::{AppHandle, Manager};

pub fn app_root_dir() -> PathBuf {
    if cfg!(debug_assertions) {
        PathBuf::from(env!("CARGO_MANIFEST_DIR"))
            .parent()
            .map(Path::to_path_buf)
            .unwrap_or_else(|| PathBuf::from(env!("CARGO_MANIFEST_DIR")))
    } else {
        std::env::current_exe()
            .ok()
            .and_then(|path| path.parent().map(Path::to_path_buf))
            .unwrap_or_else(|| PathBuf::from("."))
    }
}

pub fn data_dir(app: &AppHandle) -> PathBuf {
    let dir = app
        .path()
        .app_data_dir()
        .unwrap_or_else(|_| app_root_dir().join("data"));
    let _ = std::fs::create_dir_all(&dir);
    dir
}

pub fn open_external(url: &str) -> Result<(), String> {
    if !(url.starts_with("http://") || url.starts_with("https://")) {
        return Ok(());
    }
    open_target(url)
}

pub fn open_path(path: &Path) -> Result<(), String> {
    open_target(&path.to_string_lossy())
}

pub fn reveal_in_folder(path: &Path) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        let mut command = Command::new("explorer");
        if path.is_dir() {
            command.arg(path);
        } else {
            command.arg(format!("/select,{}", path.display()));
        }
        command.spawn().map(|_| ()).map_err(|e| e.to_string())
    }
    #[cfg(not(target_os = "windows"))]
    {
        let target = if path.is_dir() { path } else { path.parent().unwrap_or(path) };
        open_target(&target.to_string_lossy())
    }
}

fn open_target(target: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        Command::new("cmd")
            .args(["/C", "start", "", target])
            .spawn()
            .map(|_| ())
            .map_err(|e| e.to_string())
    }
    #[cfg(target_os = "macos")]
    {
        Command::new("open").arg(target).spawn().map(|_| ()).map_err(|e| e.to_string())
    }
    #[cfg(all(unix, not(target_os = "macos")))]
    {
        Command::new("xdg-open").arg(target).spawn().map(|_| ()).map_err(|e| e.to_string())
    }
}

pub fn lower_path(path: &str) -> String {
    path.trim_end_matches(['\\', '/']).to_lowercase()
}

pub fn path_is_inside(parent: &str, child: &str) -> bool {
    let parent = lower_path(parent);
    let child = lower_path(child);
    if parent.is_empty() || child.is_empty() {
        return false;
    }
    if child == parent {
        return true;
    }
    let sep = if parent.contains('\\') { '\\' } else { '/' };
    let alt = if sep == '\\' { '/' } else { '\\' };
    child.starts_with(&format!("{parent}{sep}")) || child.starts_with(&format!("{parent}{alt}"))
}
