import { useState } from 'react';
import { usePlayback } from '../audio/player';
import { newId, nextSectionName } from '../model/song';
import { edit, selectSection, useApp } from '../store';

export function SectionBar() {
  const song = useApp((s) => s.song);
  const sectionId = useApp((s) => s.sectionId);
  const section = song.sections.find((s) => s.id === sectionId)!;

  const duplicate = () => {
    const id = newId();
    edit((d) => {
      const index = d.sections.findIndex((s) => s.id === sectionId);
      const copy = structuredClone(d.sections[index]!);
      d.sections.splice(index + 1, 0, { ...copy, id, name: nextSectionName(d) });
      d.order.push(id);
    });
    selectSection(id);
  };
  const remove = () =>
    edit((d) => {
      d.sections = d.sections.filter((s) => s.id !== sectionId);
      d.order = d.order.filter((id) => id !== sectionId);
      if (d.order.length === 0) d.order = [d.sections[0]!.id];
    });

  return (
    <>
      <div className="chips sections" role="group" aria-label="セクション">
        {song.sections.map((s) => (
          <button key={s.id} aria-pressed={s.id === sectionId} onClick={() => selectSection(s.id)}>
            {s.name || '名前なし'}
          </button>
        ))}
        <button className="add" onClick={duplicate}>
          ＋ 複製して追加
        </button>
      </div>
      <div className="section-edit">
        <input
          aria-label="セクション名"
          value={section.name}
          maxLength={12}
          onChange={(e) =>
            edit((d) => {
              d.sections.find((s) => s.id === sectionId)!.name = e.target.value;
            }, `name:${sectionId}`)
          }
        />
        <button className="ghost" onClick={remove} disabled={song.sections.length === 1}>
          このセクションを削除
        </button>
      </div>
    </>
  );
}

export function Arrangement() {
  const song = useApp((s) => s.song);
  const sectionId = useApp((s) => s.sectionId);
  const mode = useApp((s) => s.mode);
  const playingOrder = usePlayback((s) => s.cursor?.order ?? -1);
  const [picked, setPicked] = useState<number | null>(null);
  const index = picked !== null && picked < song.order.length ? picked : null;

  const move = (delta: -1 | 1) => {
    if (index === null) return;
    edit((d) => {
      const [id] = d.order.splice(index, 1);
      d.order.splice(index + delta, 0, id!);
    });
    setPicked(index + delta);
  };
  const current = song.sections.find((s) => s.id === sectionId)!;

  return (
    <div className="arrangement">
      <h2>曲の並び</h2>
      <ol className="chips">
        {song.order.map((id, i) => (
          <li key={i}>
            <button
              aria-pressed={index === i}
              className={mode === 'song' && playingOrder === i ? 'playing' : undefined}
              onClick={() => {
                setPicked(index === i ? null : i);
                selectSection(id);
              }}
            >
              {song.sections.find((s) => s.id === id)?.name || '名前なし'}
            </button>
          </li>
        ))}
        <li>
          <button
            className="add"
            onClick={() =>
              edit((d) => {
                d.order.push(sectionId);
              })
            }
          >
            ＋ {current.name || '名前なし'}
          </button>
        </li>
      </ol>
      {index !== null && (
        <div className="row">
          <button className="ghost" disabled={index === 0} onClick={() => move(-1)}>
            ← 前へ
          </button>
          <button className="ghost" disabled={index === song.order.length - 1} onClick={() => move(1)}>
            後ろへ →
          </button>
          <button
            className="ghost"
            disabled={song.order.length === 1}
            onClick={() => {
              edit((d) => {
                d.order.splice(index, 1);
              });
              setPicked(null);
            }}
          >
            並びから外す
          </button>
        </div>
      )}
    </div>
  );
}
