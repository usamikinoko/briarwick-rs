use std::fs;
use std::path::Path;

use tauri::http::{header, Method, Response, StatusCode};
use tauri::UriSchemeContext;

use crate::paths::app_root_dir;
use crate::util::mime_for_extension;

fn not_found() -> Response<Vec<u8>> {
    Response::builder().status(StatusCode::NOT_FOUND).body(b"not found".to_vec()).unwrap_or_default()
}

fn forbidden() -> Response<Vec<u8>> {
    Response::builder().status(StatusCode::FORBIDDEN).body(b"forbidden".to_vec()).unwrap_or_default()
}

fn file_response(path: &Path) -> Response<Vec<u8>> {
    match fs::read(path) {
        Ok(data) => {
            let ext = path.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
            let mime = mime_for_extension(&ext);
            Response::builder()
                .status(StatusCode::OK)
                .header(header::CONTENT_TYPE, mime)
                .header(header::CONTENT_LENGTH, data.len().to_string())
                .header(header::CACHE_CONTROL, "no-store")
                .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
                .body(data)
                .unwrap_or_default()
        }
        Err(_) => not_found(),
    }
}

pub fn handle_media(
    ctx: UriSchemeContext<'_, tauri::Wry>,
    request: tauri::http::Request<Vec<u8>>,
) -> Response<Vec<u8>> {
    let uri = request.uri();
    let full = uri.to_string();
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

    let file = match scope {
        Some(scope) if !scope.is_empty() => crate::notes::paths::guard_note_image(&scope, &src),
        _ => crate::library::paths::guard_image_path(&src),
    };
    let Some(file) = file else {
        return not_found();
    };

    if width > 0 {
        let app = ctx.app_handle();
        if let Some(thumbnail) = crate::library::thumbnails::ensure_thumbnail(app, &file, width) {
            return file_response(&thumbnail);
        }
    }
    file_response(Path::new(&file))
}

pub fn handle_model(
    _ctx: UriSchemeContext<'_, tauri::Wry>,
    request: tauri::http::Request<Vec<u8>>,
) -> Response<Vec<u8>> {
    if request.method() == Method::OPTIONS {
        return Response::builder()
            .status(StatusCode::NO_CONTENT)
            .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
            .header(header::ACCESS_CONTROL_ALLOW_METHODS, "GET, OPTIONS")
            .header(header::ACCESS_CONTROL_ALLOW_HEADERS, "*")
            .body(Vec::new())
            .unwrap_or_default();
    }

    let uri = request.uri();
    let path = uri.path().trim_start_matches('/');
    let Some((token, rest)) = path.split_once('/') else {
        return forbidden();
    };
    let Some(file) = crate::models::locate_model(token, rest) else {
        return forbidden();
    };
    let ext = file.extension().map(|e| e.to_string_lossy().to_lowercase()).unwrap_or_default();
    let mime = match ext.as_str() {
        "gltf" => "model/gltf+json",
        "glb" => "model/gltf-binary",
        "bin" => "application/octet-stream",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "avif" => "image/avif",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        "ktx2" => "image/ktx2",
        _ => "application/octet-stream",
    };
    match fs::read(&file) {
        Ok(data) => Response::builder()
            .status(StatusCode::OK)
            .header(header::CONTENT_TYPE, mime)
            .header(header::CONTENT_LENGTH, data.len().to_string())
            .header(header::CACHE_CONTROL, "no-store")
            .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
            .body(data)
            .unwrap_or_default(),
        Err(error) => {
            let _ = app_root_dir();
            crate::logging::log_warn("models", &format!("读取模型资源失败：{error}"));
            forbidden()
        }
    }
}
