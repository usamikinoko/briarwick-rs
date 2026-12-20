use chrono::{Datelike, Duration, Local, NaiveDate};

pub fn today_key() -> String {
    day_key(&Local::now().date_naive())
}

pub fn day_key(date: &NaiveDate) -> String {
    format!("{:04}-{:02}-{:02}", date.year(), date.month(), date.day())
}

pub fn day_of(key: &str) -> Option<NaiveDate> {
    NaiveDate::parse_from_str(key, "%Y-%m-%d").ok()
}

pub fn add_days(date: NaiveDate, days: i64) -> NaiveDate {
    date + Duration::days(days)
}

pub fn days_between(from: &str, to: &str) -> Option<i64> {
    let from = day_of(from)?;
    let to = day_of(to)?;
    Some((to - from).num_days())
}
