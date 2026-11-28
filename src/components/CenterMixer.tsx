import type { CrossfaderCurve } from '../audio/crossfader';
import type { DeckId, DeckState, MasterMeter } from '../audio/engine';
import { DECK_ACCENT } from './DeckPanel';
import { RotaryKnob } from './RotaryKnob';

interface CenterMixerProps {
  decks: Record<DeckId, DeckState>;
  deckCount: 2 | 4;
  crossfader: number;
  crossfaderCurve: CrossfaderCurve;
  meter: MasterMeter;
  channelLevels?: Partial<Record<DeckId, number>>;
  autoMixActive?: boolean;
  onAutoMix?: () => void;
  onBassSwap?: () => void;
  onEqChange: (id: DeckId, band: 'eqLow' | 'eqMid' | 'eqHigh', val: number) => void;
  onToggleKill: (id: DeckId, band: 'killLow' | 'killMid' | 'killHigh') => void;
  onFilterChange: (id: DeckId, val: number) => void;
  onVolumeChange: (id: DeckId, val: number) => void;
  onCrossfaderChange: (val: number) => void;
  onCrossfaderCurveChange: (curve: CrossfaderCurve) => void;
}

export function CenterMixer({
  decks,
  deckCount,
  crossfader,
  crossfaderCurve,
  meter,
  channelLevels = {},
  autoMixActive = false,
  onAutoMix,
  onBassSwap,
  onEqChange,
  onToggleKill,
  onFilterChange,
  onVolumeChange,
  onCrossfaderChange,
  onCrossfaderCurveChange,
}: CenterMixerProps) {
  // Match VirtualDJ channel order: 3 | 1 | [VU] | 2 | 4 in 4-deck mode, or 1 | [VU] | 2 in 2-deck mode
  const leftChannels: DeckId[] = deckCount === 4 ? ['C', 'A'] : ['A'];
  const rightChannels: DeckId[] = deckCount === 4 ? ['B', 'D'] : ['B'];

  const renderChannelStrip = (id: DeckId) => {
    const d = decks[id];
    const accent = DECK_ACCENT[id];
    return (
      <div
        key={id}
        className="bg-[#0B0B0C] border border-[#242428] rounded px-1.5 py-2 flex flex-col items-center justify-between gap-2 min-w-[66px]"
      >
        <span className="text-[10px] font-bold font-mono-tabular" style={{ color: accent }}>
          CH {id}
        </span>

        {(
          [
            { key: 'eqHigh', kill: 'killHigh', label: 'HI' },
            { key: 'eqMid', kill: 'killMid', label: 'MID' },
            { key: 'eqLow', kill: 'killLow', label: 'LOW' },
          ] as const
        ).map((band) => (
          <div key={band.key} className="flex flex-col items-center gap-0.5">
            <RotaryKnob
              label={band.label}
              value={d[band.key]}
              onChange={(v) => onEqChange(id, band.key, v)}
              accentColor={accent}
              size={32}
            />
            <button
              type="button"
              onClick={() => onToggleKill(id, band.kill)}
              className={`px-1.5 rounded text-[8px] font-bold border cursor-pointer ${
                d[band.kill]
                  ? 'border-[#EF4444] bg-[#EF4444]/20 text-[#EF4444]'
                  : 'border-[#242428] bg-[#141416] text-[#8E8E93]'
              }`}
            >
              KILL
            </button>
          </div>
        ))}

        {/* Vertical Channel Volume Fader + Per-Channel Level Bar */}
        <div className="flex items-center gap-1.5 py-1">
          <div className="w-1.5 h-24 bg-[#141416] border border-[#242428] rounded overflow-hidden flex flex-col justify-end">
            <div
              className="w-full transition-all duration-75"
              style={{
                height: `${Math.min(100, Math.round((channelLevels[id] ?? 0) * 100))}%`,
                backgroundColor: accent,
              }}
            />
          </div>
          <div className="flex flex-col items-center gap-1">
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={d.volume}
              onChange={(e) => onVolumeChange(id, Number(e.target.value))}
              aria-label={`Fader Canal ${id}`}
              style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
              className="h-24 w-4 accent-[#F5F5F7] cursor-pointer"
            />
            <span className="text-[9px] font-mono-tabular text-[#8E8E93]">
              {Math.round(d.volume * 100)}
            </span>
          </div>
        </div>

        <RotaryKnob
          label="FLT"
          value={d.filter}
          onChange={(v) => onFilterChange(id, v)}
          accentColor={accent}
          size={32}
        />
      </div>
    );
  };

  const meterSegments = 14;
  const activeSegments = Math.round(Math.min(1, meter.peak) * meterSegments);

  return (
    <section className="bg-[#141416] border border-[#242428] rounded p-2 flex flex-col justify-between gap-2 shrink-0 max-w-full">
      <div className="flex items-stretch justify-start sm:justify-center gap-1.5 flex-1 overflow-x-auto pb-1">
        {leftChannels.map(renderChannelStrip)}

        {/* Central Master VU Meter */}
        <div className="bg-[#0B0B0C] border border-[#242428] rounded px-1.5 py-2 flex flex-col items-center justify-between">
          <span className="text-[9px] uppercase tracking-wider text-[#8E8E93]">VU</span>
          <div className="flex flex-col-reverse gap-1 py-2">
            {Array.from({ length: meterSegments }, (_, idx) => {
              const lit = idx < activeSegments;
              const color =
                idx >= meterSegments - 2
                  ? '#EF4444'
                  : idx >= meterSegments - 5
                  ? '#F59E0B'
                  : '#10B981';
              return (
                <span
                  key={idx}
                  className="w-3 h-2 rounded-[1px]"
                  style={{
                    backgroundColor: lit ? color : '#1B1B1F',
                  }}
                />
              );
            })}
          </div>
          <span className="text-[9px] font-mono-tabular text-[#8E8E93]">MST</span>
        </div>

        {rightChannels.map(renderChannelStrip)}
      </div>

      {/* Crossfader Bottom */}
      <div className="bg-[#0B0B0C] border border-[#242428] rounded p-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px]">
          <span className="font-mono-tabular text-[#F5F5F7]">A/C</span>
          <div className="flex items-center gap-1">
            <div className="flex items-center border border-[#242428] rounded overflow-hidden">
              {(['smooth', 'sharp'] as const).map((curve) => (
                <button
                  key={curve}
                  type="button"
                  onClick={() => onCrossfaderCurveChange(curve)}
                  className={`px-2 py-0.5 text-[9px] cursor-pointer ${
                    crossfaderCurve === curve
                      ? 'bg-[#1B1B1F] text-[#F5F5F7]'
                      : 'bg-[#0B0B0C] text-[#8E8E93]'
                  }`}
                >
                  {curve === 'smooth' ? 'Suave' : 'Corte'}
                </button>
              ))}
            </div>
            {onAutoMix && (
              <button
                type="button"
                onClick={onAutoMix}
                className={`px-2 py-0.5 rounded border text-[9px] font-semibold cursor-pointer ${
                  autoMixActive
                    ? 'border-[#10B981] bg-[#10B981]/20 text-[#10B981]'
                    : 'border-[#242428] bg-[#0B0B0C] text-[#8E8E93] hover:text-[#F5F5F7]'
                }`}
                title="Transición automática suave de 8s entre Deck A y Deck B"
              >
                {autoMixActive ? 'MIX…' : 'AUTO'}
              </button>
            )}
            {onBassSwap && (
              <button
                type="button"
                onClick={onBassSwap}
                className="px-2 py-0.5 rounded border border-[#242428] bg-[#0B0B0C] hover:border-[#F59E0B] text-[9px] font-semibold text-[#8E8E93] hover:text-[#F59E0B] cursor-pointer"
                title="Intercambiar bajos instantáneamente entre Deck A y Deck B"
              >
                BASS
              </button>
            )}
          </div>
          <span className="font-mono-tabular text-[#F59E0B]">B/D</span>
        </div>
        <input
          type="range"
          min={-1}
          max={1}
          step={0.01}
          value={crossfader}
          onChange={(e) => onCrossfaderChange(Number(e.target.value))}
          onDoubleClick={() => onCrossfaderChange(0)}
          aria-label="Crossfader"
          className="w-full accent-[#F5F5F7] cursor-pointer"
        />
      </div>
    </section>
  );
}
