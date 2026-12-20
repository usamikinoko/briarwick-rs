use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Mutex;

use percent_encoding::{utf8_percent_encode, NON_ALPHANUMERIC};
use serde::Serialize;
use tauri::State;

use crate::app_state::AppState;
use crate::paths::path_is_inside;

const REGISTRY_LIMIT: usize = 8;

#[derive(Debug, Clone, Serialize)]
pub struct ModelSource {
    pub path: String,
    pub name: String,
    pub size: u64,
    pub url: String,
}

static ROOTS: Mutex<Option<Vec<(String, String)>>> = Mutex::new(None);

pub fn clear_model_roots() {
    if let Ok(mut guard) = ROOTS.lock() {
        *guard = Some(Vec::new());
    }
}

pub fn register_model_root(dir: &str) -> String {
    let token = uuid::Uuid::new_v4().simple().to_string()[..12].to_string();
    let mut guard = ROOTS.lock().unwrap_or_else(|e| e.into_inner());
    let list = guard.get_or_insert_with(Vec::new);
    list.push((token.clone(), dir.to_string()));
    while list.len() > REGISTRY_LIMIT {
        list.remove(0);
    }
    token
}

pub fn locate_model(token: &str, requested: &str) -> Option<PathBuf> {
    let guard = ROOTS.lock().unwrap_or_else(|e| e.into_inner());
    let root = guard.as_ref()?.iter().find(|(key, _)| key == token).map(|(_, root)| root.clone())?;
    let decoded = percent_encoding::percent_decode_str(requested).decode_utf8().ok()?.to_string();
    let cleaned = decoded.trim_start_matches('/');
    if cleaned.is_empty() {
        return None;
    }
    let target = Path::new(&root).join(cleaned);
    if !target.is_file() {
        return None;
    }
    let absolute_root = crate::library::paths::absolute_path(&root);
    let absolute_target = crate::library::paths::absolute_path(&target.to_string_lossy());
    if !path_is_inside(&absolute_root, &absolute_target) || absolute_root.to_lowercase() == absolute_target.to_lowercase() {
        return None;
    }
    Some(PathBuf::from(absolute_target))
}

#[tauri::command]
pub async fn models_pick(state: State<'_, AppState>) -> Result<Option<ModelSource>, String> {
    if !crate::modules::is_running(&state, "models") {
        return Ok(None);
    }
    let Some(path) = rfd::FileDialog::new()
        .set_title("选择 glTF 模型")
        .add_filter("glTF 模型", &["gltf", "glb"])
        .pick_file() else { return Ok(None) };
    let extension = path.extension().map(|ext| ext.to_string_lossy().to_lowercase()).unwrap_or_default();
    if extension != "gltf" && extension != "glb" {
        crate::logging::log_warn("models", &format!("不支持的文件类型：{}", path.display()));
        return Ok(None);
    }
    let Ok(meta) = fs::metadata(&path) else { return Ok(None) };
    if !meta.is_file() {
        return Ok(None);
    }
    let name = path.file_name().map(|n| n.to_string_lossy().to_string()).unwrap_or_default();
    let Some(parent) = path.parent() else { return Ok(None) };
    let parent = parent.to_string_lossy().to_string();
    let token = register_model_root(&parent);
    let encoded = utf8_percent_encode(&name, NON_ALPHANUMERIC).to_string();
    let base = if cfg!(target_os = "windows") {
        "http://briar-model.localhost"
    } else {
        "briar-model://localhost"
    };
    Ok(Some(ModelSource {
        path: path.to_string_lossy().to_string(),
        name,
        size: meta.len(),
        url: format!("{base}/{token}/{encoded}"),
    }))
}
