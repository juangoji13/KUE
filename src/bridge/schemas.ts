import { z } from 'zod';

export const TrackSourceSchema = z.enum(['youtube', 'spotify', 'audius', 'local', 'demo']);

export const TrackSearchResultSchema = z.object({
  externalId: z.string().min(1),
  source: TrackSourceSchema,
  title: z.string().min(1),
  artist: z.string().min(1),
  durationSec: z.number().nonnegative(),
  thumbnailUrl: z.string().optional().default(''),
  streamUrl: z.string().optional(),
  bpm: z.number().min(40).max(240).optional().default(124),
  camelotCode: z
    .string()
    .regex(/^(1[0-2]|[1-9])[AB]$/)
    .optional()
    .default('8A'),
});

export type TrackSearchResult = z.infer<typeof TrackSearchResultSchema>;

export const YoutubeRawItemSchema = z.object({
  external_id: z.string().min(1),
  title: z.string().min(1),
  artist: z.string().min(1),
  duration_sec: z.number().nonnegative(),
  thumbnail_url: z.string(),
});

export const CacheStatsSchema = z.object({
  totalBytes: z.number().nonnegative(),
  maxBytes: z.number().positive(),
  fileCount: z.number().int().nonnegative(),
  cacheDir: z.string(),
});

export type CacheStats = z.infer<typeof CacheStatsSchema>;

export const SpotifyTrackApiSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  duration_ms: z.number().nonnegative(),
  artists: z.array(z.object({ name: z.string() })).min(1),
  album: z.object({
    images: z.array(z.object({ url: z.string() })).optional().default([]),
  }),
});

export function parseYoutubeResults(raw: unknown): TrackSearchResult[] {
  const arr = z.array(YoutubeRawItemSchema).parse(raw);
  return arr.map((item) =>
    TrackSearchResultSchema.parse({
      externalId: item.external_id,
      source: 'youtube',
      title: item.title,
      artist: item.artist,
      durationSec: item.duration_sec,
      thumbnailUrl: item.thumbnail_url,
      bpm: 124,
      camelotCode: '8A',
    })
  );
}
