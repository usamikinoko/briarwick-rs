use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::AppHandle;

use super::listing::{is_image_name, is_skipped_directory, FolderPreviewImage};
use crate::paths::{data_dir, lower_path};
use crate::util::natural_cmp;

const COVERS_FILE: &str = "folder-covers.json";
const MAX_COVERS: usize = 3;
const MAX_DEPTH: usize = 64;

static CACHE: Mutex<Option<HashMap<String, Vec<String>>>> = Mutex::new(None);
static IO_LOCK: Mutex<()> = Mutex::new(());

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
struct CoversFile {
    #[serde(default)]
    version: u32,
    #[serde(default)]
    covers: HashMap<String, Vec<String>>,
}

fn store_path(app: &AppHandle) -> PathBuf {
    data_dir(app).join(COVERS_FILE)
}

fn read_disk(app: &AppHandle) -> HashMap<String, Vec<String>> {
    fs::read_to_string(store_path(app))
        .ok()
        .and_then(|text| serde_json::from_str::<CoversFile>(&text).ok())
        .map(|file| file.covers)
        .unwrap_or_default()
}

pub fn cover_map(app: &AppHandle) -> HashMap<String, Vec<String>> {
    if let Ok(guard) = CACHE.lock() {
        if let Some(map) = guard.as_ref() {
            return map.clone();
        }
    }
    let map = read_disk(app);
    if let Ok(mut guard) = CACHE.lock() {
        *guard = Some(map.clone());
    }
    map
}

fn save_map(app: &AppHandle, map: &HashMap<String, Vec<String>>) -> Result<(), String> {
    let path = store_path(app);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let file = CoversFile { version: 1, covers: map.clone() };
    let text = serde_json::to_string_pretty(&file).map_err(|error| error.to_string())?;
    let temporary = path.with_extension("json.tmp");
    fs::write(&temporary, format!("{text}\n")).map_err(|error| error.to_string())?;
    if fs::rename(&temporary, &path).is_err() {
        fs::write(&path, format!("{text}\n")).map_err(|error| error.to_string())?;
        let _ = fs::remove_file(&temporary);
    }
    Ok(())
}

pub fn folder_covers(app: &AppHandle, folder: &str) -> Vec<String> {
    cover_map(app)
        .get(&lower_path(folder))
        .map(|list| list.iter().filter(|path| Path::new(path).is_file()).cloned().collect())
        .unwrap_or_default()
}

pub fn toggle_cover(app: &AppHandle, folder: &str, image: &str) -> Result<Vec<String>, String> {
    let _guard = IO_LOCK.lock().unwrap_or_else(|error| error.into_inner());
    let folder_path = Path::new(folder);
    if !folder_path.is_dir() {
        return Err("folder-missing".into());
    }
    let image_path = Path::new(image);
    if !image_path.is_file() {
        return Err("image-missing".into());
    }
    let parent_ok = image_path
        .parent()
        .map(|parent| lower_path(&parent.to_string_lossy()) == lower_path(folder))
        .unwrap_or(false);
    let name = image_path.file_name().map(|name| name.to_string_lossy().to_string()).unwrap_or_default();
    if !parent_ok || !is_image_name(&name) {
        return Err("outside-folder".into());
    }

    let mut map = cover_map(app);
    let key = lower_path(folder);
    let image_text = image_path.to_string_lossy().to_string();
    let entry = map.entry(key.clone()).or_default();
    if let Some(index) = entry.iter().position(|path| lower_path(path) == lower_path(&image_text)) {
        entry.remove(index);
    } else {
        entry.insert(0, image_text);
        entry.truncate(MAX_COVERS);
    }
    let result = entry.clone();
    if result.is_empty() {
        map.remove(&key);
    }
    save_map(app, &map)?;
    if let Ok(mut guard) = CACHE.lock() {
        *guard = Some(map);
    }
    Ok(result)
}

fn modified_millis(meta: &fs::Metadata) -> i64 {
    meta.modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or(0)
}

fn direct_previews(folder: &str) -> Vec<FolderPreviewImage> {
    let mut list: Vec<FolderPreviewImage> = Vec::with_capacity(MAX_COVERS + 1);
    let Ok(entries) = fs::read_dir(folder) else { return list };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if !is_image_name(&name) {
            continue;
        }
        let Ok(kind) = entry.file_type() else { continue };
        if !kind.is_file() {
            continue;
        }
        let Ok(meta) = entry.metadata() else { continue };
        list.push(FolderPreviewImage {
            path: entry.path().to_string_lossy().to_string(),
            modified_at: modified_millis(&meta),
        });
        list.sort_by(|left, right| {
            right
                .modified_at
                .cmp(&left.modified_at)
                .then_with(|| natural_cmp(&left.path, &right.path))
        });
        if list.len() > MAX_COVERS {
            list.truncate(MAX_COVERS);
        }
    }
    list
}

fn resolve_inner(
    folder: &str,
    covers: &HashMap<String, Vec<String>>,
    depth: usize,
) -> Vec<FolderPreviewImage> {
    if depth > MAX_DEPTH {
        return Vec::new();
    }
    let key = lower_path(folder);
    if let Some(selected) = covers.get(&key) {
        let mut picked: Vec<FolderPreviewImage> = Vec::new();
        for path in selected {
            if picked.len() >= MAX_COVERS {
                break;
            }
            let candidate = Path::new(path);
            if !candidate.is_file() {
                continue;
            }
            let parent_ok = candidate
                .parent()
                .map(|parent| lower_path(&parent.to_string_lossy()) == key)
                .unwrap_or(false);
            if !parent_ok {
                continue;
            }
            if picked.iter().any(|item| lower_path(&item.path) == lower_path(path)) {
                continue;
            }
            let Ok(meta) = fs::metadata(candidate) else { continue };
            picked.push(FolderPreviewImage {
                path: candidate.to_string_lossy().to_string(),
                modified_at: modified_millis(&meta),
            });
        }
        if !picked.is_empty() {
            return picked;
        }
    }

    let direct = direct_previews(folder);
    if !direct.is_empty() {
        return direct;
    }

    let mut children: Vec<(String, String)> = Vec::new();
    if let Ok(entries) = fs::read_dir(folder) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            if is_skipped_directory(&name) {
                continue;
            }
            let Ok(kind) = entry.file_type() else { continue };
            if kind.is_dir() {
                children.push((name, entry.path().to_string_lossy().to_string()));
            }
        }
    }
    children.sort_by(|left, right| natural_cmp(&left.0, &right.0));
    for (_, child) in children {
        let previews = resolve_inner(&child, covers, depth + 1);
        if !previews.is_empty() {
            return previews;
        }
    }
    Vec::new()
}

pub fn resolve_previews(
    folder: &str,
    covers: &HashMap<String, Vec<String>>,
) -> Vec<FolderPreviewImage> {
    resolve_inner(folder, covers, 0)
}
