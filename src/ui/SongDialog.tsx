import { forwardRef, useState } from 'react';
import { stop } from '../audio/player';
import { addSong, deleteSong, edit, openSong, useApp } from '../store';

export const SongDialog = forwardRef<HTMLDialogElement>(function SongDialog(_, ref) {
  const songs = useApp((s) => s.songs);
  const song = useApp((s) => s.song);
  const [confirming, setConfirming] = useState<string | null>(null);

  const create = (kind: 'sample' | 'empty' | 'copy') => {
    stop();
    addSong(kind);
  };

  return (
    <dialog ref={ref} aria-label="曲一覧" onClose={() => setConfirming(null)}>
      <div className="dialog-head">
        <h2>曲一覧</h2>
        <form method="dialog">
          <button className="ghost">閉じる</button>
        </form>
      </div>
      <label className="field">
        今の曲の名前
        <input
          value={song.title}
          maxLength={40}
          onChange={(e) =>
            edit((d) => {
              d.title = e.target.value;
            }, 'title')
          }
        />
      </label>
      <ul className="songs">
        {songs.map((s) => (
          <li key={s.id}>
            {confirming === s.id ? (
              <>
                <span className="song-name">「{s.title || '名前なし'}」を削除すると元に戻せません</span>
                <button
                  className="ghost danger"
                  onClick={() => {
                    if (s.id === song.id) stop();
                    deleteSong(s.id);
                    setConfirming(null);
                  }}
                >
                  削除する
                </button>
                <button className="ghost" onClick={() => setConfirming(null)}>
                  やめる
                </button>
              </>
            ) : (
              <>
                <button
                  className="song-name"
                  aria-current={s.id === song.id}
                  onClick={(e) => {
                    if (s.id !== song.id) {
                      stop();
                      openSong(s.id);
                    }
                    e.currentTarget.closest('dialog')?.close();
                  }}
                >
                  {s.title || '名前なし'}
                </button>
                <button
                  className="ghost"
                  aria-label={`${s.title || '名前なし'}を削除`}
                  onClick={() => setConfirming(s.id)}
                >
                  削除
                </button>
              </>
            )}
          </li>
        ))}
      </ul>
      <div className="row">
        <button className="ghost" onClick={() => create('empty')}>
          ＋ 空の曲
        </button>
        <button className="ghost" onClick={() => create('sample')}>
          ＋ 見本から
        </button>
        <button className="ghost" onClick={() => create('copy')}>
          ＋ 今の曲を複製
        </button>
      </div>
    </dialog>
  );
});
