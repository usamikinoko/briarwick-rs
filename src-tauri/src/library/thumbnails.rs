use std::fs;
use std::io::Cursor;
use std::path::PathBuf;

use image::imageops::FilterType;
use image::ImageFormat;
use sha2::{Digest, Sha256};
use tauri::AppHandle;

use crate::paths::data_dir;

const MIN_WIDTH: u32 = 48;
const MAX_WIDTH: u32 = 2048;

fn clamp_width(width: u32) -> u32 {
    if width == 0 {
        return 320;
    }
    width.clamp(MIN_WIDTH, MAX_WIDTH)
}

fn cache_file(app: &AppHandle, file: &str, width: u32, stamp: i64) -> PathBuf {
    let mut hasher = Sha256::new();
    hasher.update(format!("{file}|{stamp}|{width}").as_bytes());
    let digest = hex::encode(hasher.finalize());
    data_dir(app).join("thumbnail-cache").join(format!("{digest}.png"))
}

pub fn ensure_thumbnail(app: &AppHandle, file: &str, requested_width: u32) -> Option<PathBuf> {
    let width = clamp_width(requested_width);
    let stamp = fs::metadata(file).ok()?.modified().ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or(0);
    let target = cache_file(app, file, width, stamp);
    if target.exists() {
        return Some(target);
    }

    let decoded = image::ImageReader::open(file).ok()?.with_guessed_format().ok()?.decode().ok()?;
    let resized = if decoded.width() > width || decoded.height() > width {
        decoded.resize(width, width, FilterType::Triangle)
    } else {
        decoded
    };
    let mut buffer = Vec::new();
    resized.write_to(&mut Cursor::new(&mut buffer), ImageFormat::Png).ok()?;
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).ok()?;
    }
    let temporary = target.with_extension("tmp");
    fs::write(&temporary, &buffer).ok()?;
    if fs::rename(&temporary, &target).is_err() {
        fs::write(&target, &buffer).ok()?;
    }
    Some(target)
}

pub fn prune_thumbnail_cache(app: &AppHandle) {
    let dir = data_dir(app).join("thumbnail-cache");
    let cutoff = std::time::SystemTime::now()
        .checked_sub(std::time::Duration::from_secs(30 * 24 * 60 * 60))
        .unwrap_or(std::time::UNIX_EPOCH);
    if let Ok(entries) = fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|ext| ext.to_str()) != Some("png") {
                continue;
            }
            if let Ok(meta) = entry.metadata() {
                if let Ok(modified) = meta.modified() {
                    if modified < cutoff {
                        let _ = fs::remove_file(path);
                    }
                }
            }
        }
    }
}
