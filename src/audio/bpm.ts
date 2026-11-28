export function calculateEffectiveBpm(baseBpm: number, pitchPercent: number): number {
  if (baseBpm <= 0) return 0;
  const clampedPitch = Math.max(-50, Math.min(50, pitchPercent));
  return Number((baseBpm * (1 + clampedPitch / 100)).toFixed(2));
}

export function calculatePitchForTargetBpm(baseBpm: number, targetBpm: number): number {
  if (baseBpm <= 0 || targetBpm <= 0) return 0;
  const rawPitch = ((targetBpm / baseBpm) - 1) * 100;
  return Number(Math.max(-50, Math.min(50, rawPitch)).toFixed(2));
}

export function getBeatDurationSec(bpm: number): number {
  if (bpm <= 0) return 0.5;
  return 60 / bpm;
}

export function quantizeToBeat(positionSec: number, bpm: number, gridOffsetSec = 0): number {
  const beatSec = getBeatDurationSec(bpm);
  const relative = positionSec - gridOffsetSec;
  const nearestBeat = Math.round(relative / beatSec);
  return Math.max(0, gridOffsetSec + nearestBeat * beatSec);
}

export function formatTabularTime(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}
