import { CacheStatsSchema, type CacheStats } from './schemas';

export interface TempAudioEntry {
  path: string;
  sizeBytes: number;
  lastAccessedMs: number;
}

export const MAX_CACHE_BYTES = 300 * 1024 * 1024; // 300 MB

/**
 * Pure LRU eviction planner for `/temp-audio`:
 * Removes oldest unpinned entries until totalBytes <= maxBytes,
 * plus any orphaned files not present in activePaths when requested.
 */
export function planTempAudioCleanup(
  entries: TempAudioEntry[],
  activePaths: Set<string>,
  maxBytes = MAX_CACHE_BYTES,
  purgeAllOrphans = false
): { keep: TempAudioEntry[]; evict: TempAudioEntry[] } {
  const keep: TempAudioEntry[] = [];
  const evict: TempAudioEntry[] = [];

  if (purgeAllOrphans) {
    for (const entry of entries) {
      if (activePaths.has(entry.path)) {
        keep.push(entry);
      } else {
        evict.push(entry);
      }
    }
    return { keep, evict };
  }

  let total = entries.reduce((acc, e) => acc + e.sizeBytes, 0);
  if (total <= maxBytes) {
    return { keep: [...entries], evict: [] };
  }

  const sorted = [...entries].sort((a, b) => a.lastAccessedMs - b.lastAccessedMs);
  for (const entry of sorted) {
    if (total > maxBytes && !activePaths.has(entry.path)) {
      evict.push(entry);
      total -= entry.sizeBytes;
    } else {
      keep.push(entry);
    }
  }

  return { keep, evict };
}

export function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export async function invokeTauriCleanup(activeFiles: string[]): Promise<number> {
  if (!isTauriRuntime()) return 0;
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<number>('cleanup_temp_audio', { activeFiles });
}

export async function fetchTauriCacheStats(): Promise<CacheStats> {
  if (!isTauriRuntime()) {
    return {
      totalBytes: 0,
      maxBytes: MAX_CACHE_BYTES,
      fileCount: 0,
      cacheDir: '/temp-audio (browser memory)',
    };
  }
  const { invoke } = await import('@tauri-apps/api/core');
  const raw = await invoke<{
    total_bytes: number;
    max_bytes: number;
    file_count: number;
    cache_dir: string;
  }>('get_cache_stats');
  return CacheStatsSchema.parse({
    totalBytes: raw.total_bytes,
    maxBytes: raw.max_bytes,
    fileCount: raw.file_count,
    cacheDir: raw.cache_dir,
  });
}
