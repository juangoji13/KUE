export type CamelotCode = `${number}${'A' | 'B'}`;

const KEY_TO_CAMELOT: Record<string, CamelotCode> = {
  'ABM': '1A', 'G#M': '1A', 'B': '1B', 'CB': '1B',
  'EBM': '2A', 'D#M': '2A', 'F#': '2B', 'GB': '2B',
  'BBM': '3A', 'A#M': '3A', 'DB': '3B', 'C#': '3B',
  'FM': '4A', 'AB': '4B', 'G#': '4B',
  'CM': '5A', 'EB': '5B', 'D#': '5B',
  'GM': '6A', 'BB': '6B', 'A#': '6B',
  'DM': '7A', 'F': '7B',
  'AM': '8A', 'C': '8B',
  'EM': '9A', 'G': '9B',
  'BM': '10A', 'D': '10B',
  'F#M': '11A', 'GBM': '11A', 'A': '11B',
  'C#M': '12A', 'DBM': '12A', 'E': '12B',
};

export function toCamelotCode(musicalKey: string): CamelotCode | null {
  const normalized = musicalKey.trim().toUpperCase().replace(/\s+/g, '');
  if (/^(1[0-2]|[1-9])[AB]$/.test(normalized)) {
    return normalized as CamelotCode;
  }
  return KEY_TO_CAMELOT[normalized] ?? null;
}

export function parseCamelot(code: string): { number: number; letter: 'A' | 'B' } | null {
  const normalized = toCamelotCode(code);
  if (!normalized) return null;
  const letter = normalized.slice(-1) as 'A' | 'B';
  const num = Number(normalized.slice(0, -1));
  return { number: num, letter };
}

export type HarmonicRelation = 'exact' | 'adjacent' | 'relative' | 'energy_boost' | 'clash';

export function checkHarmonicCompatibility(
  keyA: string,
  keyB: string
): { compatible: boolean; relation: HarmonicRelation } {
  const a = parseCamelot(keyA);
  const b = parseCamelot(keyB);
  if (!a || !b) {
    return { compatible: false, relation: 'clash' };
  }

  if (a.number === b.number && a.letter === b.letter) {
    return { compatible: true, relation: 'exact' };
  }

  if (a.number === b.number && a.letter !== b.letter) {
    return { compatible: true, relation: 'relative' };
  }

  const diff = (b.number - a.number + 12) % 12;
  if (a.letter === b.letter && (diff === 1 || diff === 11)) {
    return { compatible: true, relation: 'adjacent' };
  }

  if (a.letter === b.letter && diff === 2) {
    return { compatible: true, relation: 'energy_boost' };
  }

  return { compatible: false, relation: 'clash' };
}
