import { QUALITIES, type BassDegree } from './music';
import { createSampleSong, DRUMS, KITS, MAX_BPM, MIN_BPM, STEPS, type PianoStyle, type Song } from './song';

const KEY = 'chord-studio:library';
/** 2: 小節の標準が 2 コードになった版 */
const VERSION = 2;
const BROKEN_KEY = 'chord-studio:broken';
const BASS_DEGREES = new Set<BassDegree>(['root', 'third', 'fifth', 'octave']);
const PIANO_STYLES = new Set<PianoStyle>(['block', 'stab', 'up', 'updown']);

export interface Library {
  currentId: string;
  songs: Song[];
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isIntInRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;

/** 1 小節 1 コードが標準だった版の曲を、同じ響きのまま前半・後半に分ける */
function splitBars(song: Song): void {
  for (const section of song.sections) {
    for (const bar of section.bars) {
      if (bar.chords.length === 1) bar.chords = [bar.chords[0], structuredClone(bar.chords[0])];
    }
  }
}

function isPatterns(v: unknown, partial: boolean): boolean {
  if (!isObject(v)) return false;
  const { drums, bass, piano } = v;
  const drumsOk =
    isObject(drums) &&
    Object.entries(drums).every(
      ([id, s]) =>
        DRUMS.some((d) => d.id === id) &&
        Array.isArray(s) &&
        s.every((step) => isIntInRange(step, 0, STEPS - 1)),
    );
  const bassOk =
    Array.isArray(bass) &&
    bass.length === STEPS &&
    bass.every((d) => d === null || (typeof d === 'string' && BASS_DEGREES.has(d as BassDegree)));
  const pianoOk =
    isObject(piano) &&
    typeof piano.style === 'string' &&
    PIANO_STYLES.has(piano.style as PianoStyle) &&
    Array.isArray(piano.steps) &&
    piano.steps.length === STEPS &&
    piano.steps.every((step) => typeof step === 'boolean');
  return (
    (drumsOk || (partial && drums === undefined)) &&
    (bassOk || (partial && bass === undefined)) &&
    (pianoOk || (partial && piano === undefined))
  );
}

function isChord(v: unknown): boolean {
  return (
    v === null ||
    (isObject(v) &&
      isIntInRange(v.root, 0, 11) &&
      QUALITIES.some((q) => q.id === v.quality))
  );
}

function isSong(v: unknown): v is Song {
  if (!isObject(v) || !isObject(v.key) || !isObject(v.mix)) return false;
  const mix = v.mix;
  if (
    typeof v.id !== 'string' ||
    typeof v.title !== 'string' ||
    !isFiniteNumber(v.bpm) ||
    v.bpm < MIN_BPM ||
    v.bpm > MAX_BPM ||
    !isIntInRange(v.key.tonic, 0, 11) ||
    (v.key.mode !== 'major' && v.key.mode !== 'minor') ||
    !KITS.some((k) => k.id === v.kit) ||
    !['drums', 'bass', 'piano'].every((i) => {
      const m = mix[i];
      return isObject(m) && isFiniteNumber(m.volume) && m.volume >= 0 && m.volume <= 1 && typeof m.mute === 'boolean';
    }) ||
    !Array.isArray(v.order) ||
    v.order.length === 0 ||
    !Array.isArray(v.sections) ||
    v.sections.length === 0
  ) {
    return false;
  }
  const sectionsOk = v.sections.every(
    (s) =>
      isObject(s) &&
      typeof s.id === 'string' &&
      typeof s.name === 'string' &&
      isPatterns(s.patterns, false) &&
      Array.isArray(s.bars) &&
      s.bars.length > 0 &&
      s.bars.every(
        (b) =>
          isObject(b) &&
          Array.isArray(b.chords) &&
          (b.chords.length === 1 || b.chords.length === 2) &&
          b.chords.every(isChord) &&
          isPatterns(b.overrides, true),
      ),
  );
  if (!sectionsOk) return false;
  const ids = new Set((v.sections as { id: string }[]).map((s) => s.id));
  return v.order.every((id) => typeof id === 'string' && ids.has(id));
}

export function loadLibrary(storage: Storage): Library {
  let raw: string | null = null;
  try {
    raw = storage.getItem(KEY);
  } catch {
    // ストレージが読めない環境では見本から始める
  }
  if (raw !== null) {
    let songs: Song[] = [];
    let total = -1;
    let currentId: unknown;
    try {
      const data: unknown = JSON.parse(raw);
      if (isObject(data) && Array.isArray(data.songs)) {
        total = data.songs.length;
        songs = data.songs.filter(isSong);
        if (data.version === undefined) songs.forEach(splitBars);
        currentId = data.currentId;
      }
    } catch {
      // 下の退避処理に任せる
    }
    // 読めない曲があれば、自動保存で上書きされる前に原本を残す
    if (songs.length !== total) {
      try {
        storage.setItem(BROKEN_KEY, raw);
      } catch {
        // 容量不足や書き込み禁止でも起動を止めない
      }
    }
    if (songs.length > 0) {
      const current = songs.find((s) => s.id === currentId) ?? songs[0]!;
      return { currentId: current.id, songs };
    }
  }
  const song = createSampleSong();
  return { currentId: song.id, songs: [song] };
}

export function saveLibrary(storage: Storage, library: Library): void {
  storage.setItem(KEY, JSON.stringify({ version: VERSION, ...library }));
}
