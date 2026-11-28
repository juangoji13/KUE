import { describe, expect, it } from 'vitest';
import { computeCrossfaderGains } from './crossfader';

describe('Crossfader gain curves', () => {
  it('computes equal-power smooth curve', () => {
    expect(computeCrossfaderGains(-1, 'smooth')).toEqual({ leftGain: 1, rightGain: 0 });
    expect(computeCrossfaderGains(1, 'smooth')).toEqual({ leftGain: 0, rightGain: 1 });
    const center = computeCrossfaderGains(0, 'smooth');
    expect(center.leftGain).toBeCloseTo(0.7071, 3);
    expect(center.rightGain).toBeCloseTo(0.7071, 3);
  });

  it('computes fast-cut sharp scratch curve', () => {
    expect(computeCrossfaderGains(0, 'sharp')).toEqual({ leftGain: 1, rightGain: 1 });
    expect(computeCrossfaderGains(-1, 'sharp')).toEqual({ leftGain: 1, rightGain: 0 });
    expect(computeCrossfaderGains(1, 'sharp')).toEqual({ leftGain: 0, rightGain: 1 });
  });
});
