import type { Song } from '../model/song';
import { eventsAt, type Section } from '../model/song';
import { playBass } from './bass';
import { playDrum } from './drums';
import { playPiano } from './piano';

/** 音量スライダーが同じ位置のとき、3 楽器が釣り合って聞こえるための補正 */
const TRIM = { drums: 0.55, bass: 0.45, piano: 1.9 };

export interface Mixer {
  drums: AudioNode;
  lofiDrums: AudioNode;
  bass: AudioNode;
  piano: AudioNode;
  update: (mix: Song['mix']) => void;
  /** 発音予約済みの音もまとめて止める */
  stop: () => void;
}

export function createMixer(ctx: BaseAudioContext, mix: Song['mix']): Mixer {
  const master = ctx.createGain();
  master.gain.value = 0.7;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;
  master.connect(limiter).connect(ctx.destination);

  const bus = () => {
    const g = ctx.createGain();
    g.connect(master);
    return g;
  };
  const buses = { drums: bus(), bass: bus(), piano: bus() };
  const lofi = ctx.createBiquadFilter();
  lofi.type = 'lowpass';
  lofi.frequency.value = 3200;
  lofi.connect(buses.drums);

  const level = (m: Song['mix'], i: keyof typeof buses) =>
    m[i].mute ? 0 : m[i].volume * TRIM[i];
  for (const i of ['drums', 'bass', 'piano'] as const) buses[i].gain.value = level(mix, i);

  return {
    ...buses,
    lofiDrums: lofi,
    update: (m) => {
      for (const i of ['drums', 'bass', 'piano'] as const) {
        buses[i].gain.setTargetAtTime(level(m, i), ctx.currentTime, 0.015);
      }
    },
    stop: () => {
      // いきなり切るとプツッと鳴るので、短く絞ってから切り離す
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.015);
      setTimeout(() => limiter.disconnect(), 120);
    },
  };
}

export function scheduleStep(
  ctx: BaseAudioContext,
  mixer: Mixer,
  song: Song,
  section: Section,
  bar: number,
  step: number,
  time: number,
  stepSec: number,
): void {
  const { drums, bass, piano } = eventsAt(section, bar, step);
  const drumOut = song.kit === 'lofi' ? mixer.lofiDrums : mixer.drums;
  for (const id of drums) playDrum(ctx, drumOut, id, time, song.kit);
  if (bass) playBass(ctx, mixer.bass, bass.pitch, time, bass.length * stepSec);
  if (piano) playPiano(ctx, mixer.piano, piano.pitches, time, piano.length * stepSec);
}
