import { describe, expect, it } from 'vitest';
import {
  calculateEffectiveBpm,
  calculatePitchForTargetBpm,
  formatTabularTime,
  getBeatDurationSec,
  quantizeToBeat,
} from './bpm';

describe('BPM & Beatgrid math', () => {
  it('computes effective BPM from pitch percentage', () => {
    expect(calculateEffectiveBpm(120, 0)).toBe(120);
    expect(calculateEffectiveBpm(120, 5)).toBe(126);
    expect(calculateEffectiveBpm(128, -6.25)).toBe(120);
  });

  it('computes required pitch percentage for sync target BPM', () => {
    expect(calculatePitchForTargetBpm(120, 126)).toBe(5);
    expect(calculatePitchForTargetBpm(128, 128)).toBe(0);
    expect(calculatePitchForTargetBpm(100, 200)).toBe(50);
  });

  it('quantizes position to nearest beat on grid', () => {
    expect(getBeatDurationSec(120)).toBe(0.5);
    expect(quantizeToBeat(1.48, 120, 0)).toBeCloseTo(1.5, 4);
    expect(quantizeToBeat(1.12, 120, 0)).toBeCloseTo(1.0, 4);
  });

  it('formats tabular time with tenths of a second', () => {
    expect(formatTabularTime(0)).toBe('00:00.0');
    expect(formatTabularTime(125.47)).toBe('02:05.4');
  });
});
