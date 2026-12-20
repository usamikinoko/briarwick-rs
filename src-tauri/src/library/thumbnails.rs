use std::fs;
use std::io::Cursor;
use std::path::PathBuf;

use image::codecs::jpeg::JpegEncoder;
use image::codecs::webp::WebPEncoder;
use image::DynamicImage;
use sha2::{Digest, Sha256};
use tauri::AppHandle;

use crate::paths::data_dir;

const MIN_WIDTH: u32 = 48;
const MAX_WIDTH: u32 = 2048;
const CACHE_VERSION: &str = "v3";
const LOW_WIDTH: u32 = 64;
const PREVIEW_WIDTH: u32 = 400;

fn clamp_width(width: u32) -> u32 {
    if width == 0 {
        return 320;
    }
    width.clamp(MIN_WIDTH, MAX_WIDTH)
}

fn cache_base(app: &AppHandle, file: &str, width: u32, stamp: i64) -> PathBuf {
    let mut hasher = Sha256::new();
    hasher.update(format!("{CACHE_VERSION}|{file}|{stamp}|{width}").as_bytes());
    let digest = hex::encode(hasher.finalize());
    data_dir(app).join("thumbnail-cache").join(digest)
}

fn existing_cache(base: &PathBuf) -> Option<PathBuf> {
    for ext in ["jpg", "webp"] {
        let candidate = base.with_extension(ext);
        if candidate.exists() {
            return Some(candidate);
        }
    }
    None
}

fn fit(image: &DynamicImage, width: u32) -> DynamicImage {
    if image.width() > width || image.height() > width {
        image.thumbnail(width, width)
    } else {
        image.clone()
    }
}

fn encode(image: &DynamicImage) -> Option<(&'static str, Vec<u8>)> {
    let mut buffer = Vec::new();
    if image.color().has_alpha() {
        let encoder = WebPEncoder::new_lossless(Cursor::new(&mut buffer));
        image.write_with_encoder(encoder).ok()?;
        Some(("webp", buffer))
    } else {
        let quality = if image.width() <= PREVIEW_WIDTH { 82 } else { 88 };
        let rgb = image.to_rgb8();
        let mut encoder = JpegEncoder::new_with_quality(&mut buffer, quality);
        encoder.encode_image(&rgb).ok()?;
        Some(("jpg", buffer))
    }
}

fn store(base: &PathBuf, ext: &str, buffer: &[u8]) -> Option<PathBuf> {
    let target = base.with_extension(ext);
    if let Some(parent) = target.parent() {
        fs::create_dir_all(parent).ok()?;
    }
    let temporary = base.with_extension(format!("{}.tmp", &uuid::Uuid::new_v4().simple().to_string()[..8]));
    fs::write(&temporary, buffer).ok()?;
    if fs::rename(&temporary, &target).is_err() {
        fs::write(&target, buffer).ok()?;
    }
    let _ = fs::remove_file(&temporary);
    Some(target)
}

fn write_variant(base: &PathBuf, image: &DynamicImage) -> Option<PathBuf> {
    if let Some(cached) = existing_cache(base) {
        return Some(cached);
    }
    let (ext, buffer) = encode(image)?;
    if buffer.is_empty() {
        return None;
    }
    store(base, ext, &buffer)
}

pub fn ensure_thumbnail(app: &AppHandle, file: &str, requested_width: u32) -> Option<PathBuf> {
    let width = clamp_width(requested_width);
    let stamp = fs::metadata(file)
        .ok()?
        .modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or(0);
    let base = cache_base(app, file, width, stamp);
    if let Some(cached) = existing_cache(&base) {
        return Some(cached);
    }

    let decoded = image::ImageReader::open(file).ok()?.with_guessed_format().ok()?.decode().ok()?;

    if width <= LOW_WIDTH && width < PREVIEW_WIDTH {
        let preview = fit(&decoded, PREVIEW_WIDTH);
        let preview_base = cache_base(app, file, PREVIEW_WIDTH, stamp);
        let _ = write_variant(&preview_base, &preview);
        let low = fit(&preview, width);
        return write_variant(&base, &low);
    }

    let resized = fit(&decoded, width);
    write_variant(&base, &resized)
}

pub fn prune_thumbnail_cache(app: &AppHandle) {
    let dir = data_dir(app).join("thumbnail-cache");
    let cutoff = std::time::SystemTime::now()
        .checked_sub(std::time::Duration::from_secs(30 * 24 * 60 * 60))
        .unwrap_or(std::time::UNIX_EPOCH);
    if let Ok(entries) = fs::read_dir(&dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            let ext = path.extension().and_then(|value| value.to_str()).unwrap_or("");
            if !matches!(ext, "webp" | "png" | "jpg") {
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
