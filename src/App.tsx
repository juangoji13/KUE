import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Circle, Columns2, Columns4, Settings, Square } from 'lucide-react';
import {
  calculateEffectiveBpm,
  calculatePitchForTargetBpm,
  formatTabularTime,
  getBeatDurationSec,
} from './audio/bpm';
import { checkHarmonicCompatibility } from './audio/camelot';
import type { CrossfaderCurve } from './audio/crossfader';
import {
  audioEngine,
  type DeckId,
  type DeckState,
  type MasterMeter,
  type StemGains,
} from './audio/engine';
import { startStemSeparation } from './audio/stems';
import { fetchTauriCacheStats, invokeTauriCleanup } from './bridge/cacheManager';
import type { CacheStats, TrackSearchResult } from './bridge/schemas';
import { exchangeSpotifyCode } from './bridge/spotify';
import { DEMO_CRATE, resolveTrackAudioPath } from './bridge/youtube';
import { CenterMixer } from './components/CenterMixer';
import { DualWaveformStrip } from './components/DualWaveformStrip';
import { KeyMapperFlipPanel } from './components/KeyMapperFlipPanel';
import { KueLogo } from './components/KueLogo';
import { OfflineFallback } from './components/OfflineFallback';
import { OnlineBrowserDrawer } from './components/OnlineBrowserDrawer';
import { ProDeckUnit } from './components/ProDeckUnit';
import {
  assignKeyBinding,
  formatKeyEventCombo,
  getDefaultKeyBindings,
} from './keymapper/defaultBindings';
import { persistence, type HotCueRecord, type KeyBindingRecord } from './storage/persistence';

function createInitialDeck(id: DeckId, demoIndex: number): DeckState {
  const demo = DEMO_CRATE[demoIndex % DEMO_CRATE.length];
  return {
    id,
    title: '',
    artist: '',
    source: 'demo',
    externalId: demo.externalId,
    bpm: demo.bpm,
    camelotCode: demo.camelotCode,
    durationSec: demo.durationSec,
    currentTimeSec: 0,
    isPlaying: false,
    pitchPercent: 0,
    keyLock: true,
    volume: 0.85,
    eqLow: 0,
    eqMid: 0,
    eqHigh: 0,
    killLow: false,
    killMid: false,
    killHigh: false,
    filter: 0,
    stemsActive: false,
    stems: { vocals: 1, drums: 1, bass: 1, other: 1 },
    waveformPeaks: [],
  };
}

export default function App() {
  const [online, setOnline] = useState(() => navigator.onLine);
  const [deckCount, setDeckCount] = useState<2 | 4>(4);
  const [showConfigBack, setShowConfigBack] = useState(false);
  const [didacticHints, setDidacticHints] = useState(true);
  const [clockText, setClockText] = useState(() => new Date().toTimeString().slice(0, 8));

  const [decks, setDecks] = useState<Record<DeckId, DeckState>>({
    A: createInitialDeck('A', 0),
    B: createInitialDeck('B', 1),
    C: createInitialDeck('C', 2),
    D: createInitialDeck('D', 3),
  });

  const [hotCuesByDeck, setHotCuesByDeck] = useState<Record<DeckId, HotCueRecord[]>>({
    A: [],
    B: [],
    C: [],
    D: [],
  });

  const [loopsByDeck, setLoopsByDeck] = useState<
    Record<DeckId, { startSec: number; endSec: number; beats: number } | null>
  >({ A: null, B: null, C: null, D: null });

  const [stemProgress, setStemProgress] = useState<Record<DeckId, number | null>>({
    A: null,
    B: null,
    C: null,
    D: null,
  });

  const [crossfader, setCrossfader] = useState(0);
  const [crossfaderCurve, setCrossfaderCurve] = useState<CrossfaderCurve>('smooth');
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [meter, setMeter] = useState<MasterMeter>({ peak: 0, rms: 0, clipping: false });
  const [channelLevels, setChannelLevels] = useState<Partial<Record<DeckId, number>>>({});
  const [autoMixActive, setAutoMixActive] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);

  const [bindings, setBindings] = useState<KeyBindingRecord[]>(() => getDefaultKeyBindings());
  const [cacheStats, setCacheStats] = useState<CacheStats>({
    totalBytes: 0,
    maxBytes: 300 * 1024 * 1024,
    fileCount: 0,
    cacheDir: '/temp-audio',
  });

  useEffect(() => {
    const t = setInterval(() => setClockText(new Date().toTimeString().slice(0, 8)), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onUp = () => setOnline(true);
    const onDown = () => setOnline(false);
    window.addEventListener('online', onUp);
    window.addEventListener('offline', onDown);

    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    if (code && window.location.pathname.includes('/auth/spotify/callback')) {
      void exchangeSpotifyCode(code).then(() => {
        window.history.replaceState({}, '', '/');
      });
    }

    void persistence.getKeyBindings().then((saved) => {
      if (saved.length > 0) setBindings(saved);
    });
    void fetchTauriCacheStats().then(setCacheStats);

    return () => {
      window.removeEventListener('online', onUp);
      window.removeEventListener('offline', onDown);
    };
  }, []);

  useEffect(() => {
    audioEngine.onMeter(setMeter);
  }, []);

  useEffect(() => {
    let rafId = 0;
    const tick = () => {
      const levels: Partial<Record<DeckId, number>> = {};
      (['A', 'B', 'C', 'D'] as DeckId[]).forEach((id) => {
        levels[id] = audioEngine.getDeckLevel(id);
      });
      setChannelLevels(levels);

      setDecks((prev) => {
        let changed = false;
        const next = { ...prev };
        (['A', 'B', 'C', 'D'] as DeckId[]).forEach((id) => {
          const d = prev[id];
          if (!d.isPlaying) return;
          const t = audioEngine.getCurrentTime(id, true);
          const loop = loopsByDeck[id];
          if (loop && t >= loop.endSec) {
            audioEngine.seek(id, loop.startSec, true, d.pitchPercent);
            next[id] = { ...d, currentTimeSec: loop.startSec };
            changed = true;
          } else if (Math.abs(t - d.currentTimeSec) > 0.015) {
            next[id] = { ...d, currentTimeSec: t };
            changed = true;
          }
        });
        return changed ? next : prev;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [loopsByDeck]);

  useEffect(() => {
    if (!isRecording) {
      setRecSeconds(0);
      return;
    }
    const id = setInterval(() => setRecSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [isRecording]);

  const loadTrackToDeck = useCallback(async (deckId: DeckId, track: TrackSearchResult) => {
    setAudioError(null);
    await audioEngine.init();
    let resolvedUrl: string | null = null;
    try {
      resolvedUrl = await resolveTrackAudioPath(track);
    } catch (err) {
      setAudioError(`Deck ${deckId}: ${err instanceof Error ? err.message : String(err)}`);
      return;
    }
    let peaks: number[] = [];
    let durationSec = track.durationSec || 32;

    if (resolvedUrl) {
      const res = await audioEngine.loadAudioUrl(deckId, resolvedUrl, true);
      if (res.error) {
        setAudioError(`Deck ${deckId}: ${res.error}`);
      }
      peaks = res.peaks;
      durationSec = res.durationSec;
    } else {
      peaks = await audioEngine.loadDemoGroove(deckId, track.bpm || 124);
      durationSec = 32;
    }

    const savedCues = await persistence.getHotCues(track.externalId);
    setHotCuesByDeck((prev) => ({ ...prev, [deckId]: savedCues }));
    setLoopsByDeck((prev) => ({ ...prev, [deckId]: null }));

    setDecks((prev) => ({
      ...prev,
      [deckId]: {
        ...prev[deckId],
        title: track.title,
        artist: track.artist,
        source: track.source,
        externalId: track.externalId,
        bpm: track.bpm || 124,
        camelotCode: track.camelotCode || '8A',
        durationSec,
        currentTimeSec: 0,
        isPlaying: false,
        pitchPercent: 0,
        stemsActive: false,
        waveformPeaks: peaks,
      },
    }));

    void fetchTauriCacheStats().then(setCacheStats);
  }, []);

  const loadLocalFile = useCallback(async (deckId: DeckId, file: File) => {
    setAudioError(null);
    const objectUrl = URL.createObjectURL(file);
    const [{ durationSec, peaks, error }, realPeaks] = await Promise.all([
      audioEngine.loadAudioUrl(deckId, objectUrl, true),
      audioEngine.decodeLocalFilePeaks(file),
    ]);
    if (error) {
      setAudioError(`Deck ${deckId}: ${error}`);
    }
    const cleanTitle = file.name.replace(/\.[^/.]+$/, '');
    setDecks((prev) => ({
      ...prev,
      [deckId]: {
        ...prev[deckId],
        title: cleanTitle,
        artist: 'Archivo Local',
        source: 'local',
        externalId: `local_${cleanTitle}`,
        durationSec,
        currentTimeSec: 0,
        isPlaying: false,
        waveformPeaks: realPeaks.length > 0 ? realPeaks : peaks,
      },
    }));
  }, []);

  const togglePlay = useCallback(async (deckId: DeckId) => {
    await audioEngine.init();
    setDecks((prev) => {
      const d = prev[deckId];
      if (!d.title) return prev;
      if (d.isPlaying) {
        audioEngine.pause(deckId);
      } else {
        audioEngine.play(deckId, d.pitchPercent, d.keyLock);
      }
      return { ...prev, [deckId]: { ...d, isPlaying: !d.isPlaying } };
    });
  }, []);

  const syncDeck = useCallback((deckId: DeckId) => {
    setDecks((prev) => {
      const referenceId: DeckId = deckId === 'A' ? 'B' : 'A';
      const targetBpm = calculateEffectiveBpm(prev[referenceId].bpm, prev[referenceId].pitchPercent);
      const d = prev[deckId];
      const newPitch = calculatePitchForTargetBpm(d.bpm, targetBpm);
      audioEngine.setDeckPitch(deckId, newPitch, d.keyLock);
      return { ...prev, [deckId]: { ...d, pitchPercent: newPitch } };
    });
  }, []);

  const handleCrossfader = useCallback(
    (val: number) => {
      const clamped = Math.max(-1, Math.min(1, val));
      setCrossfader(clamped);
      audioEngine.setCrossfader(clamped, crossfaderCurve);
    },
    [crossfaderCurve]
  );

  const triggerHotCue = useCallback(
    (id: DeckId, slot: number) => {
      const d = decks[id];
      const existing = hotCuesByDeck[id].find((c) => c.slot === slot);
      if (existing) {
        audioEngine.seek(id, existing.positionSec, d.isPlaying, d.pitchPercent);
        setDecks((p) => ({
          ...p,
          [id]: { ...p[id], currentTimeSec: existing.positionSec },
        }));
      } else if (d.title) {
        const newCue: HotCueRecord = {
          trackExternalId: d.externalId,
          slot,
          positionSec: d.currentTimeSec,
          label: `Cue ${slot}`,
          color: '#F59E0B',
        };
        void persistence.saveHotCue(newCue);
        setHotCuesByDeck((p) => ({
          ...p,
          [id]: [...p[id].filter((c) => c.slot !== slot), newCue],
        }));
      }
    },
    [decks, hotCuesByDeck]
  );

  const handleBassSwap = useCallback(() => {
    setDecks((prev) => {
      const a = prev.A;
      const b = prev.B;
      const aKilled = !a.killLow;
      const bKilled = !aKilled;
      audioEngine.setDeckEq('A', a.eqLow, a.eqMid, a.eqHigh, aKilled, a.killMid, a.killHigh);
      audioEngine.setDeckEq('B', b.eqLow, b.eqMid, b.eqHigh, bKilled, b.killMid, b.killHigh);
      return {
        ...prev,
        A: { ...a, killLow: aKilled },
        B: { ...b, killLow: bKilled },
      };
    });
  }, []);

  useEffect(() => {
    if (showConfigBack) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      const combo = formatKeyEventCombo(e);
      const match = bindings.find((b) => b.keyCombo === combo);
      if (!match) return;

      e.preventDefault();
      switch (match.actionId) {
        case 'deck1.play':
          void togglePlay('A');
          break;
        case 'deck2.play':
          void togglePlay('B');
          break;
        case 'deck1.sync':
          syncDeck('A');
          break;
        case 'deck2.sync':
          syncDeck('B');
          break;
        case 'deck1.killLow':
          setDecks((prev) => {
            const d = prev.A;
            const killLow = !d.killLow;
            audioEngine.setDeckEq('A', d.eqLow, d.eqMid, d.eqHigh, killLow, d.killMid, d.killHigh);
            return { ...prev, A: { ...d, killLow } };
          });
          break;
        case 'deck2.killLow':
          setDecks((prev) => {
            const d = prev.B;
            const killLow = !d.killLow;
            audioEngine.setDeckEq('B', d.eqLow, d.eqMid, d.eqHigh, killLow, d.killMid, d.killHigh);
            return { ...prev, B: { ...d, killLow } };
          });
          break;
        case 'deck1.stems':
          setDecks((prev) => {
            const d = prev.A;
            const stemsActive = !d.stemsActive;
            audioEngine.setDeckStems('A', stemsActive, d.stems);
            return { ...prev, A: { ...d, stemsActive } };
          });
          break;
        case 'deck2.stems':
          setDecks((prev) => {
            const d = prev.B;
            const stemsActive = !d.stemsActive;
            audioEngine.setDeckStems('B', stemsActive, d.stems);
            return { ...prev, B: { ...d, stemsActive } };
          });
          break;
        case 'deck1.cue1':
          triggerHotCue('A', 1);
          break;
        case 'deck1.cue2':
          triggerHotCue('A', 2);
          break;
        case 'deck1.cue3':
          triggerHotCue('A', 3);
          break;
        case 'deck1.cue4':
          triggerHotCue('A', 4);
          break;
        case 'deck2.cue1':
          triggerHotCue('B', 1);
          break;
        case 'deck2.cue2':
          triggerHotCue('B', 2);
          break;
        case 'deck2.cue3':
          triggerHotCue('B', 3);
          break;
        case 'deck2.cue4':
          triggerHotCue('B', 4);
          break;
        case 'crossfader.left':
          handleCrossfader(crossfader - 0.25);
          break;
        case 'crossfader.center':
          handleCrossfader(0);
          break;
        case 'crossfader.right':
          handleCrossfader(crossfader + 0.25);
          break;
        case 'global.toggleDecks':
          setDeckCount((c) => (c === 2 ? 4 : 2));
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bindings, showConfigBack, togglePlay, syncDeck, handleCrossfader, crossfader, triggerHotCue]);

  const handleToggleRec = async () => {
    await audioEngine.init();
    if (!isRecording) {
      const ok = audioEngine.startRecording();
      if (ok) setIsRecording(true);
    } else {
      const blob = await audioEngine.stopRecording();
      setIsRecording(false);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `KUE-Set-${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.webm`;
        a.click();
        URL.revokeObjectURL(url);
      }
    }
  };

  const handleAutoMix = useCallback(async () => {
    if (autoMixActive) return;
    await audioEngine.init();
    const goingRight = crossfader <= 0;
    const incomingId: DeckId = goingRight ? 'B' : 'A';
    const outgoingId: DeckId = goingRight ? 'A' : 'B';

    if (!decks[incomingId].title) return;

    // Sync incoming deck BPM to outgoing deck and start playback
    const targetBpm = calculateEffectiveBpm(decks[outgoingId].bpm, decks[outgoingId].pitchPercent);
    const newPitch = calculatePitchForTargetBpm(decks[incomingId].bpm, targetBpm);
    audioEngine.setDeckPitch(incomingId, newPitch, decks[incomingId].keyLock);
    if (!decks[incomingId].isPlaying) {
      audioEngine.play(incomingId, newPitch, decks[incomingId].keyLock);
    }
    setDecks((p) => ({
      ...p,
      [incomingId]: { ...p[incomingId], pitchPercent: newPitch, isPlaying: true },
    }));

    setAutoMixActive(true);
    const startVal = crossfader;
    const endVal = goingRight ? 1 : -1;
    const durationMs = 8000;
    const startTime = performance.now();

    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;
      const val = startVal + (endVal - startVal) * eased;
      handleCrossfader(val);
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        setAutoMixActive(false);
      }
    };
    requestAnimationFrame(step);
  }, [autoMixActive, crossfader, decks, handleCrossfader]);

  const anyPlaying = useMemo(() => Object.values(decks).some((d) => d.isPlaying), [decks]);

  if (!online) {
    return <OfflineFallback onRetry={() => setOnline(navigator.onLine)} />;
  }

  const renderDeck = (id: DeckId, side: 'left' | 'right', demoIdx: number) => {
    const d = decks[id];
    const harmonicMatch =
      id !== 'A' &&
      Boolean(decks.A.title && d.title) &&
      checkHarmonicCompatibility(decks.A.camelotCode, d.camelotCode).compatible;

    return (
      <ProDeckUnit
        key={id}
        deck={d}
        side={side}
        expanded={deckCount === 2}
        hotCues={hotCuesByDeck[id]}
        activeLoop={loopsByDeck[id]}
        harmonicMatch={harmonicMatch}
        didacticHints={didacticHints}
        stemProgress={stemProgress[id]}
        onTogglePlay={() => void togglePlay(id)}
        onCue={() => {
          audioEngine.pause(id);
          audioEngine.seek(id, 0, false, d.pitchPercent);
          setDecks((p) => ({ ...p, [id]: { ...p[id], isPlaying: false, currentTimeSec: 0 } }));
        }}
        onSync={() => syncDeck(id)}
        onNudge={(deltaSec) => {
          const nextTime = Math.max(0, Math.min(d.durationSec, d.currentTimeSec + deltaSec));
          audioEngine.seek(id, nextTime, d.isPlaying, d.pitchPercent);
          setDecks((p) => ({ ...p, [id]: { ...p[id], currentTimeSec: nextTime } }));
        }}
        onTapBpm={(newBpm) => {
          setDecks((p) => ({ ...p, [id]: { ...p[id], bpm: newBpm } }));
        }}
        onPitchChange={(pitch) => {
          audioEngine.setDeckPitch(id, pitch, d.keyLock);
          setDecks((p) => ({ ...p, [id]: { ...p[id], pitchPercent: pitch } }));
        }}
        onToggleKeyLock={() => {
          const next = !d.keyLock;
          audioEngine.setDeckPitch(id, d.pitchPercent, next);
          setDecks((p) => ({ ...p, [id]: { ...p[id], keyLock: next } }));
        }}
        onTriggerHotCue={(slot) => triggerHotCue(id, slot)}
        onToggleLoop={(beats) => {
          const current = loopsByDeck[id];
          if (current && current.beats === beats) {
            setLoopsByDeck((p) => ({ ...p, [id]: null }));
            return;
          }
          const beatSec = getBeatDurationSec(calculateEffectiveBpm(d.bpm, d.pitchPercent));
          const startSec = d.currentTimeSec;
          const endSec = Math.min(d.durationSec, startSec + beatSec * beats);
          const loop = { startSec, endSec, beats };
          setLoopsByDeck((p) => ({ ...p, [id]: loop }));
          if (d.title) {
            void persistence.saveLoop({ trackExternalId: d.externalId, ...loop });
          }
        }}
        onToggleStems={() => {
          if (d.stemsActive) {
            audioEngine.setDeckStems(id, false, d.stems);
            setDecks((p) => ({ ...p, [id]: { ...p[id], stemsActive: false } }));
            setStemProgress((p) => ({ ...p, [id]: null }));
            return;
          }
          setStemProgress((p) => ({ ...p, [id]: 0 }));
          startStemSeparation(
            (pct) => setStemProgress((p) => ({ ...p, [id]: pct })),
            () => {
              setStemProgress((p) => ({ ...p, [id]: 100 }));
              audioEngine.setDeckStems(id, true, d.stems);
              setDecks((p) => ({ ...p, [id]: { ...p[id], stemsActive: true } }));
            }
          );
        }}
        onStemGainChange={(band: keyof StemGains, val: number) => {
          const nextStems = { ...d.stems, [band]: val };
          audioEngine.setDeckStems(id, d.stemsActive, nextStems);
          setDecks((p) => ({
            ...p,
            [id]: { ...p[id], stems: nextStems },
          }));
        }}
        onLoadDemo={() => void loadTrackToDeck(id, DEMO_CRATE[demoIdx % DEMO_CRATE.length])}
        onDropTrack={(raw) => {
          try {
            const track = JSON.parse(raw) as TrackSearchResult;
            void loadTrackToDeck(id, track);
          } catch {
            // ignore invalid drag payload
          }
        }}
      />
    );
  };

  return (
    <div className="min-h-screen bg-[#0B0B0C] text-[#F5F5F7] flex flex-col">
      {/* Top Pro Console Bar */}
      <header className="h-11 border-b border-[#242428] px-3 flex items-center justify-between bg-[#141416] shrink-0">
        <div className="flex items-center gap-3">
          <KueLogo spinning={anyPlaying} />
          <span className="font-mono-tabular text-xs text-[#8E8E93] hidden sm:inline">
            {clockText}
          </span>
          <div className="h-4 w-px bg-[#242428]" />
          <button
            type="button"
            onClick={() => setDeckCount((c) => (c === 2 ? 4 : 2))}
            className="h-7 px-2.5 rounded border border-[#242428] bg-[#0B0B0C] hover:border-[#F5F5F7] text-[11px] font-medium flex items-center gap-1.5 cursor-pointer"
          >
            {deckCount === 2 ? <Columns4 className="w-3.5 h-3.5" /> : <Columns2 className="w-3.5 h-3.5" />}
            LAYOUT: {deckCount} DECK MIXER
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden md:flex items-center gap-2">
            <span className="text-[10px] uppercase tracking-wider text-[#8E8E93]">Master</span>
            <div className="w-24 h-2 bg-[#0B0B0C] border border-[#242428] rounded overflow-hidden">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.min(100, Math.round(meter.peak * 100))}%`,
                  backgroundColor: meter.clipping ? '#EF4444' : '#10B981',
                }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleToggleRec}
            className={`h-7 px-2.5 rounded border text-[11px] font-semibold flex items-center gap-1.5 cursor-pointer ${
              isRecording
                ? 'border-[#EF4444] bg-[#EF4444]/15 text-[#EF4444]'
                : 'border-[#242428] bg-[#0B0B0C] text-[#F5F5F7] hover:border-[#EF4444]'
            }`}
          >
            {isRecording ? (
              <Square className="w-3 h-3 fill-current" />
            ) : (
              <Circle className="w-3 h-3 fill-[#EF4444] text-[#EF4444]" />
            )}
            <span className="font-mono-tabular">
              {isRecording ? `REC ${formatTabularTime(recSeconds).slice(0, 5)}` : 'REC'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowConfigBack((s) => !s)}
            className={`h-7 px-2.5 rounded border text-[11px] font-medium flex items-center gap-1.5 cursor-pointer ${
              showConfigBack
                ? 'border-[#F59E0B] bg-[#F59E0B]/15 text-[#F59E0B]'
                : 'border-[#242428] bg-[#0B0B0C] text-[#F5F5F7] hover:border-[#3A3A40]'
            }`}
            title="Atajos / Ajustes"
          >
            <Settings className="w-3.5 h-3.5" />
            Ajustes
          </button>
        </div>
      </header>

      {/* Main Pro Workspace */}
      <main className="flex-1 p-2 max-w-[1720px] w-full mx-auto flex flex-col gap-2" style={{ perspective: 1400 }}>
        {audioError && (
          <div className="bg-[#EF4444]/15 border border-[#EF4444] text-[#F5F5F7] rounded px-3 py-1.5 text-xs flex items-center justify-between">
            <span>{audioError}</span>
            <button
              type="button"
              onClick={() => setAudioError(null)}
              className="text-[11px] underline cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}
        <motion.div
          animate={{ rotateY: showConfigBack ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 26 }}
          style={{ transformStyle: 'preserve-3d' }}
          className="relative flex-1 flex flex-col gap-2"
        >
          {!showConfigBack ? (
            <>
              {/* Top Parallel Waveforms Strip */}
              <DualWaveformStrip
                decks={decks}
                deckCount={deckCount}
                onSeek={(id, sec) => {
                  const d = decks[id];
                  audioEngine.seek(id, sec, d.isPlaying, d.pitchPercent);
                  setDecks((p) => ({ ...p, [id]: { ...p[id], currentTimeSec: sec } }));
                }}
              />

              {/* 3-Column Pro Console: Left Decks | Center Mixer | Right Decks */}
              <div className="grid grid-cols-1 xl:grid-cols-[1fr_auto_1fr] gap-2 items-stretch">
                {/* Left Decks (A, C) */}
                <div className="flex flex-col gap-2 h-full">
                  {renderDeck('A', 'left', 0)}
                  {deckCount === 4 && renderDeck('C', 'left', 2)}
                </div>

                {/* Center Vertical Mixer */}
                <CenterMixer
                  decks={decks}
                  deckCount={deckCount}
                  crossfader={crossfader}
                  crossfaderCurve={crossfaderCurve}
                  meter={meter}
                  channelLevels={channelLevels}
                  autoMixActive={autoMixActive}
                  onAutoMix={() => void handleAutoMix()}
                  onBassSwap={handleBassSwap}
                  onEqChange={(id, band, val) => {
                    const d = decks[id];
                    const updated = { ...d, [band]: val };
                    audioEngine.setDeckEq(
                      id,
                      updated.eqLow,
                      updated.eqMid,
                      updated.eqHigh,
                      updated.killLow,
                      updated.killMid,
                      updated.killHigh
                    );
                    setDecks((p) => ({ ...p, [id]: updated }));
                  }}
                  onToggleKill={(id, band) => {
                    const d = decks[id];
                    const updated = { ...d, [band]: !d[band] };
                    audioEngine.setDeckEq(
                      id,
                      updated.eqLow,
                      updated.eqMid,
                      updated.eqHigh,
                      updated.killLow,
                      updated.killMid,
                      updated.killHigh
                    );
                    setDecks((p) => ({ ...p, [id]: updated }));
                  }}
                  onFilterChange={(id, val) => {
                    audioEngine.setDeckBipolarFilter(id, val);
                    setDecks((p) => ({ ...p, [id]: { ...p[id], filter: val } }));
                  }}
                  onVolumeChange={(id, val) => {
                    audioEngine.setDeckVolume(id, val);
                    setDecks((p) => ({ ...p, [id]: { ...p[id], volume: val } }));
                  }}
                  onCrossfaderChange={handleCrossfader}
                  onCrossfaderCurveChange={(curve) => {
                    setCrossfaderCurve(curve);
                    audioEngine.setCrossfader(crossfader, curve);
                  }}
                />

                {/* Right Decks (B, D) */}
                <div className="flex flex-col gap-2 h-full">
                  {renderDeck('B', 'right', 1)}
                  {deckCount === 4 && renderDeck('D', 'right', 3)}
                </div>
              </div>

              {/* Bottom 3-Column Pro Crate Browser */}
              <OnlineBrowserDrawer
                deckCount={deckCount}
                onLoadTrackToDeck={(deckId, track) => void loadTrackToDeck(deckId, track)}
                onLoadLocalFile={(deckId, file) => void loadLocalFile(deckId, file)}
              />
            </>
          ) : (
            <div style={{ transform: 'rotateY(180deg)' }}>
              <KeyMapperFlipPanel
                bindings={bindings}
                didacticHints={didacticHints}
                cacheStats={cacheStats}
                onUpdateBinding={(actionId, keyCombo) => {
                  const updated = assignKeyBinding(bindings, actionId, keyCombo);
                  setBindings(updated);
                  void persistence.saveKeyBindings(updated);
                }}
                onResetBindings={() => {
                  const defaults = getDefaultKeyBindings();
                  setBindings(defaults);
                  void persistence.saveKeyBindings(defaults);
                }}
                onToggleDidactic={() => setDidacticHints((h) => !h)}
                onClearCache={() => {
                  void invokeTauriCleanup([]).then(() => fetchTauriCacheStats().then(setCacheStats));
                }}
                onClose={() => setShowConfigBack(false)}
              />
            </div>
          )}
        </motion.div>
      </main>
    </div>
  );
}
