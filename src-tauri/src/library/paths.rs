use std::path::{Path, PathBuf};

use crate::config::image_root_dir;
use crate::paths::{lower_path, path_is_inside};

pub struct GuardedPath {
    pub root: String,
    pub target: String,
}

pub fn absolute_path(path: &str) -> String {
    std::path::absolute(Path::new(path))
        .map(|value| value.to_string_lossy().to_string())
        .unwrap_or_else(|_| path.to_string())
}

pub fn guard_path(requested: Option<&str>) -> Result<GuardedPath, &'static str> {
    let root = image_root_dir();
    if root.is_empty() {
        return Err("no-root");
    }
    let root_path = PathBuf::from(&root);
    if !root_path.exists() || !root_path.is_dir() {
        return Err("missing-root");
    }
    let normalized_root = absolute_path(&root);
    let target = match requested {
        Some(value) if !value.trim().is_empty() => absolute_path(value),
        _ => normalized_root.clone(),
    };
    if !path_is_inside(&normalized_root, &target) {
        return Err("outside-root");
    }
    let target_path = Path::new(&target);
    if !target_path.exists() || !target_path.is_dir() {
        return Err("missing-root");
    }
    Ok(GuardedPath { root: normalized_root, target })
}

pub fn guard_image_path(requested: &str) -> Option<String> {
    let root = image_root_dir();
    if root.is_empty() || requested.is_empty() {
        return None;
    }
    let normalized_root = absolute_path(&root);
    let target = absolute_path(requested);
    if !path_is_inside(&normalized_root, &target) || lower_path(&normalized_root) == lower_path(&target) {
        return None;
    }
    let target_path = Path::new(&target);
    if !target_path.exists() || !target_path.is_file() {
        return None;
    }
    Some(target)
}


