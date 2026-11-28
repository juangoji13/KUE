use serde::{Deserialize, Serialize};
use std::path::Path;
use tokio::process::Command;

#[derive(Debug, Serialize, Deserialize)]
pub struct YoutubeSearchResult {
    pub external_id: String,
    pub title: String,
    pub artist: String,
    pub duration_sec: f64,
    pub thumbnail_url: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct StemsPaths {
    pub vocals: String,
    pub drums: String,
    pub bass: String,
    pub other: String,
}

pub async fn search_youtube_sidecar(query: &str, limit: usize) -> Result<Vec<YoutubeSearchResult>, String> {
    let search_arg = format!("ytsearch{}:{}", limit.min(15), query);
    let output = Command::new("yt-dlp")
        .args([
            "--dump-json",
            "--flat-playlist",
            "--no-warnings",
            "--skip-download",
            &search_arg,
        ])
        .output()
        .await
        .map_err(|e| format!("Failed to launch yt-dlp sidecar: {e}"))?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }

    let stdout = String::from_utf8_lossy(&output.stdout);
    let mut results = Vec::new();
    for line in stdout.lines() {
        if let Ok(v) = serde_json::from_str::<serde_json::Value>(line) {
            let id = v["id"].as_str().unwrap_or_default().to_string();
            if id.is_empty() {
                continue;
            }
            results.push(YoutubeSearchResult {
                external_id: id.clone(),
                title: v["title"].as_str().unwrap_or("Untitled").to_string(),
                artist: v["uploader"]
                    .as_str()
                    .or_else(|| v["channel"].as_str())
                    .unwrap_or("Unknown")
                    .to_string(),
                duration_sec: v["duration"].as_f64().unwrap_or(0.0),
                thumbnail_url: format!("https://i.ytimg.com/vi/{id}/mqdefault.jpg"),
            });
        }
    }
    Ok(results)
}

pub async fn download_audio_to_temp(external_id: &str, temp_dir: &Path) -> Result<String, String> {
    let out_template = temp_dir
        .join(format!("{external_id}.%(ext)s"))
        .to_string_lossy()
        .to_string();
    let url = format!("https://www.youtube.com/watch?v={external_id}");

    let output = Command::new("yt-dlp")
        .args([
            "-f",
            "bestaudio/best",
            "--extract-audio",
            "--audio-format",
            "mp3",
            "--audio-quality",
            "0",
            "--no-playlist",
            "-o",
            &out_template,
            &url,
        ])
        .output()
        .await
        .map_err(|e| format!("yt-dlp audio fetch failed: {e}"))?;

    if !output.status.success() {
        return Err(String::from_utf8_lossy(&output.stderr).to_string());
    }

    let mp3_path = temp_dir.join(format!("{external_id}.mp3"));
    Ok(mp3_path.to_string_lossy().to_string())
}
