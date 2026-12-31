import { useEffect, useRef } from 'react';
import { togglePlay, usePlayback } from '../audio/player';
import { mod12, noteName, type Key } from '../model/music';
import { INSTRUMENTS, transposeSong } from '../model/song';
import { edit, redo, undo, useApp } from '../store';
import { Arrangement, SectionBar } from './Sections';
import { ChordPicker } from './ChordPicker';
import { Bars } from './Bars';
import { BassPanel, DrumPanel, PianoPanel } from './Instruments';
import { SongDialog } from './SongDialog';
import { Transport } from './Transport';
import { UpdateNotice } from './UpdateNotice';

const TONICS = Array.from({ length: 12 }, (_, i) => i);

export function App() {
  const song = useApp((s) => s.song);
  const canUndo = useApp((s) => s.past.length > 0);
  const canRedo = useApp((s) => s.future.length > 0);
  const tab = useApp((s) => s.tab);
  const saveFailed = useApp((s) => s.saveFailed);
  const pianoFailed = usePlayback((s) => s.pianoFailed);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const isTextControl = (target: HTMLElement) =>
      target.closest('input:not([type="range"]), select, dialog') !== null;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (isTextControl(target)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) togglePlay();
      } else if (e.metaKey || e.ctrlKey) {
        const key = e.key.toLowerCase();
        if (key === 'z' && !e.shiftKey) {
          e.preventDefault();
          undo();
        } else if ((key === 'z' && e.shiftKey) || (key === 'y' && !e.metaKey)) {
          e.preventDefault();
          redo();
        }
      }
    };
    // ボタンにフォーカスがあると Space は keyup で click になり、二重に動いてしまう
    const onKeyUp = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.code === 'Space' && !isTextControl(target)) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const setMode = (mode: Key['mode']) =>
    edit((d) => {
      d.key.mode = mode;
    });

  return (
    <>
      <header className="top">
        <button className="title" onClick={() => dialog.current?.showModal()}>
          <span className="title-text">{song.title}</span>
          <span className="title-hint">曲一覧</span>
        </button>
        <div className="key">
          <select
            aria-label="キーの主音（変えると曲全体が移調します）"
            value={song.key.tonic}
            onChange={(e) => edit((d) => transposeSong(d, mod12(Number(e.target.value))))}
          >
            {TONICS.map((t) => (
              <option key={t} value={t}>
                {noteName(t, { ...song.key, tonic: t })}
              </option>
            ))}
          </select>
          <select
            aria-label="長調か短調か"
            value={song.key.mode}
            onChange={(e) => setMode(e.target.value as Key['mode'])}
          >
            <option value="major">メジャー</option>
            <option value="minor">マイナー</option>
          </select>
        </div>
        <div className="history">
          <button className="ghost" onClick={undo} disabled={!canUndo} aria-label="元に戻す" title="元に戻す">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12.5 8c-2.65 0-5.05 1-6.9 2.6L2 7v9h9l-3.62-3.62c1.39-1.16 3.16-1.88 5.12-1.88 3.54 0 6.55 2.31 7.6 5.5l2.37-.78C21.08 11.03 17.15 8 12.5 8z" />
            </svg>
            <span>戻す</span>
          </button>
          <button className="ghost" onClick={redo} disabled={!canRedo} aria-label="やり直す" title="やり直す">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M18.4 10.6C16.55 9 14.15 8 11.5 8c-4.65 0-8.58 3.03-9.96 7.22L3.9 16c1.05-3.19 4.05-5.5 7.6-5.5 1.95 0 3.73.72 5.12 1.88L13 16h9V7l-3.6 3.6z" />
            </svg>
            <span>やり直す</span>
          </button>
        </div>
      </header>

      {saveFailed && (
        <p className="alert" role="alert">
          曲を保存できませんでした。ブラウザの保存領域が足りないか、保存が禁止されています。
        </p>
      )}
      {pianoFailed && (
        <p className="alert" role="alert">
          ピアノの音を読み込めませんでした。通信を確認して、もう一度再生してください。
        </p>
      )}

      <main>
        <section className="compose" aria-label="コード進行">
          <div>
            <SectionBar />
            <Bars />
          </div>
          <ChordPicker />
          <Arrangement />
        </section>

        <div className="tabs" role="group" aria-label="編集する楽器">
          {INSTRUMENTS.map((i) => (
            <button
              key={i.id}
              data-inst={i.id}
              aria-pressed={tab === i.id}
              onClick={() => useApp.setState({ tab: i.id })}
            >
              {i.label}
            </button>
          ))}
        </div>
        <div className="instruments" data-tab={tab}>
          <DrumPanel />
          <BassPanel />
          <PianoPanel />
        </div>
        <footer>
          ピアノ音源:{' '}
          <a href="https://github.com/Tonejs/audio/tree/master/salamander" target="_blank" rel="noreferrer">
            Salamander Grand Piano
          </a>{' '}
          (Alexander Holm,{' '}
          <a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noreferrer">
            CC BY 3.0
          </a>
          )
        </footer>
      </main>

      <UpdateNotice />
      <Transport />
      <SongDialog ref={dialog} />
    </>
  );
}
