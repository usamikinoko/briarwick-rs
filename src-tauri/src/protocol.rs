use std::fs;
use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;
use std::sync::{Arc, OnceLock};

use tauri::http::{header, Response, StatusCode};
use tauri::{AppHandle, UriSchemeContext, UriSchemeResponder};
use tokio::sync::Semaphore;

use crate::library::thumbnails::ensure_thumbnail;
use crate::util::mime_for_extension;

const THUMBNAIL_CONCURRENCY: usize = 3;

fn thumbnail_limiter() -> &'static Arc<Semaphore> {
    static LIMITER: OnceLock<Arc<Semaphore>> = OnceLock::new();
    LIMITER.get_or_init(|| Arc::new(Semaphore::new(THUMBNAIL_CONCURRENCY)))
}

fn not_found() -> Response<Vec<u8>> {
    Response::builder().status(StatusCode::NOT_FOUND).body(b"not found".to_vec()).unwrap_or_default()
}

fn mime_of(path: &Path) -> String {
    let ext = path.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    mime_for_extension(&ext).to_string()
}

fn parse_range(value: &str, len: u64) -> Option<(u64, u64)> {
    if len == 0 {
        return None;
    }
    let spec = value.trim().strip_prefix("bytes=")?;
    let part = spec.split(',').next()?.trim();
    let (start, end) = part.split_once('-')?;
    if start.trim().is_empty() {
        let suffix: u64 = end.trim().parse().ok()?;
        if suffix == 0 {
            return None;
        }
        let take = suffix.min(len);
        return Some((len - take, len - 1));
    }
    let start: u64 = start.trim().parse().ok()?;
    if start >= len {
        return None;
    }
    let end = if end.trim().is_empty() {
        len - 1
    } else {
        end.trim().parse::<u64>().ok()?.min(len - 1)
    };
    if end < start {
        return None;
    }
    Some((start, end))
}

fn read_slice(path: &Path, start: u64, length: u64) -> Option<Vec<u8>> {
    let mut file = File::open(path).ok()?;
    file.seek(SeekFrom::Start(start)).ok()?;
    let mut buffer = vec![0u8; length as usize];
    file.read_exact(&mut buffer).ok()?;
    Some(buffer)
}

fn file_response(path: &Path, cache_control: &str, range: Option<&str>) -> Response<Vec<u8>> {
    let meta = match fs::metadata(path) {
        Ok(meta) if meta.is_file() => meta,
        _ => return not_found(),
    };
    let total = meta.len();
    let mime = mime_of(path);

    if let Some(raw) = range {
        let Some((start, end)) = parse_range(raw, total) else {
            return Response::builder()
                .status(StatusCode::RANGE_NOT_SATISFIABLE)
                .header(header::CONTENT_RANGE, format!("bytes */{total}"))
                .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
                .body(Vec::new())
                .unwrap_or_default();
        };
        let length = end - start + 1;
        let Some(data) = read_slice(path, start, length) else {
            return not_found();
        };
        return Response::builder()
            .status(StatusCode::PARTIAL_CONTENT)
            .header(header::CONTENT_TYPE, mime)
            .header(header::CONTENT_LENGTH, data.len().to_string())
            .header(header::CONTENT_RANGE, format!("bytes {start}-{end}/{total}"))
            .header(header::ACCEPT_RANGES, "bytes")
            .header(header::CACHE_CONTROL, cache_control)
            .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
            .body(data)
            .unwrap_or_default();
    }

    match fs::read(path) {
        Ok(data) => Response::builder()
            .status(StatusCode::OK)
            .header(header::CONTENT_TYPE, mime)
            .header(header::CONTENT_LENGTH, data.len().to_string())
            .header(header::ACCEPT_RANGES, "bytes")
            .header(header::CACHE_CONTROL, cache_control)
            .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
            .body(data)
            .unwrap_or_default(),
        Err(_) => not_found(),
    }
}

pub fn handle_media(
    ctx: UriSchemeContext<'_, tauri::Wry>,
    request: tauri::http::Request<Vec<u8>>,
    responder: UriSchemeResponder,
) {
    let app = ctx.app_handle().clone();
    let full = request.uri().to_string();
    let range = request
        .headers()
        .get(header::RANGE)
        .and_then(|value| value.to_str().ok())
        .map(|value| value.to_string());
    tauri::async_runtime::spawn(async move {
        responder.respond(handle_media_inner(app, full, range).await);
    });
}

async fn handle_media_inner(
    app: AppHandle,
    full: String,
    range: Option<String>,
) -> Response<Vec<u8>> {
    let parsed = match url::Url::parse(&full) {
        Ok(url) => url,
        Err(_) => return not_found(),
    };
    let mut src = String::new();
    let mut scope: Option<String> = None;
    let mut width: u32 = 0;
    for (key, value) in parsed.query_pairs() {
        match key.as_ref() {
            "src" => src = value.to_string(),
            "scope" => scope = Some(value.to_string()),
            "w" => width = value.parse::<u32>().unwrap_or(0),
            _ => {}
        }
    }
    if src.is_empty() {
        return not_found();
    }

    let file = match scope.as_deref() {
        Some("music") => crate::music::guard_music_audio(&src),
        Some(scope) if !scope.is_empty() => crate::notes::paths::guard_note_image(scope, &src),
        _ => crate::library::paths::guard_image_path(&src),
    };
    let Some(file) = file else {
        return not_found();
    };

    if width > 0 {
        let semaphore = thumbnail_limiter().clone();
        let permit = semaphore.acquire_owned().await.ok();
        let file_for_task = file.clone();
        let app_for_task = app.clone();
        let thumbnail = tauri::async_runtime::spawn_blocking(move || {
            let _permit = permit;
            ensure_thumbnail(&app_for_task, &file_for_task, width)
        })
        .await
        .ok()
        .flatten();
        if let Some(thumbnail) = thumbnail {
            return tauri::async_runtime::spawn_blocking(move || {
                file_response(&thumbnail, "private, max-age=31536000, immutable", None)
            })
            .await
            .unwrap_or_else(|_| not_found());
        }
    }

    tauri::async_runtime::spawn_blocking(move || {
        file_response(Path::new(&file), "private, max-age=300", range.as_deref())
    })
    .await
    .unwrap_or_else(|_| not_found())
}
