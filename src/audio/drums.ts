import type { DrumId, KitId } from '../model/song';

// 音作りは drum-machine（../index.html）の合成をそのまま引き継ぐ。

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();
function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buf = noiseCache.get(ctx);
  if (!buf) {
    buf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, buf);
  }
  return buf;
}

export function playDrum(
  ctx: BaseAudioContext,
  out: AudioNode,
  id: DrumId,
  t: number,
  kit: KitId,
): void {
  const env = (at: number, peak: number, dur: number, attack = 0): GainNode => {
    const g = ctx.createGain();
    if (attack > 0) {
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(peak, at + attack);
    } else {
      g.gain.setValueAtTime(peak, at);
    }
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    g.connect(out);
    return g;
  };
  const tone = (
    type: OscillatorType, f0: number, f1: number, sweep: number, peak: number, dur: number, attack = 0,
  ) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + sweep);
    o.connect(env(t, peak, dur, attack));
    o.start(t);
    o.stop(t + dur + 0.05);
  };
  const noise = (
    filters: [BiquadFilterType, number, number?][], peak: number, dur: number, attack = 0, offset = 0,
  ) => {
    const at = t + offset;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer(ctx);
    // 1 秒の素材より長いシンバルが途中で切れないようにする
    n.loop = true;
    let node: AudioNode = n;
    for (const [type, freq, q] of filters) {
      const f = ctx.createBiquadFilter();
      f.type = type;
      f.frequency.value = freq;
      if (q !== undefined) f.Q.value = q;
      node = node.connect(f);
    }
    node.connect(env(at, peak, dur, attack));
    n.start(at);
    n.stop(at + dur + 0.05);
  };
  const bit = kit === '8bit';

  switch (id) {
    case 'kick': {
      const [f0, f1, dur] = {
        acoustic: [150, 50, 0.4], '808': [120, 42, 0.9], '909': [190, 52, 0.5],
        '8bit': [140, 58, 0.22], lofi: [110, 44, 0.5],
      }[kit] as [number, number, number];
      tone(bit ? 'square' : 'sine', f0, f1, dur * 0.6, bit ? 0.75 : 1, dur);
      break;
    }
    case 'snare':
      if (bit) tone('square', 330, 150, 0.1, 0.4, 0.13);
      else {
        const f = kit === '808' ? 200 : 185;
        tone('triangle', f, f, 0, 0.5, 0.12);
      }
      noise(
        [['highpass', kit === 'lofi' ? 900 : bit ? 2200 : 1400]],
        bit ? 0.45 : 0.8,
        kit === '808' ? 0.18 : kit === 'lofi' ? 0.16 : 0.2,
      );
      break;
    case 'hatC':
    case 'hatO': {
      const open = id === 'hatO';
      const dur = kit === '808' ? (open ? 0.42 : 0.05) : open ? 0.32 : 0.055;
      noise([['highpass', bit ? 5500 : 7200]], 0.5, dur);
      if (bit) {
        const f = open ? 9000 : 11000;
        tone('square', f, f, 0, 0.12, dur * 0.8);
      }
      break;
    }
    case 'clap':
      [0, 0.013, 0.026, 0.042].forEach((off, i) =>
        noise([['bandpass', 1100, 1.1]], 0.7, i === 3 ? 0.22 : 0.035, 0, off),
      );
      break;
    case 'tom':
    case 'tomHi': {
      const hi = id === 'tomHi';
      let [f0, f1, dur] = hi ? [320, 150, 0.32] : [210, 90, 0.42];
      if (kit === '808') [f0, f1, dur] = hi ? [260, 110, 0.45] : [180, 70, 0.6];
      if (bit) dur = hi ? 0.2 : 0.28;
      tone(bit ? 'square' : 'sine', f0, f1, dur, 0.85, dur);
      break;
    }
    case 'crash':
      noise([['highpass', bit ? 3500 : 4800]], 0.55, bit ? 0.45 : 1.25);
      break;
    case 'ride':
      noise([['highpass', 8000]], 0.28, bit ? 0.4 : 0.9);
      for (const f of [5200, 7400]) tone('square', f, f, 0, 0.07, 0.14);
      break;
    case 'cowbell':
      for (const f of [560, 845]) tone('square', f, f, 0, 0.26, 0.32, 0.004);
      break;
    case 'tambourine':
      [0, 0.018, 0.05].forEach((off, i) =>
        noise([['highpass', 7000], ['bandpass', 11000, 0.6]], 0.4, i === 2 ? 0.2 : 0.04, 0, off),
      );
      break;
    case 'shaker':
      noise([['highpass', 6500]], 0.4, 0.13, 0.02);
      break;
  }
}
