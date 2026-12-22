pub mod cos;
pub mod engine;

use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;

use tauri::{AppHandle, State};

use crate::app_state::AppState;
use crate::config::sync_config;
use engine::{run_sync, SyncResult};

fn scope_of(value: Option<&str>) -> String {
    match value {
        Some("notes") => "notes".into(),
        Some("journal") => "journal".into(),
        Some("music") => "music".into(),
        _ => "images".into(),
    }
}

#[tauri::command]
pub async fn sync_start(app: AppHandle, state: State<'_, AppState>, scope: Option<String>) -> Result<SyncResult, String> {
    let scope = scope_of(scope.as_deref());
    {
        let mut running = state.sync_running.lock().unwrap_or_else(|e| e.into_inner());
        if running.contains(&scope) {
            crate::logging::log_warn("sync", &format!("{scope} 同步正在进行中，忽略重复请求"));
            return Ok(SyncResult {
                ok: false,
                code: Some("failed".into()),
                detail: Some("同步正在进行中".into()),
                ..Default::default()
            });
        }
        running.insert(scope.clone());
    }
    let cancel = Arc::new(AtomicBool::new(false));
    state.sync_cancel.lock().unwrap_or_else(|e| e.into_inner()).insert(scope.clone(), cancel.clone());
    crate::config::refresh_app_config();
    let config = sync_config(&scope);
    let result = run_sync(app, config, scope.clone(), cancel).await;
    state.sync_running.lock().unwrap_or_else(|e| e.into_inner()).remove(&scope);
    state.sync_cancel.lock().unwrap_or_else(|e| e.into_inner()).remove(&scope);
    Ok(result)
}

#[tauri::command]
pub fn sync_cancel(state: State<AppState>, scope: Option<String>) {
    let scope = scope_of(scope.as_deref());
    let running = state.sync_running.lock().unwrap_or_else(|e| e.into_inner());
    if !running.contains(&scope) {
        return;
    }
    drop(running);
    if let Some(flag) = state.sync_cancel.lock().unwrap_or_else(|e| e.into_inner()).get(&scope) {
        flag.store(true, Ordering::SeqCst);
        crate::logging::log_info("sync", &format!("收到 {scope} 终止请求，等待当前任务收尾"));
    }
}
