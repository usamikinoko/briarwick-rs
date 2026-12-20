pub mod actions;
pub mod attachments;
pub mod paths;
pub mod tree;

use base64::Engine;
use tauri::AppHandle;

use actions::{
    create_node, delete_node, move_node, read_note, rename_node, write_note, NoteReadResult,
    NoteTreeResult, NoteWriteResult,
};
use attachments::{prune_attachments, save_clipboard_image, NoteImageResult, NotePruneResult};
use paths::{guard_notes_dir, guard_notes_file, guard_notes_node};
use tree::read_tree;

fn root_of(scope: &str) -> String {
    if scope == "journal" {
        crate::config::journal_root_dir()
    } else {
        crate::config::notes_root_dir()
    }
}

fn guarded_tree<F>(scope: &str, path: &str, run: F) -> NoteTreeResult
where
    F: FnOnce(&str, &str, &str) -> NoteTreeResult,
{
    let root = root_of(scope);
    let guard = match guard_notes_node(&root, path) {
        Ok(guard) => guard,
        Err(code) => return NoteTreeResult::fail(code, None),
    };
    run(scope, &guard.root, &guard.target)
}

#[tauri::command]
pub async fn notes_tree(scope: String) -> NoteTreeResult {
    let root = root_of(&scope);
    let guard = match guard_notes_dir(&root, None) {
        Ok(guard) => guard,
        Err(code) => return NoteTreeResult::fail(code, None),
    };
    NoteTreeResult::success(read_tree(&guard.root))
}

#[tauri::command]
pub async fn notes_read(scope: String, path: String) -> NoteReadResult {
    let root = root_of(&scope);
    let guard = match guard_notes_file(&root, &path) {
        Ok(guard) => guard,
        Err(code) => return NoteReadResult { ok: false, document: None, code: Some(code.into()) },
    };
    read_note(&scope, &guard.target)
}

#[tauri::command]
pub async fn notes_write(scope: String, path: String, content: String) -> NoteWriteResult {
    let root = root_of(&scope);
    let guard = match guard_notes_file(&root, &path) {
        Ok(guard) => guard,
        Err(code) => {
            return NoteWriteResult {
                ok: false,
                modified_at: None,
                words: None,
                code: Some(code.into()),
                detail: None,
            }
        }
    };
    write_note(&scope, &guard.target, &content)
}

#[tauri::command]
pub async fn notes_create(scope: String, dir_path: String, name: String, kind: String) -> NoteTreeResult {
    let root = root_of(&scope);
    let guard = match guard_notes_dir(&root, Some(&dir_path)) {
        Ok(guard) => guard,
        Err(code) => return NoteTreeResult::fail(code, None),
    };
    create_node(&scope, &guard.root, &guard.target, &name, &kind)
}

#[tauri::command]
pub async fn notes_rename(scope: String, path: String, name: String) -> NoteTreeResult {
    guarded_tree(&scope, &path, |scope, root, target| rename_node(scope, root, target, &name))
}

#[tauri::command]
pub async fn notes_delete(scope: String, path: String) -> NoteTreeResult {
    guarded_tree(&scope, &path, delete_node)
}

#[tauri::command]
pub async fn notes_move(scope: String, path: String, target_dir: String) -> NoteTreeResult {
    let root = root_of(&scope);
    let guard = match guard_notes_node(&root, &path) {
        Ok(guard) => guard,
        Err(code) => return NoteTreeResult::fail(code, None),
    };
    let destination = match guard_notes_dir(&guard.root, Some(&target_dir)) {
        Ok(guard) => guard,
        Err(code) => return NoteTreeResult::fail(code, None),
    };
    move_node(&scope, &guard.root, &guard.target, &destination.target)
}

#[tauri::command]
pub async fn notes_show(scope: String, path: String) -> Result<(), String> {
    let root = root_of(&scope);
    let guard = match guard_notes_dir(&root, Some(&path)) {
        Ok(guard) => guard,
        Err(_) => return Ok(()),
    };
    crate::paths::reveal_in_folder(std::path::Path::new(&guard.target))
}

#[tauri::command]
pub async fn notes_paste_image(scope: String, data: String) -> NoteImageResult {
    let root = root_of(&scope);
    let guard = match guard_notes_dir(&root, None) {
        Ok(guard) => guard,
        Err(code) => {
            return NoteImageResult { ok: false, path: None, code: Some(code.into()), detail: None }
        }
    };
    let bytes = match base64::engine::general_purpose::STANDARD.decode(data.as_bytes()) {
        Ok(bytes) => bytes,
        Err(error) => {
            return NoteImageResult {
                ok: false,
                path: None,
                code: Some("failed".into()),
                detail: Some(error.to_string()),
            }
        }
    };
    save_clipboard_image(&scope, &guard.root, &bytes)
}

#[tauri::command]
pub async fn notes_prune_attachments(scope: String, dry_run: Option<bool>) -> NotePruneResult {
    let root = root_of(&scope);
    let guard = match guard_notes_dir(&root, None) {
        Ok(guard) => guard,
        Err(code) => {
            return NotePruneResult { ok: false, count: None, code: Some(code.into()), detail: None }
        }
    };
    prune_attachments(&scope, &guard.root, dry_run.unwrap_or(true))
}

#[allow(dead_code)]
fn _unused(_: &AppHandle) {}
