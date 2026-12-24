import { useEffect, useRef } from 'react';
import { useGameStore } from '../../store/useGameStore';
import { playSceneFxSound, type SceneFxKind } from '../../utils/fxSound';

type FrameRenderer = (
  ctx: CanvasRenderingContext2D,
  t: number,
  w: number,
  h: number,
) => void;

interface EffectMeta {
  durationMs: number;
  reducedMs: number;
  ambient: string;
  bannerGlow: string;
}

const FX_META: Record<SceneFxKind, EffectMeta> = {
  firework: {
    durationMs: 3050,
    reducedMs: 2000,
    ambient:
      'radial-gradient(ellipse 70% 45% at 50% 42%, rgba(243, 198, 90, 0.12), transparent 70%)',
    bannerGlow: 'rgba(232, 178, 52, 0.42)',
  },
  immortal: {
    durationMs: 3100,
    reducedMs: 2100,
    ambient:
      'radial-gradient(ellipse 75% 55% at 50% 65%, rgba(62, 198, 192, 0.12), rgba(226, 198, 120, 0.06) 50%, transparent 78%)',
    bannerGlow: 'rgba(62, 198, 192, 0.38)',
  },
  thunder: {
    durationMs: 3000,
    reducedMs: 2000,
    ambient:
      'radial-gradient(ellipse 60% 40% at 50% 0%, rgba(168, 85, 247, 0.16), transparent 70%)',
    bannerGlow: 'rgba(168, 85, 247, 0.42)',
  },
  breakthrough: {
    durationMs: 3000,
    reducedMs: 2000,
    ambient:
      'radial-gradient(ellipse 36% 65% at 50% 50%, rgba(250, 204, 21, 0.16), transparent 72%)',
    bannerGlow: 'rgba(234, 179, 8, 0.46)',
  },
  lotus: {
    durationMs: 3100,
    reducedMs: 2100,
    ambient:
      'radial-gradient(circle at 50% 54%, rgba(251, 191, 36, 0.16), rgba(251, 191, 36, 0.04) 38%, transparent 66%)',
    bannerGlow: 'rgba(234, 179, 8, 0.4)',
  },
  sword: {
    durationMs: 2850,
    reducedMs: 1900,
    ambient:
      'radial-gradient(ellipse 65% 45% at 50% 50%, rgba(103, 232, 249, 0.12), transparent 72%)',
    bannerGlow: 'rgba(56, 189, 248, 0.45)',
  },
  moon: {
    durationMs: 3100,
    reducedMs: 2100,
    ambient:
      'radial-gradient(circle at 50% 35%, rgba(226, 238, 255, 0.16), rgba(148, 163, 184, 0.05) 34%, transparent 68%)',
    bannerGlow: 'rgba(186, 205, 245, 0.5)',
  },
};

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function lerp(a: number, b: number, u: number): number {
  return a + (b - a) * u;
}

function easeOutCubic(u: number): number {
  const c = 1 - clamp(u, 0, 1);
  return 1 - c * c * c;
}

function easeOutQuart(u: number): number {
  const c = 1 - clamp(u, 0, 1);
  return 1 - c * c * c * c;
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

const glowCache = new Map<string, HTMLCanvasElement | null>();

function getGlowSprite(hex: string): HTMLCanvasElement | null {
  if (glowCache.has(hex)) return glowCache.get(hex) ?? null;
  if (typeof document === 'undefined') return null;
  try {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const g = c.getContext('2d');
    if (!g) {
      glowCache.set(hex, null);
      return null;
    }
    const [r, gr, b] = hexToRgb(hex);
    const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, `rgba(${r}, ${gr}, ${b}, 0.85)`);
    grad.addColorStop(0.25, `rgba(${r}, ${gr}, ${b}, 0.42)`);
    grad.addColorStop(0.6, `rgba(${r}, ${gr}, ${b}, 0.12)`);
    grad.addColorStop(1, `rgba(${r}, ${gr}, ${b}, 0)`);
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    glowCache.set(hex, c);
    return c;
  } catch {
    glowCache.set(hex, null);
    return null;
  }
}

function drawGlowDot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  hex: string,
  alpha: number,
): void {
  if (alpha <= 0.005 || r <= 0.05) return;
  const a = clamp(alpha, 0, 1);
  ctx.save();
  const sprite = getGlowSprite(hex);
  if (sprite) {
    ctx.globalAlpha = a * 0.85;
    const haloR = r * 5.2;
    ctx.drawImage(sprite, x - haloR, y - haloR, haloR * 2, haloR * 2);
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = hex;
  ctx.globalAlpha = a;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = a * 0.85;
  ctx.fillStyle = '#fffdf5';
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0.45, r * 0.46), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFourStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  hex: string,
): void {
  if (alpha <= 0.005 || r <= 0.2) return;
  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.fillStyle = hex;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* ------------------------------ 1. 烟花贺喜 ------------------------------ */

function createFireworkEffect(reduced: boolean): FrameRenderer {
  const palette = [
    ['#f6d365', '#ff5a52', '#fff3c4'],
    ['#3ec6c0', '#f6d365', '#e0fbfa'],
    ['#ff5a52', '#f6d365', '#ffe4a3'],
    ['#c084fc', '#3ec6c0', '#f6d365'],
    ['#f6d365', '#fb923c', '#fff7d6'],
    ['#3ec6c0', '#ff5a52', '#f6d365'],
  ];
  const count = reduced ? 4 : 6;
  const shells = Array.from({ length: count }, (_, i) => {
    const burstT = 0.34 + i * (1.38 / Math.max(1, count - 1)) + rand(0, 0.06);
    const txFrac = count <= 1 ? 0.5 : 0.15 + (0.7 * i) / (count - 1);
    const colors = palette[i % palette.length];
    const sparkCount = reduced ? 36 : 88;
    const sparks = Array.from({ length: sparkCount }, (_, k) => {
      const theta = (k / sparkCount) * Math.PI * 2 + rand(-0.06, 0.06);
      const ringJitter = rand(0.62, 1.05);
      return {
        dx: Math.cos(theta) * ringJitter,
        dy: Math.sin(theta) * ringJitter,
        speed: rand(135, 235) * (Math.random() < 0.2 ? 0.55 : 1),
        life: rand(1.25, 2.0),
        size: rand(1.25, 2.35),
        phase: rand(0, 12),
        color: k % 7 === 0 ? colors[2] : colors[k % 2],
      };
    });
    return {
      burstT,
      launchT: burstT - 0.42,
      txFrac,
      tyFrac: rand(0.27, 0.48),
      sxOffset: rand(-36, 36),
      color: colors[0],
      sparks,
    };
  });

  return (ctx, t, w, h) => {
    const scale = clamp(Math.min(w, h) / 760, 0.55, 1.2);
    ctx.lineCap = 'round';

    for (const s of shells) {
      const sx = w * s.txFrac + s.sxOffset;
      const tx = w * s.txFrac;
      const ty = h * s.tyFrac;

      if (t >= s.launchT && t < s.burstT) {
        const u = (t - s.launchT) / (s.burstT - s.launchT);
        const p = 1 - Math.pow(1 - u, 2);
        for (let k = 0; k < 7; k++) {
          const pk = clamp(p - k * 0.045, 0, 1);
          const x = lerp(sx, tx, pk);
          const y = lerp(h + 12, ty, pk);
          drawGlowDot(ctx, x, y, (3.2 - k * 0.38) * scale, '#f6d365', (1 - k / 7) * 0.85);
        }
      }

      const age = t - s.burstT;
      if (age < 0) continue;

      if (age < 0.36) {
        const fp = age / 0.36;
        const sprite = getGlowSprite(s.color);
        if (sprite) {
          ctx.save();
          ctx.globalAlpha = (1 - fp) * 0.55;
          const r = (60 + fp * 150) * scale;
          ctx.drawImage(sprite, tx - r, ty - r, r * 2, r * 2);
          ctx.restore();
        }
      }

      const drag = 1.55;
      const disp = (1 - Math.exp(-drag * age)) / drag;
      for (const sp of s.sparks) {
        if (age >= sp.life) continue;
        const lifeU = age / sp.life;
        const x = tx + sp.dx * sp.speed * scale * disp;
        const y = ty + sp.dy * sp.speed * scale * disp + 46 * age * age * scale;
        const twinkle = 0.72 + 0.28 * Math.sin(age * 24 + sp.phase);
        const alpha = Math.pow(1 - lifeU, 1.45) * twinkle;
        drawGlowDot(ctx, x, y, sp.size * scale, sp.color, alpha);
      }
    }
  };
}

/* ------------------------------ 2. 仙气入道 ------------------------------ */

function createImmortalEffect(reduced: boolean): FrameRenderer {
  const ribbonColors: Array<[number, number, number]> = [
    [62, 198, 192],
    [168, 226, 210],
    [226, 196, 120],
    [108, 198, 206],
    [236, 222, 178],
    [62, 182, 172],
  ];
  const ribbons = ribbonColors.map((color, i) => ({
    color,
    yBase: 0.32 + i * 0.115,
    amp: rand(20, 44),
    freq: rand(0.0042, 0.0075),
    speed: rand(0.65, 1.2) * (i % 2 === 0 ? 1 : -1),
    phase: rand(0, Math.PI * 2),
    rise: rand(16, 30),
    thickness: rand(48, 92),
  }));

  const motes = Array.from({ length: reduced ? 28 : 60 }, () => ({
    xFrac: Math.random(),
    period: rand(3.4, 5.8),
    phase: rand(0, 6),
    size: rand(1.2, 2.7),
    sway: rand(12, 30),
    color: Math.random() < 0.62 ? '#3ec6c0' : '#e2be64',
  }));

  return (ctx, t, w, h) => {
    const motionScale = reduced ? 0.45 : 1;
    for (const r of ribbons) {
      const yCenter = h * r.yBase - t * r.rise * motionScale;
      const topFade = clamp((yCenter - h * 0.04) / (h * 0.18), 0, 1);
      const botFade = clamp((h * 0.98 - yCenter) / (h * 0.15), 0, 1);
      const alpha = 0.17 * topFade * botFade;
      if (alpha <= 0.004) continue;

      const step = Math.max(18, w / 48);
      const xs: number[] = [];
      const topYs: number[] = [];
      const botYs: number[] = [];
      for (let x = -60; x <= w + 60; x += step) {
        const wave =
          Math.sin(x * r.freq + t * r.speed * motionScale + r.phase) * r.amp +
          Math.sin(x * r.freq * 2.1 - t * r.speed * 0.7 * motionScale + r.phase * 1.7) * r.amp * 0.36;
        const thick =
          r.thickness * (0.78 + 0.24 * Math.sin(x * r.freq * 1.4 - t * 0.6 * motionScale + r.phase));
        xs.push(x);
        topYs.push(yCenter + wave - thick * 0.5);
        botYs.push(yCenter + wave + thick * 0.5);
      }

      ctx.beginPath();
      ctx.moveTo(xs[0], topYs[0]);
      for (let i = 1; i < xs.length; i++) ctx.lineTo(xs[i], topYs[i]);
      for (let i = xs.length - 1; i >= 0; i--) ctx.lineTo(xs[i], botYs[i]);
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, 0, w, 0);
      const [cr, cg, cb] = r.color;
      grad.addColorStop(0, `rgba(${cr}, ${cg}, ${cb}, 0)`);
      grad.addColorStop(0.22, `rgba(${cr}, ${cg}, ${cb}, ${(alpha * 0.75).toFixed(3)})`);
      grad.addColorStop(0.5, `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`);
      grad.addColorStop(0.78, `rgba(${cr}, ${cg}, ${cb}, ${(alpha * 0.75).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${cr}, ${cg}, ${cb}, 0)`);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(xs[0], (topYs[0] + botYs[0]) * 0.5);
      for (let i = 1; i < xs.length; i++) {
        ctx.lineTo(xs[i], (topYs[i] + botYs[i]) * 0.5);
      }
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }

    for (const m of motes) {
      const p = ((t + m.phase) % m.period) / m.period;
      const y = h * (1.03 - p * 0.98);
      const x = w * m.xFrac + Math.sin(p * Math.PI * 3 + m.phase) * m.sway * motionScale;
      const alpha = Math.sin(Math.PI * p) * 0.9;
      drawGlowDot(ctx, x, y, m.size, m.color, alpha);
    }
  };
}

/* ------------------------------ 3. 雷劫天威 ------------------------------ */

interface Pt {
  x: number;
  y: number;
}

function buildBolt(x1: number, y1: number, x2: number, y2: number, roughness: number, depth: number): Pt[] {
  let pts: Pt[] = [
    { x: x1, y: y1 },
    { x: x2, y: y2 },
  ];
  let offset = roughness;
  for (let d = 0; d < depth; d++) {
    const next: Pt[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const mx = (a.x + b.x) * 0.5 + rand(-offset, offset);
      const my = (a.y + b.y) * 0.5 + rand(-offset * 0.25, offset * 0.25);
      next.push({ x: mx, y: my }, b);
    }
    pts = next;
    offset *= 0.52;
  }
  return pts;
}

function drawPolyline(ctx: CanvasRenderingContext2D, pts: Pt[]): void {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.stroke();
}

interface ThunderStrike {
  st: number;
  ix: number;
  iy: number;
  main: Pt[];
  branches: Pt[][];
  sparks: Array<{ vx: number; vy: number; size: number }>;
}

function createThunderEffect(reduced: boolean): FrameRenderer {
  const strikeTimes = reduced ? [0.22, 1.05] : [0.12, 0.64, 1.24, 1.86];
  let strikes: ThunderStrike[] = [];
  let cacheW = 0;
  let cacheH = 0;

  return (ctx, t, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.6;
    const radius = clamp(Math.min(w, h) * 0.2, 76, 148);

    if (cacheW !== w || cacheH !== h) {
      const next: ThunderStrike[] = [];
      for (const st of strikeTimes) {
        const angle = -Math.PI / 2 + rand(-0.62, 0.62);
        const ix = cx + Math.cos(angle) * radius;
        const iy = cy + Math.sin(angle) * radius;
        const startX = ix + rand(-w * 0.14, w * 0.14);
        const main = buildBolt(startX, -12, ix, iy, w * 0.055, 5);
        const branches: Pt[][] = [];
        for (let b = 0; b < 2; b++) {
          const src = main[Math.floor(main.length * rand(0.28, 0.68))];
          const dir = Math.random() < 0.5 ? -1 : 1;
          branches.push(
            buildBolt(
              src.x,
              src.y,
              src.x + dir * rand(40, 130),
              src.y + rand(50, 130),
              18,
              4,
            ),
          );
        }
        const sparks = Array.from({ length: reduced ? 12 : 26 }, () => {
          const a = rand(0, Math.PI * 2);
          const s = rand(50, 210);
          return { vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, size: rand(1.1, 2.2) };
        });
        next.push({ st, ix, iy, main, branches, sparks });
      }
      strikes = next;
      cacheW = w;
      cacheH = h;
    }

    let flash = 0;
    let shieldEnergy = 0;
    for (const s of strikes) {
      const dt = t - s.st;
      if (dt >= 0 && dt < 1.2) {
        shieldEnergy += Math.exp(-dt * 3.2);
      }
      if (reduced || dt < 0 || dt > 0.6) continue;
      if (dt < 0.05) flash += (dt / 0.05) * 0.85;
      else if (dt < 0.1) flash += 0.25;
      else if (dt < 0.16) flash += 0.8;
      else flash += Math.max(0, 0.8 * Math.exp(-(dt - 0.16) * 8.5));
    }

    if (!reduced && flash > 0.005) {
      const grad = ctx.createRadialGradient(cx, 0, 10, cx, 0, Math.max(w, h) * 0.95);
      grad.addColorStop(0, `rgba(216, 200, 255, ${clamp(flash * 0.26, 0, 0.3).toFixed(3)})`);
      grad.addColorStop(0.6, `rgba(168, 85, 247, ${clamp(flash * 0.12, 0, 0.14).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      ctx.save();
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of strikes) {
      const dt = t - s.st;
      if (dt < 0 || dt > 0.55) continue;
      const flicker = dt < 0.11 ? (dt > 0.045 && dt < 0.08 ? 0.25 : 1) : Math.max(0, (0.55 - dt) / 0.44);
      const a = flicker * (0.85 + 0.15 * Math.sin(dt * 170));

      ctx.strokeStyle = `rgba(168, 85, 247, ${(a * 0.24).toFixed(3)})`;
      ctx.lineWidth = 20;
      drawPolyline(ctx, s.main);
      ctx.strokeStyle = `rgba(196, 181, 253, ${(a * 0.65).toFixed(3)})`;
      ctx.lineWidth = 6.5;
      drawPolyline(ctx, s.main);
      ctx.strokeStyle = `rgba(255, 252, 255, ${(a * 0.96).toFixed(3)})`;
      ctx.lineWidth = 2.2;
      drawPolyline(ctx, s.main);

      ctx.strokeStyle = `rgba(196, 181, 253, ${(a * 0.45).toFixed(3)})`;
      ctx.lineWidth = 2;
      for (const br of s.branches) drawPolyline(ctx, br);
    }
    ctx.restore();

    ctx.save();
    const domeGrad = ctx.createRadialGradient(cx, cy, radius * 0.2, cx, cy, radius);
    domeGrad.addColorStop(0, 'rgba(250, 215, 110, 0)');
    domeGrad.addColorStop(
      0.78,
      `rgba(250, 215, 110, ${clamp(0.04 + shieldEnergy * 0.09, 0, 0.2).toFixed(3)})`,
    );
    domeGrad.addColorStop(
      1,
      `rgba(250, 215, 110, ${clamp(0.14 + shieldEnergy * 0.2, 0, 0.42).toFixed(3)})`,
    );
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(246, 211, 101, ${clamp(0.5 + shieldEnergy * 0.4, 0, 0.95).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.translate(cx, cy);
    ctx.rotate(reduced ? 0 : t * 0.45);
    ctx.setLineDash([10, 8]);
    ctx.strokeStyle = `rgba(250, 222, 130, ${clamp(0.3 + shieldEnergy * 0.35, 0, 0.75).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.84, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    for (const s of strikes) {
      const dt = t - s.st;
      if (dt < 0 || dt > 1.05) continue;

      for (let k = 0; k < 2; k++) {
        const ra = dt - k * 0.14;
        if (ra <= 0 || ra > 0.85) continue;
        const u = ra / 0.85;
        ctx.save();
        ctx.strokeStyle = `rgba(250, 215, 110, ${((1 - u) * 0.65).toFixed(3)})`;
        ctx.lineWidth = 2.4 * (1 - u) + 0.8;
        ctx.beginPath();
        ctx.arc(cx, cy, radius * (0.96 + u * 1.15), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const sp of s.sparks) {
        const disp = (1 - Math.exp(-3.2 * dt)) / 3.2;
        const x = s.ix + sp.vx * disp;
        const y = s.iy + sp.vy * disp + 110 * dt * dt;
        drawGlowDot(ctx, x, y, sp.size, '#f6d365', Math.max(0, 1 - dt / 0.85));
      }
    }
  };
}

/* ------------------------------ 4. 突破金光 ------------------------------ */

function createBreakthroughEffect(reduced: boolean): FrameRenderer {
  const motes = Array.from({ length: reduced ? 36 : 78 }, () => ({
    birth: rand(0, 2.1),
    life: rand(1.0, 1.75),
    rFrac: rand(0.42, 0.85),
    angle0: rand(0, Math.PI * 2),
    spin: rand(2.4, 4.4),
    size: rand(1.3, 2.5),
  }));
  const streaks = Array.from({ length: 20 }, () => ({
    xFrac: rand(-0.85, 0.85),
    speed: rand(280, 560),
    len: rand(44, 120),
    phase: rand(0, 600),
  }));

  return (ctx, t, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.56;
    const scale = clamp(Math.min(w, h) / 760, 0.6, 1.2);
    const appear = easeOutCubic(clamp(t / 0.2, 0, 1));
    const fade = clamp(1 - Math.max(0, t - 2.6) / 0.4, 0, 1);
    const pillarAlpha = appear * fade;
    const pulse = reduced ? 1 : 1 + 0.08 * Math.sin(t * 15);
    const halfW = (52 + 28 * easeOutQuart(clamp(t / 1.1, 0, 1))) * pulse * scale;

    if (pillarAlpha > 0.005) {
      ctx.save();
      const beam = ctx.createLinearGradient(cx - halfW * 2.2, 0, cx + halfW * 2.2, 0);
      beam.addColorStop(0, 'rgba(240, 190, 60, 0)');
      beam.addColorStop(0.32, `rgba(240, 190, 60, ${(0.16 * pillarAlpha).toFixed(3)})`);
      beam.addColorStop(0.44, `rgba(255, 224, 120, ${(0.46 * pillarAlpha).toFixed(3)})`);
      beam.addColorStop(0.5, `rgba(255, 250, 222, ${(0.8 * pillarAlpha).toFixed(3)})`);
      beam.addColorStop(0.56, `rgba(255, 224, 120, ${(0.46 * pillarAlpha).toFixed(3)})`);
      beam.addColorStop(0.68, `rgba(240, 190, 60, ${(0.16 * pillarAlpha).toFixed(3)})`);
      beam.addColorStop(1, 'rgba(240, 190, 60, 0)');
      ctx.fillStyle = beam;
      ctx.fillRect(cx - halfW * 2.2, 0, halfW * 4.4, h);

      ctx.lineCap = 'round';
      for (const st of streaks) {
        const y = h + 60 - ((t * st.speed * (reduced ? 0.5 : 1) + st.phase) % (h + 200));
        const x = cx + st.xFrac * halfW;
        const g = ctx.createLinearGradient(0, y - st.len, 0, y);
        g.addColorStop(0, 'rgba(255, 248, 210, 0)');
        g.addColorStop(1, `rgba(255, 248, 210, ${(0.65 * pillarAlpha).toFixed(3)})`);
        ctx.strokeStyle = g;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y - st.len);
        ctx.lineTo(x, y);
        ctx.stroke();
      }
      ctx.restore();
    }

    const maxR = Math.max(w, h) * 0.62;
    for (let i = 0; i < 5; i++) {
      const age = t - i * 0.46;
      if (age < 0 || age > 1.45) continue;
      const p = easeOutCubic(age / 1.45);
      const r = 26 + maxR * p;
      const a = (1 - p) * 0.72;
      ctx.save();
      ctx.strokeStyle = `rgba(247, 206, 92, ${(a * 0.3).toFixed(3)})`;
      ctx.lineWidth = (1 - p) * 14 + 3;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(255, 228, 140, ${a.toFixed(3)})`;
      ctx.lineWidth = (1 - p) * 4 + 1;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(250, 214, 110, ${(a * 0.7).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 44 * scale, r * 1.08, r * 0.27, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(reduced ? 0 : t * 0.5);
    ctx.setLineDash([14, 10]);
    ctx.strokeStyle = 'rgba(246, 205, 90, 0.32)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 88 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(reduced ? 0 : -t * 0.9);
    ctx.setLineDash([5, 9]);
    ctx.strokeStyle = 'rgba(255, 230, 150, 0.36)';
    ctx.beginPath();
    ctx.arc(0, 0, 62 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    const reach = Math.min(w, h) * 0.85;
    for (const m of motes) {
      const age = t - m.birth;
      if (age < 0 || age > m.life) continue;
      const p = age / m.life;
      const r = m.rFrac * reach * (1 - p * p);
      const angle = m.angle0 + m.spin * p * (reduced ? 0.5 : 1.5);
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r * 0.86;
      const px = cx + Math.cos(angle - 0.1) * (r + 8);
      const py = cy + Math.sin(angle - 0.1) * (r + 8) * 0.86;
      const alpha = Math.sin(Math.PI * p);
      ctx.save();
      ctx.strokeStyle = `rgba(255, 224, 120, ${(alpha * 0.5).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.restore();
      drawGlowDot(ctx, x, y, m.size * scale, '#f6d365', alpha);
    }
  };
}

/* ------------------------------ 5. 金莲绽放 ------------------------------ */

function drawPetal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  offset: number,
  len: number,
  wid: number,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.translate(0, -offset);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(wid, -len * 0.2, wid * 0.96, -len * 0.74, 0, -len);
  ctx.bezierCurveTo(-wid * 0.96, -len * 0.74, -wid, -len * 0.2, 0, 0);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, 0, 0, -len);
  grad.addColorStop(0, `rgba(186, 118, 20, ${(0.32 * alpha).toFixed(3)})`);
  grad.addColorStop(0.42, `rgba(240, 190, 72, ${(0.56 * alpha).toFixed(3)})`);
  grad.addColorStop(0.82, `rgba(255, 232, 156, ${(0.8 * alpha).toFixed(3)})`);
  grad.addColorStop(1, `rgba(255, 252, 232, ${(0.92 * alpha).toFixed(3)})`);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = `rgba(255, 222, 128, ${(0.78 * alpha).toFixed(3)})`;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -len * 0.08);
  ctx.quadraticCurveTo(len * 0.05, -len * 0.46, 0, -len * 0.88);
  ctx.strokeStyle = `rgba(255, 248, 212, ${(0.5 * alpha).toFixed(3)})`;
  ctx.lineWidth = 0.85;
  ctx.stroke();
  ctx.restore();
}

function createLotusEffect(reduced: boolean): FrameRenderer {
  const layers = [
    { count: 12, len: 1.0, wid: 0.46, delay: 0.0, dir: 1 },
    { count: 10, len: 0.83, wid: 0.48, delay: 0.14, dir: -1 },
    { count: 8, len: 0.64, wid: 0.5, delay: 0.28, dir: 1 },
    { count: 6, len: 0.45, wid: 0.54, delay: 0.42, dir: -1 },
  ];
  const dust = Array.from({ length: reduced ? 28 : 58 }, () => ({
    angle: rand(0, Math.PI * 2),
    birth: rand(0.15, 2.4),
    life: rand(1.4, 2.4),
    dist: rand(0.6, 1.7),
    size: rand(1.1, 2.3),
  }));

  return (ctx, t, w, h) => {
    const cx = w * 0.5;
    const cy = h * 0.54;
    const R = clamp(Math.min(w, h) * 0.2, 82, 174);
    const bloom = easeOutCubic(clamp(t / 1.2, 0, 1));
    const rotScale = reduced ? 0.35 : 1;

    if (bloom > 0.01) {
      ctx.save();
      const halo = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R * 2.2);
      halo.addColorStop(0, `rgba(255, 224, 130, ${(0.26 * bloom).toFixed(3)})`);
      halo.addColorStop(0.5, `rgba(250, 195, 80, ${(0.1 * bloom).toFixed(3)})`);
      halo.addColorStop(1, 'rgba(250, 195, 80, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    layers.forEach((layer, idx) => {
      const bp = easeOutCubic(clamp((t - layer.delay) / 1.2, 0, 1));
      if (bp <= 0.005) return;
      const len = R * layer.len * (0.38 + 0.62 * bp);
      const wid = len * layer.wid * (0.62 + 0.38 * bp);
      const baseRot = t * 0.2 * layer.dir * rotScale + idx * 0.24;
      for (let i = 0; i < layer.count; i++) {
        const angle = baseRot + (i / layer.count) * Math.PI * 2;
        drawPetal(ctx, cx, cy, angle, R * 0.08 * bp, len, wid, clamp(bp * 1.4, 0, 1));
      }
    });

    const coreScale = easeOutCubic(clamp((t - 0.3) / 1.0, 0, 1));
    if (coreScale > 0.01) {
      const coreR = R * 0.15 * coreScale;
      ctx.save();
      const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 2.4);
      cg.addColorStop(0, 'rgba(255, 253, 232, 0.96)');
      cg.addColorStop(0.4, 'rgba(255, 218, 108, 0.78)');
      cg.addColorStop(1, 'rgba(255, 200, 70, 0)');
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 2.4, 0, Math.PI * 2);
      ctx.fill();

      const stamenCount = 10;
      for (let i = 0; i < stamenCount; i++) {
        const a = (i / stamenCount) * Math.PI * 2 + t * 0.35 * rotScale;
        const sx = cx + Math.cos(a) * coreR * 1.15;
        const sy = cy + Math.sin(a) * coreR * 1.15;
        drawGlowDot(ctx, sx, sy, 1.8, '#ffe08a', coreScale);
      }
      ctx.restore();
    }

    for (const d of dust) {
      const age = t - d.birth;
      if (age < 0 || age > d.life) continue;
      const u = age / d.life;
      const r = R * (0.3 + d.dist * easeOutCubic(u) * 1.2);
      const a = d.angle + u * 0.5;
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r * 0.85 - u * 46;
      drawGlowDot(ctx, x, y, d.size, '#f6d365', Math.sin(Math.PI * u) * 0.9);
    }
  };
}

/* ------------------------------ 6. 剑气寒光 ------------------------------ */

interface SlashDef {
  sx: number;
  sy: number;
  ex: number;
  ey: number;
  t0: number;
  dur: number;
  width: number;
  curve: number;
  nx: number;
  ny: number;
}

function createSwordEffect(reduced: boolean): FrameRenderer {
  const buildSlash = (
    x1f: number,
    y1f: number,
    x2f: number,
    y2f: number,
    t0: number,
    dur: number,
    width: number,
    curve: number,
  ) => ({
    x1f,
    y1f,
    x2f,
    y2f,
    t0,
    dur: reduced ? dur * 1.6 : dur,
    width: reduced ? width * 0.75 : width,
    curve,
    frags: Array.from({ length: reduced ? 20 : 44 }, (_, i) => ({
      pAlong: rand(0.04, 0.96),
      angle: rand(-Math.PI, Math.PI),
      speed: rand(45, 190),
      size: rand(1.1, 2.3),
      life: rand(0.75, 1.45),
      star: i % 4 === 0,
    })),
  });

  const defs = [
    buildSlash(0.05, 0.8, 0.95, 0.2, 0.08, 0.32, 36, -0.06),
    ...(reduced
      ? []
      : [
          buildSlash(0.17, 0.22, 0.87, 0.78, 0.52, 0.28, 25, 0.05),
          buildSlash(0.1, 0.58, 0.92, 0.42, 0.94, 0.26, 20, -0.04),
        ]),
  ];

  const posAt = (s: SlashDef, p: number): Pt => {
    const dx = s.ex - s.sx;
    const dy = s.ey - s.sy;
    const u = clamp(p, 0, 1);
    return {
      x: s.sx + dx * u + s.nx * s.curve * Math.sin(Math.PI * u),
      y: s.sy + dy * u + s.ny * s.curve * Math.sin(Math.PI * u),
    };
  };

  const traceBlade = (
    ctx: CanvasRenderingContext2D,
    s: SlashDef,
    tp: number,
    hp: number,
    widthScale: number,
  ) => {
    const steps = 30;
    const left: Pt[] = [];
    const right: Pt[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const p = lerp(tp, hp, u);
      const pt = posAt(s, p);
      const pNext = posAt(s, p + 0.004);
      const pPrev = posAt(s, p - 0.004);
      let tx = pNext.x - pPrev.x;
      let ty = pNext.y - pPrev.y;
      const tl = Math.hypot(tx, ty) || 1;
      tx /= tl;
      ty /= tl;
      const hw = s.width * 0.5 * widthScale * Math.sin(Math.PI * Math.pow(u, 0.72));
      left.push({ x: pt.x - ty * hw, y: pt.y + tx * hw });
      right.push({ x: pt.x + ty * hw, y: pt.y - tx * hw });
    }
    ctx.beginPath();
    ctx.moveTo(left[0].x, left[0].y);
    for (let i = 1; i < left.length; i++) ctx.lineTo(left[i].x, left[i].y);
    for (let i = right.length - 1; i >= 0; i--) ctx.lineTo(right[i].x, right[i].y);
    ctx.closePath();
    ctx.fill();
  };

  return (ctx, t, w, h) => {
    const slashes: SlashDef[] = defs.map((d) => {
      const sx = d.x1f * w;
      const sy = d.y1f * h;
      const ex = d.x2f * w;
      const ey = d.y2f * h;
      const dx = ex - sx;
      const dy = ey - sy;
      const len = Math.hypot(dx, dy) || 1;
      return {
        sx,
        sy,
        ex,
        ey,
        t0: d.t0,
        dur: d.dur,
        width: d.width * clamp(Math.min(w, h) / 760, 0.6, 1.15),
        curve: d.curve * len,
        nx: -dy / len,
        ny: dx / len,
      };
    });

    ctx.save();
    for (let idx = 0; idx < slashes.length; idx++) {
      const s = slashes[idx];
      const lt = t - s.t0;
      if (lt < 0 || lt > 2.0) continue;
      const alpha =
        lt < s.dur ? clamp(lt / 0.05, 0, 1) : Math.pow(clamp(1 - (lt - s.dur) / 1.3, 0, 1), 1.5);
      const hp = easeOutQuart(clamp(lt / s.dur, 0, 1));
      const tp = easeOutQuart(clamp((lt - s.dur * 0.3) / s.dur, 0, 1));

      if (alpha > 0.005 && hp > tp) {
        ctx.fillStyle = `rgba(56, 189, 248, ${(alpha * 0.15).toFixed(3)})`;
        traceBlade(ctx, s, tp, hp, 2.3);
        ctx.fillStyle = `rgba(103, 232, 249, ${(alpha * 0.45).toFixed(3)})`;
        traceBlade(ctx, s, tp, hp, 1.25);
        ctx.fillStyle = `rgba(240, 253, 255, ${(alpha * 0.95).toFixed(3)})`;
        traceBlade(ctx, s, tp, hp, 0.46);

        const head = posAt(s, hp);
        drawGlowDot(ctx, head.x, head.y, 3.4, '#a5f3fc', alpha);
      }

      const ringAge = t - (s.t0 + s.dur * 0.5);
      if (ringAge > 0 && ringAge < 0.65) {
        const u = ringAge / 0.65;
        const mid = posAt(s, 0.5);
        ctx.strokeStyle = `rgba(165, 243, 252, ${((1 - u) * 0.4).toFixed(3)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(mid.x, mid.y, 14 + u * 130, 0, Math.PI * 2);
        ctx.stroke();
      }

      const frags = defs[idx].frags;
      for (const f of frags) {
        const bornAt = s.t0 + s.dur * f.pAlong;
        const age = t - bornAt;
        if (age < 0 || age > f.life) continue;
        const origin = posAt(s, f.pAlong);
        const disp = (1 - Math.exp(-3.1 * age)) / 3.1;
        const vx = Math.cos(f.angle) * f.speed;
        const vy = Math.sin(f.angle) * f.speed;
        const x = origin.x + vx * disp;
        const y = origin.y + vy * disp + 34 * age * age;
        const a = (1 - age / f.life) * 0.95;
        if (f.star) {
          drawFourStar(ctx, x, y, f.size * 3.6 * (1 - age / f.life * 0.4), a, '#ecfeff');
          drawGlowDot(ctx, x, y, f.size * 0.6, '#67e8f9', a * 0.7);
        } else {
          drawGlowDot(ctx, x, y, f.size, '#67e8f9', a);
        }
      }
    }
    ctx.restore();
  };
}

/* ------------------------------ 7. 月华清辉 ------------------------------ */

function createMoonEffect(reduced: boolean): FrameRenderer {
  const threads = Array.from({ length: 22 }, (_, i) => ({
    angle: lerp(-1.12, 1.12, i / 21) + rand(-0.03, 0.03),
    lenFrac: rand(0.45, 0.96),
    phase: rand(0, Math.PI * 2),
    sway: rand(10, 26),
  }));
  const fireflies = Array.from({ length: reduced ? 24 : 48 }, () => ({
    xFrac: rand(0.12, 0.88),
    yFrac: rand(0.2, 0.9),
    phase: rand(0, Math.PI * 2),
    size: rand(1.1, 2.2),
    speed: rand(0.6, 1.3),
  }));
  const maria = [
    { x: -0.28, y: -0.24, r: 0.28 },
    { x: 0.22, y: -0.1, r: 0.22 },
    { x: -0.08, y: 0.28, r: 0.26 },
    { x: 0.32, y: 0.32, r: 0.16 },
    { x: -0.34, y: 0.16, r: 0.15 },
  ];

  return (ctx, t, w, h) => {
    const mAlpha = easeOutCubic(clamp(t / 0.85, 0, 1));
    if (mAlpha <= 0.005) return;
    const mx = w * 0.5;
    const my = h * 0.35;
    const R = clamp(Math.min(w, h) * 0.075, 36, 64);
    const breath = reduced ? 1 : 1 + 0.045 * Math.sin(t * 2.1);

    ctx.save();
    const wash = ctx.createRadialGradient(mx, my, R, mx, my, Math.max(w, h) * 0.68);
    wash.addColorStop(0, `rgba(214, 230, 255, ${(0.18 * mAlpha).toFixed(3)})`);
    wash.addColorStop(0.45, `rgba(190, 212, 250, ${(0.07 * mAlpha).toFixed(3)})`);
    wash.addColorStop(1, 'rgba(190, 212, 250, 0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, w, h);

    const halos: Array<[number, number]> = [
      [3.4, 0.16],
      [2.1, 0.24],
      [1.42, 0.36],
    ];
    for (const [mult, a] of halos) {
      const hr = R * mult * breath;
      const hg = ctx.createRadialGradient(mx, my, R * 0.85, mx, my, hr);
      hg.addColorStop(0, `rgba(240, 246, 255, ${(a * mAlpha).toFixed(3)})`);
      hg.addColorStop(1, 'rgba(240, 246, 255, 0)');
      ctx.fillStyle = hg;
      ctx.beginPath();
      ctx.arc(mx, my, hr, 0, Math.PI * 2);
      ctx.fill();
    }

    const discGrad = ctx.createRadialGradient(mx - R * 0.3, my - R * 0.3, R * 0.1, mx, my, R);
    discGrad.addColorStop(0, '#ffffff');
    discGrad.addColorStop(0.65, '#f1f6ff');
    discGrad.addColorStop(1, '#d5e1f5');
    ctx.globalAlpha = mAlpha;
    ctx.fillStyle = discGrad;
    ctx.beginPath();
    ctx.arc(mx, my, R, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(148, 170, 212, 0.12)';
    for (const m of maria) {
      ctx.beginPath();
      ctx.arc(mx + m.x * R, my + m.y * R, m.r * R, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(mx, my, R, 0, Math.PI * 2);
    ctx.stroke();

    ctx.translate(mx, my);
    ctx.rotate(reduced ? 0 : t * 0.08);
    ctx.setLineDash([3, 7]);
    ctx.strokeStyle = 'rgba(232, 241, 255, 0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(0, 0, R * 1.32, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    for (const th of threads) {
      const ox = mx + Math.sin(th.angle) * R * 0.9;
      const oy = my + Math.cos(th.angle) * R * 0.9;
      const endY = lerp(oy, h * 0.92, th.lenFrac);
      const swayAmt = reduced ? th.sway * 0.3 : th.sway;
      const cxp = ox + Math.sin(t * 1.05 + th.phase) * swayAmt;
      const cyp = (oy + endY) * 0.5;
      const endX = ox + Math.sin(t * 0.7 + th.phase) * swayAmt * 0.5;

      ctx.save();
      const tg = ctx.createLinearGradient(ox, oy, ox, endY);
      tg.addColorStop(0, `rgba(232, 241, 255, ${(0.34 * mAlpha).toFixed(3)})`);
      tg.addColorStop(0.4, `rgba(214, 230, 255, ${(0.2 * mAlpha).toFixed(3)})`);
      tg.addColorStop(1, 'rgba(214, 230, 255, 0)');
      ctx.strokeStyle = tg;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.quadraticCurveTo(cxp, cyp, endX, endY);
      ctx.stroke();
      ctx.restore();

      for (let k = 0; k < 2; k++) {
        const p = (t * 0.24 + th.phase * 0.16 + k * 0.5) % 1;
        const inv = 1 - p;
        const bx = inv * inv * ox + 2 * inv * p * cxp + p * p * endX;
        const by = inv * inv * oy + 2 * inv * p * cyp + p * p * endY;
        drawGlowDot(ctx, bx, by, 1.15, '#e8f1ff', Math.sin(Math.PI * p) * 0.78 * mAlpha);
      }
    }

    for (const f of fireflies) {
      const x = w * f.xFrac + Math.sin(t * 0.45 * f.speed + f.phase) * 32;
      const y = h * f.yFrac + Math.cos(t * 0.34 * f.speed + f.phase * 1.7) * 28 - t * 7;
      const twinkle = 0.42 + 0.48 * Math.sin(t * 2.3 * f.speed + f.phase);
      drawGlowDot(ctx, x, y, f.size, '#e8f1ff', twinkle * mAlpha);
    }
  };
}

const EFFECT_FACTORIES: Record<SceneFxKind, (reduced: boolean) => FrameRenderer> = {
  firework: createFireworkEffect,
  immortal: createImmortalEffect,
  thunder: createThunderEffect,
  breakthrough: createBreakthroughEffect,
  lotus: createLotusEffect,
  sword: createSwordEffect,
  moon: createMoonEffect,
};

function getDurationMs(kind: SceneFxKind, reduced: boolean): number {
  const meta = FX_META[kind] ?? FX_META.moon;
  return reduced ? meta.reducedMs : meta.durationMs;
}

function prefersReducedMotion(): boolean {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export default function SceneFxOverlay() {
  const fxTrigger = useGameStore((s) => s.fxTrigger);
  const clearFx = useGameStore((s) => s.clearFx);
  const soundEnabled = useGameStore((s) => s.soundEnabled);

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const reduced = prefersReducedMotion();

  useEffect(() => {
    if (!fxTrigger) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }

    let width = typeof window !== 'undefined' ? window.innerWidth : 1024;
    let height = typeof window !== 'undefined' ? window.innerHeight : 768;

    const resize = () => {
      if (!ctx || !canvas) return;
      try {
        width = window.innerWidth;
        height = window.innerHeight;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(width * dpr);
        canvas.height = Math.floor(height * dpr);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      } catch {
        // ignore
      }
    };

    resize();

    const durationMs = getDurationMs(fxTrigger.kind, reduced);
    const durationSec = durationMs / 1000;
    const fadeOutSec = reduced ? 0.7 : 0.5;
    let renderFrame: FrameRenderer | null = null;
    try {
      renderFrame = EFFECT_FACTORIES[fxTrigger.kind]?.(reduced) ?? null;
    } catch {
      renderFrame = null;
    }

    if (soundEnabledRef.current) {
      try {
        playSceneFxSound(fxTrigger.kind);
      } catch {
        // ignore
      }
    }

    let rafId = 0;
    let running = true;
    const startTime = performance.now();

    const tick = (now: number) => {
      if (!running) return;
      const elapsed = (now - startTime) / 1000;
      try {
        if (ctx) {
          ctx.clearRect(0, 0, width, height);
          if (renderFrame && elapsed < durationSec) {
            renderFrame(ctx, elapsed, width, height);
          }
        }
        if (canvas) {
          const fadeIn = clamp(elapsed / 0.14, 0, 1);
          const fadeOut = elapsed > durationSec - fadeOutSec
            ? clamp((durationSec - elapsed) / fadeOutSec, 0, 1)
            : 1;
          canvas.style.opacity = (fadeIn * fadeOut).toFixed(3);
        }
      } catch {
        // ignore draw errors
      }

      if (elapsed < durationSec + 0.05) {
        rafId = requestAnimationFrame(tick);
      }
    };

    rafId = requestAnimationFrame(tick);
    window.addEventListener('resize', resize);

    const timerId = window.setTimeout(() => {
      try {
        clearFx();
      } catch {
        // ignore
      }
    }, durationMs);

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      window.removeEventListener('resize', resize);
      if (canvas) canvas.style.opacity = '';
    };
  }, [fxTrigger, clearFx, reduced]);

  if (!fxTrigger) return null;

  const meta = FX_META[fxTrigger.kind] ?? FX_META.moon;
  const durationMs = getDurationMs(fxTrigger.kind, reduced);

  return (
    <div
      className="fixed inset-0 z-[70] pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: meta.ambient }}
      />
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 block h-full w-full"
      />
      {fxTrigger.text && (
        <div className="pointer-events-none absolute inset-x-0 top-[22%] flex justify-center px-4">
          <div
            key={fxTrigger.id}
            className="fx-banner-animate relative flex items-center gap-3.5 rounded-full border border-[#c69a3b]/70 px-6 py-2.5 shadow-2xl backdrop-blur-md sm:gap-4 sm:px-8 sm:py-3"
            style={{
              animationDuration: `${durationMs}ms`,
              background:
                'linear-gradient(135deg, rgba(255, 252, 242, 0.95) 0%, rgba(249, 238, 210, 0.94) 100%)',
              boxShadow: `0 12px 34px -10px rgba(40, 28, 8, 0.35), 0 0 34px -4px ${meta.bannerGlow}, inset 0 0 0 1px rgba(255, 255, 255, 0.75)`,
            }}
          >
            <span
              className="h-px w-6 sm:w-9"
              style={{
                background: 'linear-gradient(90deg, transparent, #b8862d)',
              }}
            />
            <span className="font-serif text-lg font-semibold tracking-[0.22em] text-[#3d2906] sm:text-2xl">
              {fxTrigger.text}
            </span>
            <span
              className="h-px w-6 sm:w-9"
              style={{
                background: 'linear-gradient(270deg, transparent, #b8862d)',
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
