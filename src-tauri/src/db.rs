use rusqlite::{params, Connection, Result};
use serde::{Deserialize, Serialize};
use std::path::Path;
use std::sync::Mutex;

pub struct DbState {
    pub conn: Mutex<Connection>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct TrackMeta {
    pub id: Option<i64>,
    pub source: String,
    pub external_id: String,
    pub title: String,
    pub artist: String,
    pub duration_sec: f64,
    pub bpm: f64,
    pub musical_key: String,
    pub camelot_code: String,
    pub last_played_at: Option<String>,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct HotCue {
    pub id: Option<i64>,
    pub track_id: i64,
    pub slot: i32,
    pub position_sec: f64,
    pub label: String,
    pub color: String,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct SavedLoop {
    pub id: Option<i64>,
    pub track_id: i64,
    pub start_sec: f64,
    pub end_sec: f64,
    pub beats: i32,
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct KeyBinding {
    pub action_id: String,
    pub key_combo: String,
    pub deck_index: i32,
    pub updated_at: String,
}

pub fn init_db(db_path: &Path) -> Result<Connection> {
    let conn = Connection::open(db_path)?;
    conn.execute_batch(
        "
        PRAGMA foreign_keys = ON;

        CREATE TABLE IF NOT EXISTS tracks_meta (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source TEXT NOT NULL CHECK(source IN ('youtube', 'spotify', 'local')),
            external_id TEXT NOT NULL UNIQUE,
            title TEXT NOT NULL,
            artist TEXT NOT NULL,
            duration_sec REAL NOT NULL DEFAULT 0,
            bpm REAL NOT NULL DEFAULT 120.0,
            musical_key TEXT NOT NULL DEFAULT 'Am',
            camelot_code TEXT NOT NULL DEFAULT '8A',
            last_played_at TEXT
        );

        CREATE TABLE IF NOT EXISTS hot_cues (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            track_id INTEGER NOT NULL,
            slot INTEGER NOT NULL CHECK(slot BETWEEN 1 AND 8),
            position_sec REAL NOT NULL,
            label TEXT NOT NULL DEFAULT '',
            color TEXT NOT NULL DEFAULT '#F59E0B',
            UNIQUE(track_id, slot),
            FOREIGN KEY(track_id) REFERENCES tracks_meta(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS saved_loops (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            track_id INTEGER NOT NULL,
            start_sec REAL NOT NULL,
            end_sec REAL NOT NULL,
            beats INTEGER NOT NULL,
            FOREIGN KEY(track_id) REFERENCES tracks_meta(id) ON DELETE CASCADE
        );

        CREATE TABLE IF NOT EXISTS key_bindings (
            action_id TEXT PRIMARY KEY,
            key_combo TEXT NOT NULL UNIQUE,
            deck_index INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS app_settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        );

        INSERT OR IGNORE INTO app_settings (key, value) VALUES ('max_cache_mb', '300');
        INSERT OR IGNORE INTO app_settings (key, value) VALUES ('deck_mode', '2');
        INSERT OR IGNORE INTO app_settings (key, value) VALUES ('didactic_hints', 'true');
        ",
    )?;
    Ok(conn)
}

pub fn upsert_track(conn: &Connection, track: &TrackMeta) -> Result<i64> {
    conn.execute(
        "INSERT INTO tracks_meta (source, external_id, title, artist, duration_sec, bpm, musical_key, camelot_code, last_played_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, COALESCE(?9, datetime('now')))
         ON CONFLICT(external_id) DO UPDATE SET
           title = excluded.title,
           artist = excluded.artist,
           duration_sec = excluded.duration_sec,
           bpm = excluded.bpm,
           musical_key = excluded.musical_key,
           camelot_code = excluded.camelot_code,
           last_played_at = datetime('now')",
        params![
            track.source,
            track.external_id,
            track.title,
            track.artist,
            track.duration_sec,
            track.bpm,
            track.musical_key,
            track.camelot_code,
            track.last_played_at,
        ],
    )?;

    let id: i64 = conn.query_row(
        "SELECT id FROM tracks_meta WHERE external_id = ?1",
        params![track.external_id],
        |row| row.get(0),
    )?;
    Ok(id)
}

pub fn upsert_hot_cue(conn: &Connection, cue: &HotCue) -> Result<()> {
    conn.execute(
        "INSERT INTO hot_cues (track_id, slot, position_sec, label, color)
         VALUES (?1, ?2, ?3, ?4, ?5)
         ON CONFLICT(track_id, slot) DO UPDATE SET
           position_sec = excluded.position_sec,
           label = excluded.label,
           color = excluded.color",
        params![cue.track_id, cue.slot, cue.position_sec, cue.label, cue.color],
    )?;
    Ok(())
}

pub fn get_hot_cues(conn: &Connection, track_id: i64) -> Result<Vec<HotCue>> {
    let mut stmt = conn.prepare(
        "SELECT id, track_id, slot, position_sec, label, color FROM hot_cues WHERE track_id = ?1 ORDER BY slot ASC",
    )?;
    let rows = stmt.query_map(params![track_id], |row| {
        Ok(HotCue {
            id: row.get(0)?,
            track_id: row.get(1)?,
            slot: row.get(2)?,
            position_sec: row.get(3)?,
            label: row.get(4)?,
            color: row.get(5)?,
        })
    })?;
    rows.collect()
}

pub fn upsert_key_binding(conn: &Connection, binding: &KeyBinding) -> Result<()> {
    conn.execute(
        "INSERT INTO key_bindings (action_id, key_combo, deck_index, updated_at)
         VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(action_id) DO UPDATE SET
           key_combo = excluded.key_combo,
           deck_index = excluded.deck_index,
           updated_at = excluded.updated_at",
        params![
            binding.action_id,
            binding.key_combo,
            binding.deck_index,
            binding.updated_at
        ],
    )?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_db_schema_and_hot_cues() {
        let conn = init_db(Path::new(":memory:")).expect("in-memory db");
        let track = TrackMeta {
            id: None,
            source: "youtube".to_string(),
            external_id: "yt_abc123".to_string(),
            title: "Midnight City".to_string(),
            artist: "M83".to_string(),
            duration_sec: 244.0,
            bpm: 105.0,
            musical_key: "Em".to_string(),
            camelot_code: "9A".to_string(),
            last_played_at: None,
        };
        let track_id = upsert_track(&conn, &track).expect("upsert track");
        assert!(track_id > 0);

        upsert_hot_cue(
            &conn,
            &HotCue {
                id: None,
                track_id,
                slot: 1,
                position_sec: 32.5,
                label: "Drop".to_string(),
                color: "#F59E0B".to_string(),
            },
        )
        .expect("upsert cue");

        let cues = get_hot_cues(&conn, track_id).expect("get cues");
        assert_eq!(cues.len(), 1);
        assert_eq!(cues[0].label, "Drop");
    }
}
