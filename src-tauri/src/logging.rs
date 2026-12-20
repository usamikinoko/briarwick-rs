use std::collections::VecDeque;
use std::fs::{self, OpenOptions};
use std::io::Write;
use std::path::PathBuf;
use std::sync::{Mutex, OnceLock};

use chrono::{Datelike, Local, TimeZone, Timelike};
use regex::Regex;
use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Emitter};

use crate::paths::app_root_dir;

pub const LOG_KEEP_DAYS: i64 = 7;
const BUFFER_LIMIT: usize = 500;
const MESSAGE_LIMIT: usize = 2000;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LogEntry {
    pub seq: u64,
    pub at: i64,
    pub level: String,
    pub scope: String,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LogPruneResult {
    pub removed: u64,
    pub kept: u64,
}

#[derive(Debug, Deserialize)]
pub struct LogReport {
    pub level: Option<String>,
    pub scope: Option<String>,
    pub message: Option<String>,
}

struct LoggerState {
    seq: u64,
    seq_day: String,
    seq_ready: bool,
    buffer: VecDeque<LogEntry>,
    directory_ready: bool,
    sink_healthy: bool,
}

static STATE: OnceLock<Mutex<LoggerState>> = OnceLock::new();
static APP: OnceLock<AppHandle> = OnceLock::new();

fn state() -> &'static Mutex<LoggerState> {
    STATE.get_or_init(|| {
        Mutex::new(LoggerState {
            seq: 0,
            seq_day: String::new(),
            seq_ready: false,
            buffer: VecDeque::new(),
            directory_ready: false,
            sink_healthy: true,
        })
    })
}

pub fn bind_app(app: AppHandle) {
    let _ = APP.set(app);
}

fn log_directory() -> PathBuf {
    app_root_dir().join("logs")
}

fn day_stamp_today() -> String {
    let now = Local::now();
    format!("{:04}{:02}{:02}", now.year(), now.month(), now.day())
}

fn log_file_for_today() -> PathBuf {
    log_directory().join(format!("{}.log", day_stamp_today()))
}

fn clock_of(at: i64) -> String {
    match Local.timestamp_millis_opt(at).single() {
        Some(date) => format!(
            "{:04}-{:02}-{:02} {:02}:{:02}:{:02}.{:03}",
            date.year(),
            date.month(),
            date.day(),
            date.hour(),
            date.minute(),
            date.second(),
            date.timestamp_subsec_millis()
        ),
        None => String::from("1970-01-01 00:00:00.000"),
    }
}

fn count_today_lines() -> u64 {
    match fs::read_to_string(log_file_for_today()) {
        Ok(text) => text.bytes().filter(|byte| *byte == b'\n').count() as u64,
        Err(_) => 0,
    }
}

fn parse_entry(entry: &LogEntry) -> String {
    format!(
        "{} {:<5} [{}] {}\n",
        clock_of(entry.at),
        entry.level.to_uppercase(),
        entry.scope,
        entry.message
    )
}

fn append_to_file(entry: &LogEntry, logger: &mut LoggerState) {
    if !logger.sink_healthy {
        return;
    }
    if !logger.directory_ready {
        if fs::create_dir_all(log_directory()).is_err() {
            logger.sink_healthy = false;
            return;
        }
        logger.directory_ready = true;
    }
    let line = parse_entry(entry);
    match OpenOptions::new().create(true).append(true).open(log_file_for_today()) {
        Ok(mut file) => {
            if file.write_all(line.as_bytes()).is_err() {
                logger.sink_healthy = false;
            }
        }
        Err(_) => logger.sink_healthy = false,
    }
}

pub fn log(level: &str, scope: &str, message: &str) -> LogEntry {
    let sanitized: String = message
        .replace("\r\n", " ")
        .replace('\n', " ")
        .chars()
        .take(MESSAGE_LIMIT)
        .collect();
    let now = chrono::Local::now().timestamp_millis();
    let today = day_stamp_today();

    let entry = {
        let mut logger = state().lock().unwrap_or_else(|e| e.into_inner());
        if !logger.seq_ready || logger.seq_day != today {
            logger.seq = count_today_lines();
            logger.seq_day = today;
            logger.seq_ready = true;
        }
        logger.seq += 1;
        let entry = LogEntry {
            seq: logger.seq,
            at: now,
            level: level.to_string(),
            scope: scope.to_string(),
            message: sanitized,
        };
        logger.buffer.push_back(entry.clone());
        while logger.buffer.len() > BUFFER_LIMIT {
            logger.buffer.pop_front();
        }
        append_to_file(&entry, &mut logger);
        entry
    };

    if let Some(app) = APP.get() {
        let _ = app.emit("log-entry", &entry);
    }
    entry
}

pub fn log_debug(scope: &str, message: &str) {
    log("debug", scope, message);
}

pub fn log_info(scope: &str, message: &str) {
    log("info", scope, message);
}

pub fn log_warn(scope: &str, message: &str) {
    log("warn", scope, message);
}

pub fn log_error(scope: &str, message: &str) {
    log("error", scope, message);
}

pub fn report_log(input: LogReport) -> LogEntry {
    let levels = ["debug", "info", "warn", "error"];
    let level = input
        .level
        .as_deref()
        .filter(|value| levels.contains(value))
        .unwrap_or("info");
    let scope = input
        .scope
        .as_deref()
        .filter(|value| !value.is_empty())
        .map(|value| value.chars().take(40).collect::<String>())
        .unwrap_or_else(|| "renderer".to_string());
    let message = input.message.unwrap_or_default();
    let text = if message.trim().is_empty() { "(空日志)".to_string() } else { message };
    log(level, &scope, &text)
}

fn line_regex() -> &'static Regex {
    static RE: OnceLock<Regex> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(r"^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})\.(\d{3})\s+([A-Z]+)\s+\[(.*?)\]\s?(.*)$")
            .expect("log line regex")
    })
}

fn parse_line(line: &str, seq: u64) -> Option<LogEntry> {
    let captures = line_regex().captures(line)?;
    let level = captures.get(8)?.as_str().to_lowercase();
    if !matches!(level.as_str(), "debug" | "info" | "warn" | "error") {
        return None;
    }
    let number = |index: usize| -> i32 { captures.get(index).and_then(|m| m.as_str().parse().ok()).unwrap_or(0) };
    let at = Local
        .with_ymd_and_hms(number(1), number(2) as u32, number(3) as u32, number(4) as u32, number(5) as u32, number(6) as u32)
        .single()
        .map(|date| date.timestamp_millis())
        .unwrap_or(0)
        + number(7) as i64;
    Some(LogEntry {
        seq,
        at,
        level,
        scope: captures.get(9)?.as_str().to_string(),
        message: captures.get(10)?.as_str().to_string(),
    })
}

pub fn read_day_logs() -> Vec<LogEntry> {
    let text = fs::read_to_string(log_file_for_today()).unwrap_or_default();
    let mut entries: Vec<LogEntry> = Vec::new();
    for (index, line) in text.split('\n').enumerate() {
        if let Some(entry) = parse_line(line, index as u64 + 1) {
            entries.push(entry);
        } else if !line.is_empty() {
            if let Some(last) = entries.last_mut() {
                last.message.push('\n');
                last.message.push_str(line);
            }
        }
    }

    let last_seq = entries.last().map(|entry| entry.seq).unwrap_or(0);
    let logger = state().lock().unwrap_or_else(|e| e.into_inner());
    for entry in logger.buffer.iter() {
        if entry.seq > last_seq {
            entries.push(entry.clone());
        }
    }
    entries
}

pub fn prune_logs(keep_days: i64) -> LogPruneResult {
    let dir = log_directory();
    let names = match fs::read_dir(&dir) {
        Ok(entries) => entries.filter_map(|entry| entry.ok()).collect::<Vec<_>>(),
        Err(_) => return LogPruneResult { removed: 0, kept: 0 },
    };

    let today = Local::now().date_naive();
    let mut removed = 0u64;
    let mut kept = 0u64;

    for entry in names {
        let name = entry.file_name().to_string_lossy().to_string();
        if name.len() != 12 || !name.ends_with(".log") {
            continue;
        }
        let year: i32 = match name[0..4].parse() {
            Ok(value) => value,
            Err(_) => continue,
        };
        let month: u32 = match name[4..6].parse() {
            Ok(value) => value,
            Err(_) => continue,
        };
        let day: u32 = match name[6..8].parse() {
            Ok(value) => value,
            Err(_) => continue,
        };
        let date = match chrono::NaiveDate::from_ymd_opt(year, month, day) {
            Some(date) => date,
            None => continue,
        };
        let age = (today - date).num_days();
        if age < keep_days {
            kept += 1;
            continue;
        }
        if fs::remove_file(entry.path()).is_ok() {
            removed += 1;
        } else {
            log_warn("log", &format!("旧日志删除失败 {name}"));
        }
    }

    log_info(
        "log",
        &format!("清理日志：删除 {removed} 个，保留 {kept} 个（保留 {keep_days} 天）"),
    );
    LogPruneResult { removed, kept }
}
