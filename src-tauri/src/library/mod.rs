pub mod actions;
pub mod covers;
pub mod listing;
pub mod paths;
pub mod thumbnails;

use tauri::AppHandle;

use actions::{
    copy_image, create_folder, delete_folder, delete_image, import_images, move_folder, move_image,
    paste_image, pick_folder, pick_upload_preview, preview_paste, rename_folder, rename_image,
    take_approved, ImportOptions, LibraryActionResult, LibraryOutcome, PastePreview, UploadCandidate,
    UploadPreview,
};
use paths::{guard_image_path, guard_path};

fn outcome_failure(code: &str) -> LibraryOutcome {
    LibraryOutcome::fail(code, None)
}

fn action_failure(code: &str, detail: Option<String>) -> LibraryActionResult {
    LibraryActionResult::fail(code, detail)
}

#[tauri::command]
pub async fn library_listing(app: AppHandle, path: String) -> LibraryOutcome {
    let guard = match guard_path(Some(&path)) {
        Ok(guard) => guard,
        Err(code) => return outcome_failure(code),
    };
    match listing::read_listing(&app, &guard.root, &guard.target) {
        Ok(listing) => LibraryOutcome::success(listing, None),
        Err(error) => LibraryOutcome::fail("failed", Some(error)),
    }
}

#[tauri::command]
pub async fn library_create_folder(app: AppHandle, path: String, name: String) -> LibraryOutcome {
    let guard = match guard_path(Some(&path)) {
        Ok(guard) => guard,
        Err(code) => return outcome_failure(code),
    };
    create_folder(&app, &guard.root, &guard.target, &name)
}

fn with_folder_action<F>(path: &str, allow_root: bool, run: F) -> LibraryActionResult
where
    F: FnOnce(&str) -> LibraryActionResult,
{
    let guard = match guard_path(Some(path)) {
        Ok(guard) => guard,
        Err(code) => return action_failure(code, None),
    };
    if !allow_root && crate::paths::lower_path(&guard.target) == crate::paths::lower_path(&guard.root) {
        return action_failure("invalid-name", Some("root".into()));
    }
    run(&guard.target)
}

#[tauri::command]
pub async fn library_rename_folder(path: String, name: String) -> LibraryActionResult {
    with_folder_action(&path, false, |target| rename_folder(target, &name))
}

#[tauri::command]
pub async fn library_delete_folder(path: String) -> LibraryActionResult {
    with_folder_action(&path, false, delete_folder)
}

#[tauri::command]
pub async fn library_move_folder(path: String, target_dir: String) -> LibraryActionResult {
    with_folder_action(&path, false, |source| {
        let destination = match guard_path(Some(&target_dir)) {
            Ok(guard) => guard,
            Err(code) => return action_failure(code, None),
        };
        if crate::paths::lower_path(&destination.target) == crate::paths::lower_path(source) {
            return action_failure("invalid-name", Some("self".into()));
        }
        move_folder(source, &destination.target)
    })
}

fn with_image_action<F>(path: &str, run: F) -> LibraryActionResult
where
    F: FnOnce(&str) -> LibraryActionResult,
{
    let Some(file) = guard_image_path(path) else {
        return action_failure("outside-root", None);
    };
    run(&file)
}

#[tauri::command]
pub async fn library_rename_image(path: String, name: String) -> LibraryActionResult {
    with_image_action(&path, |file| rename_image(file, &name))
}

#[tauri::command]
pub async fn library_delete_image(path: String) -> LibraryActionResult {
    with_image_action(&path, delete_image)
}

#[tauri::command]
pub async fn library_move_image(path: String, target_dir: String) -> LibraryActionResult {
    with_image_action(&path, |file| {
        let destination = match guard_path(Some(&target_dir)) {
            Ok(guard) => guard,
            Err(code) => return action_failure(code, None),
        };
        move_image(file, &destination.target)
    })
}

#[tauri::command]
pub async fn library_copy_image(path: String) -> LibraryActionResult {
    with_image_action(&path, copy_image)
}

#[tauri::command]
pub async fn library_show_in_folder(path: String) -> Result<(), String> {
    if let Some(file) = guard_image_path(&path) {
        return crate::paths::reveal_in_folder(std::path::Path::new(&file));
    }
    if let Ok(guard) = guard_path(Some(&path)) {
        return crate::paths::reveal_in_folder(std::path::Path::new(&guard.target));
    }
    Ok(())
}

#[tauri::command]
pub async fn library_paste(app: AppHandle, path: String, options: Option<ImportOptions>) -> LibraryOutcome {
    let guard = match guard_path(Some(&path)) {
        Ok(guard) => guard,
        Err(code) => return outcome_failure(code),
    };
    let compress = options.and_then(|value| value.compress).unwrap_or(false);
    tauri::async_runtime::spawn_blocking(move || {
        paste_image(&app, &guard.root, &guard.target, compress)
    })
    .await
    .unwrap_or_else(|_| outcome_failure("failed"))
}

#[tauri::command]
pub async fn library_paste_preview() -> PastePreview {
    tauri::async_runtime::spawn_blocking(preview_paste)
        .await
        .unwrap_or_else(|_| PastePreview { ok: false, code: Some("failed".into()), size: None, width: None, height: None })
}

#[tauri::command]
pub async fn library_upload_preview(path: String) -> UploadPreview {
    let guard = match guard_path(Some(&path)) {
        Ok(guard) => guard,
        Err(_) => return UploadPreview { canceled: true, dir: None, files: None },
    };
    pick_upload_preview(&guard.target)
}

#[tauri::command]
pub async fn library_upload(
    app: AppHandle,
    path: String,
    files: Vec<UploadCandidate>,
    options: Option<ImportOptions>,
) -> LibraryOutcome {
    let guard = match guard_path(Some(&path)) {
        Ok(guard) => guard,
        Err(code) => return outcome_failure(code),
    };
    let Some(sources) = take_approved(&files) else {
        return outcome_failure("outside-root");
    };
    let compress = options.and_then(|value| value.compress).unwrap_or(false);
    tauri::async_runtime::spawn_blocking(move || {
        import_images(&app, &guard.root, &guard.target, &sources, compress)
    })
    .await
    .unwrap_or_else(|_| outcome_failure("failed"))
}

#[tauri::command]
pub async fn library_toggle_folder_cover(
    app: AppHandle,
    folder: String,
    image: String,
) -> Result<Vec<String>, String> {
    let guard = guard_path(Some(&folder)).map_err(|code| code.to_string())?;
    let Some(file) = guard_image_path(&image) else {
        return Err("outside-root".into());
    };
    let parent_ok = std::path::Path::new(&file)
        .parent()
        .map(|parent| crate::paths::lower_path(&parent.to_string_lossy()) == crate::paths::lower_path(&guard.target))
        .unwrap_or(false);
    if !parent_ok {
        return Err("outside-root".into());
    }
    let covers = covers::toggle_cover(&app, &guard.target, &file)?;
    Ok(covers)
}

#[tauri::command]
pub async fn library_pick_folder(title: Option<String>) -> Option<String> {
    pick_folder(title.as_deref())
}
