import { SpotifyTrackApiSchema, TrackSearchResultSchema, type TrackSearchResult } from './schemas';

const SPOTIFY_AUTH_URL = 'https://accounts.spotify.com/authorize';
const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

const TOKEN_STORAGE_KEY = 'kue_spotify_token';
const VERIFIER_STORAGE_KEY = 'kue_spotify_pkce_verifier';

export function getSpotifyConfig() {
  return {
    clientId: import.meta.env.VITE_SPOTIFY_CLIENT_ID ?? '',
    redirectUri:
      import.meta.env.VITE_SPOTIFY_REDIRECT_URI ?? `${window.location.origin}/auth/spotify/callback`,
  };
}

function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let str = '';
  for (const b of bytes) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function startSpotifyPkceLogin(): Promise<void> {
  const { clientId, redirectUri } = getSpotifyConfig();
  if (!clientId) {
    throw new Error('VITE_SPOTIFY_CLIENT_ID no está configurado en Vercel / .env.local');
  }

  const randomBytes = new Uint8Array(48);
  crypto.getRandomValues(randomBytes);
  const verifier = base64UrlEncode(randomBytes.buffer);
  sessionStorage.setItem(VERIFIER_STORAGE_KEY, verifier);

  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  const challenge = base64UrlEncode(digest);

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: 'user-read-private playlist-read-private playlist-read-collaborative',
  });

  window.location.assign(`${SPOTIFY_AUTH_URL}?${params.toString()}`);
}

export async function exchangeSpotifyCode(code: string): Promise<string | null> {
  const verifier = sessionStorage.getItem(VERIFIER_STORAGE_KEY);
  if (!verifier) return null;
  const { clientId, redirectUri } = getSpotifyConfig();

  const res = await fetch(SPOTIFY_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
  });

  if (!res.ok) return null;
  const data = (await res.json()) as { access_token?: string };
  if (data.access_token) {
    sessionStorage.setItem(TOKEN_STORAGE_KEY, data.access_token);
    return data.access_token;
  }
  return null;
}

export function getStoredSpotifyToken(): string | null {
  return sessionStorage.getItem(TOKEN_STORAGE_KEY);
}

export function disconnectSpotify(): void {
  sessionStorage.removeItem(TOKEN_STORAGE_KEY);
}

export async function searchSpotifyTracks(query: string): Promise<TrackSearchResult[]> {
  const token = getStoredSpotifyToken();
  if (!token || !query.trim()) return [];

  const res = await fetch(
    `${SPOTIFY_API_BASE}/search?type=track&limit=10&q=${encodeURIComponent(query)}`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  if (!res.ok) return [];

  const data = (await res.json()) as { tracks?: { items?: unknown[] } };
  const items = data.tracks?.items ?? [];
  const results: TrackSearchResult[] = [];

  for (const raw of items) {
    const parsed = SpotifyTrackApiSchema.safeParse(raw);
    if (!parsed.success) continue;
    const t = parsed.data;
    results.push(
      TrackSearchResultSchema.parse({
        externalId: t.id,
        source: 'spotify',
        title: t.name,
        artist: t.artists.map((a) => a.name).join(', '),
        durationSec: Math.round(t.duration_ms / 1000),
        thumbnailUrl: t.album.images[0]?.url ?? '',
        bpm: 124,
        camelotCode: '8A',
      })
    );
  }
  return results;
}
