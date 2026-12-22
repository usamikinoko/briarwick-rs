use std::collections::{BTreeMap, BTreeSet, HashMap, VecDeque};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use futures_util::stream::{self, StreamExt};
use serde::Serialize;
use tauri::{AppHandle, Emitter};

use super::cos::{CosClient, CosError, RemoteObject};
use crate::config::CosSyncConfig;

const MTIME_TOLERANCE_MS: i64 = 1500;
const PROGRESS_INTERVAL_MS: u128 = 80;
const SKIP_DIRECTORIES: [&str; 3] = ["$recycle.bin", "system volume information", "node_modules"];

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SyncProgress {
    pub phase: String,
    pub total: usize,
    pub done: usize,
    pub skipped: usize,
    pub failed: usize,
    pub bytes_total: u64,
    pub bytes_done: u64,
    pub current: String,
}

impl Default for SyncProgress {
    fn default() -> Self {
        Self {
            phase: "scanning".into(),
            total: 0,
            done: 0,
            skipped: 0,
            failed: 0,
            bytes_total: 0,
            bytes_done: 0,
            current: String::new(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SyncResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
    pub uploaded: u64,
    pub skipped: u64,
    pub failed: u64,
    pub deleted: u64,
    pub bytes: u64,
    pub elapsed_ms: u64,
}

impl SyncResult {
    fn failure(code: &str, detail: Option<String>, started: Instant) -> Self {
        Self {
            ok: false,
            code: Some(code.into()),
            detail,
            elapsed_ms: started.elapsed().as_millis() as u64,
            ..Default::default()
        }
    }
}

#[derive(Clone)]
struct LocalFile {
    key: String,
    path: String,
    name: String,
    size: u64,
    mtime_ms: i64,
}

fn normalize_prefix(prefix: &str) -> String {
    let trimmed = prefix.trim().trim_start_matches('/').trim_end_matches('/');
    if trimmed.is_empty() { String::new() } else { format!("{trimmed}/") }
}

fn is_empty_config(config: &CosSyncConfig) -> bool {
    config.endpoint.is_empty()
        || config.region.is_empty()
        || config.bucket.is_empty()
        || config.access_key_id.is_empty()
        || config.secret_access_key.is_empty()
}

fn is_note_file(name: &str) -> bool {
    name.to_lowercase().ends_with(".md")
}

#[derive(Clone, Copy)]
enum ScanKind {
    Images,
    Notes,
    Music,
}

fn accepts(kind: ScanKind, name: &str) -> bool {
    match kind {
        ScanKind::Notes => is_note_file(name),
        ScanKind::Music => crate::music::tree::is_audio_name(name),
        ScanKind::Images => crate::library::listing::is_image_name(name),
    }
}

fn content_type_of(name: &str) -> &'static str {
    let ext = name.rsplit_once('.').map(|(_, ext)| ext.to_lowercase()).unwrap_or_default();
    match ext.as_str() {
        "jpg" | "jpeg" => "image/jpeg",
        "png" => "image/png",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "bmp" => "image/bmp",
        "avif" => "image/avif",
        "md" => "text/markdown",
        "mp3" => "audio/mpeg",
        "m4a" => "audio/mp4",
        "wav" => "audio/wav",
        "flac" => "audio/flac",
        "aac" => "audio/aac",
        "ogg" | "oga" | "opus" => "audio/ogg",
        "webm" => "audio/webm",
        _ => "application/octet-stream",
    }
}

fn modified_millis(meta: &std::fs::Metadata) -> i64 {
    meta.modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or(0)
}

fn scan_local(root: &str, prefix: &str, kind: ScanKind) -> Vec<LocalFile> {
    let mut files = Vec::new();
    let mut queue: VecDeque<PathBuf> = VecDeque::new();
    queue.push_back(PathBuf::from(root));
    while let Some(current) = queue.pop_front() {
        let entries = match std::fs::read_dir(&current) {
            Ok(entries) => entries,
            Err(error) => {
                crate::logging::log_warn("sync", &format!("同步无法读取子目录 {}：{error}", current.display()));
                continue;
            }
        };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            let full = current.join(&name);
            let Ok(file_type) = entry.file_type() else { continue };
            if file_type.is_dir() {
                if name.starts_with('.') || SKIP_DIRECTORIES.contains(&name.to_lowercase().as_str()) {
                    continue;
                }
                queue.push_back(full);
                continue;
            }
            if !file_type.is_file() {
                continue;
            }
            if !accepts(kind, &name) {
                continue;
            }
            let Ok(meta) = std::fs::metadata(&full) else { continue };
            let rel = full
                .strip_prefix(root)
                .map(|path| path.to_string_lossy().replace('\\', "/"))
                .unwrap_or_else(|_| name.clone());
            files.push(LocalFile {
                key: format!("{prefix}{rel}"),
                path: full.to_string_lossy().to_string(),
                name,
                size: meta.len(),
                mtime_ms: modified_millis(&meta),
            });
        }
    }
    files
}

fn is_up_to_date(local: &LocalFile, remote: Option<&RemoteObject>) -> bool {
    match remote {
        Some(remote) => remote.size == local.size && remote.last_modified + MTIME_TOLERANCE_MS >= local.mtime_ms,
        None => false,
    }
}

fn emit_progress(app: &AppHandle, progress: &Arc<Mutex<SyncProgress>>, last_emit: &Arc<Mutex<Instant>>, force: bool) {
    if !force {
        let Ok(mut last) = last_emit.lock() else { return };
        if last.elapsed().as_millis() < PROGRESS_INTERVAL_MS {
            return;
        }
        *last = Instant::now();
    } else if let Ok(mut last) = last_emit.lock() {
        *last = Instant::now();
    }
    let snapshot = progress.lock().map(|value| value.clone()).unwrap_or_default();
    let _ = app.emit("sync-progress", &snapshot);
}

fn update_progress(progress: &Arc<Mutex<SyncProgress>>, patch: impl FnOnce(&mut SyncProgress)) {
    if let Ok(mut value) = progress.lock() {
        patch(&mut value);
    }
}

pub async fn run_sync(app: AppHandle, config: CosSyncConfig, scope: String, cancel: Arc<AtomicBool>) -> SyncResult {
    let started = Instant::now();
    let progress = Arc::new(Mutex::new(SyncProgress::default()));
    let last_emit = Arc::new(Mutex::new(Instant::now() - Duration::from_secs(1)));
    let mut counts = SyncResult { ok: true, ..Default::default() };

    if is_empty_config(&config) {
        crate::logging::log_warn("sync", "COS 同步尚未配置，请在设置页填写并确认保存");
        return SyncResult::failure(
            "not-configured",
            Some("COS 同步尚未配置，请在设置页填写并确认保存".into()),
            started,
        );
    }

    let (root, kind, label) = match scope.as_str() {
        "notes" => (crate::config::notes_root_dir(), ScanKind::Notes, "笔记"),
        "journal" => (crate::config::journal_root_dir(), ScanKind::Notes, "日记"),
        "music" => (crate::config::music_root_dir(), ScanKind::Music, "音乐"),
        _ => (crate::config::image_root_dir(), ScanKind::Images, "图片"),
    };
    if root.is_empty() {
        crate::logging::log_warn("sync", &format!("{scope} 同步前未设置根目录"));
        return SyncResult::failure("no-root", None, started);
    }
    if !Path::new(&root).exists() {
        crate::logging::log_warn("sync", &format!("{scope} 同步目录不存在：{root}"));
        return SyncResult::failure("missing-root", None, started);
    }

    let prefix = normalize_prefix(&config.remote_prefix);
    let client = CosClient::new(config.clone());
    let limit = config.skip_size_larger_than;

    update_progress(&progress, |value| {
        value.phase = "scanning".into();
        value.current.clear();
    });
    emit_progress(&app, &progress, &last_emit, true);

    let local_files = scan_local(&root, &prefix, kind);
    crate::logging::log_info(
        "sync",
        &format!("本地扫描完成：{} 个{label}文件，前缀：{}", local_files.len(), if prefix.is_empty() { "桶根目录" } else { &prefix }),
    );

    let oversized: Vec<&LocalFile> = if limit > 0 {
        local_files.iter().filter(|file| file.size as i64 > limit).collect()
    } else {
        Vec::new()
    };
    let candidates: Vec<&LocalFile> = if limit > 0 {
        local_files.iter().filter(|file| file.size as i64 <= limit).collect()
    } else {
        local_files.iter().collect()
    };
    if !oversized.is_empty() {
        crate::logging::log_warn("sync", &format!("{} 个{label}文件超过大小限制，已跳过", oversized.len()));
    }
    if cancel.load(Ordering::SeqCst) {
        return SyncResult::failure("canceled", None, started);
    }

    update_progress(&progress, |value| {
        value.phase = "listing".into();
        value.skipped = oversized.len();
    });
    emit_progress(&app, &progress, &last_emit, true);

    let remote = match client.list(&prefix).await {
        Ok(objects) => objects,
        Err(error) => {
            crate::logging::log_error("sync", &format!("同步失败：{}", error.message));
            update_progress(&progress, |value| value.phase = "failed".into());
            emit_progress(&app, &progress, &last_emit, true);
            let mut result = SyncResult::failure(&error.code, Some(error.message), started);
            result.uploaded = counts.uploaded;
            return result;
        }
    };
    let remote_by_key: HashMap<String, RemoteObject> = remote.iter().cloned().map(|object| (object.key.clone(), object)).collect();

    let pending: Vec<LocalFile> = candidates
        .iter()
        .copied()
        .filter(|file| !is_up_to_date(file, remote_by_key.get(&file.key)))
        .cloned()
        .collect();
    let in_sync = candidates.len() - pending.len();

    if config.generate_folder_object {
        let mut folders: BTreeSet<String> = BTreeSet::new();
        for file in &local_files {
            let segments: Vec<&str> = file.key.split('/').collect();
            let mut cursor = String::new();
            for segment in segments.iter().take(segments.len().saturating_sub(1)) {
                cursor = if cursor.is_empty() { segment.to_string() } else { format!("{cursor}/{segment}") };
                folders.insert(format!("{cursor}/"));
            }
        }
        for folder in folders {
            if cancel.load(Ordering::SeqCst) {
                break;
            }
            if remote_by_key.contains_key(&folder) {
                continue;
            }
            if let Err(error) = client.put_folder(&folder).await {
                crate::logging::log_warn("sync", &format!("目录占位对象 {folder} 写入失败：{}", error.message));
            }
        }
    }

    let bytes_total: u64 = pending.iter().map(|file| file.size).sum();
    let pending_len = pending.len();
    update_progress(&progress, |value| {
        value.phase = "uploading".into();
        value.total = pending_len;
        value.skipped = oversized.len() + in_sync;
        value.bytes_total = bytes_total;
    });
    emit_progress(&app, &progress, &last_emit, true);

    if !pending.is_empty() {
        crate::logging::log_info(
            "sync",
            &format!("开始上传 {pending_len} 个，未变化 {in_sync} 个，跳过 {} 个", oversized.len()),
        );
    }

    let uploaded = Arc::new(Mutex::new(0u64));
    let failed = Arc::new(Mutex::new(0u64));
    let bytes_done = Arc::new(Mutex::new(0u64));
    let concurrency = config.concurrency.clamp(1, 64) as usize;

    let upload_tasks = pending.into_iter().map(|file| {
        let app = app.clone();
        let client = client.clone();
        let cancel = cancel.clone();
        let progress = progress.clone();
        let last_emit = last_emit.clone();
        let uploaded = uploaded.clone();
        let failed = failed.clone();
        let bytes_done = bytes_done.clone();
        async move {
            if cancel.load(Ordering::SeqCst) {
                return;
            }
            let key = file.key.clone();
            let name = file.name.clone();
            let size = file.size;
            let result = match tokio::fs::read(&file.path).await {
                Ok(body) => client.put(&file.key, body, content_type_of(&file.name)).await,
                Err(error) => Err(CosError { code: "failed".into(), message: error.to_string() }),
            };
            match result {
                Ok(()) => {
                    let mut up = uploaded.lock().unwrap_or_else(|e| e.into_inner());
                    *up += 1;
                    let mut done = bytes_done.lock().unwrap_or_else(|e| e.into_inner());
                    *done += size;
                    let up_value = *up;
                    let failed_value = *failed.lock().unwrap_or_else(|e| e.into_inner());
                    let bytes_value = *done;
                    drop(up);
                    drop(done);
                    update_progress(&progress, |value| {
                        value.done = up_value as usize;
                        value.failed = failed_value as usize;
                        value.bytes_done = bytes_value;
                        value.current = name;
                    });
                    emit_progress(&app, &progress, &last_emit, false);
                }
                Err(error) => {
                    let mut fail = failed.lock().unwrap_or_else(|e| e.into_inner());
                    *fail += 1;
                    let failed_value = *fail;
                    drop(fail);
                    crate::logging::log_warn("sync", &format!("上传失败 {key}：{}", error.message));
                    update_progress(&progress, |value| {
                        value.failed = failed_value as usize;
                        value.current = name;
                    });
                    emit_progress(&app, &progress, &last_emit, false);
                }
            }
        }
    });
    stream::iter(upload_tasks).buffer_unordered(concurrency).collect::<Vec<_>>().await;

    counts.uploaded = *uploaded.lock().unwrap_or_else(|e| e.into_inner());
    counts.failed = *failed.lock().unwrap_or_else(|e| e.into_inner());
    counts.bytes = *bytes_done.lock().unwrap_or_else(|e| e.into_inner());

    if cancel.load(Ordering::SeqCst) {
        crate::logging::log_warn("sync", "同步已终止");
        let mut result = SyncResult::failure("canceled", None, started);
        result.uploaded = counts.uploaded;
        result.failed = counts.failed;
        result.bytes = counts.bytes;
        return result;
    }

    if config.delete_remote {
        let local_keys: BTreeSet<String> = local_files.iter().map(|file| file.key.clone()).collect();
        let stale: Vec<RemoteObject> = remote
            .iter()
            .filter(|object| !local_keys.contains(&object.key) && !object.key.ends_with('/'))
            .cloned()
            .collect();
        let share = if remote.is_empty() { 0.0 } else { stale.len() as f64 / remote.len() as f64 * 100.0 };
        if share > config.protect_modify_percentage as f64 {
            crate::logging::log_error(
                "sync",
                &format!(
                    "待删除 {}/{} 个对象（{share:.1}%），超过保护阈值 {}%",
                    stale.len(),
                    remote.len(),
                    config.protect_modify_percentage
                ),
            );
            let mut result = SyncResult::failure(
                "guard",
                Some(format!(
                    "待删除远端 {}/{} 个对象，超过 {}% 保护阈值",
                    stale.len(),
                    remote.len(),
                    config.protect_modify_percentage
                )),
                started,
            );
            result.uploaded = counts.uploaded;
            result.skipped = oversized.len() as u64 + in_sync as u64;
            result.failed = counts.failed;
            result.bytes = counts.bytes;
            return result;
        }

        if !stale.is_empty() {
            let stale_len = stale.len();
            update_progress(&progress, |value| {
                value.phase = "deleting".into();
                value.total = stale_len;
                value.done = 0;
            });
            emit_progress(&app, &progress, &last_emit, true);

            let deleted = Arc::new(Mutex::new(0u64));
            let delete_failed = Arc::new(Mutex::new(0u64));
            let delete_tasks = stale.into_iter().map(|object| {
                let app = app.clone();
                let client = client.clone();
                let cancel = cancel.clone();
                let progress = progress.clone();
                let last_emit = last_emit.clone();
                let deleted = deleted.clone();
                let delete_failed = delete_failed.clone();
                async move {
                    if cancel.load(Ordering::SeqCst) {
                        return;
                    }
                    match client.remove(&object.key).await {
                        Ok(()) => {
                            let mut count = deleted.lock().unwrap_or_else(|e| e.into_inner());
                            *count += 1;
                            let done_value = *count;
                            let failed_value = *delete_failed.lock().unwrap_or_else(|e| e.into_inner());
                            drop(count);
                            update_progress(&progress, |value| {
                                value.done = done_value as usize;
                                value.failed = failed_value as usize;
                                value.current = object.key.clone();
                            });
                            emit_progress(&app, &progress, &last_emit, false);
                        }
                        Err(error) => {
                            let mut fail = delete_failed.lock().unwrap_or_else(|e| e.into_inner());
                            *fail += 1;
                            drop(fail);
                            crate::logging::log_warn("sync", &format!("删除失败 {}：{}", object.key, error.message));
                        }
                    }
                }
            });
            stream::iter(delete_tasks).buffer_unordered(concurrency).collect::<Vec<_>>().await;
            counts.deleted = *deleted.lock().unwrap_or_else(|e| e.into_inner());
            let extra_failed = *delete_failed.lock().unwrap_or_else(|e| e.into_inner());
            counts.failed += extra_failed;
        }
    }

    counts.ok = true;
    counts.skipped = oversized.len() as u64 + in_sync as u64;
    counts.elapsed_ms = started.elapsed().as_millis() as u64;
    update_progress(&progress, |value| {
        value.phase = "done".into();
        value.current.clear();
    });
    emit_progress(&app, &progress, &last_emit, true);
    crate::logging::log_info(
        "sync",
        &format!(
            "同步完成：上传 {}、跳过 {}、删除 {}、失败 {}、耗时 {}ms",
            counts.uploaded, counts.skipped, counts.deleted, counts.failed, counts.elapsed_ms
        ),
    );
    counts
}

#[allow(dead_code)]
fn _unused(_: &BTreeMap<String, String>, _: &str) {}
