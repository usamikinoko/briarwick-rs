use std::fs;
use std::io::Cursor;
use std::path::{Path, PathBuf};
use std::sync::OnceLock;

use image::ImageFormat;
use regex::Regex;
use serde::Serialize;

use crate::library::paths::absolute_path;
use crate::paths::lower_path;

const ATTACHMENTS: &str = ".attachments";
const IMAGE_DIR: &str = "images";

#[derive(Debug, Clone, Serialize)]
pub struct NoteImageResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct NotePruneResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub count: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

fn image_pattern() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"!\[[^\]]*\]\(\s*<?([^)>\s]+)").expect("image pattern"))
}

fn images_dir(root: &str) -> PathBuf {
    Path::new(root).join(ATTACHMENTS).join(IMAGE_DIR)
}

fn relative_reference(root: &str, target: &Path) -> String {
    let root_path = Path::new(root);
    match target.strip_prefix(root_path) {
        Ok(relative) => relative
            .components()
            .map(|component| component.as_os_str().to_string_lossy().to_string())
            .collect::<Vec<_>>()
            .join("/"),
        Err(_) => target.to_string_lossy().replace('\\', "/"),
    }
}

pub fn save_clipboard_image(scope: &str, root: &str, bytes: &[u8]) -> NoteImageResult {
    if bytes.is_empty() {
        return NoteImageResult {
            ok: false,
            path: None,
            code: Some("failed".into()),
            detail: Some("剪贴板没有图像".into()),
        };
    }
    let decoded = match image::load_from_memory(bytes) {
        Ok(image) => image,
        Err(_) => {
            return NoteImageResult {
                ok: false,
                path: None,
                code: Some("failed".into()),
                detail: Some("剪贴板中的图像无法解析".into()),
            }
        }
    };
    let mut buffer = Vec::new();
    if decoded.write_to(&mut Cursor::new(&mut buffer), ImageFormat::Png).is_err() {
        return NoteImageResult {
            ok: false,
            path: None,
            code: Some("failed".into()),
            detail: Some("图像转码失败".into()),
        };
    }

    let now = chrono::Local::now();
    let dir = images_dir(root).join(now.format("%Y%m").to_string());
    let stamp = now.format("%Y%m%d%H%M%S").to_string();
    let result = (|| -> Result<PathBuf, String> {
        fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let mut target = dir.join(format!("{stamp}.png"));
        let mut index = 2;
        while target.exists() {
            target = dir.join(format!("{stamp}-{index}.png"));
            index += 1;
        }
        fs::write(&target, &buffer).map_err(|e| e.to_string())?;
        Ok(target)
    })();

    match result {
        Ok(target) => {
            crate::logging::log_info(scope, &format!("粘贴图片 {}", target.display()));
            NoteImageResult {
                ok: true,
                path: Some(relative_reference(root, &target)),
                code: None,
                detail: None,
            }
        }
        Err(error) => NoteImageResult {
            ok: false,
            path: None,
            code: Some("failed".into()),
            detail: Some(error),
        },
    }
}

fn collect_files(dir: &Path, keep: &dyn Fn(&str) -> bool, skip_dot: bool, out: &mut Vec<PathBuf>) {
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(_) => return,
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let path = dir.join(&name);
        let Ok(kind) = entry.file_type() else { continue };
        if kind.is_dir() {
            if !skip_dot || !name.starts_with('.') {
                collect_files(&path, keep, skip_dot, out);
            }
        } else if kind.is_file() && keep(&name) {
            out.push(path);
        }
    }
}

fn decode_uri(value: &str) -> String {
    percent_encoding::percent_decode_str(value).decode_utf8_lossy().to_string()
}

fn scheme_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"^[a-z][a-z0-9+.-]*:").expect("scheme"))
}

fn referenced_images(root: &str) -> std::collections::HashSet<String> {
    let mut files = Vec::new();
    collect_files(
        Path::new(root),
        &|name| {
            let lower = name.to_lowercase();
            lower.ends_with(".md") || lower.ends_with(".markdown")
        },
        true,
        &mut files,
    );
    let mut seen = std::collections::HashSet::new();
    for file in files {
        let Ok(text) = fs::read_to_string(&file) else { continue };
        for captures in image_pattern().captures_iter(&text) {
            let raw = captures.get(1).map(|m| m.as_str().trim()).unwrap_or("");
            if raw.is_empty() || scheme_regex().is_match(raw) {
                continue;
            }
            let decoded = decode_uri(raw);
            let target = absolute_path(&Path::new(root).join(decoded).to_string_lossy());
            seen.insert(lower_path(&target));
        }
    }
    seen
}

pub fn prune_attachments(scope: &str, root: &str, dry_run: bool) -> NotePruneResult {
    let referenced = referenced_images(root);
    let mut files = Vec::new();
    collect_files(&images_dir(root), &|_| true, false, &mut files);
    let stale: Vec<PathBuf> = files
        .into_iter()
        .filter(|file| !referenced.contains(&lower_path(&file.to_string_lossy())))
        .collect();
    if dry_run || stale.is_empty() {
        return NotePruneResult { ok: true, count: Some(stale.len()), code: None, detail: None };
    }
    let mut removed = 0usize;
    for file in stale {
        match trash::delete(&file) {
            Ok(()) => removed += 1,
            Err(error) => {
                crate::logging::log_warn(scope, &format!("清理图片失败 {}：{error}", file.display()))
            }
        }
    }
    crate::logging::log_info(scope, &format!("清理未引用图片 {removed} 张"));
    NotePruneResult { ok: true, count: Some(removed), code: None, detail: None }
}
