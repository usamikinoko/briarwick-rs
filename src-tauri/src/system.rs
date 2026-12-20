use serde::Serialize;
use tauri::{AppHandle, Manager, State};

use crate::app_state::AppState;

#[derive(Debug, Clone, Serialize)]
pub struct MemorySnapshot {
    pub bytes: u64,
    #[serde(rename = "sampledAt")]
    pub sampled_at: i64,
}

pub fn read_memory_bytes() -> u64 {
    #[cfg(target_os = "windows")]
    {
        use windows_sys::Win32::System::ProcessStatus::{GetProcessMemoryInfo, PROCESS_MEMORY_COUNTERS};
        use windows_sys::Win32::System::Threading::GetCurrentProcess;
        unsafe {
            let mut counters: PROCESS_MEMORY_COUNTERS = std::mem::zeroed();
            counters.cb = std::mem::size_of::<PROCESS_MEMORY_COUNTERS>() as u32;
            if GetProcessMemoryInfo(GetCurrentProcess(), &mut counters, counters.cb) != 0 {
                return counters.WorkingSetSize as u64;
            }
        }
        0
    }
    #[cfg(not(target_os = "windows"))]
    {
        0
    }
}

#[tauri::command]
pub async fn system_memory() -> MemorySnapshot {
    MemorySnapshot { bytes: read_memory_bytes(), sampled_at: chrono::Local::now().timestamp_millis() }
}

#[tauri::command]
pub async fn system_open_external(url: String) {
    if !(url.to_lowercase().starts_with("http://") || url.to_lowercase().starts_with("https://")) {
        crate::logging::log_warn("system", &format!("拒绝打开非 http(s) 链接：{url}"));
        return;
    }
    if let Err(error) = crate::paths::open_external(&url) {
        crate::logging::log_error("system", &format!("打开链接失败 {url}：{error}"));
    }
}

#[tauri::command]
pub async fn system_data_dir(app: AppHandle) -> String {
    crate::paths::data_dir(&app).to_string_lossy().to_string()
}

#[tauri::command]
pub async fn system_open_data_dir(app: AppHandle) {
    let dir = crate::paths::data_dir(&app);
    if let Err(error) = crate::paths::open_path(&dir) {
        crate::logging::log_warn("system", &format!("打开数据目录失败：{error}"));
    }
}

#[tauri::command]
pub async fn imaging_copy(state: State<'_, AppState>, data: String) -> Result<bool, String> {
    if !crate::modules::is_running(&state, "imaging") {
        return Ok(false);
    }
    let result = (|| -> Result<(), String> {
        use base64::Engine;
        let bytes = base64::engine::general_purpose::STANDARD.decode(data.as_bytes()).map_err(|e| e.to_string())?;
        copy_bytes_to_clipboard(&bytes)
    })();
    match result {
        Ok(()) => Ok(true),
        Err(error) => {
            crate::logging::log_warn("imaging", &format!("写入剪贴板失败：{error}"));
            Ok(false)
        }
    }
}

pub fn copy_bytes_to_clipboard(bytes: &[u8]) -> Result<(), String> {
    let image = image::load_from_memory(bytes).map_err(|e| e.to_string())?;
    let rgba = image.to_rgba8();
    let (width, height) = (rgba.width() as usize, rgba.height() as usize);
    let mut clipboard = arboard::Clipboard::new().map_err(|e| e.to_string())?;
    clipboard
        .set_image(arboard::ImageData { width, height, bytes: std::borrow::Cow::Owned(rgba.into_raw()) })
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn imaging_paste(state: State<'_, AppState>) -> Result<Option<String>, String> {
    if !crate::modules::is_running(&state, "imaging") {
        return Ok(None);
    }
    use base64::Engine;
    let mut clipboard = arboard::Clipboard::new().map_err(|e| e.to_string())?;
    let image = clipboard.get_image().map_err(|e| e.to_string())?;
    let rgba = image::RgbaImage::from_raw(image.width as u32, image.height as u32, image.bytes.into_owned()).ok_or("图像无效")?;
    let dynamic = image::DynamicImage::ImageRgba8(rgba);
    let mut buffer = Vec::new();
    dynamic.write_to(&mut std::io::Cursor::new(&mut buffer), image::ImageFormat::Png).map_err(|e| e.to_string())?;
    Ok(Some(base64::engine::general_purpose::STANDARD.encode(buffer)))
}

#[derive(Debug, serde::Deserialize)]
pub struct ImageSource {
    pub scope: Option<String>,
    pub src: String,
}

#[tauri::command]
pub async fn imaging_copy_source(state: State<'_, AppState>, input: ImageSource) -> Result<bool, String> {
    if !crate::modules::is_running(&state, "imaging") {
        return Ok(false);
    }
    let src = input.src.trim().to_string();
    if src.is_empty() {
        return Ok(false);
    }
    let bytes = if src.to_lowercase().starts_with("data:") {
        decode_data_url(&src)
    } else if src.to_lowercase().starts_with("http://") || src.to_lowercase().starts_with("https://") {
        match reqwest::get(&src).await {
            Ok(response) if response.status().is_success() => response.bytes().await.ok().map(|b| b.to_vec()),
            _ => None,
        }
    } else {
        let file = match &input.scope {
            Some(scope) => crate::notes::paths::guard_note_image(scope, &src),
            None => crate::library::paths::guard_image_path(&src),
        };
        file.and_then(|path| std::fs::read(path).ok())
    };
    let Some(bytes) = bytes else {
        crate::logging::log_warn("imaging", &format!("读取图片源失败 {}", input.src));
        return Ok(false);
    };
    match copy_bytes_to_clipboard(&bytes) {
        Ok(()) => Ok(true),
        Err(error) => {
            crate::logging::log_warn("imaging", &format!("复制图片源失败：{error}"));
            Ok(false)
        }
    }
}

fn decode_data_url(url: &str) -> Option<Vec<u8>> {
    let comma = url.find(',')?;
    let head = &url[..comma];
    let body = &url[comma + 1..];
    if head.contains(";base64") {
        use base64::Engine;
        base64::engine::general_purpose::STANDARD.decode(body).ok()
    } else {
        Some(percent_encoding::percent_decode_str(body).collect())
    }
}

#[derive(Debug, Serialize)]
pub struct ImageDownloadResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub path: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

fn unique_download_name(dir: &std::path::Path, name: &str) -> String {
    if !dir.join(name).exists() {
        return name.to_string();
    }
    let path = std::path::Path::new(name);
    let ext = path.extension().map(|e| format!(".{}", e.to_string_lossy())).unwrap_or_default();
    let base = name.strip_suffix(&ext).unwrap_or(name);
    for index in 1..100 {
        let candidate = format!("{base} ({index}){ext}");
        if !dir.join(&candidate).exists() {
            return candidate;
        }
    }
    format!("{base}-{}{ext}", chrono::Local::now().timestamp_millis())
}

#[tauri::command]
pub async fn imaging_save(app: AppHandle, data: String, ext: String) -> ImageDownloadResult {
    use base64::Engine;
    let bytes = match base64::engine::general_purpose::STANDARD.decode(data.as_bytes()) {
        Ok(bytes) => bytes,
        Err(error) => {
            return ImageDownloadResult { ok: false, path: None, detail: Some(error.to_string()) }
        }
    };
    let format = match ext.to_lowercase().as_str() {
        "jpg" => "jpg",
        "webp" => "webp",
        _ => "png",
    };
    let configured = crate::config::imaging_download_dir();
    let dir = if configured.trim().is_empty() {
        app.path().download_dir().unwrap_or_else(|_| crate::paths::app_root_dir().join("downloads"))
    } else {
        std::path::PathBuf::from(configured)
    };
    let result = (|| -> Result<String, String> {
        std::fs::create_dir_all(&dir).map_err(|e| e.to_string())?;
        let stamp = chrono::Local::now().format("%y%m%d%H%M%S").to_string();
        let name = unique_download_name(&dir, &format!("briarwick-{stamp}.{format}"));
        let path = dir.join(name);
        std::fs::write(&path, &bytes).map_err(|e| e.to_string())?;
        Ok(path.to_string_lossy().to_string())
    })();
    match result {
        Ok(path) => {
            crate::logging::log_info("imaging", &format!("成品已保存到 {path}"));
            ImageDownloadResult { ok: true, path: Some(path), detail: None }
        }
        Err(error) => {
            crate::logging::log_warn("imaging", &format!("保存失败 {}：{error}", dir.display()));
            ImageDownloadResult { ok: false, path: None, detail: Some(error) }
        }
    }
}
