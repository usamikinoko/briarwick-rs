pub mod actions;
pub mod tree;

use std::path::Path;

use actions::{
    create_folder, delete_node, move_node, rename_node, MusicTreeResult,
};
use tree::read_tree;

fn root_of() -> String {
    crate::config::music_root_dir()
}

fn guarded_tree<F>(path: &str, run: F) -> MusicTreeResult
where
    F: FnOnce(&str, &str) -> MusicTreeResult,
{
    let root = root_of();
    let guard = match crate::notes::paths::guard_notes_node(&root, path) {
        Ok(guard) => guard,
        Err(code) => return MusicTreeResult::fail(code, None),
    };
    run(&guard.root, &guard.target)
}

pub fn guard_music_audio(requested: &str) -> Option<String> {
    let root = crate::config::music_root_dir();
    if root.is_empty() || requested.is_empty() {
        return None;
    }
    let normalized_root = crate::library::paths::absolute_path(&root);
    let target = crate::library::paths::absolute_path(requested);
    if !crate::paths::path_is_inside(&normalized_root, &target)
        || crate::paths::lower_path(&normalized_root) == crate::paths::lower_path(&target)
    {
        return None;
    }
    let name = Path::new(&target).file_name()?.to_string_lossy();
    if !tree::is_audio_name(&name) {
        return None;
    }
    let meta = std::fs::metadata(&target).ok()?;
    if meta.is_file() {
        Some(target)
    } else {
        None
    }
}

#[tauri::command]
pub async fn music_tree() -> MusicTreeResult {
    let root = root_of();
    let guard = match crate::notes::paths::guard_notes_dir(&root, None) {
        Ok(guard) => guard,
        Err(code) => return MusicTreeResult::fail(code, None),
    };
    MusicTreeResult::success(read_tree(&guard.root))
}

#[tauri::command]
pub async fn music_create(dir_path: String, name: String) -> MusicTreeResult {
    let root = root_of();
    let guard = match crate::notes::paths::guard_notes_dir(&root, Some(&dir_path)) {
        Ok(guard) => guard,
        Err(code) => return MusicTreeResult::fail(code, None),
    };
    create_folder(&guard.root, &guard.target, &name)
}

#[tauri::command]
pub async fn music_rename(path: String, name: String) -> MusicTreeResult {
    guarded_tree(&path, |root, target| rename_node(root, target, &name))
}

#[tauri::command]
pub async fn music_delete(path: String) -> MusicTreeResult {
    guarded_tree(&path, delete_node)
}

#[tauri::command]
pub async fn music_move(path: String, target_dir: String) -> MusicTreeResult {
    let root = root_of();
    let guard = match crate::notes::paths::guard_notes_node(&root, &path) {
        Ok(guard) => guard,
        Err(code) => return MusicTreeResult::fail(code, None),
    };
    let destination = match crate::notes::paths::guard_notes_dir(&guard.root, Some(&target_dir)) {
        Ok(guard) => guard,
        Err(code) => return MusicTreeResult::fail(code, None),
    };
    move_node(&guard.root, &guard.target, &destination.target)
}

#[tauri::command]
pub async fn music_show(path: String) -> Result<(), String> {
    let root = root_of();
    if root.is_empty() || !Path::new(&root).exists() {
        return Ok(());
    }
    let normalized_root = crate::library::paths::absolute_path(&root);
    let target = if path.trim().is_empty() {
        normalized_root.clone()
    } else {
        crate::library::paths::absolute_path(&path)
    };
    if !crate::paths::path_is_inside(&normalized_root, &target) || !Path::new(&target).exists() {
        return Ok(());
    }
    crate::paths::reveal_in_folder(Path::new(&target))
}
