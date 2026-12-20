use std::collections::{BTreeMap, BTreeSet, VecDeque};
use std::fs;
use std::path::Path;

use tauri::AppHandle;

use super::day::today_key;
use super::store::{read_dashboard, write_dashboard, DashboardData, DayDelta, ImagesSection, WordsSection};
use crate::config::{image_root_dir, journal_root_dir, notes_root_dir};
use crate::library::listing::{is_image_name, is_skipped_directory};
use crate::paths::lower_path;
use crate::word_count::count_words;

fn flatten_files(nodes: &[crate::notes::tree::NoteNode], out: &mut Vec<String>) {
    for node in nodes {
        if node.kind == "file" {
            out.push(node.path.clone());
        } else if let Some(children) = &node.children {
            flatten_files(children, out);
        }
    }
}

fn words_of(path: &str) -> Option<i64> {
    fs::read_to_string(path).ok().map(|text| count_words(&text) as i64)
}

fn image_files(root: &str) -> Vec<String> {
    let mut files = Vec::new();
    let mut queue: VecDeque<String> = VecDeque::new();
    queue.push_back(root.to_string());
    while let Some(dir) = queue.pop_front() {
        let Ok(entries) = fs::read_dir(&dir) else { continue };
        for entry in entries.flatten() {
            let name = entry.file_name().to_string_lossy().to_string();
            let path = Path::new(&dir).join(&name);
            let Ok(kind) = entry.file_type() else { continue };
            if kind.is_dir() {
                if !is_skipped_directory(&name) {
                    queue.push_back(path.to_string_lossy().to_string());
                }
            } else if kind.is_file() && is_image_name(&name) {
                files.push(path.to_string_lossy().to_string());
            }
        }
    }
    files
}

fn merge_day(days: &mut BTreeMap<String, DayDelta>, key: &str, net: i64) {
    days.entry(key.to_string()).and_modify(|delta| delta.net += net).or_insert(DayDelta { net });
}

fn collect_words(section: &mut WordsSection, root: &str, key: &str, baseline: bool) {
    let tree = crate::notes::tree::read_tree(root);
    let mut paths = Vec::new();
    flatten_files(&tree.nodes, &mut paths);

    let mut next: BTreeMap<String, i64> = BTreeMap::new();
    let mut touched: Vec<String> = Vec::new();
    let mut net = 0i64;

    for path in &paths {
        let current = words_of(path);
        let previous = section.files.get(path).copied();
        match current {
            None => {
                if let Some(previous) = previous {
                    next.insert(path.clone(), previous);
                }
            }
            Some(current) => {
                next.insert(path.clone(), current);
                if baseline {
                    continue;
                }
                let diff = current - previous.unwrap_or(0);
                if diff == 0 {
                    continue;
                }
                net += diff;
                touched.push(path.clone());
            }
        }
    }

    if !baseline {
        for (path, previous) in &section.files {
            if !next.contains_key(path) {
                net -= *previous;
                touched.push(path.clone());
            }
        }
        merge_day(&mut section.days, key, net);
        if !touched.is_empty() {
            let entry = section.touched.entry(key.to_string()).or_default();
            let mut seen: BTreeSet<String> = entry.iter().cloned().collect();
            for path in touched {
                if seen.insert(path.clone()) {
                    entry.push(path);
                }
            }
            if !section.recorded.iter().any(|item| item == key) {
                section.recorded.push(key.to_string());
            }
        }
    }

    section.files = next;
}

fn collect_images(data: &mut DashboardData, root: &str, key: &str, baseline: bool) {
    let next = image_files(root);
    if !baseline {
        let known: BTreeSet<String> = data.images.files.iter().cloned().collect();
        let current: BTreeSet<String> = next.iter().cloned().collect();
        let mut net = 0i64;
        for path in &next {
            if !known.contains(path) {
                net += 1;
            }
        }
        for path in &data.images.files {
            if !current.contains(path) {
                net -= 1;
            }
        }
        merge_day(&mut data.images.days, key, net);
    }
    data.images.files = next;
}

pub async fn collect_dashboard(app: &AppHandle) -> DashboardData {
    let mut data = read_dashboard(app);
    let key = today_key();
    let notes_root = notes_root_dir();
    let journal_root = journal_root_dir();
    let image_root = image_root_dir();

    let notes_baseline = lower_path(&notes_root) != lower_path(&data.notes_root);
    let journal_baseline = lower_path(&journal_root) != lower_path(&data.journal_root);
    let images_baseline = lower_path(&image_root) != lower_path(&data.image_root);

    if notes_baseline {
        data.notes = WordsSection::default();
        data.notes_root = notes_root.clone();
    }
    if journal_baseline {
        data.journal = WordsSection::default();
        data.journal_root = journal_root.clone();
    }
    if images_baseline {
        data.images = ImagesSection::default();
        data.image_root = image_root.clone();
    }

    if !notes_root.is_empty() {
        let mut section = std::mem::take(&mut data.notes);
        collect_words(&mut section, &notes_root, &key, notes_baseline);
        data.notes = section;
    }
    if !journal_root.is_empty() {
        let mut section = std::mem::take(&mut data.journal);
        collect_words(&mut section, &journal_root, &key, journal_baseline);
        data.journal = section;
    }
    if !image_root.is_empty() {
        collect_images(&mut data, &image_root, &key, images_baseline);
    }

    data.updated_at = chrono::Local::now().timestamp_millis();
    write_dashboard(app, data.clone());
    data
}
