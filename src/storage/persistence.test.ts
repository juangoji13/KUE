import { describe, expect, it } from 'vitest';
import { evaluateStemSync } from '../audio/stems';
import { createStorageAdapter } from './persistence';

describe('SQLite / Storage Hot Cues & Loops Persistence', () => {
  it('persists and retrieves up to 8 hot cues per track', async () => {
    const store = createStorageAdapter(new Map());
    await store.saveHotCue({
      trackExternalId: 'yt_123',
      slot: 1,
      positionSec: 16.5,
      label: 'Intro',
      color: '#F59E0B',
    });
    await store.saveHotCue({
      trackExternalId: 'yt_123',
      slot: 4,
      positionSec: 64.0,
      label: 'Drop',
      color: '#10B981',
    });

    const cues = await store.getHotCues('yt_123');
    expect(cues).toHaveLength(2);
    expect(cues[0].slot).toBe(1);
    expect(cues[1].positionSec).toBe(64.0);

    await store.deleteHotCue('yt_123', 1);
    const afterDelete = await store.getHotCues('yt_123');
    expect(afterDelete).toHaveLength(1);
  });

  it('persists saved auto-loops per track', async () => {
    const store = createStorageAdapter(new Map());
    await store.saveLoop({
      trackExternalId: 'yt_123',
      startSec: 32.0,
      endSec: 36.0,
      beats: 8,
    });

    const loops = await store.getLoops('yt_123');
    expect(loops).toHaveLength(1);
    expect(loops[0].beats).toBe(8);
  });
});

describe('4-Band Stems Millisecond Synchronization', () => {
  it('confirms stems stay within 2ms phase lock tolerance', () => {
    expect(evaluateStemSync(42.150, 42.151).inSync).toBe(true);
    expect(evaluateStemSync(42.150, 42.165).inSync).toBe(false);
  });
});
