use std::fs;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::AppHandle;
use uuid::Uuid;

use crate::paths::data_dir;

const STORE_FILE: &str = "pastebin.json";
const TITLE_LIMIT: usize = 80;
const CONTENT_LIMIT: usize = 512 * 1024;
const TOTAL_LIMIT: usize = 24 * 1024 * 1024;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PastebinEntry {
    pub id: String,
    pub title: String,
    pub content: String,
    pub kind: String,
    pub pinned: bool,
    #[serde(rename = "createdAt")]
    pub created_at: i64,
    #[serde(rename = "updatedAt")]
    pub updated_at: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct PastebinResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub entry: Option<PastebinEntry>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

impl PastebinResult {
    fn ok(entry: PastebinEntry) -> Self {
        Self { ok: true, entry: Some(entry), code: None, detail: None }
    }
    fn fail(code: &str) -> Self {
        Self { ok: false, entry: None, code: Some(code.into()), detail: None }
    }
}

#[derive(Debug, Clone, Serialize)]
pub struct PastebinDeleteResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
}

static CACHE: Mutex<Option<Vec<PastebinEntry>>> = Mutex::new(None);

fn store_path(app: &AppHandle) -> std::path::PathBuf {
    data_dir(app).join(STORE_FILE)
}

fn as_kind(value: Option<&str>) -> String {
    match value {
        Some("prompt") => "prompt".into(),
        Some("key") => "key".into(),
        _ => "text".into(),
    }
}

fn char_len(text: &str) -> usize {
    text.chars().count()
}

fn derive_title(content: &str) -> String {
    let line = content
        .lines()
        .find(|line| !line.trim().is_empty())
        .map(|line| line.trim())
        .unwrap_or("");
    if line.is_empty() {
        return "未命名内容".into();
    }
    if char_len(line) > TITLE_LIMIT {
        let mut title: String = line.chars().take(TITLE_LIMIT).collect();
        title.push('…');
        title
    } else {
        line.to_string()
    }
}

fn clean_title(raw: Option<&str>, content: &str) -> String {
    let trimmed = raw.unwrap_or("").trim();
    if trimmed.is_empty() {
        return derive_title(content);
    }
    if char_len(trimmed) > TITLE_LIMIT {
        let mut title: String = trimmed.chars().take(TITLE_LIMIT).collect();
        title.push('…');
        title
    } else {
        trimmed.to_string()
    }
}

fn total_size(entries: &[PastebinEntry]) -> usize {
    entries
        .iter()
        .map(|entry| char_len(&entry.content) + char_len(&entry.title))
        .sum()
}

fn normalize_entry(raw: &Value) -> Option<PastebinEntry> {
    let id = raw.get("id").and_then(Value::as_str).unwrap_or("").to_string();
    let content = raw.get("content").and_then(Value::as_str).unwrap_or("").to_string();
    if id.is_empty() || content.trim().is_empty() {
        return None;
    }
    let now = chrono::Local::now().timestamp_millis();
    let as_time = |key: &str, fallback: i64| -> i64 {
        raw.get(key).and_then(Value::as_f64).filter(|v| v.is_finite() && *v > 0.0).map(|v| v as i64).unwrap_or(fallback)
    };
    let created_at = as_time("createdAt", now);
    Some(PastebinEntry {
        id,
        title: clean_title(raw.get("title").and_then(Value::as_str), &content),
        content,
        kind: as_kind(raw.get("kind").and_then(Value::as_str)),
        pinned: raw.get("pinned").and_then(Value::as_bool).unwrap_or(false),
        created_at,
        updated_at: as_time("updatedAt", created_at),
    })
}

fn load_entries(app: &AppHandle) -> Vec<PastebinEntry> {
    if let Ok(guard) = CACHE.lock() {
        if let Some(entries) = guard.as_ref() {
            return entries.clone();
        }
    }
    let path = store_path(app);
    let mut entries = Vec::new();
    if let Ok(text) = fs::read_to_string(&path) {
        if let Ok(parsed) = serde_json::from_str::<Value>(&text) {
            let list = parsed
                .as_array()
                .cloned()
                .or_else(|| parsed.get("entries").and_then(Value::as_array).cloned())
                .unwrap_or_default();
            entries = list.iter().filter_map(normalize_entry).collect();
        }
    }
    if let Ok(mut guard) = CACHE.lock() {
        *guard = Some(entries.clone());
    }
    entries
}

fn persist(app: &AppHandle, entries: &[PastebinEntry]) {
    if let Ok(mut guard) = CACHE.lock() {
        *guard = Some(entries.to_vec());
    }
    let path = store_path(app);
    if let Ok(text) = serde_json::to_string_pretty(&serde_json::json!({ "version": 1, "entries": entries })) {
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let temporary = path.with_extension("json.tmp");
        if fs::write(&temporary, format!("{text}\n")).is_ok() {
            if fs::rename(&temporary, &path).is_err() {
                crate::logging::log_error("pastebin", "剪贴板库写入失败");
            }
        }
    }
}

pub fn list_entries(app: &AppHandle) -> Vec<PastebinEntry> {
    load_entries(app)
}

pub fn create_entry(app: &AppHandle, draft: &Value) -> PastebinResult {
    let content = draft.get("content").and_then(Value::as_str).unwrap_or("").to_string();
    if content.trim().is_empty() {
        return PastebinResult::fail("empty");
    }
    if char_len(&content) > CONTENT_LIMIT {
        return PastebinResult::fail("too-large");
    }
    let mut entries = load_entries(app);
    if total_size(&entries) + char_len(&content) > TOTAL_LIMIT {
        return PastebinResult::fail("too-large");
    }
    let now = chrono::Local::now().timestamp_millis();
    let entry = PastebinEntry {
        id: Uuid::new_v4().to_string(),
        title: clean_title(draft.get("title").and_then(Value::as_str), &content),
        content,
        kind: as_kind(draft.get("kind").and_then(Value::as_str)),
        pinned: false,
        created_at: now,
        updated_at: now,
    };
    entries.insert(0, entry.clone());
    persist(app, &entries);
    crate::logging::log_info("pastebin", &format!("新建剪贴「{}」", entry.title));
    PastebinResult::ok(entry)
}

pub fn update_entry(app: &AppHandle, id: &str, patch: &Value) -> PastebinResult {
    let mut entries = load_entries(app);
    let Some(index) = entries.iter().position(|entry| entry.id == id) else {
        return PastebinResult::fail("missing");
    };
    let current = entries[index].clone();
    let next_content = match patch.get("content") {
        Some(Value::String(text)) => text.clone(),
        Some(_) => String::new(),
        None => current.content.clone(),
    };
    if next_content.trim().is_empty() {
        return PastebinResult::fail("empty");
    }
    if char_len(&next_content) > CONTENT_LIMIT {
        return PastebinResult::fail("too-large");
    }
    let next_size = total_size(&entries) - char_len(&current.content) + char_len(&next_content);
    if next_size > TOTAL_LIMIT {
        return PastebinResult::fail("too-large");
    }
    let next_title = match patch.get("title") {
        Some(value) => clean_title(value.as_str(), &next_content),
        None => current.title.clone(),
    };
    let next_kind = match patch.get("kind") {
        Some(value) => as_kind(value.as_str()),
        None => current.kind.clone(),
    };
    let next_pinned = match patch.get("pinned") {
        Some(Value::Bool(flag)) => *flag,
        _ => current.pinned,
    };
    let edited = next_content != current.content || next_title != current.title || next_kind != current.kind;
    let updated = PastebinEntry {
        id: current.id.clone(),
        title: next_title,
        content: next_content,
        kind: next_kind,
        pinned: next_pinned,
        created_at: current.created_at,
        updated_at: if edited { chrono::Local::now().timestamp_millis() } else { current.updated_at },
    };
    entries[index] = updated.clone();
    persist(app, &entries);
    PastebinResult::ok(updated)
}

pub fn delete_entry(app: &AppHandle, id: &str) -> PastebinDeleteResult {
    let mut entries = load_entries(app);
    let Some(index) = entries.iter().position(|entry| entry.id == id) else {
        return PastebinDeleteResult { ok: false, code: Some("missing".into()) };
    };
    let removed = entries.remove(index);
    persist(app, &entries);
    crate::logging::log_info("pastebin", &format!("删除剪贴「{}」", removed.title));
    PastebinDeleteResult { ok: true, code: None }
}

pub fn copy_text(text: &str) -> Result<(), String> {
    let mut clipboard = arboard::Clipboard::new().map_err(|e| e.to_string())?;
    clipboard.set_text(text.to_string()).map_err(|e| e.to_string())
}
