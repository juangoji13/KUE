export const config = {
  runtime: 'edge',
};

interface YoutubeSearchItem {
  external_id: string;
  title: string;
  artist: string;
  duration_sec: number;
  thumbnail_url: string;
}

function parseDurationText(text: string): number {
  const parts = text.split(':').map((n) => Number(n));
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return 0;
}

export default async function handler(req: Request): Promise<Response> {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get('q')?.trim();
  if (!query) {
    return new Response(JSON.stringify([]), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }

  try {
    const res = await fetch(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}&hl=en`,
      {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
        },
      }
    );
    const html = await res.text();
    const match = html.match(/var ytInitialData = (\{.*?\});<\/script>/s);
    if (!match) {
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }

    const data = JSON.parse(match[1]);
    const contents =
      data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents ?? [];

    const results: YoutubeSearchItem[] = [];
    for (const section of contents) {
      const items = section?.itemSectionRenderer?.contents ?? [];
      for (const item of items) {
        const video = item?.videoRenderer;
        if (!video?.videoId) continue;
        const title = video.title?.runs?.map((r: { text: string }) => r.text).join('') ?? 'Untitled';
        const artist =
          video.ownerText?.runs?.map((r: { text: string }) => r.text).join('') ?? 'YouTube';
        const durationText = video.lengthText?.simpleText ?? '0:00';
        results.push({
          external_id: video.videoId,
          title,
          artist,
          duration_sec: parseDurationText(durationText),
          thumbnail_url: `https://i.ytimg.com/vi/${video.videoId}/mqdefault.jpg`,
        });
        if (results.length >= 15) break;
      }
      if (results.length >= 15) break;
    }

    return new Response(JSON.stringify(results), {
      status: 200,
      headers: { 'content-type': 'application/json', 'cache-control': 's-maxage=60' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Search failed' }),
      { status: 500, headers: { 'content-type': 'application/json' } }
    );
  }
}
