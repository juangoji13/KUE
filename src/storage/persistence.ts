import { isTauriRuntime } from '../bridge/cacheManager';

export interface HotCueRecord {
  trackExternalId: string;
  slot: number; // 1..8
  positionSec: number;
  label: string;
  color: string;
}

export interface SavedLoopRecord {
  trackExternalId: string;
  startSec: number;
  endSec: number;
  beats: number;
}

export interface KeyBindingRecord {
  actionId: string;
  keyCombo: string;
  deckIndex: number; // 0 = global, 1..4 = deck
  updatedAt: string;
}

export interface PersistenceStore {
  saveHotCue(cue: HotCueRecord): Promise<void>;
  getHotCues(trackExternalId: string): Promise<HotCueRecord[]>;
  deleteHotCue(trackExternalId: string, slot: number): Promise<void>;
  saveLoop(loop: SavedLoopRecord): Promise<void>;
  getLoops(trackExternalId: string): Promise<SavedLoopRecord[]>;
  saveKeyBindings(bindings: KeyBindingRecord[]): Promise<void>;
  getKeyBindings(): Promise<KeyBindingRecord[]>;
}

const CUES_KEY = 'kue_hot_cues_v1';
const LOOPS_KEY = 'kue_saved_loops_v1';
const KEYS_KEY = 'kue_key_bindings_v1';

export function createStorageAdapter(memoryFallback?: Map<string, string>): PersistenceStore {
  const readJson = <T>(key: string, fallback: T): T => {
    try {
      const raw = memoryFallback
        ? memoryFallback.get(key)
        : typeof localStorage !== 'undefined'
        ? localStorage.getItem(key)
        : null;
      return raw ? (JSON.parse(raw) as T) : fallback;
    } catch {
      return fallback;
    }
  };

  const writeJson = (key: string, val: unknown): void => {
    const serialized = JSON.stringify(val);
    if (memoryFallback) {
      memoryFallback.set(key, serialized);
    } else if (typeof localStorage !== 'undefined') {
      localStorage.setItem(key, serialized);
    }
  };

  return {
    async saveHotCue(cue) {
      if (cue.slot < 1 || cue.slot > 8) {
        throw new Error(`Invalid hot cue slot: ${cue.slot}`);
      }
      if (isTauriRuntime()) {
        const { invoke } = await import('@tauri-apps/api/core');
        const trackId = await invoke<number>('db_upsert_track', {
          track: {
            id: null,
            source: 'local',
            external_id: cue.trackExternalId,
            title: cue.trackExternalId,
            artist: 'KUE',
            duration_sec: 0,
            bpm: 120,
            musical_key: 'Am',
            camelot_code: '8A',
            last_played_at: null,
          },
        });
        await invoke('db_upsert_hot_cue', {
          cue: {
            id: null,
            track_id: trackId,
            slot: cue.slot,
            position_sec: cue.positionSec,
            label: cue.label,
            color: cue.color,
          },
        });
      }
      const all = readJson<HotCueRecord[]>(CUES_KEY, []);
      const filtered = all.filter(
        (c) => !(c.trackExternalId === cue.trackExternalId && c.slot === cue.slot)
      );
      filtered.push(cue);
      filtered.sort((a, b) => a.slot - b.slot);
      writeJson(CUES_KEY, filtered);
    },

    async getHotCues(trackExternalId) {
      const all = readJson<HotCueRecord[]>(CUES_KEY, []);
      return all.filter((c) => c.trackExternalId === trackExternalId).sort((a, b) => a.slot - b.slot);
    },

    async deleteHotCue(trackExternalId, slot) {
      const all = readJson<HotCueRecord[]>(CUES_KEY, []);
      writeJson(
        CUES_KEY,
        all.filter((c) => !(c.trackExternalId === trackExternalId && c.slot === slot))
      );
    },

    async saveLoop(loop) {
      const all = readJson<SavedLoopRecord[]>(LOOPS_KEY, []);
      const filtered = all.filter((l) => l.trackExternalId !== loop.trackExternalId);
      filtered.push(loop);
      writeJson(LOOPS_KEY, filtered);
    },

    async getLoops(trackExternalId) {
      const all = readJson<SavedLoopRecord[]>(LOOPS_KEY, []);
      return all.filter((l) => l.trackExternalId === trackExternalId);
    },

    async saveKeyBindings(bindings) {
      if (isTauriRuntime()) {
        const { invoke } = await import('@tauri-apps/api/core');
        for (const b of bindings) {
          await invoke('db_upsert_key_binding', {
            binding: {
              action_id: b.actionId,
              key_combo: b.keyCombo,
              deck_index: b.deckIndex,
              updated_at: b.updatedAt,
            },
          });
        }
      }
      writeJson(KEYS_KEY, bindings);
    },

    async getKeyBindings() {
      return readJson<KeyBindingRecord[]>(KEYS_KEY, []);
    },
  };
}

export const persistence = createStorageAdapter();
