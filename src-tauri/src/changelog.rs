use std::fs;

use serde::Serialize;
use serde_yaml::Value;

use crate::paths::app_root_dir;

#[derive(Debug, Clone, Serialize)]
pub struct ChangelogItem {
    pub time: String,
    pub tag: String,
    pub text: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ChangelogDay {
    pub date: String,
    pub items: Vec<ChangelogItem>,
}

fn as_text(value: Option<&Value>) -> String {
    match value {
        Some(Value::String(text)) => text.trim().to_string(),
        _ => String::new(),
    }
}

pub fn load_changelog() -> Vec<ChangelogDay> {
    let path = app_root_dir().join("update.yaml");
    let text = match fs::read_to_string(&path) {
        Ok(text) => text,
        Err(_) => return Vec::new(),
    };
    let raw: Value = match serde_yaml::from_str(&text) {
        Ok(value) => value,
        Err(error) => {
            crate::logging::log_warn("changelog", &format!("update.yaml 读取失败：{error}"));
            return Vec::new();
        }
    };
    let Some(days) = raw.as_sequence() else {
        return Vec::new();
    };

    let mut result = Vec::new();
    for day in days {
        let Some(map) = day.as_mapping() else {
            continue;
        };
        let date = as_text(map.get(Value::String("date".into())));
        let items_value = map.get(Value::String("items".into())).and_then(|v| v.as_sequence());
        let mut items = Vec::new();
        if let Some(list) = items_value {
            for item in list {
                let Some(item_map) = item.as_mapping() else {
                    continue;
                };
                let text = as_text(item_map.get(Value::String("text".into())));
                if text.is_empty() {
                    continue;
                }
                items.push(ChangelogItem {
                    time: as_text(item_map.get(Value::String("time".into()))),
                    tag: as_text(item_map.get(Value::String("tag".into()))),
                    text,
                });
            }
        }
        if !date.is_empty() && !items.is_empty() {
            result.push(ChangelogDay { date, items });
        }
    }
    result
}
