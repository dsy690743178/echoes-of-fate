let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(
  freq: number,
  startOffset: number,
  duration: number,
  volume: number,
  type: OscillatorType = 'sine',
  endFreq?: number,
) {
  const audio = getCtx();
  if (!audio) return;
  const now = audio.currentTime + startOffset;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq && endFreq !== freq) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

export function playClick(enabled: boolean) {
  if (!enabled) return;
  tone(659.25, 0, 0.14, 0.045, 'triangle');
}

export function playDraw(enabled: boolean) {
  if (!enabled) return;
  const notes = [523.25, 587.33, 659.25, 783.99, 880];
  notes.forEach((n, i) => tone(n, i * 0.055, 0.35, 0.04, 'sine'));
}

export function playChime(enabled: boolean) {
  if (!enabled) return;
  tone(783.99, 0, 0.6, 0.045, 'sine');
  tone(1046.5, 0.06, 0.7, 0.035, 'sine');
}

export function playRareChime(enabled: boolean) {
  if (!enabled) return;
  // 磬声钟鸣：基音 + 非整数倍泛音
  const base = 1046.5;
  tone(base, 0, 1.3, 0.05, 'sine');
  tone(base * 2.01, 0.01, 0.9, 0.022, 'sine');
  tone(base * 1.5, 0.12, 1.1, 0.03, 'sine');
  tone(1318.5, 0.22, 1.2, 0.028, 'sine');
}

export function playDeathSound(enabled: boolean) {
  if (!enabled) return;
  // 低沉钟磬滑落，余音渐散，无刺耳噪音
  tone(220, 0, 1.8, 0.06, 'sine', 110);
  tone(329.63, 0.05, 1.5, 0.03, 'triangle', 164.81);
  tone(146.83, 0.3, 2.2, 0.04, 'sine', 73.42);
  tone(440, 0.4, 2.4, 0.018, 'sine', 220);
}

export function playBreakthrough(enabled: boolean) {
  if (!enabled) return;
  // 宫商角徵羽五声上行 + 金色泛音，适合突破与飞升
  const rise = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  rise.forEach((n, i) => {
    tone(n, i * 0.09, 0.9, 0.045, 'sine');
    tone(n * 2, i * 0.09 + 0.02, 0.5, 0.015, 'triangle');
  });
  tone(1567.98, 0.6, 1.5, 0.03, 'sine');
}

// 回响 2.0：跨年龄回响触发时的清越泛音，带一点旧音重来的余韵
export function playEcho(enabled: boolean) {
  if (!enabled) return;
  tone(587.33, 0, 0.9, 0.04, 'sine');
  tone(880, 0.12, 1.0, 0.032, 'sine');
  tone(1174.66, 0.24, 1.2, 0.022, 'sine');
  tone(293.66, 0.02, 1.4, 0.018, 'triangle');
}

// 折页转场：纸页翻动的轻响 + 一记低鼓 + 余韵钟声，形成两段层次
export function playFoldTurn(enabled: boolean) {
  if (!enabled) return;
  tone(196, 0, 0.22, 0.05, 'triangle', 147);
  tone(587.33, 0.06, 0.5, 0.028, 'sine');
  tone(783.99, 0.16, 0.8, 0.024, 'sine');
  tone(1046.5, 0.3, 1.1, 0.018, 'sine');
}

// 长卷开场：三连泛音铺开卷轴，低沉底音托住，呼应旧事重提
export function playSagaOpen(enabled: boolean) {
  if (!enabled) return;
  tone(146.83, 0, 1.6, 0.045, 'sine');
  tone(293.66, 0.05, 1.2, 0.03, 'triangle');
  tone(587.33, 0.12, 0.9, 0.03, 'sine');
  tone(880, 0.24, 1.0, 0.026, 'sine');
  tone(1174.66, 0.38, 1.3, 0.02, 'sine');
}

export function playAnomalyWhisper(enabled: boolean) {
  if (!enabled) return;
  // 极轻的双频微差拍频，营造耳语般的异样感
  tone(311.13, 0, 2.2, 0.018, 'sine');
  tone(313.4, 0, 2.2, 0.018, 'sine');
  tone(622.25, 0.25, 1.8, 0.01, 'sine');
}
