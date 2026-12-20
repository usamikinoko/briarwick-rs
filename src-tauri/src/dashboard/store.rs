use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::PathBuf;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::AppHandle;

use super::day::{days_between, today_key};
use crate::paths::data_dir;

const STORE_FILE: &str = "dashboard.json";
const DAYS_LIMIT: i64 = 400;
const TOUCHED_LIMIT: i64 = 45;

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct DayDelta {
    pub net: i64,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct WordsSection {
    pub days: BTreeMap<String, DayDelta>,
    pub files: BTreeMap<String, i64>,
    pub touched: BTreeMap<String, Vec<String>>,
    pub recorded: Vec<String>,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ImagesSection {
    pub days: BTreeMap<String, DayDelta>,
    pub files: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardData {
    pub version: u32,
    pub notes_root: String,
    pub journal_root: String,
    pub image_root: String,
    pub notes: WordsSection,
    pub journal: WordsSection,
    pub images: ImagesSection,
    pub updated_at: i64,
}

impl Default for DashboardData {
    fn default() -> Self {
        Self {
            version: 3,
            notes_root: String::new(),
            journal_root: String::new(),
            image_root: String::new(),
            notes: WordsSection::default(),
            journal: WordsSection::default(),
            images: ImagesSection::default(),
            updated_at: 0,
        }
    }
}

fn store_path(app: &AppHandle) -> PathBuf {
    data_dir(app).join(STORE_FILE)
}

fn normalize_days(value: Option<&Value>) -> BTreeMap<String, DayDelta> {
    let mut days = BTreeMap::new();
    let Some(Value::Object(map)) = value else { return days };
    for (key, value) in map {
        if !is_day_key(key) {
            continue;
        }
        let net = value.get("net").and_then(Value::as_f64).filter(|v| v.is_finite()).map(|v| v.round() as i64);
        if let Some(net) = net {
            days.insert(key.clone(), DayDelta { net });
        }
    }
    days
}

fn is_day_key(key: &str) -> bool {
    key.len() == 10
        && key.as_bytes()[4] == b'-'
        && key.as_bytes()[7] == b'-'
        && key.chars().enumerate().all(|(index, ch)| index == 4 || index == 7 || ch.is_ascii_digit())
}

fn normalize_files(value: Option<&Value>) -> BTreeMap<String, i64> {
    let mut files = BTreeMap::new();
    let Some(Value::Object(map)) = value else { return files };
    for (path, value) in map {
        if let Some(words) = value.as_f64().filter(|v| v.is_finite() && *v >= 0.0) {
            files.insert(path.clone(), words.round() as i64);
        }
    }
    files
}

fn normalize_touched(value: Option<&Value>) -> BTreeMap<String, Vec<String>> {
    let mut touched = BTreeMap::new();
    let Some(Value::Object(map)) = value else { return touched };
    for (key, value) in map {
        if !is_day_key(key) {
            continue;
        }
        let Some(items) = value.as_array() else { continue };
        let mut unique = BTreeSet::new();
        let mut paths = Vec::new();
        for item in items {
            if let Some(text) = item.as_str() {
                if unique.insert(text.to_string()) {
                    paths.push(text.to_string());
                }
            }
        }
        if !paths.is_empty() {
            touched.insert(key.clone(), paths);
        }
    }
    touched
}

fn string_array(value: Option<&Value>) -> Vec<String> {
    value
        .and_then(Value::as_array)
        .map(|items| items.iter().filter_map(|item| item.as_str().map(str::to_string)).collect())
        .unwrap_or_default()
}

fn normalize_section(value: Option<&Value>) -> WordsSection {
    let mut recorded = Vec::new();
    let mut seen = BTreeSet::new();
    for key in string_array(value.and_then(|v| v.get("recorded"))) {
        if is_day_key(&key) && seen.insert(key.clone()) {
            recorded.push(key);
        }
    }
    WordsSection {
        days: normalize_days(value.and_then(|v| v.get("days"))),
        files: normalize_files(value.and_then(|v| v.get("files"))),
        touched: normalize_touched(value.and_then(|v| v.get("touched"))),
        recorded,
    }
}

pub fn normalize(raw: &Value) -> DashboardData {
    let notes = normalize_section(raw.get("notes"));
    let journal = normalize_section(raw.get("journal"));
    let images = ImagesSection {
        days: normalize_days(raw.get("images").and_then(|v| v.get("days"))),
        files: string_array(raw.get("images").and_then(|v| v.get("files"))),
    };
    DashboardData {
        version: 3,
        notes_root: raw.get("notesRoot").and_then(Value::as_str).unwrap_or("").to_string(),
        journal_root: raw.get("journalRoot").and_then(Value::as_str).unwrap_or("").to_string(),
        image_root: raw.get("imageRoot").and_then(Value::as_str).unwrap_or("").to_string(),
        notes,
        journal,
        images,
        updated_at: raw.get("updatedAt").and_then(Value::as_f64).filter(|v| v.is_finite()).map(|v| v as i64).unwrap_or(0),
    }
}

pub fn read_dashboard(app: &AppHandle) -> DashboardData {
    let path = store_path(app);
    fs::read_to_string(path)
        .ok()
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .map(|value| normalize(&value))
        .unwrap_or_default()
}

fn prune_dashboard(data: DashboardData) -> DashboardData {
    let today = today_key();
    let within = |key: &str, limit: i64| days_between(key, &today).map(|days| days <= limit).unwrap_or(false);
    let prune_section = |section: WordsSection| -> WordsSection {
        WordsSection {
            days: section.days.into_iter().filter(|(key, _)| within(key, DAYS_LIMIT)).collect(),
            files: section.files,
            touched: section.touched.into_iter().filter(|(key, _)| within(key, TOUCHED_LIMIT)).collect(),
            recorded: section.recorded.into_iter().filter(|key| within(key, DAYS_LIMIT)).collect(),
        }
    };
    DashboardData {
        notes: prune_section(data.notes),
        journal: prune_section(data.journal),
        images: ImagesSection {
            days: data.images.days.into_iter().filter(|(key, _)| within(key, DAYS_LIMIT)).collect(),
            files: data.images.files,
        },
        ..data
    }
}

pub fn write_dashboard(app: &AppHandle, data: DashboardData) {
    let path = store_path(app);
    let pruned = prune_dashboard(data);
    let Ok(text) = serde_json::to_string(&pruned) else { return };
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let temporary = path.with_extension("json.tmp");
    if fs::write(&temporary, format!("{text}\n")).is_ok() {
        let _ = fs::rename(&temporary, &path);
    }
}
