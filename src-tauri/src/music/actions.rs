use std::fs;
use std::path::Path;

use serde::Serialize;

use super::tree::{is_audio_name, read_tree, MusicTree};
use crate::paths::{lower_path, path_is_inside};

const ILLEGAL_NAME: [char; 9] = ['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
const NAME_LIMIT: usize = 96;

#[derive(Debug, Clone, Serialize)]
pub struct MusicTreeResult {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tree: Option<MusicTree>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub code: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

impl MusicTreeResult {
    pub fn success(tree: MusicTree) -> Self {
        Self { ok: true, tree: Some(tree), code: None, detail: None }
    }
    pub fn fail(code: &str, detail: Option<String>) -> Self {
        Self { ok: false, tree: None, code: Some(code.into()), detail }
    }
}

fn name_problem(name: &str) -> bool {
    name.is_empty()
        || name == "."
        || name == ".."
        || name.chars().count() > NAME_LIMIT
        || name.chars().any(|ch| ILLEGAL_NAME.contains(&ch))
}

fn tree_result(root: &str) -> MusicTreeResult {
    MusicTreeResult::success(read_tree(root))
}

pub fn create_folder(root: &str, dir: &str, raw_name: &str) -> MusicTreeResult {
    let name = raw_name.trim();
    if name_problem(name) {
        return MusicTreeResult::fail("invalid-name", None);
    }
    let target = Path::new(dir).join(name);
    if target.exists() {
        return MusicTreeResult::fail("exists", None);
    }
    match fs::create_dir(&target) {
        Ok(()) => {
            crate::logging::log_info("music", &format!("新建目录 {}", target.display()));
            tree_result(root)
        }
        Err(error) => MusicTreeResult::fail("failed", Some(error.to_string())),
    }
}

pub fn rename_node(root: &str, path: &str, raw_name: &str) -> MusicTreeResult {
    let input = raw_name.trim();
    if input.is_empty() {
        return MusicTreeResult::fail("invalid-name", None);
    }
    let path_obj = Path::new(path);
    let is_file = fs::metadata(path_obj).map(|meta| meta.is_file()).unwrap_or(false);
    let name = if is_file {
        let original_ext = path_obj
            .extension()
            .map(|ext| format!(".{}", ext.to_string_lossy()))
            .unwrap_or_default();
        let next = if Path::new(input).extension().is_some() {
            input.to_string()
        } else {
            format!("{input}{original_ext}")
        };
        if !is_audio_name(&next) {
            return MusicTreeResult::fail("invalid-name", None);
        }
        next
    } else {
        input.to_string()
    };
    if name_problem(&name) {
        return MusicTreeResult::fail("invalid-name", None);
    }
    let Some(parent) = path_obj.parent() else { return MusicTreeResult::fail("failed", None) };
    let target = parent.join(&name);
    if lower_path(&target.to_string_lossy()) == lower_path(path) {
        return tree_result(root);
    }
    if target.exists() {
        return MusicTreeResult::fail("exists", None);
    }
    match fs::rename(path, &target) {
        Ok(()) => {
            crate::logging::log_info("music", &format!("重命名 {path} -> {}", target.display()));
            tree_result(root)
        }
        Err(error) => MusicTreeResult::fail("failed", Some(error.to_string())),
    }
}

pub fn delete_node(root: &str, path: &str) -> MusicTreeResult {
    match trash::delete(path) {
        Ok(()) => {
            crate::logging::log_info("music", &format!("已移至回收站 {path}"));
            tree_result(root)
        }
        Err(error) => MusicTreeResult::fail("failed", Some(error.to_string())),
    }
}

pub fn move_node(root: &str, path: &str, target_dir: &str) -> MusicTreeResult {
    let path_obj = Path::new(path);
    let Some(parent) = path_obj.parent() else { return MusicTreeResult::fail("failed", None) };
    if lower_path(&parent.to_string_lossy()) == lower_path(target_dir) {
        return tree_result(root);
    }
    if path_is_inside(path, target_dir) {
        return MusicTreeResult::fail("invalid-name", None);
    }
    let Some(name) = path_obj.file_name() else { return MusicTreeResult::fail("failed", None) };
    let destination = Path::new(target_dir).join(name);
    if lower_path(&destination.to_string_lossy()) == lower_path(path) {
        return tree_result(root);
    }
    if destination.exists() {
        return MusicTreeResult::fail("exists", None);
    }
    match fs::rename(path, &destination) {
        Ok(()) => {
            crate::logging::log_info("music", &format!("移动 {path} -> {}", destination.display()));
            tree_result(root)
        }
        Err(error) => MusicTreeResult::fail("failed", Some(error.to_string())),
    }
}
