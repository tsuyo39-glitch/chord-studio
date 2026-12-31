// Salamander Grand Piano（Alexander Holm, CC BY 3.0）を短 3 度ごとに持ち、間の音は再生速度で補う。
const SAMPLES: Record<string, number> = {
  A2: 45, C3: 48, Ds3: 51, Fs3: 54, A3: 57, C4: 60, Ds4: 63, Fs4: 66, A4: 69, C5: 72, Ds5: 75, Fs5: 78, A5: 81,
};

let buffers: { pitch: number; buffer: AudioBuffer }[] = [];
let loading: Promise<void> | null = null;

export function loadPiano(): Promise<void> {
  loading ??= (async () => {
    // 再生用の AudioContext はユーザー操作まで作れないので、デコードだけ別に済ませる
    const decoder = new OfflineAudioContext(1, 1, 44100);
    buffers = await Promise.all(
      Object.entries(SAMPLES).map(async ([name, pitch]) => {
        const res = await fetch(`${import.meta.env.BASE_URL}piano/${name}.mp3`);
        if (!res.ok) throw new Error(`${name}: ${res.status}`);
        return { pitch, buffer: await decoder.decodeAudioData(await res.arrayBuffer()) };
      }),
    );
  })().catch((e: unknown) => {
    // 次の再生時にもう一度試せるようにする
    loading = null;
    throw e;
  });
  return loading;
}

export function playPiano(
  ctx: BaseAudioContext,
  out: AudioNode,
  pitches: number[],
  t: number,
  duration: number,
): void {
  if (buffers.length === 0) return;
  for (const pitch of pitches) {
    const nearest = buffers.reduce((a, b) =>
      Math.abs(b.pitch - pitch) < Math.abs(a.pitch - pitch) ? b : a,
    );
    const src = ctx.createBufferSource();
    src.buffer = nearest.buffer;
    src.playbackRate.value = 2 ** ((pitch - nearest.pitch) / 12);
    const g = ctx.createGain();
    const gain = pitches.length <= 1 ? 1 : Math.min(0.75, 1.15 / Math.sqrt(pitches.length));
    g.gain.setValueAtTime(gain, t);
    g.gain.setTargetAtTime(0, t + duration, 0.09);
    src.connect(g).connect(out);
    src.start(t);
    src.stop(t + duration + 0.7);
  }
}
