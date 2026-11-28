import { TrackSearchResultSchema, type TrackSearchResult } from './schemas';

const AUDIUS_API = 'https://api.audius.co/v1';

interface AudiusTrackRaw {
  id: string;
  title: string;
  duration: number;
  user?: { name?: string };
  artwork?: { '150x150'?: string; '480x480'?: string };
}

export async function searchAudiusTracks(query: string): Promise<TrackSearchResult[]> {
  const endpoint = query.trim()
    ? `${AUDIUS_API}/tracks/search?query=${encodeURIComponent(query)}&app_name=KUE`
    : `${AUDIUS_API}/tracks/trending?limit=15&app_name=KUE`;

  const res = await fetch(endpoint);
  if (!res.ok) return [];

  const json = (await res.json()) as { data?: AudiusTrackRaw[] };
  const items = json.data ?? [];

  return items.slice(0, 15).map((t) =>
    TrackSearchResultSchema.parse({
      externalId: t.id,
      source: 'audius',
      title: t.title || 'Untitled',
      artist: t.user?.name || 'Audius Artist',
      durationSec: t.duration || 180,
      thumbnailUrl: t.artwork?.['150x150'] ?? t.artwork?.['480x480'] ?? '',
      streamUrl: `${AUDIUS_API}/tracks/${t.id}/stream?app_name=KUE`,
      bpm: 124,
      camelotCode: '8A',
    })
  );
}
