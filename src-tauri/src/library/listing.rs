use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::AppHandle;

use super::covers::{cover_map, folder_covers, resolve_previews};
use crate::util::natural_cmp;

pub const IMAGE_EXTENSIONS: [&str; 7] = ["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif"];
const SKIP_DIRECTORIES: [&str; 3] = ["$recycle.bin", "system volume information", "node_modules"];
const COUNT_TTL: Duration = Duration::from_secs(30);
const COUNT_CACHE_LIMIT: usize = 2000;
const SIZE_CACHE_LIMIT: usize = 4000;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct FolderPreviewImage {
    pub path: String,
    pub modified_at: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryFolder {
    pub name: String,
    pub path: String,
    pub image_count: i64,
    pub folder_count: i64,
    pub preview_images: Vec<FolderPreviewImage>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryImage {
    pub name: String,
    pub path: String,
    pub size: u64,
    pub modified_at: i64,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryListing {
    pub root_dir: String,
    pub path: String,
    pub folders: Vec<LibraryFolder>,
    pub images: Vec<LibraryImage>,
    pub covers: Vec<String>,
}

#[derive(Clone, Copy)]
struct DirectoryStats {
    images: i64,
    folders: i64,
}

static COUNT_CACHE: Mutex<Option<HashMap<String, (DirectoryStats, Instant)>>> = Mutex::new(None);
static SIZE_CACHE: Mutex<Option<HashMap<String, (String, u32, u32)>>> = Mutex::new(None);

pub fn invalidate_count_cache() {
    if let Ok(mut guard) = COUNT_CACHE.lock() {
        *guard = Some(HashMap::new());
    }
}

pub fn is_image_name(name: &str) -> bool {
    let dot = match name.rfind('.') {
        Some(index) if index > 0 => index,
        _ => return false,
    };
    let ext = name[dot + 1..].to_lowercase();
    IMAGE_EXTENSIONS.contains(&ext.as_str())
}

pub fn is_skipped_directory(name: &str) -> bool {
    name.starts_with('.') || SKIP_DIRECTORIES.contains(&name.to_lowercase().as_str())
}

fn modified_millis(meta: &fs::Metadata) -> i64 {
    meta.modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or(0)
}

fn directory_stats(path: &str) -> DirectoryStats {
    let now = Instant::now();
    if let Ok(guard) = COUNT_CACHE.lock() {
        if let Some(cache) = guard.as_ref() {
            if let Some((stats, at)) = cache.get(path) {
                if now.duration_since(*at) < COUNT_TTL {
                    return *stats;
                }
            }
        }
    }

    let mut images = 0i64;
    let mut subdirectories: Vec<String> = Vec::new();
    if let Ok(entries) = fs::read_dir(path) {
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            let is_dir = entry.file_type().map(|kind| kind.is_dir()).unwrap_or(false);
            if is_dir {
                if !is_skipped_directory(&name) {
                    subdirectories.push(Path::new(path).join(&name).to_string_lossy().to_string());
                }
            } else if is_image_name(&name) {
                images += 1;
            }
        }
    }
    let folders = subdirectories.len() as i64;
    for sub in &subdirectories {
        images += directory_stats(sub).images;
    }

    let stats = DirectoryStats { images, folders };
    if let Ok(mut guard) = COUNT_CACHE.lock() {
        let cache = guard.get_or_insert_with(HashMap::new);
        if cache.len() >= COUNT_CACHE_LIMIT {
            cache.clear();
        }
        cache.insert(path.to_string(), (stats, now));
    }
    stats
}

fn cached_size(path: &str, bytes: u64, modified_at: i64) -> Option<(u32, u32)> {
    let stamp = format!("{bytes}:{modified_at}");
    if let Ok(guard) = SIZE_CACHE.lock() {
        if let Some(cache) = guard.as_ref() {
            if let Some((cached_stamp, width, height)) = cache.get(path) {
                if *cached_stamp == stamp {
                    return Some((*width, *height));
                }
            }
        }
    }
    let (width, height) = image::image_dimensions(path).ok()?;
    if let Ok(mut guard) = SIZE_CACHE.lock() {
        let cache = guard.get_or_insert_with(HashMap::new);
        if cache.len() >= SIZE_CACHE_LIMIT {
            cache.clear();
        }
        cache.insert(path.to_string(), (stamp, width, height));
    }
    Some((width, height))
}

fn read_image(path: &Path, name: &str, with_size: bool) -> Option<LibraryImage> {
    let meta = fs::metadata(path).ok()?;
    let path_text = path.to_string_lossy().to_string();
    let mut image = LibraryImage {
        name: name.to_string(),
        path: path_text.clone(),
        size: meta.len(),
        modified_at: modified_millis(&meta),
        width: None,
        height: None,
    };
    if with_size {
        if let Some((width, height)) = cached_size(&path_text, image.size, image.modified_at) {
            image.width = Some(width);
            image.height = Some(height);
        }
    }
    Some(image)
}

pub fn read_listing(app: &AppHandle, root: &str, dir: &str) -> Result<LibraryListing, String> {
    let covers = cover_map(app);
    let entries = fs::read_dir(dir).map_err(|e| e.to_string())?;
    let mut directory_names = Vec::new();
    let mut image_names = Vec::new();

    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let Ok(kind) = entry.file_type() else { continue };
        if kind.is_dir() {
            if !is_skipped_directory(&name) {
                directory_names.push(name);
            }
        } else if kind.is_file() && is_image_name(&name) {
            image_names.push(name);
        }
    }
    directory_names.sort_by(|a, b| natural_cmp(a, b));
    image_names.sort_by(|a, b| natural_cmp(a, b));

    let with_size = directory_names.is_empty();
    let folders = directory_names
        .iter()
        .map(|name| {
            let path = Path::new(dir).join(name);
            let stats = directory_stats(&path.to_string_lossy());
            let path_text = path.to_string_lossy().to_string();
            LibraryFolder {
                name: name.clone(),
                path: path_text.clone(),
                image_count: stats.images,
                folder_count: stats.folders,
                preview_images: resolve_previews(&path_text, &covers),
            }
        })
        .collect::<Vec<_>>();

    let images = image_names
        .iter()
        .filter_map(|name| read_image(&Path::new(dir).join(name), name, with_size))
        .collect::<Vec<_>>();

    Ok(LibraryListing {
        root_dir: root.to_string(),
        path: dir.to_string(),
        folders,
        images,
        covers: folder_covers(app, dir),
    })
}


