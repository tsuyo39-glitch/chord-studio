import { useState } from 'react';
import { setMode, togglePlay, usePlayback } from '../audio/player';
import { MAX_BPM, MIN_BPM } from '../model/song';
import { edit, useApp } from '../store';

function Bpm() {
  const bpm = useApp((s) => s.song.bpm);
  /** 入力途中の文字列。「1」→「12」→「120」の途中で範囲内に丸めないよう、確定まで反映しない */
  const [draft, setDraft] = useState<string | null>(null);

  const setBpm = (value: number) =>
    edit((d) => {
      d.bpm = Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(value)));
    }, 'bpm');
  const confirm = () => {
    // 日本語入力のままでも打てるよう、全角数字を半角にそろえる
    const value = Number(draft?.normalize('NFKC').trim() || NaN);
    if (Number.isFinite(value) && Math.round(value) !== bpm) setBpm(value);
    setDraft(null);
  };

  return (
    <div className="bpm" role="group" aria-label="BPM（テンポ）">
      <div className="bpm-row">
        <button aria-label="BPMを1下げる" disabled={bpm <= MIN_BPM} onClick={() => setBpm(bpm - 1)}>
          −
        </button>
        <input
          className="bpm-value"
          inputMode="numeric"
          aria-label={`BPM（${MIN_BPM}〜${MAX_BPM}）`}
          value={draft ?? bpm}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={confirm}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur();
          }}
        />
        <button aria-label="BPMを1上げる" disabled={bpm >= MAX_BPM} onClick={() => setBpm(bpm + 1)}>
          ＋
        </button>
      </div>
      <div className="bpm-row">
        <span>BPM</span>
        <input
          type="range"
          aria-label="BPMのスライダー"
          min={MIN_BPM}
          max={MAX_BPM}
          value={bpm}
          onChange={(e) => setBpm(Number(e.target.value))}
        />
      </div>
    </div>
  );
}

export function Transport() {
  const mode = useApp((s) => s.mode);
  const status = usePlayback((s) => s.status);
  const stopped = status === 'stopped';

  return (
    <div className="transport">
      <button
        className="play"
        onClick={togglePlay}
        aria-label={stopped ? '再生' : '停止'}
        aria-busy={status === 'loading'}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d={stopped ? 'M8 5v14l11-7z' : 'M6 6h12v12H6z'} />
        </svg>
      </button>
      <div className="segmented" role="group" aria-label="再生する範囲">
        <button aria-pressed={mode === 'section'} onClick={() => setMode('section')}>
          くり返し
        </button>
        <button aria-pressed={mode === 'song'} onClick={() => setMode('song')}>
          曲全体
        </button>
      </div>
      <Bpm />
    </div>
  );
}
