import { describe, expect, it } from 'vitest';
import {
  bassPitch, chordName, enharmonicName, chordRole, diatonicChords, mod12, noteName, QUALITIES, quality, voiceChord,
  type Key,
} from './music';

const C: Key = { tonic: 0, mode: 'major' };
const Am: Key = { tonic: 9, mode: 'minor' };

describe('コード', () => {
  it('15 種類ある', () => {
    expect(QUALITIES).toHaveLength(15);
  });
  it('キーに合うコードを並べる', () => {
    const names = (k: Key) => diatonicChords(k).map((d) => chordName(d.chord, k));
    expect(names(C)).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
    expect(names(Am)).toEqual(['Am', 'Bdim', 'C', 'Dm', 'E', 'F', 'G']);
  });
  it('キーに応じて♯と♭を使い分ける', () => {
    expect(noteName(10, { tonic: 5, mode: 'major' })).toBe('B♭');
    expect(noteName(6, { tonic: 7, mode: 'major' })).toBe('F♯');
    expect(noteName(3, { tonic: 0, mode: 'minor' })).toBe('E♭');
  });
  it('黒鍵には別名がある', () => {
    expect(enharmonicName(1, C)).toBe('D♭');
    expect(enharmonicName(10, { tonic: 5, mode: 'major' })).toBe('A♯');
    expect(enharmonicName(0, C)).toBeNull();
  });
  it('役割を判定する', () => {
    expect(chordRole({ root: 0, quality: 'add9' }, C)).toBe('stable');
    expect(chordRole({ root: 7, quality: '7' }, C)).toBe('tense');
    expect(chordRole({ root: 0, quality: '7' }, C)).toBe('outside');
    expect(chordRole({ root: 4, quality: '7' }, Am)).toBe('tense');
    expect(chordRole({ root: 4, quality: 'm7' }, Am)).toBe('tense');
    for (const k of [C, Am]) for (const d of diatonicChords(k)) expect(chordRole(d.chord, k)).toBe(d.role);
  });
});

describe('ボイシング', () => {
  it('全コードで構成音が揃い、素材の音域に収まる', () => {
    for (const q of QUALITIES) {
      for (let root = 0; root < 12; root++) {
        const v = voiceChord({ root, quality: q.id }, null);
        const expected = quality(q.id).intervals.map((i) => mod12(root + i)).sort();
        expect(v.map(mod12).sort()).toEqual(expected);
        expect(Math.min(...v)).toBeGreaterThanOrEqual(48);
        expect(Math.max(...v)).toBeLessThanOrEqual(78);
      }
    }
  });
  it('add9 / m(add9) の 9 度は上に離して積み、短 2 度のぶつかりを避ける', () => {
    for (const q of ['add9', 'madd9'] as const) {
      for (let root = 0; root < 12; root++) {
        const v = voiceChord({ root, quality: q }, null);
        const gaps = v.slice(1).map((n, i) => n - v[i]!);
        expect(Math.min(...gaps)).toBeGreaterThanOrEqual(2);
      }
    }
  });
  it('C → Am は共通音を保って小さく動く', () => {
    const c = voiceChord({ root: 0, quality: 'maj' }, null);
    const am = voiceChord({ root: 9, quality: 'm' }, c);
    expect(am.filter((n) => c.includes(n))).toHaveLength(2);
  });
});

it('ベースはコードの種類に追従する', () => {
  expect(bassPitch({ root: 4, quality: 'maj' }, 'root')).toBe(28);
  expect(bassPitch({ root: 0, quality: 'm' }, 'third')).toBe(39);
  expect(bassPitch({ root: 0, quality: 'sus4' }, 'third')).toBe(41);
  expect(bassPitch({ root: 0, quality: 'dim' }, 'fifth')).toBe(42);
});
