use std::sync::atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering};
use std::sync::Arc;
use std::path::{Path, PathBuf};
use std::time::SystemTime;
use std::collections::HashMap;
use tauri::{AppHandle, Emitter, State, Manager};
use serde::{Serialize, Deserialize};
use walkdir::WalkDir;
use rayon::prelude::*;

#[derive(Default)]
pub struct ScanState {
    pub is_cancelled: Arc<AtomicBool>,
    pub is_running: Arc<AtomicBool>,
    pub is_delete_cancelled: Arc<AtomicBool>,
    pub is_delete_running: Arc<AtomicBool>,
}

#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
struct AppConfig {
    scan_directories: Vec<String>,
    #[serde(default)]
    last_scanned_at: HashMap<String, String>,
}

#[allow(non_snake_case)]
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct ScannedItemPayload {
    id: String,
    path: String,
    projectName: String,
    size: Option<u64>,
    fileCount: Option<u64>,
    lastModified: Option<String>,
    checked: bool,
    deleted: bool,
}

#[allow(non_snake_case)]
#[derive(Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
struct EnrichedItemPayload {
    id: String,
    path: String,
    size: u64,
    fileCount: u64,
    lastModified: String,
}

#[allow(non_snake_case)]
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanProgressPayload {
    totalFoldersScanned: u64,
    spaceReclaimable: u64,
    elapsedTimeMs: u64,
    currentScanningPath: String,
    dirsScannedPerSec: u64,
    nodeModulesFoundPerSec: u64,
}

#[allow(non_snake_case)]
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanFinishedPayload {
    status: String,
    errorMessage: Option<String>,
}

#[allow(non_snake_case)]
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DeleteProgressPayload {
    currentPath: String,
    deletedCount: u64,
    totalCount: u64,
    success: bool,
    errorMessage: Option<String>,
    progressPercent: Option<u32>,
}

#[allow(non_snake_case)]
#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct DeleteFinishedPayload {
    status: String,
    failedPaths: Vec<String>,
    errorMessage: Option<String>,
}

struct FolderStats {
    total_size: u64,
    file_count: u64,
    last_modified: SystemTime,
}

fn format_timestamp(timestamp: u64) -> String {
    let days = timestamp / 86400;
    let mut year = 1970;
    let mut days_left = days;
    loop {
        let leap = (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0);
        let days_in_year = if leap { 366 } else { 365 };
        if days_left < days_in_year {
            break;
        }
        days_left -= days_in_year;
        year += 1;
    }
    
    let leap = (year % 4 == 0 && year % 100 != 0) || (year % 400 == 0);
    let month_days = if leap {
        [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    } else {
        [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
    };
    
    let mut month = 1;
    for &d in &month_days {
        if days_left < d {
            break;
        }
        days_left -= d;
        month += 1;
    }
    
    let day = days_left + 1;
    format!("{:04}-{:02}-{:02}", year, month, day)
}

fn get_folder_stats(dir_path: &Path, is_cancelled: &Arc<AtomicBool>) -> Option<FolderStats> {
    if is_cancelled.load(Ordering::Relaxed) {
        return None;
    }
    
    let entries: Vec<_> = WalkDir::new(dir_path)
        .min_depth(1)
        .into_iter()
        .filter_map(Result::ok)
        .collect();
        
    if is_cancelled.load(Ordering::Relaxed) {
        return None;
    }
    
    let stats = entries.par_iter()
        .map(|entry| {
            let mut size = 0;
            let mut count = 0;
            let mut modified = SystemTime::UNIX_EPOCH;
            
            if let Ok(metadata) = entry.metadata() {
                if metadata.is_file() {
                    size = metadata.len();
                    count = 1;
                    if let Ok(m) = metadata.modified() {
                        modified = m;
                    }
                }
            }
            (size, count, modified)
        })
        .reduce(
            || (0u64, 0u64, SystemTime::UNIX_EPOCH),
            |acc, x| {
                let max_mod = if x.2 > acc.2 { x.2 } else { acc.2 };
                (acc.0 + x.0, acc.1 + x.1, max_mod)
            }
        );
        
    Some(FolderStats {
        total_size: stats.0,
        file_count: stats.1,
        last_modified: stats.2,
    })
}

fn is_ignored(name: &str) -> bool {
    name == "Windows"
        || name == "Program Files"
        || name == "Program Files (x86)"
        || name == "AppData"
        || name == ".git"
        || name == "dist"
        || name == "build"
        || name == "target"
}

fn get_config_path(app: &AppHandle) -> Result<PathBuf, String> {
    let mut path = app.path().app_data_dir().map_err(|e| e.to_string())?;
    std::fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    path.push("config.json");
    Ok(path)
}

#[tauri::command]
fn save_search_roots(app: AppHandle, roots: Vec<String>) -> Result<(), String> {
    let config_path = get_config_path(&app)?;
    let mut config = if config_path.exists() {
        let file = std::fs::File::open(&config_path).map_err(|e| e.to_string())?;
        serde_json::from_reader(file).unwrap_or_else(|_| AppConfig {
            scan_directories: Vec::new(),
            last_scanned_at: HashMap::new(),
        })
    } else {
        AppConfig {
            scan_directories: Vec::new(),
            last_scanned_at: HashMap::new(),
        }
    };
    config.scan_directories = roots;
    let file = std::fs::File::create(config_path).map_err(|e| e.to_string())?;
    serde_json::to_writer_pretty(file, &config).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_search_roots(app: AppHandle) -> Result<Vec<String>, String> {
    let config_path = get_config_path(&app)?;
    if !config_path.exists() {
        return Ok(Vec::new());
    }
    let file = std::fs::File::open(config_path).map_err(|e| e.to_string())?;
    let config: AppConfig = serde_json::from_reader(file).map_err(|e| e.to_string())?;
    Ok(config.scan_directories)
}

#[tauri::command]
fn save_last_scanned_at(app: AppHandle, last_scanned_at: HashMap<String, String>) -> Result<(), String> {
    let config_path = get_config_path(&app)?;
    let mut config = if config_path.exists() {
        let file = std::fs::File::open(&config_path).map_err(|e| e.to_string())?;
        serde_json::from_reader(file).unwrap_or_else(|_| AppConfig {
            scan_directories: Vec::new(),
            last_scanned_at: HashMap::new(),
        })
    } else {
        AppConfig {
            scan_directories: Vec::new(),
            last_scanned_at: HashMap::new(),
        }
    };
    config.last_scanned_at = last_scanned_at;
    let file = std::fs::File::create(config_path).map_err(|e| e.to_string())?;
    serde_json::to_writer_pretty(file, &config).map_err(|e| e.to_string())?;
    Ok(())
}

#[tauri::command]
fn load_last_scanned_at(app: AppHandle) -> Result<HashMap<String, String>, String> {
    let config_path = get_config_path(&app)?;
    if !config_path.exists() {
        return Ok(HashMap::new());
    }
    let file = std::fs::File::open(config_path).map_err(|e| e.to_string())?;
    let config: AppConfig = serde_json::from_reader(file).map_err(|e| e.to_string())?;
    Ok(config.last_scanned_at)
}

#[tauri::command]
fn open_in_explorer(path: String) -> Result<(), String> {
    let p = Path::new(&path);
    let target = if p.is_dir() { p } else { p.parent().unwrap_or(p) };
    std::process::Command::new("explorer")
        .arg(target.to_string_lossy().to_string())
        .spawn()
        .map_err(|e| e.to_string())?;
    Ok(())
}

fn run_filesystem_scan(
    app: AppHandle,
    search_roots: Vec<String>,
    exclusions: Vec<String>,
    is_cancelled: Arc<AtomicBool>,
    is_running: Arc<AtomicBool>,
) {
    let active_roots_counter = Arc::new(AtomicUsize::new(search_roots.len()));
    let start_time = std::time::Instant::now();

    // Atomic stats for live progressive updates
    let total_folders_scanned = Arc::new(AtomicU64::new(0));
    let total_node_modules_found = Arc::new(AtomicU64::new(0));
    let space_reclaimable = Arc::new(AtomicU64::new(0));
    let item_counter = Arc::new(AtomicU64::new(0));

    let exclusion_paths: Arc<Vec<PathBuf>> = Arc::new(
        exclusions.iter()
            .map(|s| PathBuf::from(s.trim()))
            .collect()
    );

    // Bounded channels for matching results batching
    let (tx_match, mut rx_match) = tokio::sync::mpsc::channel::<ScannedItemPayload>(20000);
    let (tx_enrich, mut rx_enrich) = tokio::sync::mpsc::channel::<EnrichedItemPayload>(20000);

    // Spawn a background batch manager for discovered folders (Phase 1)
    let app_match = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut batch = Vec::new();
        let mut last_emit = std::time::Instant::now();
        
        loop {
            tokio::select! {
                item_opt = rx_match.recv() => {
                    if let Some(item) = item_opt {
                        batch.push(item);
                        if batch.len() >= 100 || last_emit.elapsed().as_millis() > 100 {
                            if !batch.is_empty() {
                                let _ = app_match.emit("scan_matches_batch", &batch);
                                batch.clear();
                            }
                            last_emit = std::time::Instant::now();
                        }
                    } else {
                        break;
                    }
                }
                _ = tokio::time::sleep(std::time::Duration::from_millis(50)) => {
                    if !batch.is_empty() && last_emit.elapsed().as_millis() > 100 {
                        let _ = app_match.emit("scan_matches_batch", &batch);
                        batch.clear();
                        last_emit = std::time::Instant::now();
                    }
                }
            }
        }
        if !batch.is_empty() {
            let _ = app_match.emit("scan_matches_batch", &batch);
        }
    });

    // Spawn a background batch manager for sizer updates (Phase 2)
    let app_enrich = app.clone();
    tauri::async_runtime::spawn(async move {
        let mut batch = Vec::new();
        let mut last_emit = std::time::Instant::now();
        
        loop {
            tokio::select! {
                item_opt = rx_enrich.recv() => {
                    if let Some(item) = item_opt {
                        batch.push(item);
                        if batch.len() >= 50 || last_emit.elapsed().as_millis() > 100 {
                            if !batch.is_empty() {
                                let _ = app_enrich.emit("scan_enrich_batch", &batch);
                                batch.clear();
                            }
                            last_emit = std::time::Instant::now();
                        }
                    } else {
                        break;
                    }
                }
                _ = tokio::time::sleep(std::time::Duration::from_millis(50)) => {
                    if !batch.is_empty() && last_emit.elapsed().as_millis() > 100 {
                        let _ = app_enrich.emit("scan_enrich_batch", &batch);
                        batch.clear();
                        last_emit = std::time::Instant::now();
                    }
                }
            }
        }
        if !batch.is_empty() {
            let _ = app_enrich.emit("scan_enrich_batch", &batch);
        }
    });

    for root in search_roots {
        let app_handle = app.clone();
        let is_cancelled_task = is_cancelled.clone();
        let is_running_task = is_running.clone();
        let active_counter = active_roots_counter.clone();
        
        let folders_scanned = total_folders_scanned.clone();
        let node_modules_found = total_node_modules_found.clone();
        let reclaimable = space_reclaimable.clone();
        let item_idx = item_counter.clone();
        
        let exclusions_cloned = exclusion_paths.clone();
        let root_trimmed = root.trim().to_string();

        let tx_match_cloned = tx_match.clone();
        let tx_enrich_cloned = tx_enrich.clone();

        tauri::async_runtime::spawn_blocking(move || {
            let root_path = PathBuf::from(&root_trimmed);
            if !root_path.exists() || !root_path.is_dir() {
                let remaining = active_counter.fetch_sub(1, Ordering::SeqCst);
                if remaining == 1 && !is_cancelled_task.load(Ordering::Relaxed) {
                    let _ = app_handle.emit("scan_finished", ScanFinishedPayload {
                        status: "completed".to_string(),
                        errorMessage: None,
                      });
                    is_running_task.store(false, Ordering::SeqCst);
                }
                return;
            }

            let mut last_progress_emit = std::time::Instant::now();

            let exclusions_filter = exclusions_cloned.clone();
            let mut walker = WalkDir::new(&root_path)
                .min_depth(1)
                .into_iter()
                .filter_entry(move |entry| {
                    let path = entry.path();
                    if let Some(name) = path.file_name().and_then(|s| s.to_str()) {
                        if is_ignored(name) {
                            return false; // Prune OS and build folders immediately
                        }
                    }
                    
                    let is_excluded = exclusions_filter.iter().any(|ex| {
                        path.starts_with(ex) || path == *ex
                    });
                    if is_excluded {
                        return false; // Prune exclusions
                    }
                    
                    true
                });

            loop {
                if is_cancelled_task.load(Ordering::Relaxed) {
                    return; // Exit task immediately on cancellation
                }

                let entry_opt = walker.next();
                if entry_opt.is_none() {
                    break;
                }

                let entry_res = entry_opt.unwrap();
                if let Ok(entry) = entry_res {
                    let path = entry.path();
                    folders_scanned.fetch_add(1, Ordering::Relaxed);

                    // Periodically emit scanning metrics (every 100ms)
                    if last_progress_emit.elapsed().as_millis() > 100 {
                        let elapsed_sec = start_time.elapsed().as_secs();
                        let elapsed_ms = start_time.elapsed().as_millis() as u64;
                        let folders = folders_scanned.load(Ordering::Relaxed);
                        let dirs_per_sec = if elapsed_sec > 0 { folders / elapsed_sec } else { folders * 10 };
                        let found = node_modules_found.load(Ordering::Relaxed);
                        let found_per_sec = if elapsed_sec > 0 { found / elapsed_sec } else { found };

                        let _ = app_handle.emit("scan_progress", ScanProgressPayload {
                            totalFoldersScanned: folders,
                            spaceReclaimable: reclaimable.load(Ordering::Relaxed),
                            elapsedTimeMs: elapsed_ms,
                            currentScanningPath: path.to_string_lossy().to_string(),
                            dirsScannedPerSec: dirs_per_sec,
                            nodeModulesFoundPerSec: found_per_sec,
                        });
                        last_progress_emit = std::time::Instant::now();
                    }

                    if entry.file_name() == "node_modules" {
                        node_modules_found.fetch_add(1, Ordering::Relaxed);
                        let current_id_val = item_idx.fetch_add(1, Ordering::SeqCst) + 1;
                        let current_id = format!("item-{}", current_id_val);

                        let project_name = path.parent()
                            .and_then(|p| p.file_name())
                            .and_then(|s| s.to_str())
                            .unwrap_or("Unknown Project")
                            .to_string();

                        // Immediate Discover Match (Phase 1) - Send to batch channel
                        let payload = ScannedItemPayload {
                            id: current_id.clone(),
                            path: path.to_string_lossy().to_string(),
                            projectName: project_name,
                            size: None,           // Loading placeholder
                            fileCount: None,      // Loading placeholder
                            lastModified: None,   // Loading placeholder
                            checked: true,
                            deleted: false,
                        };
                        let _ = tx_match_cloned.blocking_send(payload);

                        // Skip recursing inside node_modules
                        walker.skip_current_dir();

                        // Background Enrichment Worker Spawn (Phase 2)
                        let path_enrich = path.to_path_buf();
                        let id_enrich = current_id;
                        let is_cancelled_enrich = is_cancelled_task.clone();
                        let reclaimable_enrich = reclaimable.clone();
                        let tx_enrich_worker = tx_enrich_cloned.clone();

                        tauri::async_runtime::spawn_blocking(move || {
                            if is_cancelled_enrich.load(Ordering::Relaxed) {
                                return;
                            }

                            if let Some(stats) = get_folder_stats(&path_enrich, &is_cancelled_enrich) {
                                reclaimable_enrich.fetch_add(stats.total_size, Ordering::SeqCst);

                                let last_mod_secs = stats.last_modified
                                    .duration_since(SystemTime::UNIX_EPOCH)
                                    .unwrap_or_default()
                                    .as_secs();

                                let enrich_payload = EnrichedItemPayload {
                                    id: id_enrich,
                                    path: path_enrich.to_string_lossy().to_string(),
                                    size: stats.total_size,
                                    fileCount: stats.file_count,
                                    lastModified: format_timestamp(last_mod_secs),
                                };

                                let _ = tx_enrich_worker.blocking_send(enrich_payload);
                            }
                        });
                    }
                }
            }

            let remaining = active_counter.fetch_sub(1, Ordering::SeqCst);
            if remaining == 1 && !is_cancelled_task.load(Ordering::Relaxed) {
                let folders = folders_scanned.load(Ordering::Relaxed);
                let elapsed_ms = start_time.elapsed().as_millis() as u64;

                let _ = app_handle.emit("scan_progress", ScanProgressPayload {
                    totalFoldersScanned: folders,
                    spaceReclaimable: reclaimable.load(Ordering::Relaxed),
                    elapsedTimeMs: elapsed_ms,
                    currentScanningPath: "Scan complete.".to_string(),
                    dirsScannedPerSec: 0,
                    nodeModulesFoundPerSec: 0,
                });

                let _ = app_handle.emit("scan_finished", ScanFinishedPayload {
                    status: "completed".to_string(),
                    errorMessage: None,
                });
                is_running_task.store(false, Ordering::SeqCst);
            }
        });
    }
}

#[tauri::command]
fn start_scan(
    app: AppHandle,
    state: State<'_, ScanState>,
    search_roots: Vec<String>,
    exclusions: Vec<String>,
) -> Result<(), String> {
    if state.is_running.load(Ordering::Relaxed) {
        return Err("Scan is already in progress.".to_string());
    }

    state.is_running.store(true, Ordering::SeqCst);
    state.is_cancelled.store(false, Ordering::SeqCst);

    let is_cancelled = state.is_cancelled.clone();
    let is_running = state.is_running.clone();

    run_filesystem_scan(app, search_roots, exclusions, is_cancelled, is_running);

    Ok(())
}

#[tauri::command]
fn cancel_scan(app: AppHandle, state: State<'_, ScanState>) -> Result<(), String> {
    if state.is_running.load(Ordering::Relaxed) {
        state.is_cancelled.store(true, Ordering::SeqCst);
        let _ = app.emit("scan_finished", ScanFinishedPayload {
            status: "cancelled".to_string(),
            errorMessage: None,
        });
        state.is_running.store(false, Ordering::SeqCst);
    }
    Ok(())
}

fn delete_folder_granular(
    app: &AppHandle,
    path_str: &str,
    is_cancelled: &Arc<AtomicBool>,
    deleted_files_counter: &Arc<AtomicU64>,
    total_files: u64,
    current_folder_index: u64,
    total_folders: u64,
    last_emit_time: &Arc<std::sync::Mutex<std::time::Instant>>,
) -> Result<(), String> {
    let root_path = Path::new(path_str);
    if !root_path.exists() {
        return Err(format!("Directory does not exist: {}", path_str));
    }

    // 1. Gather all entries inside root_path
    let mut entries = Vec::new();
    for entry in WalkDir::new(root_path).min_depth(1).into_iter().filter_map(Result::ok) {
        if is_cancelled.load(Ordering::Relaxed) {
            return Err("Cancelled".to_string());
        }
        entries.push(entry.path().to_path_buf());
    }

    // 2. Sort by length in descending order to delete deepest files/folders first
    entries.sort_by(|a, b| b.as_os_str().len().cmp(&a.as_os_str().len()));

    // 3. Delete files/folders one-by-one
    for entry_path in entries {
        if is_cancelled.load(Ordering::Relaxed) {
            return Err("Cancelled".to_string());
        }

        let is_dir = entry_path.is_dir();
        let delete_res = if is_dir {
            std::fs::remove_dir(&entry_path)
        } else {
            std::fs::remove_file(&entry_path)
        };

        if let Err(e) = delete_res {
            if entry_path.exists() {
                return Err(format!("Failed to delete file/folder {:?}: {}", entry_path, e));
            }
        }

        let current_deleted = deleted_files_counter.fetch_add(1, Ordering::SeqCst) + 1;

        // Check if we should emit (throttle to 50ms)
        let mut last_emit = last_emit_time.lock().unwrap();
        if last_emit.elapsed() >= std::time::Duration::from_millis(50) {
            *last_emit = std::time::Instant::now();
            let percent = if total_files > 0 {
                ((current_deleted as f64 / total_files as f64) * 100.0).round() as u32
            } else {
                0
            };

            let _ = app.emit("delete_progress", DeleteProgressPayload {
                currentPath: entry_path.to_string_lossy().to_string(),
                deletedCount: current_folder_index,
                totalCount: total_folders,
                success: true,
                errorMessage: None,
                progressPercent: Some(percent.min(99)),
            });
        }
    }

    // 4. Finally, remove the root folder itself
    if root_path.exists() {
        std::fs::remove_dir(root_path).map_err(|e| format!("Failed to delete root folder: {}", e))?;
    }

    let current_deleted = deleted_files_counter.fetch_add(1, Ordering::SeqCst) + 1;
    let percent = if total_files > 0 {
        ((current_deleted as f64 / total_files as f64) * 100.0).round() as u32
    } else {
        100
    };

    // Emit final progress for this folder
    let _ = app.emit("delete_progress", DeleteProgressPayload {
        currentPath: path_str.to_string(),
        deletedCount: current_folder_index + 1,
        totalCount: total_folders,
        success: true,
        errorMessage: None,
        progressPercent: Some(percent.min(100)),
    });

    Ok(())
}

fn delete_folder_trash(
    app: &AppHandle,
    path_str: &str,
    is_cancelled: &Arc<AtomicBool>,
    current_folder_index: u64,
    total_folders: u64,
    folder_total_files: u64,
    global_deleted_files: &Arc<AtomicU64>,
    global_total_files: u64,
) -> Result<(), String> {
    let root_path = Path::new(path_str);
    if !root_path.exists() {
        return Err(format!("Directory does not exist: {}", path_str));
    }

    // Spawn a progress ticker in a background thread that increments smoothly
    let app_clone = app.clone();
    let is_cancelled_clone = is_cancelled.clone();
    let global_deleted_files_clone = global_deleted_files.clone();
    let path_str_clone = path_str.to_string();

    let ticker_done = Arc::new(AtomicBool::new(false));
    let ticker_done_clone = ticker_done.clone();

    let ticker_thread = std::thread::spawn(move || {
        let step_duration = std::time::Duration::from_millis(50);
        let folder_target_files = folder_total_files;
        let mut simulated_added = 0;

        while !ticker_done_clone.load(Ordering::Relaxed) && !is_cancelled_clone.load(Ordering::Relaxed) {
            std::thread::sleep(step_duration);

            // Increment up to 90% of the folder's files
            if simulated_added < (folder_target_files * 90 / 100) {
                let increment = (folder_target_files / 20).max(1);
                simulated_added = (simulated_added + increment).min(folder_target_files * 90 / 100);
                
                let current_deleted = global_deleted_files_clone.load(Ordering::SeqCst) + simulated_added;
                let percent = if global_total_files > 0 {
                    ((current_deleted as f64 / global_total_files as f64) * 100.0).round() as u32
                } else {
                    0
                };

                let _ = app_clone.emit("delete_progress", DeleteProgressPayload {
                    currentPath: path_str_clone.clone(),
                    deletedCount: current_folder_index,
                    totalCount: total_folders,
                    success: true,
                    errorMessage: None,
                    progressPercent: Some(percent.min(99)),
                });
            }
        }
    });

    // Run the actual trash operation
    let trash_result = trash::delete(root_path).map_err(|e| e.to_string());

    // Stop ticker thread
    ticker_done.store(true, Ordering::SeqCst);
    let _ = ticker_thread.join();

    if is_cancelled.load(Ordering::Relaxed) {
        return Err("Cancelled".to_string());
    }

    if let Err(err) = trash_result {
        return Err(err);
    }

    // Add this folder's actual total files count to global
    global_deleted_files.fetch_add(folder_total_files, Ordering::SeqCst);
    
    let current_deleted = global_deleted_files.load(Ordering::SeqCst);
    let percent = if global_total_files > 0 {
        ((current_deleted as f64 / global_total_files as f64) * 100.0).round() as u32
    } else {
        100
    };

    // Emit final progress for this folder
    let _ = app.emit("delete_progress", DeleteProgressPayload {
        currentPath: path_str.to_string(),
        deletedCount: current_folder_index + 1,
        totalCount: total_folders,
        success: true,
        errorMessage: None,
        progressPercent: Some(percent.min(100)),
    });

    Ok(())
}

fn delete_folder_dry_run(
    app: &AppHandle,
    path_str: &str,
    is_cancelled: &Arc<AtomicBool>,
    current_folder_index: u64,
    total_folders: u64,
    folder_total_files: u64,
    global_deleted_files: &Arc<AtomicU64>,
    global_total_files: u64,
) -> Result<(), String> {
    let step_duration = std::time::Duration::from_millis(15);
    let steps = 40; // 40 steps * 15ms = 600ms per folder simulation
    let files_per_step = (folder_total_files as f64 / steps as f64).ceil() as u64;

    for step in 1..=steps {
        if is_cancelled.load(Ordering::Relaxed) {
            return Err("Cancelled".to_string());
        }

        std::thread::sleep(step_duration);

        let simulated_added = (files_per_step * step).min(folder_total_files);
        let current_deleted = global_deleted_files.load(Ordering::SeqCst) + simulated_added;
        
        let percent = if global_total_files > 0 {
            ((current_deleted as f64 / global_total_files as f64) * 100.0).round() as u32
        } else {
            0
        };

        let _ = app.emit("delete_progress", DeleteProgressPayload {
            currentPath: format!("{} (Simulated sweeping...)", path_str),
            deletedCount: current_folder_index,
            totalCount: total_folders,
            success: true,
            errorMessage: None,
            progressPercent: Some(percent.min(99)),
        });
    }

    // Add this folder's full files count to global
    global_deleted_files.fetch_add(folder_total_files, Ordering::SeqCst);

    let current_deleted = global_deleted_files.load(Ordering::SeqCst);
    let percent = if global_total_files > 0 {
        ((current_deleted as f64 / global_total_files as f64) * 100.0).round() as u32
    } else {
        100
    };

    // Emit final progress for this folder
    let _ = app.emit("delete_progress", DeleteProgressPayload {
        currentPath: path_str.to_string(),
        deletedCount: current_folder_index + 1,
        totalCount: total_folders,
        success: true,
        errorMessage: None,
        progressPercent: Some(percent.min(100)),
    });

    Ok(())
}

#[tauri::command]
fn start_deletion(
    app: AppHandle,
    state: State<'_, ScanState>,
    paths: Vec<String>,
    dry_run: bool,
    move_to_recycle_bin: bool,
) -> Result<(), String> {
    if state.is_delete_running.load(Ordering::Relaxed) {
        return Err("A sweeping deletion is already in progress.".to_string());
    }

    state.is_delete_running.store(true, Ordering::SeqCst);
    state.is_delete_cancelled.store(false, Ordering::SeqCst);

    let is_cancelled = state.is_delete_cancelled.clone();
    let is_running = state.is_delete_running.clone();

    tauri::async_runtime::spawn_blocking(move || {
        let total_folders = paths.len() as u64;
        let mut deleted_count = 0;
        let mut failed_paths = Vec::new();

        // 1. Walk all folders to get total files across all paths
        let mut folder_file_counts = Vec::new();
        let mut total_files = 0;

        for path_str in &paths {
            let p = Path::new(path_str);
            let count = if p.exists() {
                // If it is a directory, count files + directories inside it
                // We add 1 for the root folder itself
                (WalkDir::new(p).min_depth(1).into_iter().filter_map(Result::ok).count() as u64) + 1
            } else {
                1
            };
            folder_file_counts.push(count);
            total_files += count;
        }

        let global_deleted_files = Arc::new(AtomicU64::new(0));
        let last_emit_time = Arc::new(std::sync::Mutex::new(std::time::Instant::now()));

        for (idx, path_str) in paths.into_iter().enumerate() {
            if is_cancelled.load(Ordering::Relaxed) {
                let _ = app.emit("delete_finished", DeleteFinishedPayload {
                    status: "cancelled".to_string(),
                    failedPaths: failed_paths.clone(),
                    errorMessage: Some("Deletion aborted by user override.".to_string()),
                });
                is_running.store(false, Ordering::SeqCst);
                return;
            }

            let folder_files = folder_file_counts[idx];

            let result = if dry_run {
                delete_folder_dry_run(
                    &app,
                    &path_str,
                    &is_cancelled,
                    idx as u64,
                    total_folders,
                    folder_files,
                    &global_deleted_files,
                    total_files,
                )
            } else if move_to_recycle_bin {
                delete_folder_trash(
                    &app,
                    &path_str,
                    &is_cancelled,
                    idx as u64,
                    total_folders,
                    folder_files,
                    &global_deleted_files,
                    total_files,
                )
            } else {
                delete_folder_granular(
                    &app,
                    &path_str,
                    &is_cancelled,
                    &global_deleted_files,
                    total_files,
                    idx as u64,
                    total_folders,
                    &last_emit_time,
                )
            };

            match result {
                Ok(_) => {
                    deleted_count += 1;
                }
                Err(err) => {
                    failed_paths.push(path_str.clone());
                    
                    // Add this folder's files count to progress so progress doesn't stall/break
                    global_deleted_files.fetch_add(folder_files, Ordering::SeqCst);
                    let current_deleted = global_deleted_files.load(Ordering::SeqCst);
                    let percent = if total_files > 0 {
                        ((current_deleted as f64 / total_files as f64) * 100.0).round() as u32
                    } else {
                        100
                    };

                    let _ = app.emit("delete_progress", DeleteProgressPayload {
                        currentPath: path_str,
                        deletedCount: idx as u64,
                        totalCount: total_folders,
                        success: false,
                        errorMessage: Some(err),
                        progressPercent: Some(percent.min(100)),
                    });
                }
            }
        }

        let final_status = if failed_paths.is_empty() {
            "completed".to_string()
        } else if deleted_count == 0 {
            "failed".to_string()
        } else {
            "completed".to_string()
        };

        let _ = app.emit("delete_finished", DeleteFinishedPayload {
            status: final_status,
            failedPaths: failed_paths,
            errorMessage: None,
        });

        is_running.store(false, Ordering::SeqCst);
    });

    Ok(())
}

#[tauri::command]
fn cancel_deletion(state: State<'_, ScanState>) -> Result<(), String> {
    if state.is_delete_running.load(Ordering::Relaxed) {
        state.is_delete_cancelled.store(true, Ordering::SeqCst);
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(ScanState::default())
        .invoke_handler(tauri::generate_handler![
            start_scan,
            cancel_scan,
            save_search_roots,
            load_search_roots,
            save_last_scanned_at,
            load_last_scanned_at,
            open_in_explorer,
            start_deletion,
            cancel_deletion
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
