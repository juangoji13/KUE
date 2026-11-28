import { computeCrossfaderGains, type CrossfaderCurve } from './crossfader';

export type DeckId = 'A' | 'B' | 'C' | 'D';

export interface StemGains {
  vocals: number;
  drums: number;
  bass: number;
  other: number;
}

export interface DeckState {
  id: DeckId;
  title: string;
  artist: string;
  source: 'youtube' | 'spotify' | 'audius' | 'local' | 'demo';
  externalId: string;
  bpm: number;
  camelotCode: string;
  durationSec: number;
  currentTimeSec: number;
  isPlaying: boolean;
  pitchPercent: number;
  keyLock: boolean;
  volume: number;
  eqLow: number;   // -1..1 (0 = flat, -1 = -24dB)
  eqMid: number;
  eqHigh: number;
  killLow: boolean;
  killMid: boolean;
  killHigh: boolean;
  filter: number;  // -1 (LPF) .. 0 (bypass) .. +1 (HPF)
  stemsActive: boolean;
  stems: StemGains;
  waveformPeaks: number[];
}

export interface MasterMeter {
  peak: number;
  rms: number;
  clipping: boolean;
}

interface DeckAudioGraph {
  inputGain: GainNode;
  stemLowFilter: BiquadFilterNode;
  stemMidFilter: BiquadFilterNode;
  stemHighFilter: BiquadFilterNode;
  lowFilter: BiquadFilterNode;
  midFilter: BiquadFilterNode;
  highFilter: BiquadFilterNode;
  bipolarFilter: BiquadFilterNode;
  channelGain: GainNode;
  crossfaderGain: GainNode;
  analyser: AnalyserNode;
  audioEl: HTMLAudioElement | null;
  mediaSource: MediaElementAudioSourceNode | null;
  bufferSource: AudioBufferSourceNode | null;
  audioBuffer: AudioBuffer | null;
  startedAtCtxTime: number;
  offsetSec: number;
}

export class KueAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private workletActive = false;
  private recordDest: MediaStreamAudioDestinationNode | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordedChunks: Blob[] = [];
  private graphs = new Map<DeckId, DeckAudioGraph>();
  private crossfaderPos = 0;
  private crossfaderCurve: CrossfaderCurve = 'smooth';
  private onMeterCb: ((meter: MasterMeter) => void) | null = null;

  public async init(): Promise<void> {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        await this.ctx.resume();
      }
      return;
    }

    const ctx = new AudioContext({ latencyHint: 'interactive' });
    this.ctx = ctx;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.9;
    this.masterGain = masterGain;

    this.recordDest = ctx.createMediaStreamDestination();

    try {
      await ctx.audioWorklet.addModule('/worklets/kue-dsp-processor.js');
      const worklet = new AudioWorkletNode(ctx, 'kue-dsp-processor');
      worklet.port.onmessage = (ev: MessageEvent<MasterMeter>) => {
        this.onMeterCb?.(ev.data);
      };
      masterGain.connect(worklet);
      worklet.connect(ctx.destination);
      worklet.connect(this.recordDest);
      this.workletActive = true;
    } catch {
      // Fallback if AudioWorklet is unavailable in restricted contexts
      masterGain.connect(ctx.destination);
      masterGain.connect(this.recordDest);
    }

    (['A', 'B', 'C', 'D'] as DeckId[]).forEach((id) => {
      this.createDeckGraph(id);
    });
    this.applyCrossfader();
  }

  public onMeter(cb: (meter: MasterMeter) => void): void {
    this.onMeterCb = cb;
  }

  public isWorkletActive(): boolean {
    return this.workletActive;
  }

  private createDeckGraph(id: DeckId): void {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;

    const inputGain = ctx.createGain();

    const stemLowFilter = ctx.createBiquadFilter();
    stemLowFilter.type = 'lowshelf';
    stemLowFilter.frequency.value = 180;

    const stemMidFilter = ctx.createBiquadFilter();
    stemMidFilter.type = 'peaking';
    stemMidFilter.frequency.value = 1100;
    stemMidFilter.Q.value = 0.7;

    const stemHighFilter = ctx.createBiquadFilter();
    stemHighFilter.type = 'highshelf';
    stemHighFilter.frequency.value = 3500;

    const lowFilter = ctx.createBiquadFilter();
    lowFilter.type = 'lowshelf';
    lowFilter.frequency.value = 250;

    const midFilter = ctx.createBiquadFilter();
    midFilter.type = 'peaking';
    midFilter.frequency.value = 1000;
    midFilter.Q.value = 0.85;

    const highFilter = ctx.createBiquadFilter();
    highFilter.type = 'highshelf';
    highFilter.frequency.value = 4000;

    const bipolarFilter = ctx.createBiquadFilter();
    bipolarFilter.type = 'allpass';
    bipolarFilter.frequency.value = 1000;

    const channelGain = ctx.createGain();
    const crossfaderGain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 256;

    inputGain.connect(stemLowFilter);
    stemLowFilter.connect(stemMidFilter);
    stemMidFilter.connect(stemHighFilter);
    stemHighFilter.connect(lowFilter);
    lowFilter.connect(midFilter);
    midFilter.connect(highFilter);
    highFilter.connect(bipolarFilter);
    bipolarFilter.connect(channelGain);
    channelGain.connect(crossfaderGain);
    crossfaderGain.connect(analyser);
    analyser.connect(this.masterGain);

    this.graphs.set(id, {
      inputGain,
      stemLowFilter,
      stemMidFilter,
      stemHighFilter,
      lowFilter,
      midFilter,
      highFilter,
      bipolarFilter,
      channelGain,
      crossfaderGain,
      analyser,
      audioEl: null,
      mediaSource: null,
      bufferSource: null,
      audioBuffer: null,
      startedAtCtxTime: 0,
      offsetSec: 0,
    });
  }

  public async loadDemoGroove(id: DeckId, bpm: number): Promise<number[]> {
    await this.init();
    const ctx = this.ctx!;
    const graph = this.graphs.get(id);
    if (!graph) return [];

    this.stopDeckSource(id);

    const durationSec = 32;
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * durationSec;
    const buffer = ctx.createBuffer(2, length, sampleRate);
    const beatSamples = Math.floor((60 / bpm) * sampleRate);

    const left = buffer.getChannelData(0);
    const right = buffer.getChannelData(1);

    for (let i = 0; i < length; i++) {
      const beatPos = (i % beatSamples) / sampleRate;
      // Kick transient
      const kickEnv = Math.exp(-beatPos * 24);
      const kickFreq = 135 * Math.exp(-beatPos * 32) + 46;
      const kick = Math.sin(2 * Math.PI * kickFreq * beatPos) * kickEnv * 0.65;

      // Subtle off-beat hi-hat & warm bassline
      const offBeat = ((i + beatSamples / 2) % beatSamples) / sampleRate;
      const hat = (Math.random() * 2 - 1) * Math.exp(-offBeat * 55) * 0.14;
      const bass = Math.sin(2 * Math.PI * 55 * (i / sampleRate)) * 0.22;

      const sample = kick + hat + bass;
      left[i] = sample;
      right[i] = sample;
    }

    graph.audioBuffer = buffer;
    graph.offsetSec = 0;
    return this.extractWaveformPeaks(buffer, 180);
  }

  public async loadAudioUrl(
    id: DeckId,
    url: string,
    keyLock = true
  ): Promise<{ durationSec: number; peaks: number[]; error?: string }> {
    await this.init();
    const ctx = this.ctx!;
    const graph = this.graphs.get(id);
    if (!graph) return { durationSec: 0, peaks: [], error: 'Deck no inicializado' };

    this.stopDeckSource(id);

    const audio = new Audio(url);
    audio.crossOrigin = 'anonymous';
    audio.preload = 'auto';
    (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = keyLock;

    const mediaSource = ctx.createMediaElementSource(audio);
    mediaSource.connect(graph.inputGain);

    graph.audioEl = audio;
    graph.mediaSource = mediaSource;
    graph.audioBuffer = null;

    const loadError = await new Promise<string | undefined>((resolve) => {
      const timeout = setTimeout(() => resolve('Tiempo de espera agotado al cargar audio'), 12000);
      audio.addEventListener(
        'loadedmetadata',
        () => {
          clearTimeout(timeout);
          resolve(undefined);
        },
        { once: true }
      );
      audio.addEventListener(
        'error',
        () => {
          clearTimeout(timeout);
          resolve('No se pudo cargar el stream de audio (CORS o red)');
        },
        { once: true }
      );
    });

    const durationSec = Number.isFinite(audio.duration) ? audio.duration : 180;
    const syntheticPeaks = Array.from({ length: 180 }, (_, idx) => {
      const v = 0.25 + 0.65 * Math.abs(Math.sin(idx * 0.37) * Math.cos(idx * 0.13));
      return Number(v.toFixed(3));
    });

    return { durationSec, peaks: syntheticPeaks, error: loadError };
  }

  public async decodeLocalFilePeaks(file: File): Promise<number[]> {
    try {
      await this.init();
      const arr = await file.arrayBuffer();
      const decoded = await this.ctx!.decodeAudioData(arr);
      return this.extractWaveformPeaks(decoded, 180);
    } catch {
      return [];
    }
  }

  public play(id: DeckId, pitchPercent = 0, keyLock = true): void {
    if (!this.ctx) return;
    const graph = this.graphs.get(id);
    if (!graph) return;

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    const rate = Math.max(0.5, Math.min(1.5, 1 + pitchPercent / 100));

    if (graph.audioEl) {
      graph.audioEl.playbackRate = rate;
      (graph.audioEl as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = keyLock;
      void graph.audioEl.play();
      return;
    }

    if (graph.audioBuffer && !graph.bufferSource) {
      const src = this.ctx.createBufferSource();
      src.buffer = graph.audioBuffer;
      src.loop = true;
      src.playbackRate.value = rate;
      src.connect(graph.inputGain);
      const offset = graph.offsetSec % graph.audioBuffer.duration;
      src.start(0, offset);
      graph.startedAtCtxTime = this.ctx.currentTime - offset / rate;
      graph.bufferSource = src;
    }
  }

  public pause(id: DeckId): void {
    const graph = this.graphs.get(id);
    if (!graph || !this.ctx) return;

    if (graph.audioEl) {
      graph.audioEl.pause();
      return;
    }

    if (graph.bufferSource && graph.audioBuffer) {
      const rate = graph.bufferSource.playbackRate.value;
      graph.offsetSec = ((this.ctx.currentTime - graph.startedAtCtxTime) * rate) % graph.audioBuffer.duration;
      try {
        graph.bufferSource.stop();
      } catch {
        // ignore if already stopped
      }
      graph.bufferSource.disconnect();
      graph.bufferSource = null;
    }
  }

  public seek(id: DeckId, positionSec: number, isPlaying: boolean, pitchPercent = 0): void {
    const graph = this.graphs.get(id);
    if (!graph) return;
    if (graph.audioEl) {
      graph.audioEl.currentTime = Math.max(0, positionSec);
      return;
    }
    graph.offsetSec = Math.max(0, positionSec);
    if (isPlaying) {
      this.pause(id);
      graph.offsetSec = Math.max(0, positionSec);
      this.play(id, pitchPercent, true);
    }
  }

  public getCurrentTime(id: DeckId, isPlaying: boolean): number {
    const graph = this.graphs.get(id);
    if (!graph || !this.ctx) return 0;
    if (graph.audioEl) return graph.audioEl.currentTime;
    if (isPlaying && graph.bufferSource && graph.audioBuffer) {
      const rate = graph.bufferSource.playbackRate.value;
      return ((this.ctx.currentTime - graph.startedAtCtxTime) * rate) % graph.audioBuffer.duration;
    }
    return graph.offsetSec;
  }

  public setDeckPitch(id: DeckId, pitchPercent: number, keyLock: boolean): void {
    const graph = this.graphs.get(id);
    if (!graph) return;
    const rate = Math.max(0.5, Math.min(1.5, 1 + pitchPercent / 100));
    if (graph.audioEl) {
      graph.audioEl.playbackRate = rate;
      (graph.audioEl as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = keyLock;
    }
    if (graph.bufferSource) {
      graph.bufferSource.playbackRate.value = rate;
    }
  }

  public setDeckVolume(id: DeckId, volume: number): void {
    const graph = this.graphs.get(id);
    if (!graph || !this.ctx) return;
    graph.channelGain.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)), this.ctx.currentTime, 0.015);
  }

  public getDeckLevel(id: DeckId): number {
    const graph = this.graphs.get(id);
    if (!graph) return 0;
    const buf = new Uint8Array(graph.analyser.frequencyBinCount);
    graph.analyser.getByteTimeDomainData(buf);
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const v = (buf[i] - 128) / 128;
      sum += v * v;
    }
    return Math.min(1, Math.sqrt(sum / buf.length) * 2.2);
  }

  public setDeckStems(id: DeckId, active: boolean, stems: StemGains): void {
    const graph = this.graphs.get(id);
    if (!graph || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (!active) {
      graph.stemLowFilter.gain.setTargetAtTime(0, t, 0.02);
      graph.stemMidFilter.gain.setTargetAtTime(0, t, 0.02);
      graph.stemHighFilter.gain.setTargetAtTime(0, t, 0.02);
      return;
    }
    // Dedicated Stem DSP filters (independent from 3-band channel EQ)
    const bassDb = (stems.bass - 1) * 26;
    const vocalDb = (stems.vocals - 1) * 22;
    const highDb = ((stems.drums + stems.other) / 2 - 1) * 22;
    graph.stemLowFilter.gain.setTargetAtTime(bassDb, t, 0.02);
    graph.stemMidFilter.gain.setTargetAtTime(vocalDb, t, 0.02);
    graph.stemHighFilter.gain.setTargetAtTime(highDb, t, 0.02);
  }

  public setDeckEq(
    id: DeckId,
    low: number,
    mid: number,
    high: number,
    killLow: boolean,
    killMid: boolean,
    killHigh: boolean
  ): void {
    const graph = this.graphs.get(id);
    if (!graph || !this.ctx) return;
    const t = this.ctx.currentTime;
    const toDb = (val: number, kill: boolean) => (kill ? -40 : val >= 0 ? val * 12 : val * 26);
    graph.lowFilter.gain.setTargetAtTime(toDb(low, killLow), t, 0.015);
    graph.midFilter.gain.setTargetAtTime(toDb(mid, killMid), t, 0.015);
    graph.highFilter.gain.setTargetAtTime(toDb(high, killHigh), t, 0.015);
  }

  public setDeckBipolarFilter(id: DeckId, value: number): void {
    const graph = this.graphs.get(id);
    if (!graph || !this.ctx) return;
    const t = this.ctx.currentTime;
    if (Math.abs(value) < 0.03) {
      graph.bipolarFilter.type = 'allpass';
      return;
    }
    if (value < 0) {
      graph.bipolarFilter.type = 'lowpass';
      const freq = 20000 * Math.pow(120 / 20000, Math.abs(value));
      graph.bipolarFilter.frequency.setTargetAtTime(freq, t, 0.02);
    } else {
      graph.bipolarFilter.type = 'highpass';
      const freq = 25 * Math.pow(8000 / 25, value);
      graph.bipolarFilter.frequency.setTargetAtTime(freq, t, 0.02);
    }
  }

  public setCrossfader(position: number, curve: CrossfaderCurve): void {
    this.crossfaderPos = position;
    this.crossfaderCurve = curve;
    this.applyCrossfader();
  }

  private applyCrossfader(): void {
    if (!this.ctx) return;
    const { leftGain, rightGain } = computeCrossfaderGains(this.crossfaderPos, this.crossfaderCurve);
    const t = this.ctx.currentTime;
    (['A', 'C'] as DeckId[]).forEach((id) => {
      const g = this.graphs.get(id);
      g?.crossfaderGain.gain.setTargetAtTime(leftGain, t, 0.015);
    });
    (['B', 'D'] as DeckId[]).forEach((id) => {
      const g = this.graphs.get(id);
      g?.crossfaderGain.gain.setTargetAtTime(rightGain, t, 0.015);
    });
  }

  public startRecording(): boolean {
    if (!this.recordDest || this.mediaRecorder) return false;
    this.recordedChunks = [];
    const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
      ? 'audio/webm;codecs=opus'
      : 'audio/webm';
    const recorder = new MediaRecorder(this.recordDest.stream, { mimeType });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) this.recordedChunks.push(e.data);
    };
    recorder.start(250);
    this.mediaRecorder = recorder;
    return true;
  }

  public async stopRecording(): Promise<Blob | null> {
    const recorder = this.mediaRecorder;
    if (!recorder) return null;
    return new Promise((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(this.recordedChunks, { type: recorder.mimeType || 'audio/webm' });
        this.mediaRecorder = null;
        this.recordedChunks = [];
        resolve(blob);
      };
      recorder.stop();
    });
  }

  private stopDeckSource(id: DeckId): void {
    const graph = this.graphs.get(id);
    if (!graph) return;
    if (graph.bufferSource) {
      try {
        graph.bufferSource.stop();
      } catch {
        // ignore
      }
      graph.bufferSource.disconnect();
      graph.bufferSource = null;
    }
    if (graph.audioEl) {
      graph.audioEl.pause();
      graph.mediaSource?.disconnect();
      graph.audioEl = null;
      graph.mediaSource = null;
    }
  }

  private extractWaveformPeaks(buffer: AudioBuffer, bars: number): number[] {
    const channel = buffer.getChannelData(0);
    const step = Math.max(1, Math.floor(channel.length / bars));
    const peaks: number[] = [];
    for (let i = 0; i < bars; i++) {
      let max = 0;
      const start = i * step;
      for (let j = 0; j < step && start + j < channel.length; j += 16) {
        const val = Math.abs(channel[start + j]);
        if (val > max) max = val;
      }
      peaks.push(Number(Math.min(1, max).toFixed(3)));
    }
    return peaks;
  }
}

export const audioEngine = new KueAudioEngine();
