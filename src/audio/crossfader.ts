export type CrossfaderCurve = 'smooth' | 'sharp';

/**
 * Computes left/right deck gains for a crossfader position in [-1, 1].
 * -1 = full left (Decks A/C), 0 = center, +1 = full right (Decks B/D).
 */
export function computeCrossfaderGains(
  position: number,
  curve: CrossfaderCurve
): { leftGain: number; rightGain: number } {
  const x = Math.max(-1, Math.min(1, position));
  const t = (x + 1) / 2; // 0..1

  if (curve === 'sharp') {
    // Scratch / fast-cut curve: full volume across 90% of travel, sharp drop at edge
    const leftGain = t > 0.9 ? Math.max(0, (1 - t) * 10) : 1;
    const rightGain = t < 0.1 ? Math.max(0, t * 10) : 1;
    return {
      leftGain: Number(leftGain.toFixed(4)),
      rightGain: Number(rightGain.toFixed(4)),
    };
  }

  // Smooth equal-power cosine/sine law (-3dB at center)
  const leftGain = Math.cos((t * Math.PI) / 2);
  const rightGain = Math.sin((t * Math.PI) / 2);
  return {
    leftGain: Number(leftGain.toFixed(4)),
    rightGain: Number(rightGain.toFixed(4)),
  };
}
