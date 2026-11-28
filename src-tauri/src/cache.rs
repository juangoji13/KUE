use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::SystemTime;

#[derive(Debug, Serialize, Deserialize)]
pub struct CacheStats {
    pub total_bytes: u64,
    pub max_bytes: u64,
    pub file_count: usize,
    pub cache_dir: String,
}

pub fn enforce_lru_limit(cache_dir: &Path, max_bytes: u64, active_paths: &[PathBuf]) -> std::io::Result<usize> {
    if !cache_dir.exists() {
        fs::create_dir_all(cache_dir)?;
        return Ok(0);
    }

    let mut entries: Vec<(PathBuf, u64, SystemTime)> = Vec::new();
    let mut total_size: u64 = 0;

    for entry in fs::read_dir(cache_dir)? {
        let entry = entry?;
        let path = entry.path();
        if path.is_file() {
            let meta = entry.metadata()?;
            let size = meta.len();
            let modified = meta.modified().unwrap_or(SystemTime::UNIX_EPOCH);
            total_size += size;
            entries.push((path, size, modified));
        }
    }

    if total_size <= max_bytes {
        return Ok(0);
    }

    // Oldest first for LRU eviction
    entries.sort_by_key(|(_, _, modified)| *modified);

    let mut removed = 0;
    for (path, size, _) in entries {
        if total_size <= max_bytes {
            break;
        }
        if active_paths.iter().any(|p| p == &path) {
            continue;
        }
        if fs::remove_file(&path).is_ok() {
            total_size = total_size.saturating_sub(size);
            removed += 1;
        }
    }

    Ok(removed)
}

pub fn clear_all_temp_audio(cache_dir: &Path) -> std::io::Result<usize> {
    if !cache_dir.exists() {
        return Ok(0);
    }
    let mut removed = 0;
    for entry in fs::read_dir(cache_dir)? {
        let entry = entry?;
        let path = entry.path();
        if path.is_file() && fs::remove_file(&path).is_ok() {
            removed += 1;
        } else if path.is_dir() && fs::remove_dir_all(&path).is_ok() {
            removed += 1;
        }
    }
    Ok(removed)
}

pub fn get_stats(cache_dir: &Path, max_mb: u64) -> CacheStats {
    let mut total_bytes = 0;
    let mut file_count = 0;
    if let Ok(read_dir) = fs::read_dir(cache_dir) {
        for entry in read_dir.flatten() {
            if let Ok(meta) = entry.metadata() {
                if meta.is_file() {
                    total_bytes += meta.len();
                    file_count += 1;
                }
            }
        }
    }
    CacheStats {
        total_bytes,
        max_bytes: max_mb * 1024 * 1024,
        file_count,
        cache_dir: cache_dir.to_string_lossy().to_string(),
    }
}
