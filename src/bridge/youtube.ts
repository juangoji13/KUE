import { isTauriRuntime } from './cacheManager';
import { parseYoutubeResults, type TrackSearchResult } from './schemas';

export const DEMO_CRATE: TrackSearchResult[] = [
  {
    externalId: 'demo_nocturne_124',
    source: 'demo',
    title: 'Nocturne Pulse (Demo Groove)',
    artist: 'KUE Studio',
    durationSec: 32,
    thumbnailUrl: '',
    bpm: 124,
    camelotCode: '8A',
  },
  {
    externalId: 'demo_amber_126',
    source: 'demo',
    title: 'Amber Horizon (Demo Groove)',
    artist: 'KUE Studio',
    durationSec: 32,
    thumbnailUrl: '',
    bpm: 126,
    camelotCode: '9A',
  },
  {
    externalId: 'demo_sub_122',
    source: 'demo',
    title: 'Subterranean Echo (Demo Groove)',
    artist: 'KUE Studio',
    durationSec: 32,
    thumbnailUrl: '',
    bpm: 122,
    camelotCode: '8B',
  },
  {
    externalId: 'demo_velvet_128',
    source: 'demo',
    title: 'Velvet Drive (Demo Groove)',
    artist: 'KUE Studio',
    durationSec: 32,
    thumbnailUrl: '',
    bpm: 128,
    camelotCode: '7A',
  },
];

export async function searchYoutubeTracks(query: string): Promise<TrackSearchResult[]> {
  if (!query.trim()) return DEMO_CRATE;

  if (isTauriRuntime()) {
    const { invoke } = await import('@tauri-apps/api/core');
    const raw = await invoke<unknown>('search_youtube', { query, limit: 10 });
    return parseYoutubeResults(raw);
  }

  // Web preview fallback filters curated demo crate
  const q = query.toLowerCase();
  const filtered = DEMO_CRATE.filter(
    (t) => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q)
  );
  return filtered.length > 0 ? filtered : DEMO_CRATE;
}

export async function resolveTrackAudioPath(track: TrackSearchResult): Promise<string | null> {
  if (!isTauriRuntime()) return null;
  const { invoke, convertFileSrc } = await import('@tauri-apps/api/core');

  let targetYoutubeId = track.externalId;
  if (track.source === 'spotify') {
    const matches = await searchYoutubeTracks(`${track.artist} ${track.title} audio`);
    if (matches.length === 0) return null;
    targetYoutubeId = matches[0].externalId;
  }

  const localPath = await invoke<string>('resolve_youtube_audio', {
    externalId: targetYoutubeId,
  });
  return convertFileSrc(localPath);
}
