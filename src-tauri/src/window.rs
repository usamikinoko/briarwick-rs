use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager, State};

use crate::app_state::AppState;
use crate::logging::{log_debug, log_info};

#[derive(Debug, Clone, Serialize)]
pub struct WindowState {
    pub fullscreen: bool,
}

fn main_window(app: &AppHandle) -> Result<tauri::WebviewWindow, String> {
    app.get_webview_window("main").ok_or_else(|| "窗口不存在".to_string())
}

fn read_state(app: &AppHandle) -> WindowState {
    WindowState {
        fullscreen: main_window(app)
            .and_then(|window| window.is_fullscreen().map_err(|e| e.to_string()))
            .unwrap_or(false),
    }
}

#[tauri::command]
pub fn window_minimize(app: AppHandle) {
    log_info("window", "最小化");
    if let Ok(window) = main_window(&app) {
        let _ = window.minimize();
    }
}

#[tauri::command]
pub fn window_close(app: AppHandle) {
    log_info("window", "关闭窗口");
    if let Ok(window) = main_window(&app) {
        let _ = window.close();
    }
}

#[tauri::command]
pub fn window_get_state(app: AppHandle) -> WindowState {
    read_state(&app)
}

#[tauri::command]
pub fn window_toggle_fullscreen(app: AppHandle) -> WindowState {
    if let Ok(window) = main_window(&app) {
        let current = window.is_fullscreen().unwrap_or(false);
        let _ = window.set_fullscreen(!current);
        let state = read_state(&app);
        log_info("window", if state.fullscreen { "进入全屏" } else { "退出全屏" });
        let _ = app.emit("window-state-changed", &state);
        return state;
    }
    WindowState { fullscreen: false }
}

#[tauri::command]
pub fn window_toggle_maximize(app: AppHandle) {
    if let Ok(window) = main_window(&app) {
        let maximized = window.is_maximized().unwrap_or(false);
        if maximized {
            let _ = window.unmaximize();
            log_info("window", "还原窗口");
        } else {
            let _ = window.maximize();
            log_info("window", "最大化窗口");
        }
    }
}

#[tauri::command]
pub fn window_start_dragging(app: AppHandle) {
    if let Ok(window) = main_window(&app) {
        let _ = window.start_dragging();
    }
}

#[tauri::command]
pub fn window_flush_complete(app: AppHandle, state: State<AppState>) {
    state.closing.store(true, std::sync::atomic::Ordering::SeqCst);
    if let Ok(window) = main_window(&app) {
        let _ = window.close();
    }
}

pub fn handle_close_requested(window: &tauri::Window, api: &tauri::CloseRequestApi) {
    let app = window.app_handle();
    let state = app.state::<AppState>();
    if state.closing.swap(true, std::sync::atomic::Ordering::SeqCst) {
        return;
    }
    api.prevent_close();
    let _ = window.emit("window-flush-request", ());
    log_debug("window", "向渲染层发送关闭前刷写请求");
    let window_clone = window.clone();
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(std::time::Duration::from_millis(800)).await;
        log_info("window", "关闭前刷写已结束，超时强制关闭");
        let _ = window_clone.close();
    });
}
