import {
  bassPitch,
  mod12,
  voiceChord,
  type BassDegree,
  type Chord,
  type Key,
  type QualityId,
} from './music';

export const STEPS = 16;
export const HALF = STEPS / 2;
export const MIN_BARS = 4;
export const MAX_BARS = 8;
export const MIN_BPM = 40;
export const MAX_BPM = 240;

export const DRUMS = [
  { id: 'kick', label: 'キック' },
  { id: 'snare', label: 'スネア' },
  { id: 'hatC', label: 'ハイハット' },
  { id: 'hatO', label: 'オープン' },
  { id: 'clap', label: 'クラップ' },
  { id: 'crash', label: 'クラッシュ' },
  { id: 'ride', label: 'ライド' },
  { id: 'tomHi', label: 'ハイタム' },
  { id: 'tom', label: 'ロータム' },
  { id: 'tambourine', label: 'タンバリン' },
  { id: 'shaker', label: 'シェイカー' },
  { id: 'cowbell', label: 'カウベル' },
] as const;
export const BASIC_DRUM_COUNT = 6;
export type DrumId = (typeof DRUMS)[number]['id'];

export const KITS = [
  { id: 'acoustic', label: 'Acoustic' },
  { id: '808', label: '808' },
  { id: '909', label: '909' },
  { id: '8bit', label: '8-Bit' },
  { id: 'lofi', label: 'Lo-Fi' },
] as const;
export type KitId = (typeof KITS)[number]['id'];

export type Instrument = 'drums' | 'bass' | 'piano';
export const INSTRUMENTS: { id: Instrument; label: string }[] = [
  { id: 'drums', label: 'ドラム' },
  { id: 'bass', label: 'ベース' },
  { id: 'piano', label: 'ピアノ' },
];

/** 鳴らすステップ番号の一覧（昇順とは限らない） */
export type DrumPattern = Partial<Record<DrumId, number[]>>;
export type BassPattern = (BassDegree | null)[];
/** block: 和音を伸ばす / stab: 短く切る / up・updown: 1 音ずつ */
export type PianoStyle = 'block' | 'stab' | 'up' | 'updown';
export interface PianoPattern {
  style: PianoStyle;
  steps: boolean[];
}
export interface Patterns {
  drums: DrumPattern;
  bass: BassPattern;
  piano: PianoPattern;
}

export interface Bar {
  /** 1 要素なら小節全体で 1 コード（標準）、2 要素なら前半・後半の 2 コード。null は休み */
  chords: [Chord | null] | [Chord | null, Chord | null];
  overrides: Partial<Patterns>;
}
export interface Section {
  id: string;
  name: string;
  bars: Bar[];
  patterns: Patterns;
}
export interface Song {
  id: string;
  title: string;
  key: Key;
  bpm: number;
  kit: KitId;
  mix: Record<Instrument, { volume: number; mute: boolean }>;
  sections: Section[];
  /** 曲全体の並び（セクション ID） */
  order: string[];
}

// crypto.randomUUID は http の LAN アクセス（スマホ実機確認）で使えない
export const newId = (): string =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const steps = (...on: number[]): boolean[] =>
  Array.from({ length: STEPS }, (_, i) => on.includes(i));
const bassLine = (line: Record<number, BassDegree>): BassPattern =>
  Array.from({ length: STEPS }, (_, i) => line[i] ?? null);

export const DRUM_PRESETS: { label: string; pattern: DrumPattern }[] = [
  {
    label: '8ビート',
    pattern: { kick: [0, 8, 10], snare: [4, 12], hatC: [0, 2, 4, 6, 8, 10, 12, 14] },
  },
  {
    label: '4つ打ち',
    pattern: { kick: [0, 4, 8, 12], clap: [4, 12], hatO: [2, 6, 10, 14] },
  },
  {
    label: '16ビート',
    pattern: {
      kick: [0, 7, 10],
      snare: [4, 12],
      hatC: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    },
  },
  {
    label: 'バラード',
    pattern: { kick: [0, 10], snare: [8], hatC: [0, 4, 8, 12] },
  },
  {
    label: 'フィル',
    pattern: { kick: [0, 8], snare: [4, 8, 9, 10, 11], tomHi: [12, 13], tom: [14, 15], hatC: [0, 2, 4, 6] },
  },
];

export const BASS_PRESETS: { label: string; pattern: BassPattern }[] = [
  { label: '伸ばす', pattern: bassLine({ 0: 'root' }) },
  {
    label: '8分ルート',
    pattern: bassLine({
      0: 'root', 2: 'root', 4: 'root', 6: 'root', 8: 'root', 10: 'root', 12: 'root', 14: 'root',
    }),
  },
  { label: 'ポップ', pattern: bassLine({ 0: 'root', 6: 'root', 8: 'root', 14: 'fifth' }) },
  {
    label: 'オクターブ',
    pattern: bassLine({
      0: 'root', 2: 'octave', 4: 'root', 6: 'octave', 8: 'root', 10: 'octave', 12: 'root', 14: 'octave',
    }),
  },
  { label: '歩く', pattern: bassLine({ 0: 'root', 4: 'third', 8: 'fifth', 12: 'octave' }) },
];

export const PIANO_PRESETS: { label: string; pattern: PianoPattern }[] = [
  { label: '全音符', pattern: { style: 'block', steps: steps(0) } },
  { label: '4分', pattern: { style: 'block', steps: steps(0, 4, 8, 12) } },
  { label: '8分刻み', pattern: { style: 'block', steps: steps(0, 2, 4, 6, 8, 10, 12, 14) } },
  { label: 'ポップ', pattern: { style: 'block', steps: steps(0, 6, 8, 14) } },
  { label: '裏打ち', pattern: { style: 'stab', steps: steps(2, 6, 10, 14) } },
  { label: 'アルペジオ', pattern: { style: 'up', steps: steps(0, 2, 4, 6, 8, 10, 12, 14) } },
  { label: '上下アルペジオ', pattern: { style: 'updown', steps: steps(0, 2, 4, 6, 8, 10, 12, 14) } },
];

export interface ChordPreset {
  label: string;
  /** 平行長調の主音を 0 とした各小節のコード */
  degrees: { offset: number; quality: QualityId }[];
}

export const CHORD_PRESETS: ChordPreset[] = [
  {
    label: 'カノン進行',
    degrees: [
      { offset: 0, quality: 'maj' },
      { offset: 7, quality: 'maj' },
      { offset: 9, quality: 'm' },
      { offset: 4, quality: 'm' },
      { offset: 5, quality: 'maj' },
      { offset: 0, quality: 'maj' },
      { offset: 5, quality: 'maj' },
      { offset: 7, quality: 'maj' },
    ],
  },
  {
    label: 'ポップパンク進行',
    degrees: [
      { offset: 0, quality: 'maj' },
      { offset: 7, quality: 'maj' },
      { offset: 9, quality: 'm' },
      { offset: 5, quality: 'maj' },
    ],
  },
  {
    label: '王道進行',
    degrees: [
      { offset: 5, quality: 'maj7' },
      { offset: 7, quality: '7' },
      { offset: 4, quality: 'm7' },
      { offset: 9, quality: 'm' },
    ],
  },
  {
    label: '小室進行',
    degrees: [
      { offset: 9, quality: 'm' },
      { offset: 5, quality: 'maj' },
      { offset: 7, quality: 'maj' },
      { offset: 0, quality: 'maj' },
    ],
  },
  {
    label: '丸サ進行',
    degrees: [
      { offset: 5, quality: 'maj7' },
      { offset: 4, quality: '7' },
      { offset: 9, quality: 'm7' },
      { offset: 0, quality: '7' },
    ],
  },
];

/** プリセットを現在のキー（短調は平行長調基準）のコード列に変換する */
export function progressionChords(preset: ChordPreset, key: Key): Chord[] {
  const majorTonic = key.mode === 'major' ? key.tonic : mod12(key.tonic + 3);
  return preset.degrees.map((d) => ({ root: mod12(majorTonic + d.offset), quality: d.quality }));
}

const preset = <T>(list: { label: string; pattern: T }[], label: string): T =>
  structuredClone(list.find((p) => p.label === label)!.pattern);

const bar = (...chords: Bar['chords']): Bar => ({ chords, overrides: {} });

const defaultMix = (): Song['mix'] => ({
  drums: { volume: 0.8, mute: false },
  bass: { volume: 0.8, mute: false },
  piano: { volume: 0.8, mute: false },
});

export function createSampleSong(): Song {
  const verse: Section = {
    id: newId(),
    name: 'Aメロ',
    bars: [
      bar({ root: 0, quality: 'maj' }),
      bar({ root: 7, quality: 'maj' }),
      bar({ root: 9, quality: 'm' }),
      bar({ root: 4, quality: 'm' }),
      bar({ root: 5, quality: 'maj' }),
      bar({ root: 0, quality: 'maj' }),
      bar({ root: 5, quality: 'maj' }),
      bar({ root: 7, quality: 'maj' }),
    ],
    patterns: {
      drums: preset(DRUM_PRESETS, '8ビート'),
      bass: preset(BASS_PRESETS, 'ポップ'),
      piano: preset(PIANO_PRESETS, '全音符'),
    },
  };
  const chorus: Section = {
    id: newId(),
    name: 'サビ',
    bars: [
      bar({ root: 5, quality: 'maj7' }, { root: 7, quality: '7' }),
      bar({ root: 4, quality: 'm7' }, { root: 9, quality: 'm' }),
      bar({ root: 2, quality: 'm7' }, { root: 7, quality: '7' }),
      bar({ root: 0, quality: 'maj' }),
    ],
    patterns: {
      drums: preset(DRUM_PRESETS, '16ビート'),
      bass: preset(BASS_PRESETS, 'オクターブ'),
      piano: preset(PIANO_PRESETS, 'ポップ'),
    },
  };
  chorus.bars[3]!.overrides.drums = preset(DRUM_PRESETS, 'フィル');
  return {
    id: newId(),
    title: '見本の曲',
    key: { tonic: 0, mode: 'major' },
    bpm: 96,
    kit: 'acoustic',
    mix: defaultMix(),
    sections: [verse, chorus],
    order: [verse.id, chorus.id, chorus.id],
  };
}

export function createEmptySong(): Song {
  const section: Section = {
    id: newId(),
    name: 'Aメロ',
    bars: Array.from({ length: MIN_BARS }, () => bar(null)),
    patterns: { drums: {}, bass: bassLine({}), piano: { style: 'block', steps: steps() } },
  };
  return {
    id: newId(),
    title: '新しい曲',
    key: { tonic: 0, mode: 'major' },
    bpm: 100,
    kit: 'acoustic',
    mix: defaultMix(),
    sections: [section],
    order: [section.id],
  };
}

const SECTION_NAMES = ['Aメロ', 'Bメロ', 'サビ', 'イントロ', '間奏', 'アウトロ'];

export function nextSectionName(song: Song): string {
  const used = new Set(song.sections.map((s) => s.name));
  return SECTION_NAMES.find((n) => !used.has(n)) ?? `セクション${song.sections.length + 1}`;
}

export function transposeSong(song: Song, tonic: number): void {
  const delta = tonic - song.key.tonic;
  song.key.tonic = tonic;
  for (const section of song.sections) {
    for (const b of section.bars) {
      for (const chord of b.chords) if (chord) chord.root = mod12(chord.root + delta);
    }
  }
}

export function patternOf<I extends Instrument>(section: Section, b: Bar, inst: I): Patterns[I] {
  return (b.overrides[inst] ?? section.patterns[inst]) as Patterns[I];
}

/** セクション先頭から順に転回形を決める。再生位置によらず同じ結果になる */
export function sectionVoicings(section: Section): (number[] | null)[][] {
  let previous: number[] | null = null;
  return section.bars.map((b) =>
    b.chords.map((chord) => {
      if (!chord) return null;
      previous = voiceChord(chord, previous);
      return previous;
    }),
  );
}

export interface StepEvents {
  drums: DrumId[];
  bass: { pitch: number; length: number } | null;
  piano: { pitches: number[]; length: number } | null;
}

/** ある小節のあるステップで鳴り始める音。length はステップ数 */
export function eventsAt(section: Section, barIndex: number, step: number): StepEvents {
  const b = section.bars[barIndex];
  if (!b) return { drums: [], bass: null, piano: null };

  const drumPattern = patternOf(section, b, 'drums');
  const drums = DRUMS.filter((d) => drumPattern[d.id]?.includes(step)).map((d) => d.id);

  const [first, second] = b.chords;
  // 前半と後半が同じコードなら、途中で鳴らし直さず 1 つのコードとして伸ばす
  const split =
    second !== undefined && (first?.root !== second?.root || first?.quality !== second?.quality);
  const half = split && step >= HALF ? 1 : 0;
  const start = half * HALF;
  const end = split && half === 0 ? HALF : STEPS;
  const chord = b.chords[half];
  const voicing = sectionVoicings(section)[barIndex]?.[half];
  if (!chord || !voicing) return { drums, bass: null, piano: null };

  /** コードの変わり目では、前半から伸びている音を新しいコードで鳴らし直す */
  const isOnset = (on: (s: number) => boolean, s: number) =>
    on(s) || (split && s === HALF && Array.from({ length: HALF }, (_, i) => i).some(on));
  const lengthFrom = (on: (s: number) => boolean) => {
    let next = step + 1;
    while (next < end && !on(next)) next++;
    return next - step;
  };

  const bassPattern = patternOf(section, b, 'bass');
  const bassOn = (s: number) => bassPattern[s] != null;
  const bass = isOnset(bassOn, step)
    ? { pitch: bassPitch(chord, bassPattern[step] ?? 'root'), length: lengthFrom(bassOn) }
    : null;

  const pianoPattern = patternOf(section, b, 'piano');
  const pianoOn = (s: number) => pianoPattern.steps[s] === true;
  const { style } = pianoPattern;
  let piano: StepEvents['piano'] = null;
  // 短く切る奏法は前半から音が伸びてこないので、鳴らし直すと裏打ちが崩れる
  if (style === 'stab' ? pianoOn(step) : isOnset(pianoOn, step)) {
    if (style === 'block') piano = { pitches: voicing, length: lengthFrom(pianoOn) };
    else if (style === 'stab') piano = { pitches: voicing, length: 1 };
    else {
      const tones = [...voicing, voicing[0]! + 12];
      const path = style === 'up' ? tones : [...tones, ...tones.slice(1, -1).reverse()];
      let index = 0;
      for (let s = start; s < step; s++) if (isOnset(pianoOn, s)) index++;
      // 1 音ずつの音は重ねて響かせるため、コードの終わりまで伸ばす
      piano = { pitches: [path[index % path.length]!], length: end - step };
    }
  }
  return { drums, bass, piano };
}

export interface Cursor {
  order: number;
  sectionId: string;
  bar: number;
  step: number;
}

/** 次の再生位置。null は曲の終わり。loopSectionId があればそのセクションを繰り返す */
export function advance(cursor: Cursor, song: Song, loopSectionId: string | null): Cursor | null {
  if (cursor.step + 1 < STEPS) return { ...cursor, step: cursor.step + 1 };
  if (loopSectionId && loopSectionId !== cursor.sectionId) {
    return { order: cursor.order, sectionId: loopSectionId, bar: 0, step: 0 };
  }
  const section = song.sections.find((s) => s.id === cursor.sectionId);
  if (section && cursor.bar + 1 < section.bars.length) {
    return { ...cursor, bar: cursor.bar + 1, step: 0 };
  }
  if (loopSectionId) return { ...cursor, bar: 0, step: 0 };
  const order = cursor.order + 1;
  const sectionId = song.order[order];
  return sectionId ? { order, sectionId, bar: 0, step: 0 } : null;
}
