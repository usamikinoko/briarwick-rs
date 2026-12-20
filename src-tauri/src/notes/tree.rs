use std::fs;
use std::path::Path;

use serde::Serialize;

use crate::util::natural_cmp;
use crate::word_count::count_words;

const NOTE_EXTENSIONS: [&str; 2] = ["md", "markdown"];
const SKIP_DIRECTORIES: [&str; 3] = ["node_modules", "$recycle.bin", "system volume information"];
const MAX_DEPTH: usize = 16;

#[derive(Debug, Clone, Serialize)]
pub struct NoteNode {
    pub name: String,
    pub path: String,
    pub kind: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub children: Option<Vec<NoteNode>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub words: Option<usize>,
}

#[derive(Debug, Clone, Serialize)]
pub struct NoteTree {
    #[serde(rename = "rootDir")]
    pub root_dir: String,
    pub nodes: Vec<NoteNode>,
}

fn is_note(name: &str) -> bool {
    let dot = match name.rfind('.') {
        Some(index) if index > 0 => index,
        _ => return false,
    };
    let ext = name[dot + 1..].to_lowercase();
    NOTE_EXTENSIONS.contains(&ext.as_str())
}

fn skip_directory(name: &str) -> bool {
    name.starts_with('.') || SKIP_DIRECTORIES.contains(&name.to_lowercase().as_str())
}

fn sort_nodes(nodes: &mut [NoteNode]) {
    nodes.sort_by(|left, right| {
        if left.kind != right.kind {
            return if left.kind == "folder" { std::cmp::Ordering::Less } else { std::cmp::Ordering::Greater };
        }
        natural_cmp(&left.name, &right.name)
    });
}

fn read_directory(dir: &Path, depth: usize) -> Vec<NoteNode> {
    let entries = match fs::read_dir(dir) {
        Ok(entries) => entries,
        Err(error) => {
            crate::logging::log_warn("notes", &format!("读取目录失败 {}：{error}", dir.display()));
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
            let words: usize = children.iter().filter_map(|node| node.words).sum();
            nodes.push(NoteNode {
                name,
                path: path.to_string_lossy().to_string(),
                kind: "folder".into(),
                children: Some(children),
                words: Some(words),
            });
        } else if kind.is_file() && is_note(&name) {
            let words = fs::read_to_string(&path).ok().map(|text| count_words(&text));
            nodes.push(NoteNode {
                name,
                path: path.to_string_lossy().to_string(),
                kind: "file".into(),
                children: None,
                words,
            });
        }
    }
    sort_nodes(&mut nodes);
    nodes
}

pub fn read_tree(root: &str) -> NoteTree {
    let path = Path::new(root);
    NoteTree {
        root_dir: root.to_string(),
        nodes: read_directory(path, 0),
    }
}
