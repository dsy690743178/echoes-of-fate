export type SceneFxKind =
  | 'firework'
  | 'immortal'
  | 'thunder'
  | 'breakthrough'
  | 'lotus'
  | 'sword'
  | 'moon';

let fxCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (fxCtx && fxCtx.state === 'closed') {
      fxCtx = null;
      masterGain = null;
      noiseBuffer = null;
    }
    if (!fxCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      const audio = new AudioCtx();
      const master = audio.createGain();
      master.gain.value = 0.85;
      try {
        const comp = audio.createDynamicsCompressor();
        comp.threshold.value = -18;
        comp.knee.value = 18;
        comp.ratio.value = 4;
        comp.attack.value = 0.006;
        comp.release.value = 0.24;
        master.connect(comp);
        comp.connect(audio.destination);
      } catch {
        master.connect(audio.destination);
      }
      fxCtx = audio;
      masterGain = master;
    }
    if (fxCtx.state === 'suspended') {
      void fxCtx.resume().catch(() => {});
    }
    return fxCtx;
  } catch {
    return null;
  }
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
  try {
    if (noiseBuffer && noiseBuffer.sampleRate === ctx.sampleRate) return noiseBuffer;
    const length = Math.floor(ctx.sampleRate * 2.5);
    const buf = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buf;
    return buf;
  } catch {
    return null;
  }
}

function clampFreq(ctx: AudioContext, f: number): number {
  const maxF = Math.max(60, ctx.sampleRate / 2 - 200);
  return Math.min(maxF, Math.max(20, f));
}

interface ToneOpts {
  freq: number;
  endFreq?: number;
  offset?: number;
  duration: number;
  attack?: number;
  volume: number;
  type?: OscillatorType;
  filterFreq?: number;
  filterType?: BiquadFilterType;
  destination?: AudioNode | null;
}

function playTone(ctx: AudioContext, opts: ToneOpts): void {
  let osc: OscillatorNode | null = null;
  let gain: GainNode | null = null;
  let filter: BiquadFilterNode | null = null;
  try {
    const target = opts.destination ?? masterGain;
    if (!target) return;
    const now = Math.max(ctx.currentTime + 0.005, ctx.currentTime + (opts.offset ?? 0));
    const dur = Math.max(0.05, opts.duration);
    const attack = Math.min(dur * 0.5, Math.max(0.004, opts.attack ?? 0.012));
    const peak = Math.max(0.0002, opts.volume);

    osc = ctx.createOscillator();
    gain = ctx.createGain();
    osc.type = opts.type ?? 'sine';
    osc.frequency.setValueAtTime(clampFreq(ctx, opts.freq), now);
    if (opts.endFreq && opts.endFreq !== opts.freq) {
      osc.frequency.exponentialRampToValueAtTime(clampFreq(ctx, opts.endFreq), now + dur);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    if (opts.filterFreq) {
      filter = ctx.createBiquadFilter();
      filter.type = opts.filterType ?? 'lowpass';
      filter.frequency.setValueAtTime(clampFreq(ctx, opts.filterFreq), now);
      osc.connect(filter);
      filter.connect(gain);
    } else {
      osc.connect(gain);
    }
    gain.connect(target);

    const nodes = [osc, gain, filter];
    osc.onended = () => {
      for (const n of nodes) {
        try {
          n?.disconnect();
        } catch {
          // ignore
        }
      }
    };
    osc.start(now);
    osc.stop(now + dur + 0.04);
  } catch {
    try {
      osc?.disconnect();
      gain?.disconnect();
      filter?.disconnect();
    } catch {
      // ignore
    }
  }
}

interface NoiseOpts {
  offset?: number;
  duration: number;
  attack?: number;
  volume: number;
  filterType?: BiquadFilterType;
  filterFreq: number;
  endFilterFreq?: number;
  q?: number;
  swell?: boolean;
}

function playNoise(ctx: AudioContext, opts: NoiseOpts): void {
  let src: AudioBufferSourceNode | null = null;
  let filter: BiquadFilterNode | null = null;
  let gain: GainNode | null = null;
  try {
    const target = masterGain;
    const buf = getNoiseBuffer(ctx);
    if (!target || !buf) return;
    const now = Math.max(ctx.currentTime + 0.005, ctx.currentTime + (opts.offset ?? 0));
    const dur = Math.max(0.03, opts.duration);
    const attack = Math.min(dur * 0.6, Math.max(0.004, opts.attack ?? 0.01));
    const peak = Math.max(0.0002, opts.volume);

    src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    filter = ctx.createBiquadFilter();
    filter.type = opts.filterType ?? 'lowpass';
    filter.Q.value = Math.max(0.1, opts.q ?? 0.9);
    filter.frequency.setValueAtTime(clampFreq(ctx, opts.filterFreq), now);
    if (opts.endFilterFreq && opts.endFilterFreq !== opts.filterFreq) {
      filter.frequency.exponentialRampToValueAtTime(
        clampFreq(ctx, opts.endFilterFreq),
        now + dur * 0.85,
      );
    }

    gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    if (opts.swell) {
      gain.gain.linearRampToValueAtTime(peak, now + dur * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    } else {
      gain.gain.exponentialRampToValueAtTime(peak, now + attack);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    }

    src.connect(filter);
    filter.connect(gain);
    gain.connect(target);

    const nodes = [src, filter, gain];
    src.onended = () => {
      for (const n of nodes) {
        try {
          n?.disconnect();
        } catch {
          // ignore
        }
      }
    };
    src.start(now, Math.random() * 1.5);
    src.stop(now + dur + 0.05);
  } catch {
    try {
      src?.disconnect();
      filter?.disconnect();
      gain?.disconnect();
    } catch {
      // ignore
    }
  }
}

function bellPartial(
  ctx: AudioContext,
  freq: number,
  ratio: number,
  offset: number,
  duration: number,
  volume: number,
): void {
  playTone(ctx, {
    freq: freq * ratio,
    offset,
    duration,
    volume,
    attack: 0.008,
    type: 'sine',
  });
}

function playFirework(ctx: AudioContext): void {
  const launches = [0.06, 0.52, 1.02, 1.52];
  launches.forEach((t, i) => {
    playNoise(ctx, {
      offset: t,
      duration: 0.52,
      attack: 0.012,
      volume: 0.11 - i * 0.012,
      filterType: 'lowpass',
      filterFreq: 340,
      endFilterFreq: 85,
      q: 0.8,
    });
    playTone(ctx, {
      freq: 112,
      endFreq: 38,
      offset: t,
      duration: 0.46,
      volume: 0.12 - i * 0.012,
      attack: 0.01,
    });
    playNoise(ctx, {
      offset: t + 0.24,
      duration: 0.75,
      volume: 0.024,
      filterType: 'bandpass',
      filterFreq: 2300,
      endFilterFreq: 1500,
      q: 1.4,
    });
  });

  for (let i = 0; i < 30; i++) {
    const t = 0.42 + Math.random() * 2.05;
    playNoise(ctx, {
      offset: t,
      duration: 0.024 + Math.random() * 0.03,
      attack: 0.003,
      volume: 0.012 + Math.random() * 0.014,
      filterType: 'bandpass',
      filterFreq: 1900 + Math.random() * 2400,
      q: 2.2,
    });
  }

  const bells = [1318.51, 1567.98, 1975.53, 2093.0];
  bells.forEach((f, i) => {
    const t = 0.32 + i * 0.45;
    bellPartial(ctx, f, 1, t, 1.45, 0.022);
    bellPartial(ctx, f, 2.76, t, 0.6, 0.007);
  });
}

function playImmortal(ctx: AudioContext): void {
  const pentatonic = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0];
  pentatonic.forEach((f, i) => {
    const t = 0.06 + i * 0.13;
    playTone(ctx, { freq: f, offset: t, duration: 1.75, volume: 0.042, attack: 0.012, type: 'sine' });
    playTone(ctx, { freq: f * 2, offset: t, duration: 1.1, volume: 0.014, attack: 0.01, type: 'sine' });
    playTone(ctx, { freq: f * 3, offset: t, duration: 0.55, volume: 0.005, attack: 0.008, type: 'triangle' });
  });
  playNoise(ctx, {
    offset: 0.0,
    duration: 2.65,
    volume: 0.03,
    filterType: 'bandpass',
    filterFreq: 520,
    endFilterFreq: 2900,
    q: 3.2,
    swell: true,
  });
  playTone(ctx, { freq: 1174.66, offset: 1.02, duration: 1.6, volume: 0.016, attack: 0.03 });
  playTone(ctx, { freq: 1567.98, offset: 1.16, duration: 1.5, volume: 0.012, attack: 0.03 });
}

function playThunder(ctx: AudioContext): void {
  playNoise(ctx, {
    offset: 0.03,
    duration: 2.75,
    attack: 0.018,
    volume: 0.19,
    filterType: 'lowpass',
    filterFreq: 460,
    endFilterFreq: 72,
    q: 1.1,
  });
  playTone(ctx, { freq: 74, endFreq: 32, offset: 0.03, duration: 1.9, volume: 0.16, attack: 0.02 });
  playNoise(ctx, {
    offset: 0.38,
    duration: 2.3,
    attack: 0.16,
    volume: 0.1,
    filterType: 'lowpass',
    filterFreq: 230,
    endFilterFreq: 60,
    q: 1.6,
    swell: true,
  });
  playNoise(ctx, {
    offset: 0.95,
    duration: 1.8,
    attack: 0.22,
    volume: 0.065,
    filterType: 'lowpass',
    filterFreq: 180,
    endFilterFreq: 50,
    q: 1.2,
    swell: true,
  });
  playTone(ctx, { freq: 58, endFreq: 36, offset: 0.5, duration: 2.2, volume: 0.09, attack: 0.12 });
}

function playBreakthrough(ctx: AudioContext): void {
  playTone(ctx, { freq: 96, endFreq: 40, offset: 0.02, duration: 0.85, volume: 0.18, attack: 0.01 });
  playTone(ctx, { freq: 126, endFreq: 48, offset: 0.26, duration: 0.8, volume: 0.12, attack: 0.012 });
  playNoise(ctx, {
    offset: 0.04,
    duration: 0.95,
    volume: 0.055,
    filterType: 'bandpass',
    filterFreq: 260,
    endFilterFreq: 1450,
    q: 1.8,
    swell: true,
  });

  playTone(ctx, { freq: 659.25, endFreq: 987.77, offset: 0.2, duration: 0.5, volume: 0.03, attack: 0.015, type: 'triangle' });
  playTone(ctx, { freq: 987.77, endFreq: 1318.51, offset: 0.34, duration: 0.55, volume: 0.024, attack: 0.015, type: 'sine' });

  const bellBase = 329.63;
  const partials: Array<[number, number, number]> = [
    [1, 2.7, 0.07],
    [2.0, 1.9, 0.038],
    [2.4, 1.5, 0.024],
    [3.0, 1.15, 0.018],
    [4.16, 0.7, 0.01],
  ];
  for (const [ratio, dur, vol] of partials) {
    bellPartial(ctx, bellBase, ratio, 0.42, dur, vol);
  }
}

function playLotus(ctx: AudioContext): void {
  const blooms: Array<{ t: number; notes: number[] }> = [
    { t: 0.06, notes: [523.25, 659.25, 783.99] },
    { t: 0.5, notes: [587.33, 783.99, 880.0] },
    { t: 1.0, notes: [659.25, 880.0, 1046.5] },
  ];
  for (const bloom of blooms) {
    bloom.notes.forEach((f, idx) => {
      const t = bloom.t + idx * 0.045;
      bellPartial(ctx, f, 1, t, 1.85, 0.033);
      bellPartial(ctx, f, 2.0, t, 0.95, 0.011);
      bellPartial(ctx, f, 2.76, t, 0.42, 0.007);
      bellPartial(ctx, f, 5.4, t, 0.16, 0.0025);
    });
  }
}

function playSword(ctx: AudioContext): void {
  playNoise(ctx, {
    offset: 0.02,
    duration: 0.38,
    volume: 0.085,
    filterType: 'bandpass',
    filterFreq: 1450,
    endFilterFreq: 5400,
    q: 3.6,
    swell: true,
  });
  playTone(ctx, {
    freq: 1750,
    endFreq: 3680,
    offset: 0.02,
    duration: 0.34,
    volume: 0.022,
    attack: 0.04,
    type: 'sine',
  });

  const ringStart = 0.24;
  const base = 1318.51;
  bellPartial(ctx, base, 1, ringStart, 2.5, 0.036);
  bellPartial(ctx, base * 1.0035, 1, ringStart, 2.4, 0.026);
  bellPartial(ctx, base, 1.51, ringStart, 1.8, 0.016);
  bellPartial(ctx, base, 2.756, ringStart, 1.15, 0.011);
  bellPartial(ctx, base, 5.404, ringStart, 0.45, 0.004);

  playNoise(ctx, {
    offset: 0.5,
    duration: 0.26,
    volume: 0.04,
    filterType: 'bandpass',
    filterFreq: 1900,
    endFilterFreq: 4600,
    q: 4,
    swell: true,
  });
  bellPartial(ctx, 1760, 1, 0.62, 1.9, 0.02);
  bellPartial(ctx, 1760 * 1.003, 1, 0.62, 1.8, 0.014);
}

function playMoon(ctx: AudioContext): void {
  const ctxDelay = ctx.createDelay(1.0);
  const feedback = ctx.createGain();
  const wet = ctx.createGain();
  const dampen = ctx.createBiquadFilter();
  let send: GainNode | null = null;
  try {
    send = ctx.createGain();
    send.gain.value = 1;
    ctxDelay.delayTime.value = 0.36;
    feedback.gain.value = 0.32;
    wet.gain.value = 0.42;
    dampen.type = 'lowpass';
    dampen.frequency.value = 2100;

    send.connect(ctxDelay);
    ctxDelay.connect(dampen);
    dampen.connect(feedback);
    feedback.connect(ctxDelay);
    dampen.connect(wet);
    if (masterGain) wet.connect(masterGain);

    window.setTimeout(() => {
      for (const n of [send, ctxDelay, feedback, wet, dampen]) {
        try {
          n?.disconnect();
        } catch {
          // ignore
        }
      }
    }, 7000);
  } catch {
    send = null;
  }

  const notes = [1318.51, 1174.66, 987.77, 880.0, 783.99];
  notes.forEach((f, i) => {
    const t = 0.06 + i * 0.31;
    const opts: ToneOpts = {
      freq: f * 1.035,
      endFreq: f,
      offset: t,
      duration: 2.1,
      volume: 0.034,
      attack: 0.014,
      type: 'sine',
    };
    playTone(ctx, { ...opts, destination: masterGain });
    if (send) playTone(ctx, { ...opts, destination: send });
    playTone(ctx, { freq: f * 2, offset: t, duration: 1.25, volume: 0.011, attack: 0.012, type: 'sine' });
    playTone(ctx, { freq: f * 3, offset: t, duration: 0.65, volume: 0.0035, attack: 0.01, type: 'sine' });
  });
}

export function playSceneFxSound(kind: SceneFxKind): void {
  try {
    const ctx = getCtx();
    if (!ctx) return;
    switch (kind) {
      case 'firework':
        playFirework(ctx);
        break;
      case 'immortal':
        playImmortal(ctx);
        break;
      case 'thunder':
        playThunder(ctx);
        break;
      case 'breakthrough':
        playBreakthrough(ctx);
        break;
      case 'lotus':
        playLotus(ctx);
        break;
      case 'sword':
        playSword(ctx);
        break;
      case 'moon':
        playMoon(ctx);
        break;
      default:
        break;
    }
  } catch {
    // 静默降级，绝不影响游戏主流程
  }
}
