mod bridge;
mod cache;
mod db;

use db::{DbState, HotCue, KeyBinding, TrackMeta};
use std::path::PathBuf;
use std::sync::Mutex;
use tauri::{Manager, State};

pub struct AppPaths {
    pub temp_audio_dir: PathBuf,
}

#[tauri::command]
fn db_upsert_track(state: State<DbState>, track: TrackMeta) -> Result<i64, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    db::upsert_track(&conn, &track).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_upsert_hot_cue(state: State<DbState>, cue: HotCue) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    db::upsert_hot_cue(&conn, &cue).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_get_hot_cues(state: State<DbState>, track_id: i64) -> Result<Vec<HotCue>, String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    db::get_hot_cues(&conn, track_id).map_err(|e| e.to_string())
}

#[tauri::command]
fn db_upsert_key_binding(state: State<DbState>, binding: KeyBinding) -> Result<(), String> {
    let conn = state.conn.lock().map_err(|e| e.to_string())?;
    db::upsert_key_binding(&conn, &binding).map_err(|e| e.to_string())
}

#[tauri::command]
fn get_cache_stats(paths: State<AppPaths>) -> Result<cache::CacheStats, String> {
    Ok(cache::get_stats(&paths.temp_audio_dir, 300))
}

#[tauri::command]
fn cleanup_temp_audio(paths: State<AppPaths>, active_files: Vec<String>) -> Result<usize, String> {
    let active: Vec<PathBuf> = active_files.into_iter().map(PathBuf::from).collect();
    cache::enforce_lru_limit(&paths.temp_audio_dir, 300 * 1024 * 1024, &active)
        .map_err(|e| e.to_string())
}

#[tauri::command]
async fn search_youtube(query: String, limit: Option<usize>) -> Result<Vec<bridge::YoutubeSearchResult>, String> {
    bridge::search_youtube_sidecar(&query, limit.unwrap_or(10)).await
}

#[tauri::command]
async fn resolve_youtube_audio(
    paths: State<'_, AppPaths>,
    external_id: String,
) -> Result<String, String> {
    let result = bridge::download_audio_to_temp(&external_id, &paths.temp_audio_dir).await?;
    let _ = cache::enforce_lru_limit(&paths.temp_audio_dir, 300 * 1024 * 1024, &[]);
    Ok(result)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| PathBuf::from("."));
            std::fs::create_dir_all(&app_data)?;

            let temp_audio_dir = app_data.join("temp-audio");
            std::fs::create_dir_all(&temp_audio_dir)?;

            let db_path = app_data.join("kue_meta.sqlite");
            let conn = db::init_db(&db_path).expect("failed to initialize SQLite");

            app.manage(DbState {
                conn: Mutex::new(conn),
            });
            app.manage(AppPaths {
                temp_audio_dir: temp_audio_dir.clone(),
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::Destroyed = event {
                if let Some(paths) = window.try_state::<AppPaths>() {
                    let _ = cache::clear_all_temp_audio(&paths.temp_audio_dir);
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            db_upsert_track,
            db_upsert_hot_cue,
            db_get_hot_cues,
            db_upsert_key_binding,
            get_cache_stats,
            cleanup_temp_audio,
            search_youtube,
            resolve_youtube_audio,
        ])
        .run(tauri::generate_context!())
        .expect("error while running KUE tauri application");
}
