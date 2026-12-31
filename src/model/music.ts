// コードと音程の理論。ピッチクラスは C=0 … B=11、音高は MIDI ノート番号。

export const QUALITIES = [
  { id: 'maj', label: 'メジャー', suffix: '', intervals: [0, 4, 7] },
  { id: 'm', label: 'm', suffix: 'm', intervals: [0, 3, 7] },
  { id: '7', label: '7', suffix: '7', intervals: [0, 4, 7, 10] },
  { id: 'maj7', label: 'maj7', suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { id: 'm7', label: 'm7', suffix: 'm7', intervals: [0, 3, 7, 10] },
  { id: 'add9', label: 'add9', suffix: 'add9', intervals: [0, 4, 7, 14] },
  { id: 'madd9', label: 'm(add9)', suffix: 'm(add9)', intervals: [0, 3, 7, 14] },
  { id: 'sus2', label: 'sus2', suffix: 'sus2', intervals: [0, 2, 7] },
  { id: 'sus4', label: 'sus4', suffix: 'sus4', intervals: [0, 5, 7] },
  { id: '7sus4', label: '7sus4', suffix: '7sus4', intervals: [0, 5, 7, 10] },
  { id: '6', label: '6', suffix: '6', intervals: [0, 4, 7, 9] },
  { id: 'm6', label: 'm6', suffix: 'm6', intervals: [0, 3, 7, 9] },
  { id: 'dim', label: 'dim', suffix: 'dim', intervals: [0, 3, 6] },
  { id: 'm7b5', label: 'm7♭5', suffix: 'm7♭5', intervals: [0, 3, 6, 10] },
  { id: 'aug', label: 'aug', suffix: 'aug', intervals: [0, 4, 8] },
] as const;

export type QualityId = (typeof QUALITIES)[number]['id'];
export interface Chord {
  root: number;
  quality: QualityId;
}
export interface Key {
  tonic: number;
  mode: 'major' | 'minor';
}
export type Role = 'stable' | 'moving' | 'tense' | 'outside';

const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
/** 五線譜でフラット系になる長調の主音（F, B♭, E♭, A♭, D♭） */
const FLAT_MAJOR_TONICS = new Set([5, 10, 3, 8, 1]);

export const mod12 = (n: number): number => ((n % 12) + 12) % 12;

export function noteName(pc: number, key: Key): string {
  const relativeMajor = key.mode === 'major' ? key.tonic : mod12(key.tonic + 3);
  return (FLAT_MAJOR_TONICS.has(relativeMajor) ? FLAT : SHARP)[mod12(pc)]!;
}

/** 黒鍵の別名（C♯ と表示しているときの D♭ など）。白鍵は null */
export function enharmonicName(pc: number, key: Key): string | null {
  const shown = noteName(pc, key);
  return [SHARP[mod12(pc)]!, FLAT[mod12(pc)]!].find((n) => n !== shown) ?? null;
}

export const quality = (id: QualityId) => QUALITIES.find((q) => q.id === id)!;

export function chordName(chord: Chord, key: Key): string {
  return noteName(chord.root, key) + quality(chord.quality).suffix;
}

type Degree = { offset: number; quality: QualityId; role: Role };
const DEGREES: Record<Key['mode'], Degree[]> = {
  major: [
    { offset: 0, quality: 'maj', role: 'stable' },
    { offset: 2, quality: 'm', role: 'moving' },
    { offset: 4, quality: 'm', role: 'stable' },
    { offset: 5, quality: 'maj', role: 'moving' },
    { offset: 7, quality: 'maj', role: 'tense' },
    { offset: 9, quality: 'm', role: 'stable' },
    { offset: 11, quality: 'dim', role: 'tense' },
  ],
  // 5 番目はポップスで多用される和声的短音階のメジャーを採る
  minor: [
    { offset: 0, quality: 'm', role: 'stable' },
    { offset: 2, quality: 'dim', role: 'moving' },
    { offset: 3, quality: 'maj', role: 'stable' },
    { offset: 5, quality: 'm', role: 'moving' },
    { offset: 7, quality: 'maj', role: 'tense' },
    { offset: 8, quality: 'maj', role: 'stable' },
    { offset: 10, quality: 'maj', role: 'tense' },
  ],
};

export function diatonicChords(key: Key): { chord: Chord; role: Role }[] {
  return DEGREES[key.mode].map((d) => ({
    chord: { root: mod12(key.tonic + d.offset), quality: d.quality },
    role: d.role,
  }));
}

export function isInKey(chord: Chord, key: Key): boolean {
  const scale = key.mode === 'major' ? [0, 2, 4, 5, 7, 9, 11] : [0, 2, 3, 5, 7, 8, 10];
  // 短調の V(7) だけが使う導音。ほかのルートでは「キーの外」とする
  const allowed =
    key.mode === 'minor' && mod12(chord.root - key.tonic) === 7
      ? [...scale.filter((n) => n !== 10), 11]
      : scale;
  const inScale = (set: number[]) =>
    quality(chord.quality).intervals.every((i) => set.includes(mod12(chord.root + i - key.tonic)));
  return inScale(scale) || inScale(allowed);
}

export function chordRole(chord: Chord, key: Key): Role {
  if (!isInKey(chord, key)) return 'outside';
  const offset = mod12(chord.root - key.tonic);
  return DEGREES[key.mode].find((d) => d.offset === offset)?.role ?? 'outside';
}

const VOICING_LOW = 53;
const VOICING_CENTER = 63;
const VOICING_HIGH = 78;

/** 構成音を 1 オクターブ内に積んだ転回形の候補。9 度などのテンション音は上に離して積む */
function inversions(chord: Chord): number[][] {
  const intervals = quality(chord.quality).intervals;
  const basePcs = intervals.filter((i) => i < 12).map((i) => mod12(chord.root + i));
  const extPcs = intervals.filter((i) => i >= 12).map((i) => mod12(chord.root + i));
  return basePcs.map((bottom) => {
    const base = VOICING_LOW + mod12(bottom - VOICING_LOW);
    const notes = basePcs.map((pc) => base + mod12(pc - bottom)).sort((a, b) => a - b);
    for (const pc of extPcs) {
      const top = notes.at(-1)!;
      notes.push(top + (mod12(pc - top) || 12));
    }
    return notes.at(-1)! > VOICING_HIGH ? notes.map((n) => n - 12) : notes;
  });
}

const average = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** 直前の和音から動きが小さい転回形を選ぶ。中央から離れ続けないよう重心も加味する */
export function voiceChord(chord: Chord, previous: number[] | null): number[] {
  const cost = (v: number[]) => {
    const drift = Math.abs(average(v) - VOICING_CENTER);
    if (!previous) return drift;
    const motion = average(v.map((n) => Math.min(...previous.map((p) => Math.abs(p - n)))));
    return motion + drift * 0.3;
  };
  return inversions(chord).reduce((best, v) => (cost(v) < cost(best) ? v : best));
}

export type BassDegree = 'root' | 'third' | 'fifth' | 'octave';

/** E1〜D♯2 にルートを置き、そこから上へ積む。sus の「3 度」は 2 度 / 4 度になる */
export function bassPitch(chord: Chord, degree: BassDegree): number {
  const root = 28 + mod12(chord.root - 28);
  const intervals = quality(chord.quality).intervals;
  const offset = { root: 0, third: intervals[1], fifth: intervals[2], octave: 12 }[degree];
  return root + offset;
}
