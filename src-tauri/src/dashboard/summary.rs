use std::collections::{BTreeMap, BTreeSet};

use chrono::NaiveDate;
use serde::Serialize;

use super::day::{add_days, day_key, day_of, days_between, today_key};
use super::store::{DashboardData, DayDelta, WordsSection};

const MONTH_DAYS: i64 = 30;
const YEAR_DAYS: i64 = 365;
const HEAT_DAYS: i64 = 371;
const RECENT_DAYS: i64 = 7;

#[derive(Debug, Clone, Serialize)]
pub struct DailyDelta {
    pub date: String,
    pub net: i64,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardNotes {
    pub today: i64,
    pub streak: i64,
    pub month_words: i64,
    pub month_files: usize,
    pub heat: Vec<DailyDelta>,
    pub recent: Vec<DailyDelta>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardJournal {
    pub streak: i64,
    pub month_words: i64,
    pub year_words: i64,
    pub year_days: i64,
    pub heat: Vec<DailyDelta>,
}

#[derive(Debug, Clone, Serialize)]
pub struct DashboardImages {
    pub heat: Vec<DailyDelta>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DashboardSummary {
    pub notes: DashboardNotes,
    pub journal: DashboardJournal,
    pub images: DashboardImages,
    pub collected_at: i64,
}

fn delta_of(days: &BTreeMap<String, DayDelta>, date: NaiveDate) -> DailyDelta {
    let key = day_key(&date);
    DailyDelta { net: days.get(&key).map(|delta| delta.net).unwrap_or(0), date: key }
}

fn series(days: &BTreeMap<String, DayDelta>, start: NaiveDate, count: i64) -> Vec<DailyDelta> {
    (0..count).map(|index| delta_of(days, add_days(start, index))).collect()
}

fn heat_series(days: &BTreeMap<String, DayDelta>, anchor: NaiveDate) -> Vec<DailyDelta> {
    series(days, add_days(anchor, -(HEAT_DAYS - 1)), HEAT_DAYS)
}

fn recent_series(days: &BTreeMap<String, DayDelta>, anchor: NaiveDate, count: i64) -> Vec<DailyDelta> {
    (0..count).map(|index| delta_of(days, add_days(anchor, -index))).collect()
}

fn streak_of(days: &BTreeMap<String, DayDelta>, today: &str) -> i64 {
    let wrote = |date: NaiveDate| days.get(&day_key(&date)).map(|delta| delta.net > 0).unwrap_or(false);
    let Some(mut cursor) = day_of(today) else { return 0 };
    if !wrote(cursor) {
        cursor = add_days(cursor, -1);
    }
    let mut count = 0;
    while wrote(cursor) && count < 4000 {
        count += 1;
        cursor = add_days(cursor, -1);
    }
    count
}

fn record_streak(recorded: &[String], today: &str) -> i64 {
    let wrote = |key: &str| recorded.iter().any(|item| item == key);
    let Some(mut cursor) = day_of(today) else { return 0 };
    if !wrote(&day_key(&cursor)) {
        cursor = add_days(cursor, -1);
    }
    let mut count = 0;
    while wrote(&day_key(&cursor)) && count < 4000 {
        count += 1;
        cursor = add_days(cursor, -1);
    }
    count
}

fn days_recorded(recorded: &[String], today: &str) -> i64 {
    recorded
        .iter()
        .filter(|key| days_between(key, today).map(|days| days < YEAR_DAYS).unwrap_or(false))
        .count() as i64
}

fn net_words(days: &BTreeMap<String, DayDelta>, today: &str, window_days: i64) -> i64 {
    days.iter()
        .filter(|(key, _)| days_between(key, today).map(|days| days < window_days).unwrap_or(false))
        .map(|(_, delta)| delta.net)
        .sum()
}

fn month_files(touched: &BTreeMap<String, Vec<String>>, today: &str) -> usize {
    let mut paths: BTreeSet<String> = BTreeSet::new();
    for (key, list) in touched {
        if days_between(key, today).map(|days| days < MONTH_DAYS).unwrap_or(false) {
            for path in list {
                paths.insert(path.clone());
            }
        }
    }
    paths.len()
}

fn _section_unused(_: &WordsSection) {}

pub fn build_summary(data: DashboardData) -> DashboardSummary {
    let today = today_key();
    let anchor = day_of(&today).unwrap_or_else(|| chrono::Local::now().date_naive());

    DashboardSummary {
        notes: DashboardNotes {
            today: data.notes.days.get(&today).map(|delta| delta.net).unwrap_or(0),
            streak: streak_of(&data.notes.days, &today),
            month_words: net_words(&data.notes.days, &today, MONTH_DAYS),
            month_files: month_files(&data.notes.touched, &today),
            heat: heat_series(&data.notes.days, anchor),
            recent: recent_series(&data.notes.days, anchor, RECENT_DAYS),
        },
        journal: DashboardJournal {
            streak: record_streak(&data.journal.recorded, &today),
            month_words: net_words(&data.journal.days, &today, MONTH_DAYS),
            year_words: net_words(&data.journal.days, &today, YEAR_DAYS),
            year_days: days_recorded(&data.journal.recorded, &today),
            heat: heat_series(&data.journal.days, anchor),
        },
        images: DashboardImages { heat: heat_series(&data.images.days, anchor) },
        collected_at: data.updated_at,
    }
}
