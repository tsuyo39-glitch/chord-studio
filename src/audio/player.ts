import { create } from 'zustand';
import type { Chord } from '../model/music';
import { voiceChord } from '../model/music';
import { advance, type Cursor, type DrumId } from '../model/song';
import { useApp, type PlayMode } from '../store';
import { playBass } from './bass';
import { playDrum } from './drums';
import { createMixer, scheduleStep, type Mixer } from './mixer';
import { loadPiano, playPiano } from './piano';

interface PlaybackState {
  status: 'stopped' | 'loading' | 'playing';
  cursor: Cursor | null;
  pianoFailed: boolean;
}
export const usePlayback = create<PlaybackState>(() => ({
  status: 'stopped',
  cursor: null,
  pianoFailed: false,
}));

const TICK_MS = 25;
const TAIL_SEC = 1.2;

let context: AudioContext | null = null;

/** ユーザー操作の中で呼ぶこと。iOS は操作の外での resume を無視する */
function getContext(): AudioContext {
  if (!context) {
    // iOS のマナーモードでも音が出るようにする（対応は Safari のみ）
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'playback';
    context = new AudioContext();
  }
  if (context.state !== 'running') void context.resume();
  return context;
}

export async function preparePiano(): Promise<void> {
  try {
    await loadPiano();
    usePlayback.setState({ pianoFailed: false });
  } catch {
    usePlayback.setState({ pianoFailed: true });
  }
}

let stopCurrent: (() => void) | null = null;

export function stop(): void {
  stopCurrent?.();
  stopCurrent = null;
  usePlayback.setState({ status: 'stopped', cursor: null });
}

export async function play(): Promise<void> {
  if (usePlayback.getState().status !== 'stopped') return;
  auditionToken++;
  auditionMixer?.stop();
  auditionMixer = null;
  const ctx = getContext();
  let cancelled = false;
  stopCurrent = () => {
    cancelled = true;
  };
  usePlayback.setState({ status: 'loading' });
  await preparePiano();
  if (cancelled) return;

  const app = useApp.getState();
  const mixer = createMixer(ctx, app.song.mix);
  const unsubscribe = useApp.subscribe((s, prev) => {
    if (s.song.mix !== prev.song.mix) mixer.update(s.song.mix);
  });

  let next: Cursor | null = {
    order: 0,
    sectionId: app.mode === 'song' ? (app.song.order[0] ?? app.sectionId) : app.sectionId,
    bar: 0,
    step: 0,
  };
  let nextTime = ctx.currentTime + 0.08;
  let endTime = Infinity;
  const queue: { cursor: Cursor; time: number }[] = [];

  const tick = () => {
    // 裏に回ったタブはタイマーが 1 秒間隔に落ちるので、先読みを長くして途切れを防ぐ
    const ahead = document.hidden ? 1.5 : 0.12;
    if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05;
    while (next && nextTime < ctx.currentTime + ahead) {
      const { song, sectionId, mode } = useApp.getState();
      const cursor: Cursor = next;
      const section = song.sections.find((s) => s.id === cursor.sectionId);
      const stepSec = 60 / song.bpm / 4;
      if (section) scheduleStep(ctx, mixer, song, section, cursor.bar, cursor.step, nextTime, stepSec);
      queue.push({ cursor, time: nextTime });
      nextTime += stepSec;
      next = advance(cursor, song, mode === 'section' ? sectionId : null);
      if (!next) endTime = nextTime + TAIL_SEC;
    }
    if (ctx.currentTime > endTime) stop();
  };

  let raf = 0;
  const draw = () => {
    let current: Cursor | null = null;
    while (queue.length > 0 && queue[0]!.time <= ctx.currentTime) current = queue.shift()!.cursor;
    if (current) usePlayback.setState({ cursor: current });
    raf = requestAnimationFrame(draw);
  };

  const timer = setInterval(tick, TICK_MS);
  stopCurrent = () => {
    clearInterval(timer);
    cancelAnimationFrame(raf);
    unsubscribe();
    mixer.stop();
  };
  usePlayback.setState({ status: 'playing' });
  tick();
  raf = requestAnimationFrame(draw);
}

export function togglePlay(): void {
  if (usePlayback.getState().status === 'stopped') void play();
  else stop();
}

export function setMode(mode: PlayMode): void {
  const wasPlaying = usePlayback.getState().status !== 'stopped';
  if (wasPlaying) stop();
  useApp.setState({ mode });
  if (wasPlaying) void play();
}

let auditionMixer: Mixer | null = null;
let auditionToken = 0;

/** 編集中の試し聴き。再生中は曲の音と重なって紛らわしいので鳴らさない */
function audition(sound: (ctx: AudioContext, mixer: Mixer, token: number) => void): void {
  if (usePlayback.getState().status !== 'stopped') return;
  const ctx = getContext();
  const token = ++auditionToken;
  auditionMixer?.stop();
  // ミュート中でも、押した音は確かめられるようにする
  const mix = structuredClone(useApp.getState().song.mix);
  for (const m of Object.values(mix)) m.mute = false;
  auditionMixer = createMixer(ctx, mix);
  sound(ctx, auditionMixer, token);
}

export function auditionChord(chord: Chord): void {
  audition((ctx, mixer, token) => {
    const start = () => {
      if (token !== auditionToken || usePlayback.getState().status !== 'stopped') return;
      playPiano(ctx, mixer.piano, voiceChord(chord, null), ctx.currentTime + 0.02, 1.2);
    };
    void preparePiano().then(start);
  });
}
export function auditionDrum(id: DrumId): void {
  const { kit } = useApp.getState().song;
  audition((ctx, m) =>
    playDrum(ctx, kit === 'lofi' ? m.lofiDrums : m.drums, id, ctx.currentTime + 0.01, kit),
  );
}
export function auditionBass(pitch: number): void {
  audition((ctx, mixer) => playBass(ctx, mixer.bass, pitch, ctx.currentTime + 0.01, 0.4));
}
