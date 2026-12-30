export const midiToFreq = (pitch: number): number => 440 * 2 ** ((pitch - 69) / 12);

export function playBass(
  ctx: BaseAudioContext,
  out: AudioNode,
  pitch: number,
  t: number,
  duration: number,
): void {
  const freq = midiToFreq(pitch);
  const end = t + duration;
  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0, t);
  amp.gain.linearRampToValueAtTime(0.55, t + 0.006);
  amp.gain.setTargetAtTime(0.32, t + 0.006, 0.18);
  // 次の音と重なって濁らないよう、音の終わりの直前で切る
  amp.gain.setTargetAtTime(0, Math.max(t + 0.03, end - 0.03), 0.012);
  amp.connect(out);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 1.5;
  filter.frequency.setValueAtTime(1400, t);
  filter.frequency.setTargetAtTime(420, t, 0.12);
  filter.connect(amp);

  // スマホのスピーカーは基音を再生できないので、倍音を含むのこぎり波で音程を聞かせる
  for (const [type, level] of [['sawtooth', 0.5], ['sine', 0.7]] as const) {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = level;
    osc.connect(g).connect(filter);
    osc.start(t);
    osc.stop(end + 0.1);
  }
}
