let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    if (!ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, startOffset: number, duration: number, volume: number, type: OscillatorType = 'sine') {
  const audio = getCtx();
  if (!audio) return;
  const now = audio.currentTime + startOffset;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.start(now);
  osc.stop(now + duration + 0.05);
}

export function playClick(enabled: boolean) {
  if (!enabled) return;
  tone(659.25, 0, 0.14, 0.05, 'triangle');
}

export function playDraw(enabled: boolean) {
  if (!enabled) return;
  const notes = [523.25, 587.33, 659.25, 783.99, 880];
  notes.forEach((n, i) => tone(n, i * 0.055, 0.35, 0.045, 'sine'));
}

export function playChime(enabled: boolean) {
  if (!enabled) return;
  tone(783.99, 0, 0.6, 0.05, 'sine');
  tone(1046.5, 0.06, 0.7, 0.04, 'sine');
}
