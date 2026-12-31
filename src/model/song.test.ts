import { describe, expect, it } from 'vitest';
import { chordName, type Key } from './music';
import {
  advance, CHORD_PRESETS, createEmptySong, createSampleSong, eventsAt, progressionChords,
  transposeSong, type Cursor, type Section,
} from './song';
import { loadLibrary, saveLibrary } from './storage';

const section = (): Section => {
  const s = createEmptySong().sections[0]!;
  s.bars[0]!.chords = [{ root: 0, quality: 'maj' }, { root: 7, quality: 'maj' }];
  s.bars[1]!.chords = [{ root: 0, quality: 'maj' }];
  s.patterns.bass[0] = 'root';
  s.patterns.piano.steps[0] = true;
  return s;
};

describe('eventsAt', () => {
  it('音は小節の終わりまで伸びる', () => {
    expect(eventsAt(section(), 1, 0).bass).toEqual({ pitch: 36, length: 16 });
  });
  it('後半でコードが変わると鳴らし直す', () => {
    const s = section();
    expect(eventsAt(s, 0, 0).bass?.length).toBe(8);
    expect(eventsAt(s, 0, 8).bass).toEqual({ pitch: 31, length: 8 });
    expect(eventsAt(s, 0, 8).piano?.pitches.map((p) => p % 12).sort((a, b) => a - b)).toEqual([2, 7, 11]);
    expect(eventsAt(s, 1, 8).bass).toBeNull();
  });
  it('前半と後半が同じコードなら伸ばし続ける', () => {
    const s = section();
    s.bars[0]!.chords = [{ root: 0, quality: 'maj' }, { root: 0, quality: 'maj' }];
    expect(eventsAt(s, 0, 0).piano?.length).toBe(16);
    expect(eventsAt(s, 0, 8)).toEqual({ drums: [], bass: null, piano: null });
  });
  it('休みの小節ではベースとピアノが鳴らない', () => {
    expect(eventsAt(section(), 2, 0)).toEqual({ drums: [], bass: null, piano: null });
  });
  it('コードを書き換えた直後も新しいボイシングで鳴る', () => {
    const s = section();
    expect(eventsAt(s, 1, 0).piano?.pitches.map((p) => p % 12).sort((a, b) => a - b)).toEqual([0, 4, 7]);
    s.bars[1]!.chords = [{ root: 5, quality: 'maj' }];
    expect(eventsAt(s, 1, 0).piano?.pitches.map((p) => p % 12).sort((a, b) => a - b)).toEqual([0, 5, 9]);
  });
  it('差し替えた小節だけリズムが変わる', () => {
    const s = section();
    s.patterns.drums = { kick: [0] };
    s.bars[1]!.overrides.drums = { snare: [0] };
    expect(eventsAt(s, 0, 0).drums).toEqual(['kick']);
    expect(eventsAt(s, 1, 0).drums).toEqual(['snare']);
  });
  it('裏打ちはコードの変わり目でも表拍を鳴らさない', () => {
    const s = section();
    s.patterns.piano = { style: 'stab', steps: Array.from({ length: 16 }, (_, i) => i % 4 === 2) };
    expect(eventsAt(s, 0, 8).piano).toBeNull();
    expect(eventsAt(s, 0, 10).piano?.length).toBe(1);
  });
  it('アルペジオは 1 音ずつ上がる', () => {
    const s = section();
    s.patterns.piano = { style: 'up', steps: Array.from({ length: 16 }, (_, i) => i % 2 === 0) };
    const notes = [0, 2, 4, 6].map((i) => eventsAt(s, 1, i).piano!.pitches);
    expect(notes.every((n) => n.length === 1)).toBe(true);
    expect(notes[3]![0]! - notes[0]![0]!).toBe(12);
  });
});

describe('advance', () => {
  const run = (song: ReturnType<typeof createSampleSong>, loop: string | null, max = 5000) => {
    let c: Cursor | null = { order: 0, sectionId: song.order[0]!, bar: 0, step: 0 };
    let n = 0;
    while (c && n < max) {
      c = advance(c, song, loop);
      n++;
    }
    return n;
  };
  it('曲全体は並びどおり進んで終わる', () => {
    expect(run(createSampleSong(), null)).toBe(4 * 4 * 16);
  });
  it('セクション再生は繰り返し、選び直すと次の小節で移る', () => {
    const song = createSampleSong();
    const [a, b] = song.sections as [Section, Section];
    expect(run(song, a.id, 1000)).toBe(1000);
    expect(advance({ order: 0, sectionId: a.id, bar: 1, step: 15 }, song, b.id)).toMatchObject({
      sectionId: b.id, bar: 0, step: 0,
    });
  });
});

it('空の曲は 1 小節 1 コードで始まり、見本の曲は Aメロ 8 小節（1 コード）とサビ（2 コード混在）を持つ', () => {
  expect(createEmptySong().sections[0]!.bars.every((b) => b.chords.length === 1)).toBe(true);
  const [verse, chorus] = createSampleSong().sections as [Section, Section];
  expect(verse.bars).toHaveLength(8);
  expect(verse.bars.every((b) => b.chords.length === 1)).toBe(true);
  expect(chorus.bars[0]!.chords).toHaveLength(2);
  expect(chorus.bars[3]!.chords).toHaveLength(1);
});

it('見本の曲のピアノは和音で鳴る', () => {
  for (const s of createSampleSong().sections) {
    s.bars.forEach((_, bar) => expect(eventsAt(s, bar, 0).piano!.pitches.length).toBeGreaterThan(2));
  }
});

it('コード進行プリセットを現在のキーに合わせて展開する', () => {
  const C: Key = { tonic: 0, mode: 'major' };
  const G: Key = { tonic: 7, mode: 'major' };
  const Am: Key = { tonic: 9, mode: 'minor' };
  const names = (label: string, key: Key) =>
    progressionChords(CHORD_PRESETS.find((p) => p.label === label)!, key).map((c) => chordName(c, key));

  expect(CHORD_PRESETS.map((p) => p.label)).toEqual([
    'カノン進行', 'ポップパンク進行', '王道進行', '小室進行', '丸サ進行',
  ]);
  expect(names('カノン進行', C)).toEqual(['C', 'G', 'Am', 'Em', 'F', 'C', 'F', 'G']);
  expect(names('ポップパンク進行', G)).toEqual(['G', 'D', 'Em', 'C']);
  expect(names('王道進行', C)).toEqual(['Fmaj7', 'G7', 'Em7', 'Am']);
  expect(names('小室進行', Am)).toEqual(['Am', 'F', 'G', 'C']);
  expect(names('丸サ進行', C)).toEqual(['Fmaj7', 'E7', 'Am7', 'C7']);
  expect(names('丸サ進行', Am)).toEqual(['Fmaj7', 'E7', 'Am7', 'C7']);
});

it('キー変更で全コードが移調する', () => {
  const song = createSampleSong();
  transposeSong(song, 10);
  expect(song.sections[0]!.bars.map((b) => b.chords[0]!.root)).toEqual([10, 5, 7, 2, 3, 10, 3, 5]);
});

describe('保存', () => {
  const fake = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
    } as unknown as Storage;
  };
  it('保存した曲を復元する', () => {
    const st = fake();
    const songs = [createSampleSong(), createEmptySong()];
    saveLibrary(st, { currentId: songs[1]!.id, songs });
    expect(loadLibrary(st)).toEqual({ currentId: songs[1]!.id, songs });
  });
  it('1 コードの小節も 2 コードの小節もそのまま復元する', () => {
    const st = fake();
    const song = createSampleSong();
    const e7 = { root: 4, quality: 'm7' as const };
    song.sections[0]!.bars[0]!.chords = [e7];
    st.setItem('chord-studio:library', JSON.stringify({ currentId: song.id, songs: [song] }));
    const loaded = loadLibrary(st);
    expect(loaded.songs[0]!.sections[0]!.bars[0]!.chords).toEqual([e7]);
    expect(loaded.songs[0]!.sections[1]!.bars[0]!.chords).toHaveLength(2);
    saveLibrary(st, { currentId: song.id, songs: [song] });
    expect(loadLibrary(st).songs[0]!.sections[0]!.bars[0]!.chords).toEqual([e7]);
  });
  it('壊れたデータは退避して見本から始める', () => {
    const st = fake();
    st.setItem('chord-studio:library', '{broken');
    expect(loadLibrary(st).songs[0]!.title).toBe('見本の曲');
    expect(st.getItem('chord-studio:broken')).toBe('{broken');
  });
  it('読めない曲だけを除き、原本を残す', () => {
    const st = fake();
    const good = createSampleSong();
    st.setItem('chord-studio:library', JSON.stringify({ currentId: 'x', songs: [good, { id: 'x' }] }));
    expect(loadLibrary(st)).toEqual({ currentId: good.id, songs: [good] });
    expect(st.getItem('chord-studio:broken')).not.toBeNull();
  });
  it('BPM や並びが不正な曲は弾く', () => {
    const st = fake();
    const badBpm = { ...createSampleSong(), bpm: 0 };
    const badOrder = { ...createSampleSong(), order: [] };
    const badRef = { ...createSampleSong(), order: ['missing'] };
    const badStyle = structuredClone(createSampleSong());
    (badStyle.sections[0]!.patterns.piano as { style: string }).style = 'unknown';
    st.setItem(
      'chord-studio:library',
      JSON.stringify({ version: 2, currentId: badBpm.id, songs: [badBpm, badOrder, badRef, badStyle] }),
    );
    expect(loadLibrary(st).songs[0]!.title).toBe('見本の曲');
    expect(st.getItem('chord-studio:broken')).not.toBeNull();
  });
  it('書き込み禁止のストレージでも壊れたデータでクラッシュしない', () => {
    const st = {
      getItem: () => '{broken',
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    } as unknown as Storage;
    expect(loadLibrary(st).songs[0]!.title).toBe('見本の曲');
  });
});
