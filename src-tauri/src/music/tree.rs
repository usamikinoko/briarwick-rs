use std::fs;
use std::path::Path;

use serde::Serialize;

use crate::util::natural_cmp;

pub const AUDIO_EXTENSIONS: [&str; 9] =
    ["mp3", "m4a", "wav", "flac", "aac", "ogg", "oga", "opus", "webm"];
const SKIP_DIRECTORIES: [&str; 3] = ["node_modules", "$recycle.bin", "system volume information"];
const MAX_DEPTH: usize = 16;

#[derive(Debug, Clone, Serialize)]
pub struct MusicNode {
    pub name: String,
    pub path: String,
    pub kind: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub children: Option<Vec<MusicNode>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tracks: Option<usize>,
}

#[derive(Debug, Clone, Serialize)]
pub struct MusicTree {
    #[serde(rename = "rootDir")]
    pub root_dir: String,
    pub nodes: Vec<MusicNode>,
}

pub fn is_audio_name(name: &str) -> bool {
    let dot = match name.rfind('.') {
        Some(index) if index > 0 => index,
        _ => return false,
    };
    let ext = name[dot + 1..].to_lowercase();
    AUDIO_EXTENSIONS.contains(&ext.as_str())
}

fn skip_directory(name: &str) -> bool {
    name.starts_with('.') || SKIP_DIRECTORIES.contains(&name.to_lowercase().as_str())
}

fn sort_nodes(nodes: &mut [MusicNode]) {
    nodes.sort_by(|left, right| {
        if left.kind != right.kind {
            return if left.kind == "folder" {
                std::cmp::Ordering::Less
            } else {
                std::cmp::Ordering::Greater
            };
        }
        natural_cmp(&left.name, &right.name)
    });
}

fn read_directory(dir: &Path, depth: usize) -> Vec<MusicNode> {
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(error) => {
            crate::logging::log_warn("music", &format!("读取目录失败 {}：{error}", dir.display()));
            return Vec::new();
        }
    };
    let mut nodes = Vec::new();
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        let path = dir.join(&name);
        let Ok(kind) = entry.file_type() else { continue };
        if kind.is_dir() {
            if skip_directory(&name) || depth >= MAX_DEPTH {
                continue;
            }
            let children = read_directory(&path, depth + 1);
            let tracks: usize = children.iter().map(|node| node.tracks.unwrap_or(0)).sum();
            nodes.push(MusicNode {
                name,
                path: path.to_string_lossy().to_string(),
                kind: "folder".into(),
                children: Some(children),
                tracks: Some(tracks),
            });
        } else if kind.is_file() && is_audio_name(&name) {
            nodes.push(MusicNode {
                name,
                path: path.to_string_lossy().to_string(),
                kind: "file".into(),
                children: None,
                tracks: Some(1),
            });
        }
    }
    sort_nodes(&mut nodes);
    nodes
}

pub fn read_tree(root: &str) -> MusicTree {
    MusicTree {
        root_dir: root.to_string(),
        nodes: read_directory(Path::new(root), 0),
    }
}
