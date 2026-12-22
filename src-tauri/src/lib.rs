mod app_state;
mod changelog;
mod commands;
mod config;
mod dashboard;
mod library;
mod logging;
mod music;
mod notes;
mod pastebin;
mod paths;
mod protocol;
mod state;
mod sync;
mod system;
mod util;
mod window;
mod word_count;

use std::time::Duration;

use tauri::Manager;

use app_state::AppState;

pub fn run() {
    let builder = tauri::Builder::default()
        .manage(AppState::default())
        .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
            if let Some(window) = app.get_webview_window("main") {
                let _ = window.unminimize();
                let _ = window.show();
                let _ = window.set_focus();
            }
        }))
        .register_asynchronous_uri_scheme_protocol("briar", protocol::handle_media)
        .invoke_handler(tauri::generate_handler![
            commands::app_config_get,
            commands::app_config_update,
            commands::app_changelog_get,
            commands::usage_read,
            commands::usage_save,
            commands::logs_read,
            commands::logs_report,
            commands::logs_prune,
            commands::pastebin_list,
            commands::pastebin_create,
            commands::pastebin_update,
            commands::pastebin_delete,
            commands::pastebin_copy,
            window::window_minimize,
            window::window_close,
            window::window_get_state,
            window::window_toggle_fullscreen,
            window::window_toggle_maximize,
            window::window_start_dragging,
            window::window_flush_complete,
            system::system_memory,
            system::system_open_external,
            system::system_data_dir,
            system::system_open_data_dir,
            system::imaging_copy,
            system::imaging_paste,
            system::imaging_copy_source,
            system::imaging_save,
            library::library_listing,
            library::library_create_folder,
            library::library_rename_folder,
            library::library_delete_folder,
            library::library_move_folder,
            library::library_rename_image,
            library::library_delete_image,
            library::library_move_image,
            library::library_copy_image,
            library::library_show_in_folder,
            library::library_paste,
            library::library_paste_preview,
            library::library_upload_preview,
            library::library_upload,
            library::library_pick_folder,
            library::library_toggle_folder_cover,
            notes::notes_tree,
            notes::notes_read,
            notes::notes_write,
            notes::notes_create,
            notes::notes_rename,
            notes::notes_delete,
            notes::notes_move,
            notes::notes_show,
            notes::notes_paste_image,
            notes::notes_prune_attachments,
            music::music_tree,
            music::music_create,
            music::music_rename,
            music::music_delete,
            music::music_move,
            music::music_show,
            sync::sync_start,
            sync::sync_cancel,
            dashboard::dashboard_summary,
            dashboard::dashboard_collect,
        ])
        .setup(|app| {
            let handle = app.handle().clone();
            logging::bind_app(handle.clone());
            let config = config::load_app_config();
            logging::log_info("boot", &format!("{} {} 启动", config.name, config.version));
            logging::log_info("boot", &format!("应用根目录 {}", paths::app_root_dir().display()));

            if let Some(window) = app.get_webview_window("main") {
                let _ = window.set_title(&config.name);
                if config.window.maximize {
                    let _ = window.maximize();
                }
                let _ = window.show();
                logging::log_info("window", &format!("主窗口已创建并显示，窗口状态 {}", if config.window.maximize { "最大化" } else { "窗口化" }));
            }

            dashboard::start_scheduler(handle.clone());
            tauri::async_runtime::spawn(async move {
                tokio::time::sleep(Duration::from_millis(20_000)).await;
                library::thumbnails::prune_thumbnail_cache(&handle);
            });
            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                window::handle_close_requested(window, api);
            }
        });

    let app = builder.build(tauri::generate_context!()).expect("error while building briarwick");
    app.run(|app_handle, event| {
        if let tauri::RunEvent::ExitRequested { api, .. } = &event {
            let state = app_handle.state::<AppState>();
            let usage = state::read_usage_state(app_handle);
            if !usage.dashboard_auto {
                return;
            }
            if state.dashboard_quitting.load(std::sync::atomic::Ordering::SeqCst) {
                return;
            }
            let data = dashboard::store::read_dashboard(app_handle);
            let now = chrono::Local::now().timestamp_millis();
            if now - data.updated_at < 10 * 60 * 1000 {
                return;
            }
            api.prevent_exit();
            state.dashboard_quitting.store(true, std::sync::atomic::Ordering::SeqCst);
            let handle = app_handle.clone();
            tauri::async_runtime::spawn(async move {
                let state = handle.state::<AppState>();
                dashboard::collect_for_quit(&handle, &state).await;
                handle.exit(0);
            });
        }
    });
}
