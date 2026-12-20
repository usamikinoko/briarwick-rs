use std::fs;
use std::path::Path;

use serde::Serialize;

use super::tree::{read_tree, NoteTree};
use crate::paths::{lower_path, path_is_inside};
use crate::word_count::count_words;

const ILLEGAL_NAME: [char; 9] = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
const NAME_LIMIT: usize = 96;
const CONTENT_LIMIT: usize = 4 * 1024 * 1024;

#[derive(Debug, Clone, Serialize)]
pub struct NoteTreeResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tree: Option<NoteTree>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

impl NoteTreeResult {
    pub fn success(tree: NoteTree) -> Self {
        Self { ok: true, tree: Some(tree), code: None, detail: None }
    }
    pub fn fail(code: &str, detail: Option<String>) -> Self {
        Self { ok: false, tree: None, code: Some(code.into()), detail }
    }
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NoteDocument {
    pub path: String,
    pub content: String,
    pub modified_at: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct NoteReadResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub document: Option<NoteDocument>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
pub struct NoteWriteResult {
    pub ok: bool,
    #[serde(rename = "modifiedAt", skip_serializing_if = "Option::is_none")]
    pub modified_at: Option<i64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub words: Option<usize>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

fn name_problem(name: &str) -> bool {
    name.is_empty()
        || name == "."
        || name == ".."
        || name.chars().count() > NAME_LIMIT
        || name.chars().any(|ch| ILLEGAL_NAME.contains(&ch))
}

fn ensure_md(name: &str) -> String {
    if name.to_lowercase().ends_with(".md") {
        name.to_string()
    } else {
        format!("{name}.md")
    }
}

fn tree_result(root: &str) -> NoteTreeResult {
    NoteTreeResult::success(read_tree(root))
}

fn modified_millis(meta: &fs::Metadata) -> i64 {
    meta.modified()
        .ok()
        .and_then(|time| time.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|duration| duration.as_millis() as i64)
        .unwrap_or(0)
}

pub fn create_node(scope: &str, root: &str, dir: &str, raw_name: &str, kind: &str) -> NoteTreeResult {
    let name = raw_name.trim();
    if name_problem(name) {
        return NoteTreeResult::fail("invalid-name", None);
    }
    let is_folder = kind == "folder";
    let final_name = if is_folder { name.to_string() } else { ensure_md(name) };
    let target = Path::new(dir).join(&final_name);
    if target.exists() {
        return NoteTreeResult::fail("exists", None);
    }
    let result = if is_folder {
        fs::create_dir(&target).map_err(|e| e.to_string())
    } else {
        fs::OpenOptions::new().write(true).create_new(true).open(&target).map(|_| ()).map_err(|e| e.to_string())
    };
    match result {
        Ok(()) => {
            crate::logging::log_info(scope, &format!("新建{} {}", if is_folder { "目录" } else { "笔记" }, target.display()));
            tree_result(root)
        }
        Err(error) => NoteTreeResult::fail("failed", Some(error)),
    }
}

pub fn rename_node(scope: &str, root: &str, path: &str, raw_name: &str) -> NoteTreeResult {
    let input = raw_name.trim();
    if input.is_empty() {
        return NoteTreeResult::fail("invalid-name", None);
    }
    let is_file = fs::metadata(path).map(|meta| meta.is_file()).unwrap_or(false);
    let name = if is_file { ensure_md(input) } else { input.to_string() };
    if name_problem(&name) {
        return NoteTreeResult::fail("invalid-name", None);
    }
    let path_obj = Path::new(path);
    let Some(parent) = path_obj.parent() else { return NoteTreeResult::fail("failed", None) };
    let target = parent.join(&name);
    if lower_path(&target.to_string_lossy()) == lower_path(path) {
        return tree_result(root);
    }
    if target.exists() {
        return NoteTreeResult::fail("exists", None);
    }
    match fs::rename(path, &target) {
        Ok(()) => {
            crate::logging::log_info(scope, &format!("重命名 {path} -> {}", target.display()));
            tree_result(root)
        }
        Err(error) => NoteTreeResult::fail("failed", Some(error.to_string())),
    }
}

pub fn delete_node(scope: &str, root: &str, path: &str) -> NoteTreeResult {
    match trash::delete(path) {
        Ok(()) => {
            crate::logging::log_info(scope, &format!("已移至回收站 {path}"));
            tree_result(root)
        }
        Err(error) => NoteTreeResult::fail("failed", Some(error.to_string())),
    }
}

pub fn move_node(scope: &str, root: &str, path: &str, target_dir: &str) -> NoteTreeResult {
    let path_obj = Path::new(path);
    let Some(parent) = path_obj.parent() else { return NoteTreeResult::fail("failed", None) };
    if lower_path(&parent.to_string_lossy()) == lower_path(target_dir) {
        return tree_result(root);
    }
    if path_is_inside(path, target_dir) {
        return NoteTreeResult::fail("invalid-name", None);
    }
    let Some(name) = path_obj.file_name() else { return NoteTreeResult::fail("failed", None) };
    let destination = Path::new(target_dir).join(name);
    if lower_path(&destination.to_string_lossy()) == lower_path(path) {
        return tree_result(root);
    }
    if destination.exists() {
        return NoteTreeResult::fail("exists", None);
    }
    match fs::rename(path, &destination) {
        Ok(()) => {
            crate::logging::log_info(scope, &format!("移动 {path} -> {}", destination.display()));
            tree_result(root)
        }
        Err(error) => NoteTreeResult::fail("failed", Some(error.to_string())),
    }
}

pub fn read_note(scope: &str, path: &str) -> NoteReadResult {
    match fs::metadata(path) {
        Ok(meta) => {
            if meta.len() as usize > CONTENT_LIMIT {
                return NoteReadResult { ok: false, document: None, code: Some("too-large".into()) };
            }
            match fs::read_to_string(path) {
                Ok(content) => NoteReadResult {
                    ok: true,
                    document: Some(NoteDocument {
                        path: path.to_string(),
                        content,
                        modified_at: modified_millis(&meta),
                    }),
                    code: None,
                },
                Err(error) => {
                    crate::logging::log_warn(scope, &format!("读取笔记失败 {path}：{error}"));
                    NoteReadResult { ok: false, document: None, code: Some("failed".into()) }
                }
            }
        }
        Err(error) => {
            crate::logging::log_warn(scope, &format!("读取笔记失败 {path}：{error}"));
            NoteReadResult { ok: false, document: None, code: Some("failed".into()) }
        }
    }
}

pub fn write_note(scope: &str, path: &str, content: &str) -> NoteWriteResult {
    if content.len() > CONTENT_LIMIT {
        return NoteWriteResult {
            ok: false,
            modified_at: None,
            words: None,
            code: Some("too-large".into()),
            detail: None,
        };
    }
    match fs::write(path, content) {
        Ok(()) => {
            let modified_at = fs::metadata(path).ok().map(|meta| modified_millis(&meta)).unwrap_or(0);
            NoteWriteResult {
                ok: true,
                modified_at: Some(modified_at),
                words: Some(count_words(content)),
                code: None,
                detail: None,
            }
        }
        Err(error) => {
            crate::logging::log_warn(scope, &format!("写入笔记失败 {path}：{error}"));
            NoteWriteResult {
                ok: false,
                modified_at: None,
                words: None,
                code: Some("failed".into()),
                detail: Some(error.to_string()),
            }
        }
    }
}
