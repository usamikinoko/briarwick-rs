use std::borrow::Cow;
use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use image::codecs::png::{CompressionType, FilterType as PngFilterType, PngEncoder};
use image::{DynamicImage, ImageEncoder};
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

use super::listing::{invalidate_count_cache, is_image_name, read_listing, LibraryListing};
use crate::config::load_app_config;
use crate::util::{file_extension_lower, short_stamp};

const ILLEGAL_NAME: [char; 9] = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
const NAME_LIMIT: usize = 64;
const IMAGE_MIMES: [&str; 7] = [".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".avif"];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryOutcome {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub listing: Option<LibraryListing>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub added: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

impl LibraryOutcome {
    pub fn fail(code: &str, detail: Option<String>) -> Self {
        Self { ok: false, listing: None, added: None, code: Some(code.into()), detail }
    }
    pub fn success(listing: LibraryListing, added: Option<u32>) -> Self {
        Self { ok: true, listing: Some(listing), added, code: None, detail: None }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryActionResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

impl LibraryActionResult {
    pub fn ok() -> Self {
        Self { ok: true, code: None, detail: None }
    }
    pub fn fail(code: &str, detail: Option<String>) -> Self {
        Self { ok: false, code: Some(code.into()), detail }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UploadCandidate {
    pub path: String,
    pub name: String,
    pub size: u64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UploadPreview {
    pub canceled: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub dir: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub files: Option<Vec<UploadCandidate>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PastePreview {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub size: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub width: Option<u32>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub height: Option<u32>,
}

#[derive(Debug, Clone, Serialize)]
pub struct ImportProgress {
    pub done: usize,
    pub total: usize,
    pub current: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub percent: Option<u8>,
}

#[derive(Debug, Clone, Deserialize, Default)]
pub struct ImportOptions {
    pub compress: Option<bool>,
}

static APPROVED_UPLOADS: Mutex<Option<HashSet<String>>> = Mutex::new(None);

fn approved_store() -> std::sync::MutexGuard<'static, Option<HashSet<String>>> {
    APPROVED_UPLOADS.lock().unwrap_or_else(|e| e.into_inner())
}

pub fn max_upload_bytes() -> i64 {
    let value = load_app_config().image.max_upload_bytes;
    if value > 0 { value } else { 2 * 1024 * 1024 }
}

fn name_problem(name: &str) -> bool {
    name.is_empty()
        || name == "."
        || name == ".."
        || name.chars().count() > NAME_LIMIT
        || name.chars().any(|ch| ILLEGAL_NAME.contains(&ch))
}

fn clean_name(raw: &str) -> String {
    raw.trim().to_string()
}

fn unique_name(dir: &Path, name: &str) -> String {
    if !dir.join(name).exists() {
        return name.to_string();
    }
    let path = Path::new(name);
    let ext = path.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    let base = name.strip_suffix(&ext).unwrap_or(name);
    for index in 1..1000 {
        let candidate = format!("{base} ({index}){ext}");
        if !dir.join(&candidate).exists() {
            return candidate;
        }
    }
    format!("{base}-{}{ext}", chrono::Local::now().timestamp_millis())
}

fn auto_path(dir: &Path, extension: &str) -> PathBuf {
    let base = dir.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| "image".into());
    let name = unique_name(dir, &format!("{base}-{}.{}", short_stamp(), extension.trim_start_matches('.')));
    dir.join(name)
}

fn listing_of(app: &AppHandle, root: &str, dir: &str) -> LibraryOutcome {
    invalidate_count_cache();
    match read_listing(app, root, dir) {
        Ok(listing) => LibraryOutcome::success(listing, None),
        Err(error) => LibraryOutcome::fail("failed", Some(error)),
    }
}

pub fn create_folder(app: &AppHandle, root: &str, dir: &str, raw_name: &str) -> LibraryOutcome {
    let name = clean_name(raw_name);
    if name_problem(&name) {
        return LibraryOutcome::fail("invalid-name", None);
    }
    let target = Path::new(dir).join(&name);
    if target.exists() {
        return LibraryOutcome::fail("exists", None);
    }
    match fs::create_dir(&target) {
        Ok(()) => {
            crate::logging::log_info("library", &format!("新建目录 {}", target.display()));
            listing_of(app, root, dir)
        }
        Err(error) => LibraryOutcome::fail("failed", Some(error.to_string())),
    }
}

fn encode_png(image: &DynamicImage) -> Result<Vec<u8>, String> {
    let mut buffer = Vec::with_capacity(128 * 1024);
    let encoder =
        PngEncoder::new_with_quality(&mut buffer, CompressionType::Fast, PngFilterType::Sub);
    encoder
        .write_image(
            image.as_bytes(),
            image.width(),
            image.height(),
            image.color().into(),
        )
        .map_err(|e| e.to_string())?;
    Ok(buffer)
}

fn encode_png_rgba(bytes: &[u8], width: u32, height: u32) -> Result<Vec<u8>, String> {
    let mut buffer = Vec::with_capacity(128 * 1024);
    let encoder =
        PngEncoder::new_with_quality(&mut buffer, CompressionType::Fast, PngFilterType::Sub);
    encoder
        .write_image(bytes, width, height, image::ExtendedColorType::Rgba8)
        .map_err(|e| e.to_string())?;
    Ok(buffer)
}

fn compress_image<F: FnMut(u8)>(
    image: &DynamicImage,
    max_bytes: usize,
    initial: Option<Vec<u8>>,
    mut report: F,
) -> Result<Vec<u8>, String> {
    let mut buffer = match initial {
        Some(bytes) => bytes,
        None => encode_png(image)?,
    };
    report(12);
    if buffer.len() <= max_bytes || image.width() == 0 || image.height() == 0 {
        report(100);
        return Ok(buffer);
    }
    let ratio = (max_bytes as f64 / buffer.len() as f64).sqrt() * 0.96;
    let mut target_width = ((image.width() as f64 * ratio).round() as u32).max(64);
    let mut target_height = ((image.height() as f64 * ratio).round() as u32).max(64);

    for attempt in 0..5 {
        if target_width == image.width() && target_height == image.height() {
            break;
        }
        let resized = image.resize(target_width, target_height, image::imageops::FilterType::Triangle);
        buffer = encode_png(&resized)?;
        report((28 + attempt * 15).min(88) as u8);
        if buffer.len() <= max_bytes {
            break;
        }
        if target_width <= 64 && target_height <= 64 {
            break;
        }
        let shrink = (max_bytes as f64 / buffer.len() as f64).sqrt() * 0.96;
        target_width = ((target_width as f64 * shrink).round() as u32).max(64);
        target_height = ((target_height as f64 * shrink).round() as u32).max(64);
    }
    report(100);
    Ok(buffer)
}

fn decode_file(path: &str) -> Result<image::DynamicImage, String> {
    image::ImageReader::open(path)
        .map_err(|e| e.to_string())?
        .with_guessed_format()
        .map_err(|e| e.to_string())?
        .decode()
        .map_err(|e| e.to_string())
}

pub fn import_images(
    app: &AppHandle,
    root: &str,
    dir: &str,
    files: &[String],
    compress: bool,
) -> LibraryOutcome {
    let total = files.len();
    let limit = max_upload_bytes() as usize;
    let mut added = 0u32;

    for (index, file) in files.iter().enumerate() {
        let name = Path::new(file).file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
        if !is_image_name(&name) {
            continue;
        }
        let _ = app.emit(
            "library-import-progress",
            &ImportProgress {
                done: index,
                total,
                current: name.clone(),
                percent: Some(((index as f64 / total.max(1) as f64) * 100.0).round() as u8),
            },
        );
        let dir_path = Path::new(dir);
        let ext = file_extension_lower(Path::new(file));
        let result = if compress {
            decode_file(file)
                .and_then(|image| {
                    compress_image(&image, limit, None, |percent| {
                        let overall = (((index as f64 + percent as f64 / 100.0) / total.max(1) as f64)
                            * 100.0)
                            .round()
                            .clamp(0.0, 100.0) as u8;
                        let _ = app.emit(
                            "library-import-progress",
                            &ImportProgress {
                                done: index,
                                total,
                                current: name.clone(),
                                percent: Some(overall),
                            },
                        );
                    })
                })
                .and_then(|bytes| fs::write(auto_path(dir_path, "png"), bytes).map_err(|e| e.to_string()))
        } else {
            fs::copy(file, auto_path(dir_path, &ext)).map(|_| ()).map_err(|e| e.to_string())
        };
        match result {
            Ok(()) => added += 1,
            Err(error) => crate::logging::log_warn("library", &format!("导入失败 {file}：{error}")),
        }
    }
    let _ = app.emit(
        "library-import-progress",
        &ImportProgress { done: total, total, current: String::new(), percent: Some(100) },
    );

    if added == 0 {
        return LibraryOutcome::fail("failed", Some("所选文件不是支持的图片格式".into()));
    }
    crate::logging::log_info("library", &format!("导入 {added} 张到 {dir}"));
    invalidate_count_cache();
    match read_listing(app, root, dir) {
        Ok(listing) => LibraryOutcome::success(listing, Some(added)),
        Err(error) => LibraryOutcome::fail("failed", Some(error)),
    }
}

struct ClipboardImage {
    width: u32,
    height: u32,
    rgba: Vec<u8>,
    png: Vec<u8>,
    at: Instant,
}

static CLIPBOARD_CACHE: Mutex<Option<ClipboardImage>> = Mutex::new(None);

fn read_clipboard_image() -> Option<ClipboardImage> {
    let mut clipboard = arboard::Clipboard::new().ok()?;
    let image = clipboard.get_image().ok()?;
    let width = image.width as u32;
    let height = image.height as u32;
    if width == 0 || height == 0 {
        return None;
    }
    let rgba = image.bytes.into_owned();
    if rgba.len() != width as usize * height as usize * 4 {
        return None;
    }
    let png = encode_png_rgba(&rgba, width, height).ok()?;
    Some(ClipboardImage { width, height, rgba, png, at: Instant::now() })
}

fn store_clipboard(image: ClipboardImage) -> usize {
    let size = image.png.len();
    if let Ok(mut guard) = CLIPBOARD_CACHE.lock() {
        *guard = Some(image);
    }
    size
}

fn take_clipboard() -> Option<ClipboardImage> {
    let entry = CLIPBOARD_CACHE.lock().ok()?.take()?;
    if entry.at.elapsed() > Duration::from_secs(120) {
        return None;
    }
    Some(entry)
}

pub fn preview_paste() -> PastePreview {
    match read_clipboard_image() {
        Some(image) => {
            let width = image.width;
            let height = image.height;
            let size = store_clipboard(image);
            PastePreview { ok: true, code: None, size: Some(size), width: Some(width), height: Some(height) }
        }
        None => PastePreview { ok: false, code: Some("no-image".into()), size: None, width: None, height: None },
    }
}

pub fn paste_image(app: &AppHandle, root: &str, dir: &str, compress: bool) -> LibraryOutcome {
    let Some(cached) = take_clipboard().or_else(read_clipboard_image) else {
        return LibraryOutcome::fail("no-image", None);
    };
    let ClipboardImage { width, height, rgba, png, .. } = cached;
    let limit = max_upload_bytes() as usize;
    let _ = app.emit(
        "library-import-progress",
        &ImportProgress {
            done: 0,
            total: 1,
            current: if compress { "正在压缩图片".into() } else { "正在导入图片".into() },
            percent: Some(if compress { 0 } else { 50 }),
        },
    );
    let dir_path = Path::new(dir);
    let result = if compress {
        image::RgbaImage::from_raw(width, height, rgba)
            .ok_or_else(|| "invalid image".to_string())
            .map(DynamicImage::ImageRgba8)
            .and_then(|image| {
                compress_image(&image, limit, Some(png), |percent| {
                    let _ = app.emit(
                        "library-import-progress",
                        &ImportProgress {
                            done: 0,
                            total: 1,
                            current: "正在压缩图片".into(),
                            percent: Some(percent),
                        },
                    );
                })
            })
            .and_then(|data| fs::write(auto_path(dir_path, "png"), data).map_err(|e| e.to_string()))
    } else {
        fs::write(auto_path(dir_path, "png"), png).map_err(|e| e.to_string())
    };
    let _ = app.emit(
        "library-import-progress",
        &ImportProgress { done: 1, total: 1, current: String::new(), percent: Some(100) },
    );
    match result {
        Ok(()) => {
            crate::logging::log_info("library", &format!("粘贴图片 {dir}"));
            invalidate_count_cache();
            match read_listing(app, root, dir) {
                Ok(listing) => LibraryOutcome::success(listing, Some(1)),
                Err(error) => LibraryOutcome::fail("failed", Some(error)),
            }
        }
        Err(error) => LibraryOutcome::fail("failed", Some(error)),
    }
}

pub fn rename_folder(path: &str, raw_name: &str) -> LibraryActionResult {
    let name = clean_name(raw_name);
    if name_problem(&name) {
        return LibraryActionResult::fail("invalid-name", None);
    }
    let source = Path::new(path);
    let Some(parent) = source.parent() else { return LibraryActionResult::fail("failed", None) };
    let target = parent.join(&name);
    if target.to_string_lossy().to_lowercase() == path.to_lowercase() {
        return LibraryActionResult::ok();
    }
    if target.exists() {
        return LibraryActionResult::fail("exists", None);
    }
    match fs::rename(path, &target) {
        Ok(()) => {
            invalidate_count_cache();
            crate::logging::log_info("library", &format!("重命名目录 {path} -> {}", target.display()));
            LibraryActionResult::ok()
        }
        Err(error) => LibraryActionResult::fail("failed", Some(error.to_string())),
    }
}

pub fn delete_folder(path: &str) -> LibraryActionResult {
    match trash::delete(path) {
        Ok(()) => {
            invalidate_count_cache();
            crate::logging::log_info("library", &format!("目录移至回收站 {path}"));
            LibraryActionResult::ok()
        }
        Err(error) => LibraryActionResult::fail("failed", Some(error.to_string())),
    }
}

pub fn move_folder(source: &str, target_dir: &str) -> LibraryActionResult {
    let source_path = Path::new(source);
    let Some(parent) = source_path.parent() else { return LibraryActionResult::fail("failed", None) };
    if parent.to_string_lossy().to_lowercase() == target_dir.to_lowercase() {
        return LibraryActionResult::ok();
    }
    if crate::paths::path_is_inside(source, target_dir) {
        return LibraryActionResult::fail("invalid-name", None);
    }
    let Some(name) = source_path.file_name() else { return LibraryActionResult::fail("failed", None) };
    let destination = Path::new(target_dir).join(name);
    if destination.exists() {
        return LibraryActionResult::fail("exists", None);
    }
    match fs::rename(source, &destination) {
        Ok(()) => {
            invalidate_count_cache();
            crate::logging::log_info("library", &format!("移动目录 {source} -> {}", destination.display()));
            LibraryActionResult::ok()
        }
        Err(error) => LibraryActionResult::fail("failed", Some(error.to_string())),
    }
}

pub fn rename_image(file: &str, raw_name: &str) -> LibraryActionResult {
    let input = clean_name(raw_name);
    if input.is_empty() {
        return LibraryActionResult::fail("invalid-name", None);
    }
    let path = Path::new(file);
    let original_ext = path.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    let has_ext = Path::new(&input).extension().is_some();
    let name = if has_ext { input.clone() } else { format!("{input}{original_ext}") };
    if name_problem(&name) {
        return LibraryActionResult::fail("invalid-name", None);
    }
    let Some(parent) = path.parent() else { return LibraryActionResult::fail("failed", None) };
    let target = parent.join(&name);
    if target.to_string_lossy().to_lowercase() == file.to_lowercase() {
        return LibraryActionResult::ok();
    }
    if target.exists() {
        return LibraryActionResult::fail("exists", None);
    }
    match fs::rename(file, &target) {
        Ok(()) => {
            invalidate_count_cache();
            crate::logging::log_info("library", &format!("重命名图片 {file} -> {}", target.display()));
            LibraryActionResult::ok()
        }
        Err(error) => LibraryActionResult::fail("failed", Some(error.to_string())),
    }
}

fn stamp_of(file: &str) -> String {
    let name = Path::new(file).file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    let stem = name.rsplit_once('.').map(|(s, _)| s).unwrap_or(&name);
    if stem.len() >= 13 {
        let tail = &stem[stem.len() - 13..];
        if tail.starts_with('-') && tail[1..].chars().all(|ch| ch.is_ascii_digit()) {
            return tail[1..].to_string();
        }
    }
    short_stamp()
}

pub fn move_image(file: &str, target_dir: &str) -> LibraryActionResult {
    let path = Path::new(file);
    let Some(parent) = path.parent() else { return LibraryActionResult::fail("failed", None) };
    if parent.to_string_lossy().to_lowercase() == target_dir.to_lowercase() {
        return LibraryActionResult::ok();
    }
    let ext = path.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    let base = Path::new(target_dir).file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_else(|| "image".into());
    let name = unique_name(Path::new(target_dir), &format!("{base}-{}{ext}", stamp_of(file)));
    let target = Path::new(target_dir).join(name);
    match fs::rename(file, &target) {
        Ok(()) => {
            invalidate_count_cache();
            crate::logging::log_info("library", &format!("移动图片 {file} -> {}", target.display()));
            LibraryActionResult::ok()
        }
        Err(error) => LibraryActionResult::fail("failed", Some(error.to_string())),
    }
}

pub fn delete_image(file: &str) -> LibraryActionResult {
    match trash::delete(file) {
        Ok(()) => {
            invalidate_count_cache();
            crate::logging::log_info("library", &format!("图片移至回收站 {file}"));
            LibraryActionResult::ok()
        }
        Err(error) => LibraryActionResult::fail("failed", Some(error.to_string())),
    }
}

pub fn copy_image(file: &str) -> LibraryActionResult {
    let ext = format!(".{}", file_extension_lower(Path::new(file)));
    if !IMAGE_MIMES.contains(&ext.as_str()) {
        return LibraryActionResult::fail("failed", Some("unsupported".into()));
    }
    let result = (|| -> Result<(), String> {
        let image = decode_file(file)?;
        let rgba = image.to_rgba8();
        let (width, height) = (rgba.width() as usize, rgba.height() as usize);
        let mut clipboard = arboard::Clipboard::new().map_err(|e| e.to_string())?;
        clipboard
            .set_image(arboard::ImageData { width, height, bytes: Cow::Owned(rgba.into_raw()) })
            .map_err(|e| e.to_string())
    })();
    match result {
        Ok(()) => {
            crate::logging::log_info("library", &format!("已复制图片到剪贴板 {file}"));
            LibraryActionResult::ok()
        }
        Err(error) => LibraryActionResult::fail("failed", Some(error)),
    }
}

pub fn pick_upload_preview(dir: &str) -> UploadPreview {
    let dialog = rfd::FileDialog::new()
        .set_title("选择要上传的图片")
        .add_filter("图片", &super::listing::IMAGE_EXTENSIONS);
    let Some(paths) = dialog.pick_files() else {
        return UploadPreview { canceled: true, dir: None, files: None };
    };
    if paths.is_empty() {
        return UploadPreview { canceled: true, dir: None, files: None };
    }
    let mut files = Vec::new();
    let mut picked = Vec::new();
    for path in paths {
        if let Ok(meta) = fs::metadata(&path) {
            let path_text = path.to_string_lossy().to_string();
            picked.push(path_text.clone());
            files.push(UploadCandidate {
                path: path_text,
                name: path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default(),
                size: meta.len(),
            });
        }
    }
    let mut guard = approved_store();
    let approved = guard.get_or_insert_with(HashSet::new);
    if approved.len() > 2048 {
        approved.clear();
    }
    approved.extend(picked);
    drop(guard);
    UploadPreview { canceled: false, dir: Some(dir.to_string()), files: Some(files) }
}

pub fn take_approved(files: &[UploadCandidate]) -> Option<Vec<String>> {
    let guard = approved_store();
    let approved = guard.as_ref()?;
    if files.is_empty() {
        return None;
    }
    let mut sources = Vec::new();
    for file in files {
        if !approved.contains(&file.path) {
            return None;
        }
        sources.push(file.path.clone());
    }
    Some(sources)
}

pub fn pick_folder(title: Option<&str>) -> Option<String> {
    rfd::FileDialog::new()
        .set_title(title.filter(|t| !t.trim().is_empty()).unwrap_or("选择目录"))
        .pick_folder()
        .map(|path| path.to_string_lossy().to_string())
}


