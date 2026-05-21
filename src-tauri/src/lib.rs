use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::path::{Path, PathBuf};
use std::time::SystemTime;
use tauri::{AppHandle, Emitter, State};
use serde::Serialize;

#[derive(Default)]
pub struct ScanState {
    pub is_cancelled: Arc<AtomicBool>,
    pub is_running: Arc<AtomicBool>,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScannedItemPayload {
    id: String,
    path: String,
    project_name: String,
    size: u64,
    last_modified: String,
    checked: bool,
    deleted: bool,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanProgressPayload {
    totalFoldersScanned: u64,
    spaceReclaimable: u64,
    elapsedTimeMs: u64,
    currentScanningPath: String,
}

#[derive(Clone, Serialize)]
#[serde(rename_all = "camelCase")]
struct ScanFinishedPayload {
    status: String,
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
    let mut total_size = 0;
    let mut file_count = 0;
    let mut last_modified = SystemTime::UNIX_EPOCH;
    
    let mut stack = vec![dir_path.to_path_buf()];
    
    while let Some(current_path) = stack.pop() {
        if is_cancelled.load(Ordering::Relaxed) {
            return None;
        }
        
        if let Ok(entries) = std::fs::read_dir(current_path) {
            for entry in entries.flatten() {
                if is_cancelled.load(Ordering::Relaxed) {
                    return None;
                }
                
                if let Ok(file_type) = entry.file_type() {
                    if file_type.is_symlink() {
                        continue;
                    }
                }
                
                if let Ok(metadata) = entry.metadata() {
                    if metadata.is_dir() {
                        stack.push(entry.path());
                    } else if metadata.is_file() {
                        total_size += metadata.len();
                        file_count += 1;
                        if let Ok(modified) = metadata.modified() {
                            if modified > last_modified {
                                last_modified = modified;
                            }
                        }
                    }
                }
            }
        }
    }
    
    Some(FolderStats {
        total_size,
        file_count,
        last_modified,
    })
}

async fn run_filesystem_scan(
    app: AppHandle,
    search_roots: Vec<String>,
    exclusions: Vec<String>,
    is_cancelled: Arc<AtomicBool>,
    is_running: Arc<AtomicBool>,
) {
    let start_time = std::time::Instant::now();
    let mut total_folders_scanned = 0;
    let mut total_space_reclaimable = 0;
    
    let exclusion_paths: Vec<PathBuf> = exclusions.iter()
        .map(|s| PathBuf::from(s.trim()))
        .collect();

    let mut stack: Vec<PathBuf> = Vec::new();
    for root in search_roots {
        let root_path = PathBuf::from(root.trim());
        if root_path.exists() && root_path.is_dir() {
            stack.push(root_path);
        }
    }

    let mut last_progress_emit = std::time::Instant::now();
    let mut item_counter = 0;

    while let Some(current_dir) = stack.pop() {
        if is_cancelled.load(Ordering::Relaxed) {
            let _ = app.emit("scan_finished", ScanFinishedPayload {
                status: "cancelled".to_string(),
                errorMessage: None,
            });
            is_running.store(false, Ordering::SeqCst);
            return;
        }

        if last_progress_emit.elapsed().as_millis() > 120 {
            tokio::task::yield_now().await;
            
            let _ = app.emit("scan_progress", ScanProgressPayload {
                totalFoldersScanned: total_folders_scanned,
                spaceReclaimable: total_space_reclaimable,
                elapsedTimeMs: start_time.elapsed().as_millis() as u64,
                currentScanningPath: current_dir.to_string_lossy().to_string(),
            });
            last_progress_emit = std::time::Instant::now();
        }

        if let Ok(entries) = std::fs::read_dir(&current_dir) {
            for entry in entries.flatten() {
                if is_cancelled.load(Ordering::Relaxed) {
                    break;
                }

                let path = entry.path();
                
                if let Ok(file_type) = entry.file_type() {
                    if file_type.is_symlink() {
                        continue;
                    }
                }

                if let Ok(metadata) = entry.metadata() {
                    let is_dir = metadata.is_dir();
                    if !is_dir {
                        continue;
                    }

                    if let Some(name_os) = path.file_name() {
                        if let Some(name) = name_os.to_str() {
                            if name == "Windows" 
                                || name == "Program Files" 
                                || name == "Program Files (x86)" 
                                || name == "AppData" 
                                || name == ".git" 
                                || name == "dist" 
                                || name == "build"
                                || name == "target"
                            {
                                continue;
                            }

                            if name == "node_modules" {
                                total_folders_scanned += 1;
                                
                                if let Some(stats) = get_folder_stats(&path, &is_cancelled) {
                                    item_counter += 1;
                                    total_space_reclaimable += stats.total_size;

                                    let project_name = path.parent()
                                        .and_then(|p| p.file_name())
                                        .and_then(|s| s.to_str())
                                        .unwrap_or("Unknown Project")
                                        .to_string();

                                    let last_mod_secs = stats.last_modified
                                        .duration_since(SystemTime::UNIX_EPOCH)
                                        .unwrap_or_default()
                                        .as_secs();

                                    let payload = ScannedItemPayload {
                                        id: format!("item-{}", item_counter),
                                        path: path.to_string_lossy().to_string(),
                                        project_name,
                                        size: stats.total_size,
                                        last_modified: format_timestamp(last_mod_secs),
                                        checked: true,
                                        deleted: false,
                                    };

                                    let _ = app.emit("scan_match", payload);
                                }
                                
                                continue;
                            }
                        }
                    }

                    let is_excluded = exclusion_paths.iter().any(|ex| {
                        path.starts_with(ex) || path == *ex
                    });
                    if is_excluded {
                        continue;
                    }

                    total_folders_scanned += 1;
                    stack.push(path);
                }
            }
        }
    }

    let _ = app.emit("scan_progress", ScanProgressPayload {
        totalFoldersScanned: total_folders_scanned,
        spaceReclaimable: total_space_reclaimable,
        elapsedTimeMs: start_time.elapsed().as_millis() as u64,
        currentScanningPath: "Scan complete.".to_string(),
    });

    let _ = app.emit("scan_finished", ScanFinishedPayload {
        status: "completed".to_string(),
        errorMessage: None,
    });

    is_running.store(false, Ordering::SeqCst);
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

    tauri::async_runtime::spawn(async move {
        run_filesystem_scan(app, search_roots, exclusions, is_cancelled, is_running).await;
    });

    Ok(())
}

#[tauri::command]
fn cancel_scan(state: State<'_, ScanState>) -> Result<(), String> {
    if state.is_running.load(Ordering::Relaxed) {
        state.is_cancelled.store(true, Ordering::SeqCst);
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .manage(ScanState::default())
        .invoke_handler(tauri::generate_handler![start_scan, cancel_scan])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
