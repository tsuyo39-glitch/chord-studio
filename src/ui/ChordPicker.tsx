import { auditionChord } from '../audio/player';
import {
  chordName, chordRole, diatonicChords, enharmonicName, isInKey, noteName, QUALITIES, type Chord,
} from '../model/music';
import { edit, useApp } from '../store';

const ROLES = [
  ['stable', '安定'],
  ['moving', '展開'],
  ['tense', '緊張'],
  ['outside', 'キーの外'],
] as const;

export function ChordPicker() {
  const song = useApp((s) => s.song);
  const sectionId = useApp((s) => s.sectionId);
  const bar = useApp((s) => s.bar);
  const half = useApp((s) => s.half);
  const { chords } = song.sections.find((s) => s.id === sectionId)!.bars[bar]!;
  const chord = chords[half] ?? null;
  const split = chords.length === 2;
  const inKey = diatonicChords(song.key);
  const otherRoots = Array.from({ length: 12 }, (_, i) => i).filter(
    (root) => !inKey.some((d) => d.chord.root === root),
  );

  const setChord = (next: Chord | null) => {
    edit((d) => {
      d.sections.find((s) => s.id === sectionId)!.bars[bar]!.chords[half] = next;
    });
    if (next) auditionChord(next);
  };
  const toggleSplit = () => {
    edit((d) => {
      const b = d.sections.find((s) => s.id === sectionId)!.bars[bar]!;
      b.chords = split ? [b.chords[0]] : [b.chords[0], structuredClone(b.chords[0])];
    });
    // 分けた直後に変えたいのは後半なので、そのまま選んでおく
    useApp.setState({ half: split ? 0 : 1 });
  };

  return (
    <div className="picker">
      <h2>
        {bar + 1}小節目{split ? (half === 0 ? 'の前半' : 'の後半') : ''}のコード
      </h2>
      <ul className="legend">
        {ROLES.map(([role, label]) => (
          <li key={role} data-role={role}>
            {label}
          </li>
        ))}
      </ul>
      <div className="chord-grid">
        {inKey.map((d) => (
          <button
            key={d.chord.root}
            data-role={d.role}
            aria-pressed={chord?.root === d.chord.root}
            onClick={() => setChord(d.chord)}
          >
            {chordName(d.chord, song.key)}
          </button>
        ))}
        <button data-role="rest" aria-pressed={chord === null} onClick={() => setChord(null)}>
          休み
        </button>
      </div>

      <h3>♯・♭などキーの外のコード</h3>
      <div className="roots">
        {otherRoots.map((root) => (
          <button
            key={root}
            data-role="outside"
            aria-pressed={chord?.root === root}
            onClick={() => setChord({ root, quality: 'maj' })}
          >
            {noteName(root, song.key)}
            {enharmonicName(root, song.key) && <small>{enharmonicName(root, song.key)}</small>}
          </button>
        ))}
      </div>

      <h3>
        {chord ? `${noteName(chord.root, song.key)} の種類` : 'コードを選ぶと種類を変えられます'}
      </h3>
      <div className="qualities">
        {QUALITIES.map((q) => {
          const candidate = chord && { root: chord.root, quality: q.id };
          return (
            <button
              key={q.id}
              disabled={!candidate}
              aria-pressed={chord?.quality === q.id}
              data-role={candidate ? chordRole(candidate, song.key) : undefined}
              className={candidate && isInKey(candidate, song.key) ? 'fits' : undefined}
              onClick={() => candidate && setChord(candidate)}
            >
              {q.label}
            </button>
          );
        })}
      </div>

      <div className="row">
        <button className="ghost" onClick={toggleSplit}>
          {split ? 'この小節を1つのコードにする' : '前半と後半の2つに分ける'}
        </button>
      </div>
    </div>
  );
}
