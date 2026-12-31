import { auditionChord, usePlayback } from '../audio/player';
import { chordName, chordRole } from '../model/music';
import {
  CHORD_PRESETS, HALF, INSTRUMENTS, MAX_BARS, MIN_BARS, progressionChords, type ChordPreset,
} from '../model/song';
import { edit, selectBar, useApp } from '../store';
import { sameSlot, useChordDrag } from './useChordDrag';

/** 長い名前は括弧の前で改行させる（G♯m / (add9)） */
function ChordLabel({ name }: { name: string }) {
  const [head, tail] = name.split('(');
  return tail === undefined ? <>{name}</> : <>{head}<wbr />({tail}</>;
}

export function Bars() {
  const song = useApp((s) => s.song);
  const sectionId = useApp((s) => s.sectionId);
  const selectedBar = useApp((s) => s.bar);
  const selectedHalf = useApp((s) => s.half);
  const section = song.sections.find((s) => s.id === sectionId)!;
  // ステップごとの再描画を避けるため、小節と半分の番号だけを購読する
  const playing = usePlayback((s) =>
    s.cursor?.sectionId === sectionId ? s.cursor.bar * 2 + (s.cursor.step >= HALF ? 1 : 0) : -1,
  );

  const { drag, onPointerDown, consumeClick } = useChordDrag((from, to) => {
    const chord = section.bars[from.bar]?.chords[from.half] ?? null;
    edit((d) => {
      const target = d.sections.find((s) => s.id === sectionId)!.bars[to.bar];
      if (target) target.chords[to.half] = structuredClone(chord);
    });
    selectBar(to.bar, to.half);
    if (chord) auditionChord(chord);
  });
  const dragged = drag && section.bars[drag.from.bar]?.chords[drag.from.half];

  const setCount = (delta: -1 | 1) =>
    edit((d) => {
      const { bars } = d.sections.find((s) => s.id === sectionId)!;
      if (delta < 0) bars.pop();
      else bars.push({ chords: structuredClone(bars.at(-1)!.chords), overrides: {} });
    });

  const toggleSplit = (barIndex: number) => {
    const split = section.bars[barIndex]!.chords.length === 2;
    edit((d) => {
      const b = d.sections.find((s) => s.id === sectionId)!.bars[barIndex]!;
      b.chords = split ? [b.chords[0]] : [b.chords[0], structuredClone(b.chords[0])];
    });
    // 分けた直後に変えたいのは後半なので、そのまま選んでおく
    selectBar(barIndex, split ? 0 : 1);
  };

  const applyPreset = (p: ChordPreset) => {
    const chords = progressionChords(p, song.key);
    edit((d) => {
      const sec = d.sections.find((s) => s.id === sectionId)!;
      sec.bars = chords.map((chord, i) => ({
        chords: [chord],
        overrides: structuredClone(sec.bars[i]?.overrides ?? {}),
      }));
    });
    selectBar(0, 0);
    if (chords[0]) auditionChord(chords[0]);
  };

  const matchesPreset = (p: ChordPreset) => {
    const chords = progressionChords(p, song.key);
    return (
      section.bars.length === chords.length &&
      section.bars.every(
        (b, i) =>
          b.chords.length === 1 &&
          b.chords[0]?.root === chords[i]!.root &&
          b.chords[0]?.quality === chords[i]!.quality,
      )
    );
  };

  return (
    <>
      <div className="chips presets" role="group" aria-label="コード進行の型">
        {CHORD_PRESETS.map((p) => (
          <button key={p.label} aria-pressed={matchesPreset(p)} onClick={() => applyPreset(p)}>
            {p.label}
          </button>
        ))}
      </div>
      <ol className="bars">
        {section.bars.map((b, i) => (
          <li key={i} className={`bar${Math.floor(playing / 2) === i ? ' playing' : ''}${selectedBar === i ? ' selected' : ''}`}>
            <div className="bar-head">
              <span className="bar-no">
                <b>{i + 1}</b>小節
                {INSTRUMENTS.filter((x) => b.overrides[x.id]).map((x) => (
                  <i key={x.id} data-inst={x.id} title={`${x.label}はこの小節だけ別のリズム`} />
                ))}
              </span>
              <button
                className="bar-split"
                aria-label={
                  b.chords.length === 2
                    ? `${i + 1}小節目を1つのコードにまとめる`
                    : `${i + 1}小節目を前半と後半の2つに分ける`
                }
                title={b.chords.length === 2 ? '1つのコードにまとめる' : '前半と後半の2つに分ける'}
                onClick={() => toggleSplit(i)}
              >
                {b.chords.length === 2 ? '1つに' : '2分割'}
              </button>
            </div>
            {b.chords.map((chord, h) => (
              <button
                key={h}
                data-role={chord ? chordRole(chord, song.key) : 'rest'}
                aria-pressed={selectedBar === i && selectedHalf === h}
                data-bar={i}
                data-half={h}
                className={[
                  'slot',
                  b.chords.length === 2 && playing === i * 2 + h && 'sounding',
                  drag && sameSlot(drag.from, { bar: i, half: h as 0 | 1 }) && 'dragging',
                  drag && !sameSlot(drag.from, { bar: i, half: h as 0 | 1 }) &&
                    sameSlot(drag.over, { bar: i, half: h as 0 | 1 }) && 'drop',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onPointerDown={(e) => onPointerDown(e, { bar: i, half: h as 0 | 1 })}
                onClick={() => {
                  if (!consumeClick()) selectBar(i, h as 0 | 1);
                }}
              >
                {chord ? <ChordLabel name={chordName(chord, song.key)} /> : '休み'}
              </button>
            ))}
          </li>
        ))}
      </ol>
      {drag && (
        <div
          className="drag-ghost"
          data-role={dragged ? chordRole(dragged, song.key) : 'rest'}
          style={{ left: drag.x, top: drag.y }}
          aria-hidden="true"
        >
          {dragged ? chordName(dragged, song.key) : '休み'}
        </div>
      )}
      <p className="note">コードは別の場所へドラッグするとコピーできます（スマホは長押ししてから）</p>
      <div className="row">
        <button className="ghost" disabled={section.bars.length <= MIN_BARS} onClick={() => setCount(-1)}>
          − 小節
        </button>
        <button className="ghost" disabled={section.bars.length >= MAX_BARS} onClick={() => setCount(1)}>
          ＋ 小節
        </button>
        <span className="note">{section.bars.length} 小節（4〜8）</span>
      </div>
    </>
  );
}
