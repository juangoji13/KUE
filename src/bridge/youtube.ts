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
    try {
      const { invoke } = await import('@tauri-apps/api/core');
      const raw = await invoke<unknown>('search_youtube', { query, limit: 12 });
      const parsed = parseYoutubeResults(raw);
      if (parsed.length > 0) return parsed;
    } catch {
      // Fallback to Vercel Edge /api/youtube-search if yt-dlp sidecar is missing
    }
  }

  // Vercel Serverless Edge API route (works both in Web and inside Tauri .exe)
  const res = await fetch(`/api/youtube-search?q=${encodeURIComponent(query)}`);
  if (!res.ok) {
    throw new Error(`Error al buscar en YouTube (${res.status})`);
  }
  const raw = (await res.json()) as unknown;
  return parseYoutubeResults(raw);
}

export async function resolveTrackAudioPath(track: TrackSearchResult): Promise<string | null> {
  if (track.streamUrl) {
    return track.streamUrl;
  }

  if (!isTauriRuntime()) return null;
  const { invoke, convertFileSrc } = await import('@tauri-apps/api/core');

  let targetYoutubeId = track.externalId;
  if (track.source === 'spotify') {
    const matches = await searchYoutubeTracks(`${track.artist} ${track.title} audio`);
    if (matches.length === 0) return null;
    targetYoutubeId = matches[0].externalId;
  }

  try {
    const localPath = await invoke<string>('resolve_youtube_audio', {
      externalId: targetYoutubeId,
    });
    return convertFileSrc(localPath);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `No se pudo descargar audio de YouTube (${msg}). Verifica que yt-dlp y ffmpeg estén instalados.`
    );
  }
}
