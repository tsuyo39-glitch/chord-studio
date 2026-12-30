import { QUALITIES } from './music';
import { createSampleSong, DRUMS, KITS, type Song } from './song';

const KEY = 'chord-studio:library';
/** 2: 小節の標準が 2 コードになった版 */
const VERSION = 2;
const BROKEN_KEY = 'chord-studio:broken';

export interface Library {
  currentId: string;
  songs: Song[];
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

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
    Object.entries(drums).every(([id, s]) => DRUMS.some((d) => d.id === id) && Array.isArray(s));
  const pianoOk = isObject(piano) && typeof piano.style === 'string' && Array.isArray(piano.steps);
  return (
    (drumsOk || (partial && drums === undefined)) &&
    (Array.isArray(bass) || (partial && bass === undefined)) &&
    (pianoOk || (partial && piano === undefined))
  );
}

function isChord(v: unknown): boolean {
  return (
    v === null ||
    (isObject(v) && typeof v.root === 'number' && QUALITIES.some((q) => q.id === v.quality))
  );
}

function isSong(v: unknown): v is Song {
  if (!isObject(v) || !isObject(v.key) || !isObject(v.mix)) return false;
  const mix = v.mix;
  return (
    typeof v.id === 'string' &&
    typeof v.title === 'string' &&
    typeof v.bpm === 'number' &&
    typeof v.key.tonic === 'number' &&
    (v.key.mode === 'major' || v.key.mode === 'minor') &&
    KITS.some((k) => k.id === v.kit) &&
    ['drums', 'bass', 'piano'].every((i) => isObject(mix[i])) &&
    Array.isArray(v.order) &&
    Array.isArray(v.sections) &&
    v.sections.length > 0 &&
    v.sections.every(
      (s) =>
        isObject(s) &&
        typeof s.id === 'string' &&
        isPatterns(s.patterns, false) &&
        Array.isArray(s.bars) &&
        s.bars.length > 0 &&
        s.bars.every(
          (b) =>
            isObject(b) &&
            Array.isArray(b.chords) &&
            b.chords.length >= 1 &&
            b.chords.every(isChord) &&
            isPatterns(b.overrides, true),
        ),
    )
  );
}

export function loadLibrary(storage: Storage): Library {
  const raw = storage.getItem(KEY);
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
    if (songs.length !== total) storage.setItem(BROKEN_KEY, raw);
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
