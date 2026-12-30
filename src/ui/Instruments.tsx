import { useState, type ReactNode } from 'react';
import { auditionBass, auditionChord, auditionDrum, usePlayback } from '../audio/player';
import { bassPitch, noteName, type BassDegree, type Chord } from '../model/music';
import {
  BASIC_DRUM_COUNT, BASS_PRESETS, DRUM_PRESETS, DRUMS, HALF, INSTRUMENTS, KITS, patternOf,
  PIANO_PRESETS, STEPS, type DrumId, type Instrument, type KitId, type Patterns, type PianoStyle,
} from '../model/song';
import { edit, useApp } from '../store';

function usePattern<I extends Instrument>(inst: I) {
  const section = useApp((s) => s.song.sections.find((x) => x.id === s.sectionId)!);
  const bar = useApp((s) => s.bar);
  const scope = useApp((s) => s.scope[inst]);
  const current = section.bars[bar]!;
  const pattern = (scope === 'bar' ? patternOf(section, current, inst) : section.patterns[inst]) as Patterns[I];

  const change = (update: (p: Patterns[I]) => Patterns[I]) =>
    edit((d) => {
      const sec = d.sections.find((s) => s.id === section.id)!;
      const target = scope === 'bar' ? sec.bars[bar]!.overrides : sec.patterns;
      const source = target[inst] ?? structuredClone(sec.patterns[inst]);
      (target as Patterns)[inst] = update(source as Patterns[I]);
    });

  // 表示中のパターンが実際に鳴っているときだけ、再生位置を光らせる
  const step = usePlayback(({ cursor }) => {
    if (cursor?.sectionId !== section.id) return -1;
    const shown =
      scope === 'bar' ? cursor.bar === bar : !section.bars[cursor.bar]?.overrides[inst];
    return shown ? cursor.step : -1;
  });
  return { section, bar, scope, current, pattern, change, step };
}

const sortSteps = (p: Patterns['drums']) =>
  JSON.stringify(
    DRUMS.map((d) => [...(p[d.id] ?? [])].sort((a, b) => a - b)),
  );

function Panel({ inst, children }: { inst: Instrument; children: ReactNode }) {
  const mix = useApp((s) => s.song.mix[inst]);
  const { section, bar, scope, current } = usePattern(inst);
  const { label } = INSTRUMENTS.find((i) => i.id === inst)!;
  const overridden = current.overrides[inst] !== undefined;
  const setScope = (value: 'base' | 'bar') =>
    useApp.setState((s) => ({ scope: { ...s.scope, [inst]: value } }));

  return (
    <section className="panel" data-inst={inst} aria-label={label}>
      <div className="panel-head">
        <h2>{label}</h2>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          aria-label={`${label}の音量`}
          value={mix.volume}
          onChange={(e) =>
            edit((d) => {
              d.mix[inst].volume = Number(e.target.value);
            }, `volume:${inst}`)
          }
        />
        <button
          className="ghost"
          aria-pressed={mix.mute}
          onClick={() =>
            edit((d) => {
              d.mix[inst].mute = !d.mix[inst].mute;
            })
          }
        >
          ミュート
        </button>
      </div>
      <div className="segmented" role="group" aria-label="編集する範囲">
        <button aria-pressed={scope === 'base'} onClick={() => setScope('base')}>
          全小節の基本
        </button>
        <button aria-pressed={scope === 'bar'} onClick={() => setScope('bar')}>
          {bar + 1}小節目だけ
        </button>
      </div>
      {scope === 'base' && overridden && (
        <p className="note">{bar + 1}小節目は別のリズムに差し替え中です</p>
      )}
      {scope === 'bar' && !overridden && (
        <p className="note">今は基本と同じです。変えるとこの小節だけ変わります</p>
      )}
      {scope === 'bar' && overridden && (
        <p className="note">
          この小節だけのリズムです{' '}
          <button
            className="link"
            onClick={() =>
              edit((d) => {
                delete d.sections.find((s) => s.id === section.id)!.bars[bar]!.overrides[inst];
              })
            }
          >
            基本に戻す
          </button>
        </p>
      )}
      {children}
    </section>
  );
}

function Presets({ items }: { items: { label: string; active: boolean; onPick: () => void }[] }) {
  return (
    <div className="chips presets" role="group" aria-label="リズムの型">
      {items.map((i) => (
        <button key={i.label} aria-pressed={i.active} onClick={i.onPick}>
          {i.label}
        </button>
      ))}
    </div>
  );
}

interface Lane {
  id: string;
  label: string;
  sub?: string;
  isOn: (step: number) => boolean;
  onToggle: (step: number) => void;
  onLabel: () => void;
}

/** 16 ステップを 8 ずつ 2 段で見せる。スマホの幅でも指で押せる大きさを保つため */
function StepGrid({ lanes, current, inst }: { lanes: Lane[]; current: number; inst: Instrument }) {
  const { scope, bar } = usePattern(inst);
  return (
    <div className="grid">
      <h3>{scope === 'bar' ? `${bar + 1}小節目の中身` : '1小節の中身（全小節でくり返し）'}</h3>
      {[0, HALF].map((offset) => (
        <div className="block" key={offset}>
          <div className="beats" aria-hidden="true">
            <span />
            {Array.from({ length: HALF }, (_, i) => (
              <span key={i}>{i % 4 === 0 ? `${(offset + i) / 4 + 1}拍目` : ''}</span>
            ))}
          </div>
          {lanes.map((lane) => (
            <div className="lane" key={lane.id}>
              <button className="lane-label" onClick={lane.onLabel} title="音を試す">
                {lane.label}
                {lane.sub && <small>{lane.sub}</small>}
              </button>
              {Array.from({ length: HALF }, (_, i) => offset + i).map((step) => (
                <button
                  key={step}
                  className={`step${step % 4 === 0 ? ' beat' : ''}${step === current ? ' now' : ''}`}
                  aria-pressed={lane.isOn(step)}
                  aria-label={`${lane.label} ${Math.floor(step / 4) + 1}拍目の${(step % 4) + 1}`}
                  onClick={() => lane.onToggle(step)}
                />
              ))}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function DrumPanel() {
  const { pattern, change, step } = usePattern('drums');
  const kit = useApp((s) => s.song.kit);
  const [showAll, setShowAll] = useState(false);
  const shown = DRUMS.filter((d, i) => showAll || i < BASIC_DRUM_COUNT || pattern[d.id]?.length);
  const serialized = sortSteps(pattern);

  const toggle = (id: DrumId, s: number) => {
    const on = pattern[id]?.includes(s);
    change((p) => ({
      ...p,
      [id]: on ? p[id]!.filter((x) => x !== s) : [...(p[id] ?? []), s],
    }));
    if (!on) auditionDrum(id);
  };

  return (
    <Panel inst="drums">
      <div className="chips" role="group" aria-label="ドラムキット">
        {KITS.map((k) => (
          <button
            key={k.id}
            aria-pressed={kit === k.id}
            onClick={() =>
              edit((d) => {
                d.kit = k.id as KitId;
              })
            }
          >
            {k.label}
          </button>
        ))}
      </div>
      <Presets
        items={DRUM_PRESETS.map((p) => ({
          label: p.label,
          active: sortSteps(p.pattern) === serialized,
          onPick: () => change(() => structuredClone(p.pattern)),
        }))}
      />
      <StepGrid
        inst="drums"
        current={step}
        lanes={shown.map((d) => ({
          id: d.id,
          label: d.label,
          isOn: (s) => pattern[d.id]?.includes(s) ?? false,
          onToggle: (s) => toggle(d.id, s),
          onLabel: () => auditionDrum(d.id),
        }))}
      />
      <button className="ghost" aria-expanded={showAll} onClick={() => setShowAll(!showAll)}>
        {showAll ? '使っていない音色をしまう' : '＋ ほかの音色を出す'}
      </button>
    </Panel>
  );
}

const DEGREES: { id: BassDegree; label: string }[] = [
  { id: 'octave', label: 'オクターブ' },
  { id: 'fifth', label: '5度' },
  { id: 'third', label: '3度' },
  { id: 'root', label: 'ルート' },
];

/** 目安として音名を出すためのコード。休みを選んでいるときは主音で代用する */
function useSelectedChord(): Chord {
  const chord = useApp(
    (s) => s.song.sections.find((x) => x.id === s.sectionId)!.bars[s.bar]!.chords[s.half],
  );
  const tonic = useApp((s) => s.song.key.tonic);
  return chord ?? { root: tonic, quality: 'maj' };
}

export function BassPanel() {
  const { pattern, change, step } = usePattern('bass');
  const key = useApp((s) => s.song.key);
  const chord = useSelectedChord();
  const serialized = JSON.stringify(pattern);

  return (
    <Panel inst="bass">
      <Presets
        items={BASS_PRESETS.map((p) => ({
          label: p.label,
          active: JSON.stringify(p.pattern) === serialized,
          onPick: () => change(() => [...p.pattern]),
        }))}
      />
      <StepGrid
        inst="bass"
        current={step}
        lanes={DEGREES.map((d) => {
          const pitch = bassPitch(chord, d.id);
          return {
            id: d.id,
            label: d.label,
            sub: noteName(pitch, key),
            isOn: (s) => pattern[s] === d.id,
            onToggle: (s) => {
              const on = pattern[s] === d.id;
              change((p) => p.map((v, i) => (i === s ? (on ? null : d.id) : v)));
              if (!on) auditionBass(pitch);
            },
            onLabel: () => auditionBass(pitch),
          };
        })}
      />
      <p className="note">音は次のマスまで伸びます。コードを変えるとベースも付いてきます</p>
    </Panel>
  );
}

const STYLES: { id: PianoStyle; label: string }[] = [
  { id: 'block', label: '和音を伸ばす' },
  { id: 'stab', label: '短く切る' },
  { id: 'up', label: '1音ずつ上へ' },
  { id: 'updown', label: '1音ずつ上下' },
];

export function PianoPanel() {
  const { pattern, change, step } = usePattern('piano');
  const chord = useSelectedChord();
  const serialized = JSON.stringify([pattern.style, pattern.steps]);

  return (
    <Panel inst="piano">
      <Presets
        items={PIANO_PRESETS.map((p) => ({
          label: p.label,
          active: JSON.stringify([p.pattern.style, p.pattern.steps]) === serialized,
          onPick: () => change(() => structuredClone(p.pattern)),
        }))}
      />
      <StepGrid
        inst="piano"
        current={step}
        lanes={[
          {
            id: 'piano',
            label: '鳴らす',
            isOn: (s) => pattern.steps[s] === true,
            onToggle: (s) =>
              change((p) => ({
                ...p,
                steps: Array.from({ length: STEPS }, (_, i) => (i === s ? !p.steps[i] : !!p.steps[i])),
              })),
            onLabel: () => auditionChord(chord),
          },
        ]}
      />
      <label className="field">
        弾き方
        <select
          value={pattern.style}
          onChange={(e) => change((p) => ({ ...p, style: e.target.value as PianoStyle }))}
        >
          {STYLES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </label>
      <p className="note">どの音を弾くかはコードで決まります</p>
    </Panel>
  );
}
