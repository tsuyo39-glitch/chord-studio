import { create } from 'zustand';
import { createEmptySong, createSampleSong, newId, type Instrument, type Song } from './model/song';
import { loadLibrary, saveLibrary } from './model/storage';

export type PlayMode = 'section' | 'song';
const HISTORY_LIMIT = 100;
const COALESCE_MS = 800;
const SAVE_DELAY_MS = 500;

interface AppState {
  songs: Song[];
  song: Song;
  past: Song[];
  future: Song[];
  sectionId: string;
  bar: number;
  half: 0 | 1;
  tab: Instrument;
  /** 楽器ごとに、基本パターンと選択中の小節のどちらを編集しているか */
  scope: Record<Instrument, 'base' | 'bar'>;
  mode: PlayMode;
  saveFailed: boolean;
}

const library = loadLibrary(localStorage);
const defaultScope = (): AppState['scope'] => ({ drums: 'base', bass: 'base', piano: 'base' });
const viewOf = (song: Song) => ({
  song,
  past: [] as Song[],
  future: [] as Song[],
  sectionId: song.sections[0]!.id,
  bar: 0,
  half: 0 as const,
  scope: defaultScope(),
});

export const useApp = create<AppState>(() => ({
  songs: library.songs,
  ...viewOf(library.songs.find((s) => s.id === library.currentId)!),
  tab: 'drums',
  mode: 'section',
  saveFailed: false,
}));

const { getState: get, setState: set } = useApp;

/** 消えたセクション・小節を選んだままにしない */
function clampSelection(song: Song): Pick<AppState, 'sectionId' | 'bar' | 'half'> {
  const { sectionId, bar, half } = get();
  const section = song.sections.find((s) => s.id === sectionId) ?? song.sections[0]!;
  const nextBar = Math.min(bar, section.bars.length - 1);
  return {
    sectionId: section.id,
    bar: nextBar,
    half: section.bars[nextBar]!.chords.length === 2 ? half : 0,
  };
}

function commit(song: Song, past: Song[], future: Song[]): void {
  set({
    song,
    past,
    future,
    songs: get().songs.map((s) => (s.id === song.id ? song : s)),
    ...clampSelection(song),
  });
}

let lastTag: string | undefined;
let lastEditAt = 0;

/** 曲を編集する。tag が同じ連続操作（スライダーや文字入力）は 1 回の「元に戻す」にまとめる */
export function edit(change: (draft: Song) => void, tag?: string): void {
  const { song, past } = get();
  const next = structuredClone(song);
  change(next);
  const now = Date.now();
  const merge = tag !== undefined && tag === lastTag && now - lastEditAt < COALESCE_MS;
  lastTag = tag;
  lastEditAt = now;
  commit(next, merge ? past : [...past.slice(-HISTORY_LIMIT + 1), song], []);
}

export function undo(): void {
  const { song, past, future } = get();
  const previous = past.at(-1);
  if (!previous) return;
  lastTag = undefined;
  commit(previous, past.slice(0, -1), [...future.slice(-HISTORY_LIMIT + 1), song]);
}

export function redo(): void {
  const { song, past, future } = get();
  const next = future.at(-1);
  if (!next) return;
  lastTag = undefined;
  commit(next, [...past.slice(-HISTORY_LIMIT + 1), song], future.slice(0, -1));
}

export function openSong(id: string): void {
  const song = get().songs.find((s) => s.id === id);
  if (song) set(viewOf(song));
}

export function addSong(kind: 'sample' | 'empty' | 'copy'): void {
  const { song: current, songs } = get();
  let song: Song;
  if (kind === 'copy') {
    song = structuredClone(current);
    song.id = newId();
    song.title = `${current.title} のコピー`;
  } else {
    song = kind === 'sample' ? createSampleSong() : createEmptySong();
  }
  set({ songs: [song, ...songs], ...viewOf(song) });
}

export function deleteSong(id: string): void {
  const rest = get().songs.filter((s) => s.id !== id);
  const songs = rest.length > 0 ? rest : [createEmptySong()];
  set(get().song.id === id ? { songs, ...viewOf(songs[0]!) } : { songs });
}

export function selectSection(sectionId: string): void {
  if (sectionId !== get().sectionId) set({ sectionId, bar: 0, half: 0, scope: defaultScope() });
}

/** 小節を切り替える。移動先に個別リズムがない楽器は「全小節の基本」に戻して誤操作を防ぐ */
export function selectBar(bar: number, half: 0 | 1): void {
  const { song, sectionId, bar: prevBar, scope } = get();
  if (bar === prevBar) {
    set({ half });
    return;
  }
  const target = song.sections.find((s) => s.id === sectionId)?.bars[bar];
  const nextScope: AppState['scope'] = {
    drums: scope.drums === 'bar' && !target?.overrides.drums ? 'base' : scope.drums,
    bass: scope.bass === 'bar' && !target?.overrides.bass ? 'base' : scope.bass,
    piano: scope.piano === 'bar' && !target?.overrides.piano ? 'base' : scope.piano,
  };
  set({ bar, half, scope: nextScope });
}

export function startAutosave(): void {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const save = () => {
    clearTimeout(timer);
    timer = undefined;
    const { songs, song } = get();
    try {
      saveLibrary(localStorage, { currentId: song.id, songs });
      if (get().saveFailed) set({ saveFailed: false });
    } catch {
      set({ saveFailed: true });
    }
  };
  useApp.subscribe((s, prev) => {
    if (s.songs === prev.songs && s.song === prev.song) return;
    clearTimeout(timer);
    timer = setTimeout(save, SAVE_DELAY_MS);
  });
  // スマホではタブを切り替えた直後に破棄されることがあるので、待たずに保存する
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && timer !== undefined) save();
  });
  window.addEventListener('pagehide', () => {
    if (timer !== undefined) save();
  });
}
