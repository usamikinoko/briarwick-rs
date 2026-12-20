use std::collections::{HashMap, HashSet};
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};

#[derive(Default)]
pub struct AppState {
    pub module_since: Mutex<HashMap<String, u64>>,
    pub closing: AtomicBool,
    pub sync_running: Mutex<HashSet<String>>,
    pub sync_cancel: Mutex<HashMap<String, Arc<AtomicBool>>>,
    pub dashboard_quitting: AtomicBool,
}
