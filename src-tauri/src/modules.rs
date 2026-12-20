use serde::Serialize;
use tauri::{AppHandle, Emitter, State};

use crate::app_state::AppState;
use crate::models::clear_model_roots;

pub const POWER_MODULES: [&str; 2] = ["imaging", "models"];

#[derive(Debug, Clone, Serialize)]
pub struct ModulePowerState {
    pub running: bool,
    pub since: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ModulePowerEvent {
    pub id: String,
    pub state: ModulePowerState,
}

fn now_millis() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis() as u64)
        .unwrap_or(0)
}

fn current(state: &AppState, id: &str) -> ModulePowerState {
    let since = state.module_since.lock().unwrap_or_else(|e| e.into_inner()).get(id).copied().unwrap_or(0);
    ModulePowerState { running: since > 0, since }
}

pub fn is_running(state: &AppState, id: &str) -> bool {
    current(state, id).running
}

fn require_module(id: &str) -> Result<String, String> {
    if POWER_MODULES.contains(&id) {
        Ok(id.to_string())
    } else {
        Err("未知模块".into())
    }
}

#[tauri::command]
pub fn modules_status(state: State<AppState>, id: String) -> Result<ModulePowerState, String> {
    Ok(current(&state, &require_module(&id)?))
}

#[tauri::command]
pub async fn modules_set_power(
    app: AppHandle,
    state: State<'_, AppState>,
    id: String,
    enabled: bool,
) -> Result<ModulePowerState, String> {
    let id = require_module(&id)?;
    {
        let mut map = state.module_since.lock().unwrap_or_else(|e| e.into_inner());
        let running = map.get(&id).copied().unwrap_or(0) > 0;
        if running == enabled {
            drop(map);
            return Ok(current(&state, &id));
        }
        if enabled {
            map.insert(id.clone(), now_millis());
            crate::logging::log_info(&id, "模块已开启");
        } else {
            map.insert(id.clone(), 0);
            if id == "models" {
                clear_model_roots();
            }
            crate::logging::log_info(&id, "模块已关闭");
        }
    }
    let event = ModulePowerEvent { id: id.clone(), state: current(&state, &id) };
    let _ = app.emit("module-power-changed", &event);
    Ok(event.state)
}
