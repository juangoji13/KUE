import { useRef } from 'react';
import { motion } from 'motion/react';
import {
  ChevronLeft,
  ChevronRight,
  Disc3,
  Lock,
  Pause,
  Play,
  Repeat,
  Sliders,
  Sparkles,
} from 'lucide-react';
import { calculateEffectiveBpm, formatTabularTime, getBeatDurationSec } from '../audio/bpm';
import type { DeckState, StemGains } from '../audio/engine';
import type { HotCueRecord } from '../storage/persistence';
import { DECK_ACCENT } from './DeckPanel';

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

interface ProDeckUnitProps {
  deck: DeckState;
  side: 'left' | 'right';
  expanded?: boolean;
  hotCues: HotCueRecord[];
  activeLoop: { startSec: number; endSec: number; beats: number } | null;
  harmonicMatch: boolean;
  didacticHints: boolean;
  stemProgress: number | null;
  onTogglePlay: () => void;
  onCue: () => void;
  onSync: () => void;
  onNudge: (deltaSec: number) => void;
  onTapBpm?: (bpm: number) => void;
  onPitchChange: (pitch: number) => void;
  onToggleKeyLock: () => void;
  onTriggerHotCue: (slot: number) => void;
  onToggleLoop: (beats: number) => void;
  onToggleStems: () => void;
  onStemGainChange: (band: keyof StemGains, val: number) => void;
  onLoadDemo: () => void;
  onDropTrack?: (payload: string) => void;
}

export function ProDeckUnit({
  deck,
  side,
  expanded = false,
  hotCues,
  activeLoop,
  harmonicMatch,
  didacticHints,
  stemProgress,
  onTogglePlay,
  onCue,
  onSync,
  onNudge,
  onTapBpm,
  onPitchChange,
  onToggleKeyLock,
  onTriggerHotCue,
  onToggleLoop,
  onToggleStems,
  onStemGainChange,
  onLoadDemo,
  onDropTrack,
}: ProDeckUnitProps) {
  const accent = DECK_ACCENT[deck.id];
  const effectiveBpm = calculateEffectiveBpm(deck.bpm, deck.pitchPercent);
  const remainingSec = Math.max(0, deck.durationSec - deck.currentTimeSec);
  const progressPct =
    deck.durationSec > 0 ? Math.min(100, (deck.currentTimeSec / deck.durationSec) * 100) : 0;

  const beatDuration = getBeatDurationSec(effectiveBpm);
  const currentBeatIndex = Math.floor(deck.currentTimeSec / beatDuration) % 4;
  const tapTimesRef = useRef<number[]>([]);
  const jogDragXRef = useRef<number | null>(null);

  const handleTapBpm = () => {
    const now = performance.now();
    const taps = tapTimesRef.current.filter((t) => now - t < 2500);
    taps.push(now);
    tapTimesRef.current = taps;
    if (taps.length >= 2 && onTapBpm) {
      let sum = 0;
      for (let i = 1; i < taps.length; i++) sum += taps[i] - taps[i - 1];
      const avgMs = sum / (taps.length - 1);
      const bpm = Math.max(60, Math.min(200, Math.round((60000 / avgMs) * 10) / 10));
      onTapBpm(bpm);
    }
  };

  const InfoPanel = (
    <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5 bg-[#0B0B0C] border border-[#242428] rounded p-3">
      {/* Track Metadata & BPM */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-11 h-11 rounded bg-[#141416] border border-[#242428] flex items-center justify-center shrink-0">
            <Disc3 className="w-5 h-5" style={{ color: deck.title ? accent : '#8E8E93' }} />
          </div>
          <div className="min-w-0">
            <div className="text-xs sm:text-sm font-semibold text-[#F5F5F7] truncate">
              {deck.title || `Arrastra o carga tema en Deck ${deck.id}`}
            </div>
            <div className="text-[11px] text-[#8E8E93] truncate">
              {deck.artist || 'Selecciona desde el navegador inferior'}
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono-tabular text-[#8E8E93]">
              <span>{formatTabularTime(deck.currentTimeSec)}</span>
              <span>-{formatTabularTime(remainingSec)}</span>
              <span>KEY {deck.camelotCode}</span>
              {didacticHints && harmonicMatch && (
                <span className="inline-flex items-center gap-0.5 text-[#10B981] font-sans font-medium">
                  <Sparkles className="w-2.5 h-2.5" />
                  Armónica
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="text-right shrink-0 flex flex-col items-end gap-1">
          <div className="flex items-center gap-1.5">
            <div className="font-mono-tabular text-lg font-bold leading-none" style={{ color: accent }}>
              {effectiveBpm.toFixed(2)}
            </div>
            {onTapBpm && (
              <button
                type="button"
                onClick={handleTapBpm}
                className="px-1.5 py-0.5 rounded border border-[#242428] bg-[#141416] hover:border-[#F5F5F7] text-[9px] font-semibold text-[#8E8E93] hover:text-[#F5F5F7] cursor-pointer"
                title="Pulsa al ritmo para detectar BPM manualmente"
              >
                TAP
              </button>
            )}
          </div>
          {/* 4-Beat Phase Bar */}
          <div className="flex items-center gap-1" aria-label="Beat phase">
            {[0, 1, 2, 3].map((b) => (
              <span
                key={b}
                className="w-3 h-1 rounded-full transition-colors"
                style={{
                  backgroundColor:
                    deck.isPlaying && currentBeatIndex === b
                      ? b === 0
                        ? '#EF4444'
                        : accent
                      : '#242428',
                }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Mini Progress Scrubber in Expanded 2-Deck Mode */}
      {expanded && (
        <div className="space-y-1">
          <div className="h-1.5 bg-[#141416] border border-[#242428] rounded overflow-hidden">
            <div
              className="h-full transition-all duration-75"
              style={{ width: `${progressPct}%`, backgroundColor: accent }}
            />
          </div>
        </div>
      )}

      {/* Loops, Beat-Nudge & Stems Row */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div className="flex items-center gap-1">
          <Repeat className="w-3 h-3 text-[#8E8E93]" />
          {LOOP_BEATS.map((b) => {
            const active = activeLoop?.beats === b.value;
            return (
              <button
                key={b.label}
                type="button"
                onClick={() => onToggleLoop(b.value)}
                className={`h-7 px-2 rounded border text-[10px] font-mono-tabular cursor-pointer ${
                  active
                    ? 'border-[#10B981] bg-[#10B981]/15 text-[#10B981]'
                    : 'border-[#242428] bg-[#141416] text-[#8E8E93] hover:text-[#F5F5F7]'
                }`}
              >
                {b.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onNudge(-0.5)}
            className="h-7 px-1.5 rounded border border-[#242428] bg-[#141416] text-[#8E8E93] hover:text-[#F5F5F7] cursor-pointer"
            title="Atrasar 0.5s"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onNudge(0.5)}
            className="h-7 px-1.5 rounded border border-[#242428] bg-[#141416] text-[#8E8E93] hover:text-[#F5F5F7] cursor-pointer"
            title="Adelantar 0.5s"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleStems}
            className={`h-7 px-2.5 rounded border text-[10px] font-medium flex items-center gap-1 cursor-pointer ${
              deck.stemsActive
                ? 'border-[#F5F5F7] bg-[#1B1B1F] text-[#F5F5F7]'
                : 'border-[#242428] bg-[#141416] text-[#8E8E93] hover:text-[#F5F5F7]'
            }`}
          >
            <Sliders className="w-3 h-3" />
            Stems
          </button>
          {!deck.title && (
            <button
              type="button"
              onClick={onLoadDemo}
              className="h-7 px-2.5 rounded border border-[#242428] bg-[#1B1B1F] text-[10px] text-[#F5F5F7] cursor-pointer"
            >
              Demo
            </button>
          )}
        </div>
      </div>

      {/* Stems 4-Band Panel */}
      {(deck.stemsActive || (stemProgress !== null && stemProgress < 100)) && (
        <div className="bg-[#141416] border border-[#242428] rounded p-2">
          {stemProgress !== null && stemProgress < 100 ? (
            <div className="space-y-1">
              <div className="flex justify-between text-[10px] text-[#8E8E93]">
                <span>Separando Stems…</span>
                <span className="font-mono-tabular">{stemProgress}%</span>
              </div>
              <div className="h-1.5 bg-[#0B0B0C] rounded overflow-hidden">
                <div className="h-full" style={{ width: `${stemProgress}%`, backgroundColor: accent }} />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-1.5">
              {STEM_LABELS.map(({ key, label }) => {
                const gain = deck.stems[key];
                return (
                  <div key={key} className="flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => onStemGainChange(key, gain > 0 ? 0 : 1)}
                      className={`h-6 rounded text-[10px] font-medium border cursor-pointer ${
                        gain > 0
                          ? 'bg-[#1B1B1F] text-[#F5F5F7] border-[#3A3A40]'
                          : 'bg-[#0B0B0C] text-[#8E8E93] border-[#242428]'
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
                      className="w-full accent-[#F5F5F7] cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Hot Cues: 2x4 Performance Pads in 2-Deck mode, 1x8 in 4-Deck mode */}
      <div className={expanded ? 'grid grid-cols-4 gap-1.5' : 'grid grid-cols-8 gap-1'}>
        {[1, 2, 3, 4, 5, 6, 7, 8].map((slot) => {
          const cue = hotCues.find((c) => c.slot === slot);
          return (
            <button
              key={slot}
              type="button"
              onClick={() => onTriggerHotCue(slot)}
              className={`${
                expanded ? 'h-9' : 'h-6'
              } rounded border text-[11px] font-mono-tabular font-semibold cursor-pointer transition-colors`}
              style={{
                borderColor: cue ? accent : '#242428',
                backgroundColor: cue ? '#1B1B1F' : '#141416',
                color: cue ? accent : '#8E8E93',
              }}
              title={cue ? `Cue ${slot}: ${formatTabularTime(cue.positionSec)}` : `Fijar Cue ${slot}`}
            >
              {expanded ? `CUE ${slot}` : slot}
            </button>
          );
        })}
      </div>
    </div>
  );

  const JogAndTransportPanel = (
    <div
      className={`${
        expanded ? 'w-full sm:w-[210px]' : 'w-full sm:w-[178px]'
      } shrink-0 bg-[#0B0B0C] border border-[#242428] rounded p-2.5 flex flex-col items-center justify-between gap-2`}
    >
      <div className="w-full flex items-center justify-between text-[10px] font-mono-tabular">
        <span
          className="px-1.5 py-0.5 rounded bg-[#141416] border border-[#242428] font-bold"
          style={{ color: accent }}
        >
          DECK {deck.id}
        </span>
        <span className="text-[#8E8E93]">
          {deck.pitchPercent >= 0 ? '+' : ''}
          {deck.pitchPercent.toFixed(1)}%
        </span>
      </div>

      {/* Platter + Vertical Pitch */}
      <div className={`flex items-center gap-3 ${side === 'right' ? 'flex-row-reverse' : ''}`}>
        <div
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            jogDragXRef.current = e.clientX;
          }}
          onPointerMove={(e) => {
            if (jogDragXRef.current === null) return;
            const dx = e.clientX - jogDragXRef.current;
            if (Math.abs(dx) >= 4) {
              onNudge(dx * 0.04);
              jogDragXRef.current = e.clientX;
            }
          }}
          onPointerUp={(e) => {
            if (jogDragXRef.current !== null) {
              e.currentTarget.releasePointerCapture(e.pointerId);
              jogDragXRef.current = null;
            }
          }}
          title="Arrastra izquierda/derecha para hacer nudge / scrub"
          className={`${
            expanded ? 'w-32 h-32' : 'w-24 h-24'
          } rounded-full border-2 border-[#242428] bg-[#141416] flex items-center justify-center shadow-inner cursor-ew-resize touch-none select-none`}
        >
          <motion.div
            animate={{ rotate: deck.isPlaying ? 360 : 0 }}
            transition={
              deck.isPlaying
                ? { repeat: Infinity, duration: 1.8, ease: 'linear' }
                : { duration: 0.25 }
            }
            className={`${
              expanded ? 'w-26 h-26' : 'w-20 h-20'
            } rounded-full border border-[#3A3A40] flex items-center justify-center relative`}
          >
            <div className="w-8 h-8 rounded-full border border-[#242428] bg-[#0B0B0C] flex items-center justify-center">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: accent }} />
            </div>
            <span
              className={`absolute top-1 left-1/2 -translate-x-1/2 w-0.5 ${
                expanded ? 'h-8' : 'h-6'
              } rounded-full`}
              style={{ backgroundColor: accent }}
            />
          </motion.div>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <input
            type="range"
            min={-16}
            max={16}
            step={0.1}
            value={deck.pitchPercent}
            onChange={(e) => onPitchChange(Number(e.target.value))}
            onDoubleClick={() => onPitchChange(0)}
            aria-label={`Pitch Deck ${deck.id}`}
            style={{ writingMode: 'vertical-lr', direction: 'rtl' }}
            className={`${expanded ? 'h-28' : 'h-20'} w-4 accent-[#F5F5F7] cursor-pointer`}
          />
          <button
            type="button"
            onClick={onToggleKeyLock}
            className={`px-1.5 py-0.5 rounded border text-[9px] cursor-pointer ${
              deck.keyLock ? 'border-[#10B981] text-[#10B981]' : 'border-[#242428] text-[#8E8E93]'
            }`}
            title="Key Lock"
          >
            <Lock className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>

      {/* CUE / PLAY / SYNC */}
      <div className="w-full grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={onCue}
          className="h-8 rounded border border-[#242428] bg-[#141416] hover:border-[#F59E0B] text-[10px] font-bold text-[#F5F5F7] cursor-pointer"
        >
          CUE
        </button>
        <button
          type="button"
          onClick={onTogglePlay}
          className="h-8 rounded border bg-[#1B1B1F] text-[10px] font-bold flex items-center justify-center cursor-pointer"
          style={{
            borderColor: deck.isPlaying ? accent : '#242428',
            color: deck.isPlaying ? accent : '#F5F5F7',
          }}
        >
          {deck.isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
        </button>
        <button
          type="button"
          onClick={onSync}
          className="h-8 rounded border border-[#242428] bg-[#141416] hover:border-[#10B981] text-[10px] font-bold text-[#10B981] cursor-pointer"
        >
          SYNC
        </button>
      </div>
    </div>
  );

  return (
    <div
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const raw = e.dataTransfer.getData('application/kue-track');
        if (raw && onDropTrack) onDropTrack(raw);
      }}
      className={`bg-[#141416] border border-[#242428] rounded p-2 flex flex-col sm:flex-row gap-2 items-stretch ${
        expanded ? 'h-full' : ''
      }`}
    >
      {side === 'left' ? (
        <>
          {InfoPanel}
          {JogAndTransportPanel}
        </>
      ) : (
        <>
          {JogAndTransportPanel}
          {InfoPanel}
        </>
      )}
    </div>
  );
}
