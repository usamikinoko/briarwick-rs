use std::collections::BTreeMap;
use std::fs;
use std::path::PathBuf;
use std::str::FromStr;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use serde_yaml::Value;
use yaml_edit::path::YamlPath;

use crate::paths::app_root_dir;

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CosSyncConfig {
    pub endpoint: String,
    pub region: String,
    pub bucket: String,
    pub access_key_id: String,
    pub secret_access_key: String,
    pub remote_prefix: String,
    pub force_path_style: bool,
    pub generate_folder_object: bool,
    pub concurrency: u32,
    pub skip_size_larger_than: i64,
    pub delete_remote: bool,
    pub protect_modify_percentage: u32,
}

impl Default for CosSyncConfig {
    fn default() -> Self {
        Self {
            endpoint: String::new(),
            region: String::new(),
            bucket: String::new(),
            access_key_id: String::new(),
            secret_access_key: String::new(),
            remote_prefix: String::new(),
            force_path_style: false,
            generate_folder_object: false,
            concurrency: 5,
            skip_size_larger_than: -1,
            delete_remote: false,
            protect_modify_percentage: 100,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImageConfig {
    pub root_dir: String,
    pub max_upload_bytes: i64,
    pub sync: CosSyncConfig,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImagingConfig {
    pub download_dir: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotesConfig {
    pub root_dir: String,
    pub sync: CosSyncConfig,
}

pub type JournalConfig = NotesConfig;
pub type MusicConfig = NotesConfig;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WindowConfig {
    pub maximize: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppConfig {
    pub name: String,
    pub version: String,
    pub window: WindowConfig,
    pub image: ImageConfig,
    pub imaging: ImagingConfig,
    pub notes: NotesConfig,
    pub journal: JournalConfig,
    pub music: MusicConfig,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self {
            name: "Briarwick".into(),
            version: "0.0.1".into(),
            window: WindowConfig { maximize: true },
            image: ImageConfig {
                root_dir: String::new(),
                max_upload_bytes: 2 * 1024 * 1024,
                sync: CosSyncConfig::default(),
            },
            imaging: ImagingConfig { download_dir: String::new() },
            notes: NotesConfig { root_dir: String::new(), sync: CosSyncConfig::default() },
            journal: NotesConfig { root_dir: String::new(), sync: CosSyncConfig::default() },
            music: NotesConfig { root_dir: String::new(), sync: CosSyncConfig::default() },
        }
    }
}

#[derive(Debug, Clone, Default, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct CosSyncPatch {
    pub endpoint: Option<String>,
    pub region: Option<String>,
    pub bucket: Option<String>,
    pub access_key_id: Option<String>,
    pub secret_access_key: Option<String>,
    pub remote_prefix: Option<String>,
    pub force_path_style: Option<bool>,
    pub generate_folder_object: Option<bool>,
    pub concurrency: Option<i64>,
    pub skip_size_larger_than: Option<i64>,
    pub delete_remote: Option<bool>,
    pub protect_modify_percentage: Option<i64>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImagePatch {
    pub root_dir: Option<String>,
    pub max_upload_bytes: Option<i64>,
    pub sync: Option<CosSyncPatch>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ImagingPatch {
    pub download_dir: Option<String>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotesPatch {
    pub root_dir: Option<String>,
    pub sync: Option<CosSyncPatch>,
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppConfigPatch {
    pub image: Option<ImagePatch>,
    pub imaging: Option<ImagingPatch>,
    pub notes: Option<NotesPatch>,
    pub journal: Option<NotesPatch>,
    pub music: Option<NotesPatch>,
}

static CACHE: Mutex<Option<AppConfig>> = Mutex::new(None);

fn config_path() -> PathBuf {
    app_root_dir().join("config.yaml")
}

fn example_path() -> PathBuf {
    app_root_dir().join("config.example.yaml")
}

pub fn normalize_directory(value: &str) -> String {
    let trimmed = value.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let stripped = trimmed.trim_end_matches(['\\', '/']);
    if stripped.is_empty() {
        return String::new();
    }
    let bytes = stripped.as_bytes();
    if bytes.len() == 2 && bytes[0].is_ascii_alphabetic() && bytes[1] == b':' {
        return format!("{stripped}\\");
    }
    stripped.to_string()
}

fn as_text(value: Option<&Value>, fallback: &str) -> String {
    match value {
        Some(Value::String(text)) if !text.trim().is_empty() => text.trim().to_string(),
        _ => fallback.to_string(),
    }
}

fn as_trimmed_text(value: Option<&Value>, fallback: &str) -> String {
    match value {
        Some(Value::String(text)) => text.trim().to_string(),
        _ => fallback.to_string(),
    }
}

fn as_flag(value: Option<&Value>, fallback: bool) -> bool {
    match value {
        Some(Value::Bool(flag)) => *flag,
        _ => fallback,
    }
}

fn as_number(value: Option<&Value>) -> Option<f64> {
    match value {
        Some(Value::Number(number)) => number.as_f64(),
        Some(Value::String(text)) => text.trim().parse::<f64>().ok(),
        _ => None,
    }
}

fn as_int(value: Option<&Value>, fallback: i64, min: i64, max: i64) -> i64 {
    match as_number(value) {
        Some(parsed) if parsed.is_finite() => (parsed.round() as i64).clamp(min, max),
        _ => fallback,
    }
}

fn sync_string(value: Option<&Value>, fallback: &str) -> String {
    match value {
        Some(Value::String(text)) => text.trim().to_string(),
        _ => fallback.to_string(),
    }
}

fn normalize_sync(value: Option<&Value>, fallback: &CosSyncConfig) -> CosSyncConfig {
    let empty = Value::Mapping(Default::default());
    let source = match value {
        Some(Value::Mapping(map)) => map,
        _ => match &empty {
            Value::Mapping(map) => map,
            _ => unreachable!(),
        },
    };
    let get = |key: &str| source.get(Value::String(key.to_string()));
    let raw_limit = as_number(get("skipSizeLargerThan"));
    let skip_limit = match raw_limit {
        Some(number) if number < 0.0 => -1,
        _ => as_int(get("skipSizeLargerThan"), fallback.skip_size_larger_than, 1024, i64::MAX / 2),
    };

    CosSyncConfig {
        endpoint: sync_string(get("endpoint"), &fallback.endpoint),
        region: sync_string(get("region"), &fallback.region),
        bucket: sync_string(get("bucket"), &fallback.bucket),
        access_key_id: sync_string(get("accessKeyId"), &fallback.access_key_id),
        secret_access_key: sync_string(get("secretAccessKey"), &fallback.secret_access_key),
        remote_prefix: as_trimmed_text(get("remotePrefix"), &fallback.remote_prefix),
        force_path_style: as_flag(get("forcePathStyle"), fallback.force_path_style),
        generate_folder_object: as_flag(get("generateFolderObject"), fallback.generate_folder_object),
        concurrency: as_int(get("concurrency"), fallback.concurrency as i64, 1, 64) as u32,
        skip_size_larger_than: skip_limit,
        delete_remote: as_flag(get("deleteRemote"), fallback.delete_remote),
        protect_modify_percentage: as_int(
            get("protectModifyPercentage"),
            fallback.protect_modify_percentage as i64,
            0,
            100,
        ) as u32,
    }
}

fn map_get<'a>(value: Option<&'a Value>, key: &str) -> Option<&'a Value> {
    value.and_then(|v| v.as_mapping()).and_then(|m| m.get(Value::String(key.to_string())))
}

fn normalize(raw: &Value) -> AppConfig {
    let defaults = AppConfig::default();
    let map = raw.as_mapping();
    let root = |key: &str| map.and_then(|m| m.get(Value::String(key.to_string())));
    let window = root("window");
    let image = root("image");
    let imaging = root("imaging");
    let notes = root("notes");
    let journal = root("journal");
    let music = root("music");
    let legacy_sync = root("sync");

    AppConfig {
        name: as_text(root("name"), &defaults.name),
        version: as_text(root("version"), &defaults.version),
        window: WindowConfig {
            maximize: as_flag(map_get(window, "maximize"), defaults.window.maximize),
        },
        image: ImageConfig {
            root_dir: normalize_directory(match map_get(image, "rootDir") {
                Some(Value::String(text)) => text,
                _ => "",
            }),
            max_upload_bytes: as_int(
                map_get(image, "maxUploadBytes"),
                defaults.image.max_upload_bytes,
                1024,
                1024 * 1024 * 1024,
            ),
            sync: normalize_sync(
                map_get(image, "sync").or(legacy_sync),
                &defaults.image.sync,
            ),
        },
        imaging: ImagingConfig {
            download_dir: normalize_directory(match map_get(imaging, "downloadDir") {
                Some(Value::String(text)) => text,
                _ => "",
            }),
        },
        notes: NotesConfig {
            root_dir: normalize_directory(match map_get(notes, "rootDir") {
                Some(Value::String(text)) => text,
                _ => "",
            }),
            sync: normalize_sync(map_get(notes, "sync"), &defaults.notes.sync),
        },
        journal: NotesConfig {
            root_dir: normalize_directory(match map_get(journal, "rootDir") {
                Some(Value::String(text)) => text,
                _ => "",
            }),
            sync: normalize_sync(map_get(journal, "sync"), &defaults.journal.sync),
        },
        music: NotesConfig {
            root_dir: normalize_directory(match map_get(music, "rootDir") {
                Some(Value::String(text)) => text,
                _ => "",
            }),
            sync: normalize_sync(map_get(music, "sync"), &defaults.music.sync),
        },
    }
}

fn seed_from_example(target: &PathBuf) {
    let example = example_path();
    if !example.exists() {
        return;
    }
    if fs::copy(&example, target).is_ok() {
        crate::logging::log_info("config", "已从 config.example.yaml 生成 config.yaml");
    } else {
        crate::logging::log_warn("config", "config.yaml 缺失且无法生成，改用默认配置");
    }
}

pub fn load_app_config() -> AppConfig {
    if let Ok(guard) = CACHE.lock() {
        if let Some(config) = guard.as_ref() {
            return config.clone();
        }
    }

    let path = config_path();
    if !path.exists() {
        seed_from_example(&path);
        if !path.exists() {
            let config = AppConfig::default();
            if let Ok(mut guard) = CACHE.lock() {
                *guard = Some(config.clone());
            }
            return config;
        }
    }

    let config = match fs::read_to_string(&path)
        .ok()
        .and_then(|text| serde_yaml::from_str::<Value>(&text).ok())
    {
        Some(raw) => normalize(&raw),
        None => {
            crate::logging::log_warn("config", "config.yaml 解析失败，已用默认配置");
            AppConfig::default()
        }
    };

    if let Ok(mut guard) = CACHE.lock() {
        *guard = Some(config.clone());
    }
    config
}

fn sync_patch_to_value(base: &CosSyncConfig, patch: &CosSyncPatch) -> CosSyncConfig {
    let merged = serde_json::to_value(base).unwrap_or_default();
    let patch_value = serde_json::to_value(patch).unwrap_or_default();
    let mut map: BTreeMap<String, serde_json::Value> = serde_json::from_value(merged).unwrap_or_default();
    if let Some(patch_map) = patch_value.as_object() {
        for (key, value) in patch_map {
            if !value.is_null() {
                map.insert(key.clone(), value.clone());
            }
        }
    }
    let value = serde_json::to_value(map).unwrap_or_default();
    let yaml = serde_yaml::to_value(value).unwrap_or(Value::Null);
    normalize_sync(Some(&yaml), base)
}

fn set_sync_path(doc: &yaml_edit::Document, section: &str, sync: &CosSyncConfig) -> Result<(), String> {
    macro_rules! set {
        ($key:expr, $value:expr) => {
            doc.try_set_path(&format!("{section}.sync.{}", $key), $value)
                .map_err(|e| format!("{e:?}"))?
        };
    }
    set!("endpoint", &sync.endpoint);
    set!("region", &sync.region);
    set!("bucket", &sync.bucket);
    set!("accessKeyId", &sync.access_key_id);
    set!("secretAccessKey", &sync.secret_access_key);
    set!("remotePrefix", &sync.remote_prefix);
    set!("forcePathStyle", &sync.force_path_style);
    set!("generateFolderObject", &sync.generate_folder_object);
    set!("concurrency", &(sync.concurrency as i64));
    set!("skipSizeLargerThan", &sync.skip_size_larger_than);
    set!("deleteRemote", &sync.delete_remote);
    set!("protectModifyPercentage", &(sync.protect_modify_percentage as i64));
    Ok(())
}

pub fn save_app_config(patch: AppConfigPatch) -> Result<AppConfig, String> {
    let path = config_path();
    let current = load_app_config();

    let text = fs::read_to_string(&path).unwrap_or_default();
    let doc = match yaml_edit::Document::from_str(&text) {
        Ok(doc) if doc.as_mapping().is_some() => doc,
        _ => {
            let fallback = serde_yaml::to_string(&current).map_err(|e| e.to_string())?;
            yaml_edit::Document::from_str(&fallback).map_err(|e| format!("{e:?}"))?
        }
    };

    let mut touched_sync = false;

    if let Some(image) = &patch.image {
        if let Some(root) = &image.root_dir {
            doc.try_set_path("image.rootDir", normalize_directory(root))
                .map_err(|e| format!("{e:?}"))?;
        }
        if let Some(limit) = image.max_upload_bytes {
            doc.try_set_path("image.maxUploadBytes", limit.clamp(1024, 1024 * 1024 * 1024))
                .map_err(|e| format!("{e:?}"))?;
        }
        if let Some(sync_patch) = &image.sync {
            let sync = sync_patch_to_value(&current.image.sync, sync_patch);
            set_sync_path(&doc, "image", &sync)?;
            touched_sync = true;
        }
    }

    if let Some(imaging) = &patch.imaging {
        if let Some(dir) = &imaging.download_dir {
            doc.try_set_path("imaging.downloadDir", normalize_directory(dir))
                .map_err(|e| format!("{e:?}"))?;
        }
    }

    if let Some(notes) = &patch.notes {
        if let Some(root) = &notes.root_dir {
            doc.try_set_path("notes.rootDir", normalize_directory(root))
                .map_err(|e| format!("{e:?}"))?;
        }
        if let Some(sync_patch) = &notes.sync {
            let sync = sync_patch_to_value(&current.notes.sync, sync_patch);
            set_sync_path(&doc, "notes", &sync)?;
            touched_sync = true;
        }
    }

    if let Some(journal) = &patch.journal {
        if let Some(root) = &journal.root_dir {
            doc.try_set_path("journal.rootDir", normalize_directory(root))
                .map_err(|e| format!("{e:?}"))?;
        }
        if let Some(sync_patch) = &journal.sync {
            let sync = sync_patch_to_value(&current.journal.sync, sync_patch);
            set_sync_path(&doc, "journal", &sync)?;
            touched_sync = true;
        }
    }

    if let Some(music) = &patch.music {
        if let Some(root) = &music.root_dir {
            doc.try_set_path("music.rootDir", normalize_directory(root))
                .map_err(|e| format!("{e:?}"))?;
        }
        if let Some(sync_patch) = &music.sync {
            let sync = sync_patch_to_value(&current.music.sync, sync_patch);
            set_sync_path(&doc, "music", &sync)?;
            touched_sync = true;
        }
    }

    if touched_sync {
        if let Some(mapping) = doc.as_mapping() {
            mapping.remove("sync");
        }
    }

    let output = doc.to_string();
    if let Some(parent) = path.parent() {
        let _ = fs::create_dir_all(parent);
    }
    let temporary = path.with_extension("yaml.tmp");
    fs::write(&temporary, output).map_err(|e| e.to_string())?;
    fs::rename(&temporary, &path).map_err(|e| e.to_string())?;

    let parsed = fs::read_to_string(&path)
        .ok()
        .and_then(|text| serde_yaml::from_str::<Value>(&text).ok())
        .map(|raw| normalize(&raw))
        .unwrap_or_else(|| current.clone());

    if let Ok(mut guard) = CACHE.lock() {
        *guard = Some(parsed.clone());
    }
    crate::logging::log_info(
        "config",
        &format!(
            "配置已更新，图库资源目录 {}",
            if parsed.image.root_dir.is_empty() { "（未配置）" } else { &parsed.image.root_dir }
        ),
    );
    Ok(parsed)
}

pub fn refresh_app_config() -> AppConfig {
    if let Ok(mut guard) = CACHE.lock() {
        *guard = None;
    }
    load_app_config()
}

pub fn image_root_dir() -> String {
    load_app_config().image.root_dir
}

pub fn notes_root_dir() -> String {
    load_app_config().notes.root_dir
}

pub fn journal_root_dir() -> String {
    load_app_config().journal.root_dir
}

pub fn music_root_dir() -> String {
    load_app_config().music.root_dir
}

pub fn imaging_download_dir() -> String {
    load_app_config().imaging.download_dir
}

pub fn scope_root(scope: &str) -> String {
    match scope {
        "journal" => journal_root_dir(),
        "notes" => notes_root_dir(),
        "music" => music_root_dir(),
        _ => image_root_dir(),
    }
}

pub fn sync_config(scope: &str) -> CosSyncConfig {
    let config = load_app_config();
    match scope {
        "notes" => config.notes.sync,
        "journal" => config.journal.sync,
        "music" => config.music.sync,
        _ => config.image.sync,
    }
}
