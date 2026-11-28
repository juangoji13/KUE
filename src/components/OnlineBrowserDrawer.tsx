import { useState } from 'react';
import { Disc3, FolderOpen, Search } from 'lucide-react';
import { formatTabularTime } from '../audio/bpm';
import type { DeckId } from '../audio/engine';
import type { TrackSearchResult } from '../bridge/schemas';
import { getStoredSpotifyToken, searchSpotifyTracks } from '../bridge/spotify';
import { DEMO_CRATE, searchYoutubeTracks } from '../bridge/youtube';

interface OnlineBrowserDrawerProps {
  deckCount: 2 | 4;
  onLoadTrackToDeck: (deckId: DeckId, track: TrackSearchResult) => void;
  onLoadLocalFile: (deckId: DeckId, file: File) => void;
}

export function OnlineBrowserDrawer({
  deckCount,
  onLoadTrackToDeck,
  onLoadLocalFile,
}: OnlineBrowserDrawerProps) {
  const [source, setSource] = useState<'youtube' | 'spotify'>('youtube');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TrackSearchResult[]>(DEMO_CRATE);
  const [loading, setLoading] = useState(false);

  const decks: DeckId[] = deckCount === 4 ? ['A', 'B', 'C', 'D'] : ['A', 'B'];

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const items =
        source === 'spotify' && getStoredSpotifyToken()
          ? await searchSpotifyTracks(query)
          : await searchYoutubeTracks(query);
      setResults(items);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-[#141416] border border-[#242428] rounded-md p-3 flex flex-col gap-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSource('youtube')}
            className={`h-7 px-3 rounded border text-xs font-medium cursor-pointer ${
              source === 'youtube'
                ? 'border-[#F5F5F7] bg-[#1B1B1F] text-[#F5F5F7]'
                : 'border-[#242428] bg-[#0B0B0C] text-[#8E8E93]'
            }`}
          >
            YouTube (Sin anuncios)
          </button>
          <button
            type="button"
            onClick={() => setSource('spotify')}
            className={`h-7 px-3 rounded border text-xs font-medium cursor-pointer ${
              source === 'spotify'
                ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                : 'border-[#242428] bg-[#0B0B0C] text-[#8E8E93]'
            }`}
          >
            Spotify Premium
          </button>
        </div>

        <form onSubmit={handleSearch} className="flex items-center gap-1.5 flex-1 max-w-md">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-[#8E8E93] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                source === 'youtube'
                  ? 'Buscar en YouTube sin anuncios…'
                  : 'Buscar en Spotify (requiere sesión PKCE)…'
              }
              className="w-full h-7 pl-8 pr-3 rounded border border-[#242428] bg-[#0B0B0C] text-xs text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:border-[#F5F5F7]"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="h-7 px-3 rounded bg-[#F5F5F7] text-[#0B0B0C] text-xs font-semibold hover:bg-[#E2E2E7] cursor-pointer disabled:opacity-50"
          >
            {loading ? '…' : 'Buscar'}
          </button>
        </form>

        <label className="h-7 px-2.5 rounded border border-[#242428] bg-[#0B0B0C] hover:border-[#3A3A40] text-xs text-[#8E8E93] hover:text-[#F5F5F7] flex items-center gap-1.5 cursor-pointer">
          <FolderOpen className="w-3.5 h-3.5" />
          Archivo local → Deck A
          <input
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onLoadLocalFile('A', file);
            }}
          />
        </label>
      </div>

      {/* Results List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1">
        {results.map((track) => (
          <div
            key={`${track.source}-${track.externalId}`}
            className="flex items-center justify-between gap-2 bg-[#0B0B0C] border border-[#242428] rounded px-2.5 py-1.5"
          >
            <div className="flex items-center gap-2 min-w-0">
              <Disc3 className="w-3.5 h-3.5 text-[#8E8E93] shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#F5F5F7] truncate">{track.title}</div>
                <div className="text-[10px] text-[#8E8E93] font-mono-tabular truncate">
                  {track.artist} · {formatTabularTime(track.durationSec)} · {track.bpm} BPM · {track.camelotCode}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {decks.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => onLoadTrackToDeck(d, track)}
                  className="w-6 h-6 rounded border border-[#242428] bg-[#141416] hover:border-[#F5F5F7] text-[10px] font-bold text-[#F5F5F7] cursor-pointer"
                  title={`Cargar en Deck ${d}`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
