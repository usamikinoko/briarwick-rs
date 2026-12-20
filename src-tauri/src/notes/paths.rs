use std::fs;
use std::path::Path;

use crate::config::scope_root;
use crate::library::paths::absolute_path;
use crate::paths::{lower_path, path_is_inside};

pub struct GuardedPath {
    pub root: String,
    pub target: String,
}

fn guard(root: &str, requested: Option<&str>, must_exist: bool) -> Result<GuardedPath, &'static str> {
    if root.is_empty() {
        return Err("no-root");
    }
    let root_path = Path::new(root);
    if !root_path.exists() {
        return Err("missing-root");
    }
    let normalized_root = absolute_path(root);
    let target = match requested {
        Some(value) if !value.trim().is_empty() => absolute_path(value),
        _ => normalized_root.clone(),
    };
    if !path_is_inside(&normalized_root, &target) {
        return Err("outside-root");
    }
    if must_exist && !Path::new(&target).exists() {
        return Err("missing-root");
    }
    Ok(GuardedPath { root: normalized_root, target })
}

pub fn guard_notes_dir(root: &str, requested: Option<&str>) -> Result<GuardedPath, &'static str> {
    let result = guard(root, requested, true)?;
    if !Path::new(&result.target).is_dir() {
        return Err("missing-root");
    }
    Ok(result)
}

pub fn guard_notes_node(root: &str, requested: &str) -> Result<GuardedPath, &'static str> {
    let result = guard(root, Some(requested), true)?;
    if lower_path(&result.target) == lower_path(&result.root) {
        return Err("invalid-name");
    }
    Ok(result)
}

pub fn guard_notes_file(root: &str, requested: &str) -> Result<GuardedPath, &'static str> {
    let result = guard(root, Some(requested), true)?;
    if !Path::new(&result.target).is_file() {
        return Err("missing-root");
    }
    Ok(result)
}

pub fn guard_note_image(scope: &str, requested: &str) -> Option<String> {
    let root = scope_root(scope);
    if root.is_empty() || requested.is_empty() {
        return None;
    }
    let base = absolute_path(&Path::new(&root).join(".attachments").to_string_lossy());
    let target = absolute_path(&Path::new(&root).join(requested).to_string_lossy());
    if !path_is_inside(&base, &target) || lower_path(&base) == lower_path(&target) {
        return None;
    }
    if fs::metadata(&target).ok().map(|meta| meta.is_file()).unwrap_or(false) {
        Some(target)
    } else {
        None
    }
}
