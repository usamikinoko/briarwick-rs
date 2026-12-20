pub mod collect;
pub mod day;
pub mod store;
pub mod summary;

use std::time::Duration;

use tauri::AppHandle;

use crate::app_state::AppState;
use crate::state::read_usage_state;
use collect::collect_dashboard;
use store::{read_dashboard, DashboardData};
use summary::{build_summary, DashboardSummary};

#[tauri::command]
pub fn dashboard_summary(app: AppHandle) -> DashboardSummary {
    build_summary(read_dashboard(&app))
}

#[tauri::command]
pub async fn dashboard_collect(app: AppHandle) -> DashboardSummary {
    let data = collect_dashboard(&app).await;
    build_summary(data)
}

pub fn start_scheduler(app: AppHandle) {
    tauri::async_runtime::spawn(async move {
        tokio::time::sleep(Duration::from_millis(12000)).await;
        if read_usage_state(&app).dashboard_auto {
            let _ = collect_dashboard(&app).await;
            crate::logging::log_info("dashboard", "后台已统计自动统计（应用启动）");
        }
        loop {
            let now = chrono::Local::now();
            let today_target = now
                .date_naive()
                .and_hms_opt(23, 59, 0)
                .and_then(|naive| naive.and_local_timezone(chrono::Local).single());
            let target = match today_target {
                Some(value) if value > now => value,
                _ => {
                    let tomorrow = now.date_naive() + chrono::Duration::days(1);
                    tomorrow
                        .and_hms_opt(23, 59, 0)
                        .and_then(|naive| naive.and_local_timezone(chrono::Local).single())
                        .unwrap_or(now)
                }
            };
            let delay = (target - now).to_std().unwrap_or(Duration::from_secs(60));
            tokio::time::sleep(delay).await;
            if !read_usage_state(&app).dashboard_auto {
                continue;
            }
            let _ = collect_dashboard(&app).await;
            crate::logging::log_info("dashboard", "后台已统计自动统计（每日 23:59）");
        }
    });
}

pub async fn collect_for_quit(app: &AppHandle, _state: &AppState) {
    let _ = tokio::time::timeout(Duration::from_millis(4000), collect_dashboard(app)).await;
    crate::logging::log_info("dashboard", "后台已统计自动统计（应用退出）");
}

pub fn _unused(_: DashboardData) {}
