import { describe, expect, it } from 'vitest';
import { MAX_CACHE_BYTES, planTempAudioCleanup, type TempAudioEntry } from './cacheManager';
import { parseYoutubeResults, TrackSearchResultSchema } from './schemas';

describe('Online Bridge Zod Schemas', () => {
  it('validates and normalizes YouTube sidecar search results', () => {
    const parsed = parseYoutubeResults([
      {
        external_id: 'dQw4w9WgXcQ',
        title: 'Midnight Groove',
        artist: 'KUE Artist',
        duration_sec: 215,
        thumbnail_url: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
      },
    ]);

    expect(parsed).toHaveLength(1);
    expect(parsed[0].source).toBe('youtube');
    expect(parsed[0].externalId).toBe('dQw4w9WgXcQ');
  });

  it('rejects malformed track payloads', () => {
    const res = TrackSearchResultSchema.safeParse({
      externalId: '',
      source: 'unknown_source',
      title: '',
    });
    expect(res.success).toBe(false);
  });
});

describe('Ephemeral /temp-audio LRU Cache Manager', () => {
  it('evicts oldest unpinned entries when exceeding 300 MB while keeping active decks', () => {
    const mb = 1024 * 1024;
    const entries: TempAudioEntry[] = [
      { path: '/temp-audio/old_orphan.mp3', sizeBytes: 140 * mb, lastAccessedMs: 1000 },
      { path: '/temp-audio/active_deck_a.mp3', sizeBytes: 120 * mb, lastAccessedMs: 2000 },
      { path: '/temp-audio/recent.mp3', sizeBytes: 100 * mb, lastAccessedMs: 3000 },
    ];
    const active = new Set(['/temp-audio/active_deck_a.mp3']);

    const { keep, evict } = planTempAudioCleanup(entries, active, MAX_CACHE_BYTES, false);

    expect(evict.map((e) => e.path)).toEqual(['/temp-audio/old_orphan.mp3']);
    expect(keep.map((e) => e.path)).toContain('/temp-audio/active_deck_a.mp3');
  });

  it('purges all orphaned files on deck unload or app exit', () => {
    const entries: TempAudioEntry[] = [
      { path: '/temp-audio/orphan_1.mp3', sizeBytes: 50_000, lastAccessedMs: 1000 },
      { path: '/temp-audio/active.mp3', sizeBytes: 50_000, lastAccessedMs: 2000 },
    ];
    const active = new Set(['/temp-audio/active.mp3']);

    const { keep, evict } = planTempAudioCleanup(entries, active, MAX_CACHE_BYTES, true);
    expect(evict.map((e) => e.path)).toEqual(['/temp-audio/orphan_1.mp3']);
    expect(keep.map((e) => e.path)).toEqual(['/temp-audio/active.mp3']);
  });
});
