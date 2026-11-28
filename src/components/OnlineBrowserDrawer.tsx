import { useCallback, useEffect, useRef, useState } from 'react';
import { Disc3, FolderOpen, Globe, Loader2, Music2, Radio, Search, X, Youtube } from 'lucide-react';
import { formatTabularTime } from '../audio/bpm';
import type { DeckId } from '../audio/engine';
import { searchAudiusTracks } from '../bridge/audius';
import { isTauriRuntime } from '../bridge/cacheManager';
import type { TrackSearchResult } from '../bridge/schemas';
import { getStoredSpotifyToken, searchSpotifyTracks } from '../bridge/spotify';
import { DEMO_CRATE, searchYoutubeTracks } from '../bridge/youtube';

type BrowserFolder = 'audius' | 'youtube' | 'spotify' | 'demo';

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
  const [folder, setFolder] = useState<BrowserFolder>('audius');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TrackSearchResult[]>(DEMO_CRATE);
  const [selectedTrack, setSelectedTrack] = useState<TrackSearchResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const requestIdRef = useRef(0);

  const decks: DeckId[] = deckCount === 4 ? ['A', 'B', 'C', 'D'] : ['A', 'B'];
  const inTauri = isTauriRuntime();

  const runSearch = useCallback(
    async (targetFolder: BrowserFolder, q: string) => {
      const reqId = ++requestIdRef.current;
      setLoading(true);
      setStatusNote(null);
      try {
        if (targetFolder === 'audius') {
          const items = await searchAudiusTracks(q);
          if (reqId !== requestIdRef.current) return;
          setResults(items.length > 0 ? items : DEMO_CRATE);
          if (items.length === 0) setStatusNote('Sin resultados en Audius; mostrando Demo Grooves.');
        } else if (targetFolder === 'youtube') {
          const items = await searchYoutubeTracks(q);
          if (reqId !== requestIdRef.current) return;
          setResults(items);
          if (!inTauri && items.some((i) => i.source === 'youtube')) {
            setStatusNote(
              'Modo Web: YouTube muestra resultados reales; para reproducir audio de YouTube usa el .exe nativo o la carpeta Música en Línea (Audius).'
            );
          }
        } else if (targetFolder === 'spotify') {
          if (!getStoredSpotifyToken()) {
            if (reqId !== requestIdRef.current) return;
            setResults([]);
            setStatusNote('Conecta Spotify Premium en Ajustes (arriba derecha).');
          } else {
            const items = await searchSpotifyTracks(q);
            if (reqId !== requestIdRef.current) return;
            setResults(items);
          }
        } else {
          if (reqId !== requestIdRef.current) return;
          const trimmed = q.trim().toLowerCase();
          setResults(
            trimmed
              ? DEMO_CRATE.filter(
                  (t) =>
                    t.title.toLowerCase().includes(trimmed) ||
                    t.artist.toLowerCase().includes(trimmed)
                )
              : DEMO_CRATE
          );
        }
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setResults([]);
        setStatusNote(err instanceof Error ? err.message : 'Error al buscar canciones.');
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [inTauri]
  );

  // Live debounced search-as-you-type (300ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      void runSearch(folder, query);
    }, 300);
    return () => clearTimeout(timer);
  }, [folder, query, runSearch]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runSearch(folder, query);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) onLoadLocalFile('A', file);
  };

  return (
    <section className="bg-[#141416] border border-[#242428] rounded grid grid-cols-1 lg:grid-cols-[210px_1fr_240px] min-h-[210px] overflow-hidden">
      {/* Left Sidebar: Sources / Folders */}
      <aside className="bg-[#0B0B0C] border-b lg:border-b-0 lg:border-r border-[#242428] p-2 flex flex-col gap-1">
        <div className="text-[10px] uppercase tracking-wider text-[#8E8E93] px-2 py-1">
          Fuentes de Música
        </div>

        {(
          [
            { id: 'audius', label: 'Música en Línea (Web)', icon: Globe, accent: '#60A5FA' },
            { id: 'youtube', label: 'YouTube (Sin anuncios)', icon: Youtube, accent: '#EF4444' },
            { id: 'spotify', label: 'Spotify Premium', icon: Radio, accent: '#10B981' },
            { id: 'demo', label: 'Demo Grooves', icon: Music2, accent: '#F59E0B' },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = folder === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setFolder(item.id)}
              className={`h-8 px-2.5 rounded text-xs flex items-center gap-2 cursor-pointer text-left ${
                active
                  ? 'bg-[#1B1B1F] text-[#F5F5F7] border border-[#3A3A40]'
                  : 'text-[#8E8E93] hover:text-[#F5F5F7] hover:bg-[#141416]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" style={{ color: active ? item.accent : undefined }} />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}

        <label className="mt-auto h-8 px-2.5 rounded border border-[#242428] bg-[#141416] hover:border-[#3A3A40] text-xs text-[#F5F5F7] flex items-center gap-2 cursor-pointer">
          <FolderOpen className="w-3.5 h-3.5 text-[#F59E0B]" />
          <span>Abrir archivo local…</span>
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
      </aside>

      {/* Center: Live Search Bar + Pro Track Table */}
      <div className="flex flex-col min-w-0">
        <form
          onSubmit={handleSearchSubmit}
          className="p-2 border-b border-[#242428] flex items-center gap-2 bg-[#141416]"
        >
          <div className="relative flex-1">
            {loading ? (
              <Loader2 className="w-3.5 h-3.5 text-[#F59E0B] animate-spin absolute left-2.5 top-1/2 -translate-y-1/2" />
            ) : (
              <Search className="w-3.5 h-3.5 text-[#8E8E93] absolute left-2.5 top-1/2 -translate-y-1/2" />
            )}
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Escribe para buscar en vivo (canción, artista, género)…"
              className="w-full h-7 pl-8 pr-7 rounded border border-[#242428] bg-[#0B0B0C] text-xs text-[#F5F5F7] placeholder:text-[#8E8E93] focus:outline-none focus:border-[#F5F5F7]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8E8E93] hover:text-[#F5F5F7] cursor-pointer"
                aria-label="Limpiar búsqueda"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <span className="text-[11px] font-mono-tabular text-[#8E8E93] shrink-0">
            {results.length} pistas
          </span>
        </form>

        {statusNote && (
          <div className="px-3 py-1 bg-[#0B0B0C] border-b border-[#242428] text-[11px] text-[#F59E0B]">
            {statusNote}
          </div>
        )}

        <div className="flex-1 overflow-y-auto max-h-52">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-[#141416] border-b border-[#242428] text-[10px] uppercase tracking-wider text-[#8E8E93]">
              <tr>
                <th className="py-1.5 px-2.5 font-medium">Título</th>
                <th className="py-1.5 px-2 font-medium">Artista</th>
                <th className="py-1.5 px-2 font-medium hidden sm:table-cell">Duración</th>
                <th className="py-1.5 px-2 font-medium hidden md:table-cell">BPM</th>
                <th className="py-1.5 px-2 font-medium hidden md:table-cell">Key</th>
                <th className="py-1.5 px-2.5 text-right font-medium">Cargar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#242428]/60">
              {results.map((track) => (
                <tr
                  key={`${track.source}-${track.externalId}`}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData('application/kue-track', JSON.stringify(track));
                  }}
                  onClick={() => setSelectedTrack(track)}
                  onDoubleClick={() => onLoadTrackToDeck('A', track)}
                  className={`hover:bg-[#1B1B1F] cursor-pointer ${
                    selectedTrack?.externalId === track.externalId ? 'bg-[#1B1B1F]' : ''
                  }`}
                >
                  <td className="py-1.5 px-2.5 font-medium text-[#F5F5F7] max-w-[190px] truncate">
                    {track.title}
                  </td>
                  <td className="py-1.5 px-2 text-[#8E8E93] max-w-[130px] truncate">
                    {track.artist}
                  </td>
                  <td className="py-1.5 px-2 font-mono-tabular text-[#8E8E93] hidden sm:table-cell">
                    {formatTabularTime(track.durationSec).slice(0, 5)}
                  </td>
                  <td className="py-1.5 px-2 font-mono-tabular text-[#F5F5F7] hidden md:table-cell">
                    {track.bpm}
                  </td>
                  <td className="py-1.5 px-2 font-mono-tabular text-[#10B981] hidden md:table-cell">
                    {track.camelotCode}
                  </td>
                  <td className="py-1.5 px-2.5 text-right">
                    <div className="inline-flex items-center gap-1">
                      {decks.map((d) => (
                        <button
                          key={d}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onLoadTrackToDeck(d, track);
                          }}
                          className="w-5 h-5 rounded border border-[#242428] bg-[#0B0B0C] hover:border-[#F5F5F7] text-[10px] font-bold text-[#F5F5F7] cursor-pointer"
                          title={`Cargar en Deck ${d}`}
                        >
                          {d}
                        </button>
                      ))}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Right Sideview: Drop Zone + Selected Info */}
      <aside
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDrop}
        className="bg-[#0B0B0C] border-t lg:border-t-0 lg:border-l border-[#242428] p-3 flex flex-col justify-between gap-2"
      >
        <div className="text-[10px] uppercase tracking-wider text-[#8E8E93]">Vista Lateral</div>

        {selectedTrack ? (
          <div className="flex flex-col gap-2 bg-[#141416] border border-[#242428] rounded p-2.5">
            <div className="flex items-center gap-2">
              {selectedTrack.thumbnailUrl ? (
                <img
                  src={selectedTrack.thumbnailUrl}
                  alt={selectedTrack.title}
                  className="w-10 h-10 rounded object-cover border border-[#242428]"
                />
              ) : (
                <div className="w-10 h-10 rounded bg-[#0B0B0C] border border-[#242428] flex items-center justify-center">
                  <Disc3 className="w-4 h-4 text-[#8E8E93]" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[#F5F5F7] truncate">
                  {selectedTrack.title}
                </div>
                <div className="text-[11px] text-[#8E8E93] truncate">{selectedTrack.artist}</div>
              </div>
            </div>
            <div className="text-[10px] font-mono-tabular text-[#8E8E93]">
              Fuente: {selectedTrack.source.toUpperCase()} · {selectedTrack.bpm} BPM ·{' '}
              {selectedTrack.camelotCode}
            </div>
          </div>
        ) : (
          <div className="flex-1 border border-dashed border-[#242428] rounded flex flex-col items-center justify-center text-center p-3 gap-1.5">
            <FolderOpen className="w-5 h-5 text-[#8E8E93]" />
            <span className="text-[11px] text-[#8E8E93]">
              Arrastra una pista a cualquier Deck o suelta un MP3/WAV aquí
            </span>
          </div>
        )}
      </aside>
    </section>
  );
}
