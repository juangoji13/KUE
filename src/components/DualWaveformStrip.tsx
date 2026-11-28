import type { DeckId, DeckState } from '../audio/engine';
import { DECK_ACCENT } from './DeckPanel';
import { WaveformCanvas } from './WaveformCanvas';

interface DualWaveformStripProps {
  decks: Record<DeckId, DeckState>;
  deckCount: 2 | 4;
  onSeek: (deckId: DeckId, sec: number) => void;
}

export function DualWaveformStrip({ decks, deckCount, onSeek }: DualWaveformStripProps) {
  const rows: DeckId[] = deckCount === 4 ? ['A', 'B', 'C', 'D'] : ['A', 'B'];

  return (
    <section className="bg-[#141416] border border-[#242428] rounded px-2.5 py-2 flex flex-col gap-1.5">
      <div className={deckCount === 4 ? 'grid grid-cols-1 lg:grid-cols-2 gap-1.5' : 'flex flex-col gap-1.5'}>
        {rows.map((id) => {
          const d = decks[id];
          return (
            <div key={id} className="flex items-center gap-2">
              <span
                className="w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center shrink-0 bg-[#0B0B0C] border border-[#242428]"
                style={{ color: DECK_ACCENT[id] }}
              >
                {id}
              </span>
              <div className="flex-1 min-w-0">
                <WaveformCanvas
                  peaks={d.waveformPeaks}
                  durationSec={d.durationSec}
                  currentTimeSec={d.currentTimeSec}
                  bpm={d.bpm}
                  accentColor={DECK_ACCENT[id]}
                  onSeek={(sec) => onSeek(id, sec)}
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
