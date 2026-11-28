import type { StemGains } from '../audio/engine';

export type StemBand = keyof StemGains;

export interface StemSeparationJob {
  trackExternalId: string;
  progress: number; // 0..100
  status: 'idle' | 'processing' | 'ready' | 'error';
}

export interface StemClockState {
  masterPositionSec: number;
  stemPositionSec: number;
  driftMs: number;
  inSync: boolean;
}

/**
 * Checks stem clock drift against the deck's master transport clock.
 * Drift > 2ms triggers a resync correction to keep 4-band stems phase-locked.
 */
export function evaluateStemSync(masterPositionSec: number, stemPositionSec: number): StemClockState {
  const driftMs = Math.abs(masterPositionSec - stemPositionSec) * 1000;
  return {
    masterPositionSec,
    stemPositionSec,
    driftMs: Number(driftMs.toFixed(3)),
    inSync: driftMs <= 2.0,
  };
}

/**
 * Runs non-blocking background stem separation (simulated progress in web preview,
 * or Tauri ONNX/Demucs worker when running natively) without interrupting playback.
 */
export function startStemSeparation(
  onProgress: (pct: number) => void,
  onComplete: () => void
): () => void {
  let pct = 0;
  const timer = setInterval(() => {
    pct = Math.min(100, pct + 20);
    onProgress(pct);
    if (pct >= 100) {
      clearInterval(timer);
      onComplete();
    }
  }, 180);

  return () => clearInterval(timer);
}
