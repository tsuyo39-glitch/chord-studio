import { usePlayback } from '../audio/player';
import { chordName, chordRole } from '../model/music';
import { HALF, INSTRUMENTS, MAX_BARS, MIN_BARS } from '../model/song';
import { edit, useApp } from '../store';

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

  const setCount = (delta: -1 | 1) =>
    edit((d) => {
      const { bars } = d.sections.find((s) => s.id === sectionId)!;
      if (delta < 0) bars.pop();
      else bars.push({ chords: structuredClone(bars.at(-1)!.chords), overrides: {} });
    });

  return (
    <>
      <ol className="bars">
        {section.bars.map((b, i) => (
          <li key={i} className={`bar${Math.floor(playing / 2) === i ? ' playing' : ''}${selectedBar === i ? ' selected' : ''}`}>
            <span className="bar-no">
              <b>{i + 1}</b>小節
              {INSTRUMENTS.filter((x) => b.overrides[x.id]).map((x) => (
                <i key={x.id} data-inst={x.id} title={`${x.label}はこの小節だけ別のリズム`} />
              ))}
            </span>
            {b.chords.map((chord, h) => (
              <button
                key={h}
                data-role={chord ? chordRole(chord, song.key) : 'rest'}
                aria-pressed={selectedBar === i && selectedHalf === h}
                className={
                  b.chords.length === 2 && playing === i * 2 + h ? 'slot sounding' : 'slot'
                }
                onClick={() => useApp.setState({ bar: i, half: h as 0 | 1 })}
              >
                {chord ? <ChordLabel name={chordName(chord, song.key)} /> : '休み'}
              </button>
            ))}
          </li>
        ))}
      </ol>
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
