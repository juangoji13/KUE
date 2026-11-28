import { motion } from 'motion/react';
import { Lock, Pause, Play, Repeat, Sliders, Sparkles } from 'lucide-react';
import { calculateEffectiveBpm, formatTabularTime, getBeatDurationSec } from '../audio/bpm';
import type { DeckId, DeckState, StemGains } from '../audio/engine';
import type { HotCueRecord } from '../storage/persistence';
import { RotaryKnob } from './RotaryKnob';
import { WaveformCanvas } from './WaveformCanvas';

export const DECK_ACCENT: Record<DeckId, string> = {
  A: '#F5F5F7',
  B: '#F59E0B',
  C: '#60A5FA',
  D: '#C084FC',
};

const LOOP_BEATS = [
  { label: '1/2', value: 0.5 },
  { label: '1', value: 1 },
  { label: '2', value: 2 },
  { label: '4', value: 4 },
  { label: '8', value: 8 },
];

const STEM_LABELS: { key: keyof StemGains; label: string }[] = [
  { key: 'vocals', label: 'Voz' },
  { key: 'drums', label: 'Batería' },
  { key: 'bass', label: 'Bajo' },
  { key: 'other', label: 'Melodía' },
];

interface DeckPanelProps {
  deck: DeckState;
  compact?: boolean;
  hotCues: HotCueRecord[];
  activeLoop: { startSec: number; endSec: number; beats: number } | null;
  harmonicMatch: boolean;
  didacticHints: boolean;
  stemProgress: number | null; // null = idle, 0..99 = processing, 100 = ready
  onTogglePlay: () => void;
  onSync: () => void;
  onSeek: (sec: number) => void;
  onPitchChange: (pitch: number) => void;
  onToggleKeyLock: () => void;
  onEqChange: (band: 'eqLow' | 'eqMid' | 'eqHigh', val: number) => void;
  onToggleKill: (band: 'killLow' | 'killMid' | 'killHigh') => void;
  onFilterChange: (val: number) => void;
  onVolumeChange: (val: number) => void;
  onTriggerHotCue: (slot: number) => void;
  onToggleLoop: (beats: number) => void;
  onToggleStems: () => void;
  onStemGainChange: (band: keyof StemGains, val: number) => void;
  onLoadDemo: () => void;
}

export function DeckPanel({
  deck,
  compact = false,
  hotCues,
  activeLoop,
  harmonicMatch,
  didacticHints,
  stemProgress,
  onTogglePlay,
  onSync,
  onSeek,
  onPitchChange,
  onToggleKeyLock,
  onEqChange,
  onToggleKill,
  onFilterChange,
  onVolumeChange,
  onTriggerHotCue,
  onToggleLoop,
  onToggleStems,
  onStemGainChange,
  onLoadDemo,
}: DeckPanelProps) {
  const accent = DECK_ACCENT[deck.id];
  const effectiveBpm = calculateEffectiveBpm(deck.bpm, deck.pitchPercent);
  const remainingSec = Math.max(0, deck.durationSec - deck.currentTimeSec);
  const beatDuration = getBeatDurationSec(effectiveBpm);

  return (
    <motion.section
      layout
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className="bg-[#141416] border border-[#242428] rounded-md p-3 flex flex-col gap-3 min-w-0"
    >
      {/* Deck Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#242428] pb-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            className="w-6 h-6 rounded text-xs font-bold flex items-center justify-center shrink-0 border border-[#242428]"
            style={{ color: accent, backgroundColor: '#0B0B0C' }}
          >
            {deck.id}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#F5F5F7] truncate">
              {deck.title || 'Sin tema cargado'}
            </div>
            <div className="text-[11px] text-[#8E8E93] truncate">
              {deck.artist || 'Busca en YouTube / Spotify o carga un groove'}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {didacticHints && harmonicMatch && (
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#10B981]">
              <Sparkles className="w-3 h-3" />
              Armónica
            </span>
          )}
          <div className="text-right">
            <div className="font-mono-tabular text-sm font-semibold text-[#F5F5F7]">
              {effectiveBpm.toFixed(1)} <span className="text-[10px] text-[#8E8E93]">BPM</span>
            </div>
            <div className="font-mono-tabular text-[11px] text-[#8E8E93]">
              -{formatTabularTime(remainingSec)} · {deck.camelotCode}
            </div>
          </div>
        </div>
      </div>

      {/* Waveform 60fps + Beatgrid */}
      <WaveformCanvas
        peaks={deck.waveformPeaks}
        durationSec={deck.durationSec}
        currentTimeSec={deck.currentTimeSec}
        bpm={effectiveBpm}
        accentColor={accent}
        cues={hotCues.map((c) => ({ slot: c.slot, positionSec: c.positionSec, color: c.color }))}
        loopStartSec={activeLoop?.startSec ?? null}
        loopEndSec={activeLoop?.endSec ?? null}
        onSeek={onSeek}
      />

      {/* Transport & Pitch Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onTogglePlay}
            className="h-8 px-3 rounded border border-[#242428] bg-[#1B1B1F] hover:border-[#3A3A40] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            style={{ color: deck.isPlaying ? accent : '#F5F5F7' }}
          >
            {deck.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {deck.isPlaying ? 'Pausa' : 'Play'}
          </button>

          <button
            type="button"
            onClick={onSync}
            className="h-8 px-2.5 rounded border border-[#242428] bg-[#1B1B1F] hover:border-[#10B981] text-xs font-semibold text-[#10B981] cursor-pointer"
            title={`Sincronizar BPM (${beatDuration.toFixed(2)}s/beat)`}
          >
            SYNC
          </button>

          <button
            type="button"
            onClick={onToggleKeyLock}
            className={`h-8 px-2.5 rounded border text-xs font-medium flex items-center gap-1 cursor-pointer ${
              deck.keyLock
                ? 'border-[#10B981]/60 bg-[#1B1B1F] text-[#F5F5F7]'
                : 'border-[#242428] bg-[#0B0B0C] text-[#8E8E93]'
            }`}
            title="Key Lock (mantiene tonalidad)"
          >
            <Lock className="w-3 h-3" />
            Key
          </button>

          <button
            type="button"
            onClick={onToggleStems}
            className={`h-8 px-2.5 rounded border text-xs font-medium flex items-center gap-1 cursor-pointer ${
              deck.stemsActive
                ? 'border-[#F5F5F7] bg-[#1B1B1F] text-[#F5F5F7]'
                : 'border-[#242428] bg-[#0B0B0C] text-[#8E8E93] hover:text-[#F5F5F7]'
            }`}
          >
            <Sliders className="w-3 h-3" />
            Stems
          </button>
        </div>

        {/* Pitch Fader */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] uppercase tracking-wider text-[#8E8E93]">Pitch</span>
          <input
            type="range"
            min={-16}
            max={16}
            step={0.1}
            value={deck.pitchPercent}
            onChange={(e) => onPitchChange(Number(e.target.value))}
            onDoubleClick={() => onPitchChange(0)}
            aria-label={`Pitch Deck ${deck.id}`}
            className="w-24 accent-[#F5F5F7] cursor-pointer"
          />
          <span className="font-mono-tabular text-[11px] w-12 text-right text-[#F5F5F7]">
            {deck.pitchPercent >= 0 ? '+' : ''}
            {deck.pitchPercent.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Stems 4-Band Panel (when active or processing) */}
      {(deck.stemsActive || (stemProgress !== null && stemProgress < 100)) && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          className="bg-[#0B0B0C] border border-[#242428] rounded p-2.5 flex flex-col gap-2"
        >
          {stemProgress !== null && stemProgress < 100 ? (
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-[#8E8E93]">
                <span>Separando Stems en segundo plano…</span>
                <span className="font-mono-tabular">{stemProgress}%</span>
              </div>
              <div className="h-1.5 bg-[#141416] rounded overflow-hidden">
                <div
                  className="h-full transition-all duration-150"
                  style={{ width: `${stemProgress}%`, backgroundColor: accent }}
                />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {STEM_LABELS.map(({ key, label }) => {
                const gain = deck.stems[key];
                return (
                  <div key={key} className="flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => onStemGainChange(key, gain > 0 ? 0 : 1)}
                      className={`h-6 rounded text-[11px] font-medium border cursor-pointer ${
                        gain > 0
                          ? 'bg-[#1B1B1F] text-[#F5F5F7] border-[#3A3A40]'
                          : 'bg-[#141416] text-[#8E8E93] border-[#242428]'
                      }`}
                    >
                      {label}
                    </button>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={gain}
                      onChange={(e) => onStemGainChange(key, Number(e.target.value))}
                      aria-label={`Stem ${label} Deck ${deck.id}`}
                      className="w-full accent-[#F5F5F7] cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </motion.div>
      )}

      {/* EQ + Bipolar Filter + Channel Volume */}
      <div className="grid grid-cols-[1fr_auto] gap-3 items-center bg-[#0B0B0C] border border-[#242428] rounded p-2.5">
        <div className="flex items-center justify-around gap-2">
          {(
            [
              { key: 'eqHigh', kill: 'killHigh', label: 'High' },
              { key: 'eqMid', kill: 'killMid', label: 'Mid' },
              { key: 'eqLow', kill: 'killLow', label: 'Low' },
            ] as const
          ).map((band) => (
            <div key={band.key} className="flex flex-col items-center gap-1">
              <RotaryKnob
                label={band.label}
                value={deck[band.key]}
                onChange={(v) => onEqChange(band.key, v)}
                accentColor={accent}
                size={compact ? 36 : 42}
              />
              <button
                type="button"
                onClick={() => onToggleKill(band.kill)}
                className={`px-2 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider border cursor-pointer ${
                  deck[band.kill]
                    ? 'bg-[#EF4444]/20 border-[#EF4444] text-[#EF4444]'
                    : 'bg-[#141416] border-[#242428] text-[#8E8E93] hover:text-[#F5F5F7]'
                }`}
              >
                Kill
              </button>
            </div>
          ))}

          <div className="flex flex-col items-center gap-1 pl-2 border-l border-[#242428]">
            <RotaryKnob
              label="Filter"
              value={deck.filter}
              onChange={onFilterChange}
              accentColor={accent}
              size={compact ? 36 : 42}
            />
            <span className="text-[9px] text-[#8E8E93] font-mono-tabular">LPF/HPF</span>
          </div>
        </div>

        {/* Channel Volume */}
        <div className="flex flex-col items-center gap-1 pl-3 border-l border-[#242428]">
          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={deck.volume}
            onChange={(e) => onVolumeChange(Number(e.target.value))}
            aria-label={`Volumen Deck ${deck.id}`}
            className="w-20 accent-[#F5F5F7] cursor-pointer"
          />
          <span className="text-[10px] font-mono-tabular text-[#8E8E93]">
            VOL {Math.round(deck.volume * 100)}%
          </span>
        </div>
      </div>

      {/* Hot Cues (8) + Auto-Loops */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid grid-cols-8 gap-1 flex-1 min-w-[200px]">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((slot) => {
            const cue = hotCues.find((c) => c.slot === slot);
            return (
              <button
                key={slot}
                type="button"
                onClick={() => onTriggerHotCue(slot)}
                className="h-7 rounded border text-[11px] font-mono-tabular font-medium cursor-pointer transition-colors"
                style={{
                  borderColor: cue ? accent : '#242428',
                  backgroundColor: cue ? '#1B1B1F' : '#0B0B0C',
                  color: cue ? accent : '#8E8E93',
                }}
                title={cue ? `Cue ${slot}: ${formatTabularTime(cue.positionSec)}` : `Fijar Cue ${slot}`}
              >
                {slot}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <Repeat className="w-3 h-3 text-[#8E8E93] mr-0.5" />
          {LOOP_BEATS.map((b) => {
            const active = activeLoop?.beats === b.value;
            return (
              <button
                key={b.label}
                type="button"
                onClick={() => onToggleLoop(b.value)}
                className={`h-7 px-2 rounded border text-[11px] font-mono-tabular cursor-pointer ${
                  active
                    ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                    : 'border-[#242428] bg-[#0B0B0C] text-[#8E8E93] hover:text-[#F5F5F7]'
                }`}
              >
                {b.label}
              </button>
            );
          })}
          {!deck.title && (
            <button
              type="button"
              onClick={onLoadDemo}
              className="h-7 px-2 rounded border border-[#242428] bg-[#1B1B1F] text-[11px] text-[#F5F5F7] cursor-pointer ml-1"
            >
              Demo
            </button>
          )}
        </div>
      </div>
    </motion.section>
  );
}
