use serde_json::Value;
use tauri::{AppHandle, Emitter, State};

use crate::app_state::AppState;
use crate::changelog::{load_changelog, ChangelogDay};
use crate::config::{load_app_config, save_app_config, AppConfig, AppConfigPatch};
use crate::logging::{prune_logs, read_day_logs, report_log, LogEntry, LogPruneResult, LogReport};
use crate::pastebin as paste_store;
use crate::state::{read_usage_state, save_usage_state, UsageState};

#[tauri::command]
pub fn app_config_get() -> AppConfig {
    load_app_config()
}

#[tauri::command]
pub fn app_config_update(app: AppHandle, patch: AppConfigPatch) -> Result<AppConfig, String> {
    let config = save_app_config(patch)?;
    let _ = app.emit("app-config-changed", &config);
    Ok(config)
}

#[tauri::command]
pub fn app_changelog_get() -> Vec<ChangelogDay> {
    load_changelog()
}

#[tauri::command]
pub fn usage_read(app: AppHandle) -> UsageState {
    read_usage_state(&app)
}

#[tauri::command]
pub fn usage_save(app: AppHandle, state: Value) -> UsageState {
    save_usage_state(&app, &state)
}

#[tauri::command]
pub fn logs_read() -> Vec<LogEntry> {
    read_day_logs()
}

#[tauri::command]
pub fn logs_report(input: LogReport) {
    report_log(input);
}

#[tauri::command]
pub fn logs_prune() -> LogPruneResult {
    prune_logs(crate::logging::LOG_KEEP_DAYS)
}

#[tauri::command]
pub fn pastebin_list(app: AppHandle) -> Vec<paste_store::PastebinEntry> {
    paste_store::list_entries(&app)
}

#[tauri::command]
pub fn pastebin_create(app: AppHandle, draft: Value) -> paste_store::PastebinResult {
    paste_store::create_entry(&app, &draft)
}

#[tauri::command]
pub fn pastebin_update(app: AppHandle, id: String, patch: Value) -> paste_store::PastebinResult {
    paste_store::update_entry(&app, &id, &patch)
}

#[tauri::command]
pub fn pastebin_delete(app: AppHandle, id: String) -> paste_store::PastebinDeleteResult {
    paste_store::delete_entry(&app, &id)
}

#[tauri::command]
pub fn pastebin_copy(text: String) -> Result<(), String> {
    paste_store::copy_text(&text)
}

#[allow(dead_code)]
fn _state_unused(_: &AppState, _: State<'_, AppState>) {}
