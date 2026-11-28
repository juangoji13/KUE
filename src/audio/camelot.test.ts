import { describe, expect, it } from 'vitest';
import { checkHarmonicCompatibility, toCamelotCode } from './camelot';

describe('Camelot Wheel harmonic compatibility', () => {
  it('normalizes standard musical keys to Camelot codes', () => {
    expect(toCamelotCode('Am')).toBe('8A');
    expect(toCamelotCode('C')).toBe('8B');
    expect(toCamelotCode('F#m')).toBe('11A');
    expect(toCamelotCode('12B')).toBe('12B');
  });

  it('detects exact, adjacent, relative, and wrap-around harmonic matches', () => {
    expect(checkHarmonicCompatibility('8A', '8A')).toEqual({ compatible: true, relation: 'exact' });
    expect(checkHarmonicCompatibility('8A', '8B')).toEqual({ compatible: true, relation: 'relative' });
    expect(checkHarmonicCompatibility('12A', '1A')).toEqual({ compatible: true, relation: 'adjacent' });
    expect(checkHarmonicCompatibility('1A', '12A')).toEqual({ compatible: true, relation: 'adjacent' });
    expect(checkHarmonicCompatibility('6A', '8A')).toEqual({ compatible: true, relation: 'energy_boost' });
  });

  it('rejects dissonant keys', () => {
    expect(checkHarmonicCompatibility('8A', '3B')).toEqual({ compatible: false, relation: 'clash' });
  });
});
