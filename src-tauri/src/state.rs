use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::AppHandle;

use crate::paths::data_dir;

pub const DEFAULT_PRIMARY_COLOR: &str = "0 0% 41%";
pub const EDITOR_WIDTH_MIN: i64 = 720;
pub const EDITOR_WIDTH_MAX: i64 = 880;
pub const EDITOR_WIDTH_STEP: i64 = 20;
pub const IMAGE_HEIGHT_MIN: i64 = 120;
pub const IMAGE_HEIGHT_MAX: i64 = 640;
pub const IMAGE_HEIGHT_STEP: i64 = 20;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct UsageState {
    pub page: String,
    pub sidebar_collapsed: bool,
    pub image_dir: String,
    pub card_size: i64,
    pub sort: String,
    pub layout: String,
    pub settings_section: String,
    pub theme: String,
    pub primary_color: String,
    pub markdown_theme: String,
    pub notes_font_size: i64,
    pub journal_font_size: i64,
    pub music_fade: bool,
    pub music_volume: i64,
    pub outline: bool,
    pub line_numbers: bool,
    pub blank_line_height: bool,
    pub editor_width: i64,
    pub editor_stats: bool,
    pub tree_words: bool,
    pub note_hotkeys: BTreeMap<String, String>,
    pub image_max_height: i64,
    pub notes_sort: String,
    pub journal_sort: String,
    pub notes_image_layout: bool,
    pub journal_image_layout: bool,
    pub notes_tabs: Vec<String>,
    pub notes_active: String,
    pub journal_tabs: Vec<String>,
    pub journal_active: String,
    pub dashboard_auto: bool,
    pub dash_cards: bool,
    pub dash_recent: bool,
    pub dash_heat: bool,
}

impl Default for UsageState {
    fn default() -> Self {
        Self {
            page: "dashboard".into(),
            sidebar_collapsed: false,
            image_dir: String::new(),
            card_size: 2,
            sort: "name-asc".into(),
            layout: "grid".into(),
            settings_section: "image".into(),
            theme: "light".into(),
            primary_color: DEFAULT_PRIMARY_COLOR.into(),
            markdown_theme: "default".into(),
            notes_font_size: 14,
            journal_font_size: 14,
            music_fade: false,
            music_volume: 100,
            outline: true,
            line_numbers: true,
            blank_line_height: false,
            editor_width: EDITOR_WIDTH_MIN,
            editor_stats: true,
            tree_words: true,
            note_hotkeys: BTreeMap::new(),
            image_max_height: 320,
            notes_sort: "name-asc".into(),
            journal_sort: "name-asc".into(),
            notes_image_layout: true,
            journal_image_layout: true,
            notes_tabs: Vec::new(),
            notes_active: String::new(),
            journal_tabs: Vec::new(),
            journal_active: String::new(),
            dashboard_auto: true,
            dash_cards: true,
            dash_recent: true,
            dash_heat: true,
        }
    }
}

static CACHE: Mutex<Option<UsageState>> = Mutex::new(None);

fn state_path(app: &AppHandle) -> PathBuf {
    data_dir(app).join("ui-state.json")
}

fn string_of(value: Option<&Value>, fallback: &str) -> String {
    match value {
        Some(Value::String(text)) => text.clone(),
        _ => fallback.to_string(),
    }
}

fn bool_of(value: Option<&Value>, fallback: bool) -> bool {
    match value {
        Some(Value::Bool(flag)) => *flag,
        _ => fallback,
    }
}

fn number_of(value: Option<&Value>) -> Option<f64> {
    match value {
        Some(Value::Number(number)) => number.as_f64(),
        Some(Value::String(text)) => text.trim().parse::<f64>().ok(),
        _ => None,
    }
}

fn card_size(value: Option<&Value>) -> i64 {
    match number_of(value) {
        Some(parsed) if parsed.is_finite() => (parsed.round() as i64).clamp(0, 5).max(2),
        _ => 2,
    }
}

fn sort_of(value: Option<&Value>) -> String {
    let text = string_of(value, "name-asc");
    match text.as_str() {
        "name-asc" | "name-desc" | "count-asc" | "count-desc" => text,
        _ => "name-asc".into(),
    }
}

fn layout_of(value: Option<&Value>) -> String {
    match string_of(value, "grid").as_str() {
        "masonry" => "masonry".into(),
        _ => "grid".into(),
    }
}

fn section_of(value: Option<&Value>) -> String {
    let text = string_of(value, "image");
    match text.as_str() {
        "general" | "appearance" | "image" | "imaging" | "notes" | "journal" | "music"
        | "pastebin" | "logs" | "dashboard" => text,
        _ => "image".into(),
    }
}

fn theme_of(value: Option<&Value>) -> String {
    match string_of(value, "light").as_str() {
        "dark" => "dark".into(),
        _ => "light".into(),
    }
}

fn primary_color_of(value: Option<&Value>) -> String {
    let raw = match value {
        Some(Value::String(text)) => text.trim().chars().take(24).collect::<String>(),
        _ => return DEFAULT_PRIMARY_COLOR.into(),
    };
    let parts: Vec<&str> = raw.split_whitespace().collect();
    if parts.len() != 3 || !parts[1].ends_with('%') || !parts[2].ends_with('%') {
        return DEFAULT_PRIMARY_COLOR.into();
    }
    let parse_part = |text: &str, percent: bool| -> Option<i64> {
        let cleaned = if percent { text.trim_end_matches('%') } else { text };
        cleaned.parse::<i64>().ok()
    };
    let h = parse_part(parts[0], false);
    let s = parse_part(parts[1], true);
    let l = parse_part(parts[2], true);
    match (h, s, l) {
        (Some(h), Some(s), Some(l))
            if (0..=360).contains(&h) && (0..=100).contains(&s) && (0..=100).contains(&l) =>
        {
            format!("{h} {s}% {l}%")
        }
        _ => DEFAULT_PRIMARY_COLOR.into(),
    }
}

fn markdown_theme_of(value: Option<&Value>) -> String {
    let text = match value {
        Some(Value::String(text)) => text.trim().to_lowercase().chars().take(24).collect::<String>(),
        _ => return "default".into(),
    };
    if !text.is_empty()
        && text
            .chars()
            .all(|ch| ch.is_ascii_lowercase() || ch.is_ascii_digit() || ch == '-')
    {
        text
    } else {
        "default".into()
    }
}

fn clamp_value(value: Option<&Value>, fallback: i64, min: i64, max: i64) -> i64 {
    match number_of(value) {
        Some(parsed) if parsed.is_finite() => (parsed.round() as i64).clamp(min, max),
        _ => fallback,
    }
}

fn clamp_step(value: Option<&Value>, fallback: i64, min: i64, max: i64, step: i64) -> i64 {
    match number_of(value) {
        Some(parsed) if parsed.is_finite() => {
            let stepped = (parsed / step as f64).round() as i64 * step;
            stepped.clamp(min, max)
        }
        _ => fallback,
    }
}

fn hotkeys_of(value: Option<&Value>) -> BTreeMap<String, String> {
    let mut table = BTreeMap::new();
    if let Some(Value::Object(map)) = value {
        for (id, chord) in map {
            if table.len() >= 40 {
                break;
            }
            if let Some(Value::String(text)) = Some(chord) {
                if text.chars().count() <= 40 {
                    table.insert(id.chars().take(24).collect(), text.clone());
                }
            }
        }
    }
    table
}

fn note_sort_of(value: Option<&Value>, fallback: &str) -> String {
    match string_of(value, fallback).as_str() {
        "name-desc" => "name-desc".into(),
        _ => "name-asc".into(),
    }
}

fn tabs_of(value: Option<&Value>) -> Vec<String> {
    let mut paths = Vec::new();
    let mut seen = std::collections::HashSet::new();
    if let Some(Value::Array(items)) = value {
        for item in items {
            if let Value::String(text) = item {
                let path: String = text.trim().chars().take(1024).collect();
                if path.is_empty() {
                    continue;
                }
                let key = path.to_lowercase();
                if seen.insert(key) {
                    paths.push(path);
                    if paths.len() >= 32 {
                        break;
                    }
                }
            }
        }
    }
    paths
}

fn path_of(value: Option<&Value>) -> String {
    match value {
        Some(Value::String(text)) => text.trim().chars().take(1024).collect(),
        _ => String::new(),
    }
}

fn normalize(raw: &Value) -> UsageState {
    let defaults = UsageState::default();
    let get = |key: &str| raw.get(key);
    let page_raw = match get("page") {
        Some(Value::String(text)) => text.trim().chars().take(40).collect::<String>(),
        _ => String::new(),
    };
    let page = if page_raw.is_empty() { defaults.page.clone() } else { page_raw };

    UsageState {
        page,
        sidebar_collapsed: bool_of(get("sidebarCollapsed"), false),
        image_dir: crate::config::normalize_directory(&string_of(get("imageDir"), "")),
        card_size: card_size(get("cardSize")),
        sort: sort_of(get("sort")),
        layout: layout_of(get("layout")),
        settings_section: section_of(get("settingsSection")),
        theme: theme_of(get("theme")),
        primary_color: primary_color_of(get("primaryColor")),
        markdown_theme: markdown_theme_of(get("markdownTheme")),
        notes_font_size: clamp_value(get("notesFontSize"), 14, 12, 24),
        journal_font_size: clamp_value(get("journalFontSize"), 14, 12, 24),
        music_fade: bool_of(get("musicFade"), defaults.music_fade),
        music_volume: clamp_value(get("musicVolume"), defaults.music_volume, 0, 100),
        outline: bool_of(get("outline"), defaults.outline),
        line_numbers: bool_of(get("lineNumbers"), defaults.line_numbers),
        blank_line_height: bool_of(get("blankLineHeight"), defaults.blank_line_height),
        editor_width: clamp_step(
            get("editorWidth"),
            defaults.editor_width,
            EDITOR_WIDTH_MIN,
            EDITOR_WIDTH_MAX,
            EDITOR_WIDTH_STEP,
        ),
        editor_stats: bool_of(get("editorStats"), defaults.editor_stats),
        tree_words: bool_of(get("treeWords"), defaults.tree_words),
        note_hotkeys: hotkeys_of(get("noteHotkeys")),
        image_max_height: clamp_step(
            get("imageMaxHeight"),
            defaults.image_max_height,
            IMAGE_HEIGHT_MIN,
            IMAGE_HEIGHT_MAX,
            IMAGE_HEIGHT_STEP,
        ),
        notes_sort: note_sort_of(get("notesSort"), &defaults.notes_sort),
        journal_sort: note_sort_of(get("journalSort"), &defaults.journal_sort),
        notes_image_layout: bool_of(get("notesImageLayout"), defaults.notes_image_layout),
        journal_image_layout: bool_of(get("journalImageLayout"), defaults.journal_image_layout),
        notes_tabs: tabs_of(get("notesTabs")),
        notes_active: path_of(get("notesActive")),
        journal_tabs: tabs_of(get("journalTabs")),
        journal_active: path_of(get("journalActive")),
        dashboard_auto: bool_of(get("dashboardAuto"), defaults.dashboard_auto),
        dash_cards: bool_of(get("dashCards"), defaults.dash_cards),
        dash_recent: bool_of(get("dashRecent"), defaults.dash_recent),
        dash_heat: bool_of(get("dashHeat"), defaults.dash_heat),
    }
}

pub fn read_usage_state(app: &AppHandle) -> UsageState {
    if let Ok(guard) = CACHE.lock() {
        if let Some(state) = guard.as_ref() {
            return state.clone();
        }
    }
    let path = state_path(app);
    let state = fs::read_to_string(&path)
        .ok()
        .and_then(|text| serde_json::from_str::<Value>(&text).ok())
        .map(|value| normalize(&value))
        .unwrap_or_default();
    if let Ok(mut guard) = CACHE.lock() {
        *guard = Some(state.clone());
    }
    state
}

pub fn save_usage_state(app: &AppHandle, input: &Value) -> UsageState {
    let base = read_usage_state(app);
    let mut merged = serde_json::to_value(&base).unwrap_or(Value::Object(Default::default()));
    if let (Some(target), Some(patch)) = (merged.as_object_mut(), input.as_object())
    {
        for (key, value) in patch {
            target.insert(key.clone(), value.clone());
        }
    }
    let state = normalize(&merged);
    if let Ok(mut guard) = CACHE.lock() {
        *guard = Some(state.clone());
    }
    let path = state_path(app);
    if let Ok(text) = serde_json::to_string_pretty(&state) {
        if let Some(parent) = path.parent() {
            let _ = fs::create_dir_all(parent);
        }
        let temporary = path.with_extension("json.tmp");
        if fs::write(&temporary, format!("{text}\n")).is_ok() {
            let _ = fs::rename(&temporary, &path);
        }
    }
    state
}
