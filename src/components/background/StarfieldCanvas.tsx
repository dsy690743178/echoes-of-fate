import { useEffect, useRef } from 'react';

interface Star {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  hue: 'gold' | 'cyan' | 'white';
}

const COLORS: Record<Star['hue'], string> = {
  gold: '212, 175, 55',
  cyan: '62, 198, 192',
  white: '226, 232, 240',
};

export default function StarfieldCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let rafId = 0;
    let running = true;
    let pool: Star[] = [];

    const buildPool = () => {
      const isMobile = width < 768;
      const count = isMobile ? 38 : 86;
      pool = Array.from({ length: count }, (_, i) => ({
        x: Math.random() * width,
        y: Math.random() * height,
        r: Math.random() * 1.4 + 0.4,
        vx: (Math.random() - 0.5) * 0.08,
        vy: -Math.random() * 0.12 - 0.03,
        alpha: Math.random() * 0.5 + 0.2,
        phase: i * 0.7 + Math.random() * 3,
        hue: i % 7 === 0 ? 'gold' : i % 5 === 0 ? 'cyan' : 'white',
      }));
    };

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      buildPool();
    };

    let lastTime = performance.now();
    const draw = (now: number) => {
      if (!running) return;
      const dt = Math.min((now - lastTime) / 16.67, 3);
      lastTime = now;
      ctx.clearRect(0, 0, width, height);

      for (const s of pool) {
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.phase += 0.015 * dt;
        if (s.y < -5) s.y = height + 5;
        if (s.x < -5) s.x = width + 5;
        if (s.x > width + 5) s.x = -5;

        const twinkle = 0.65 + 0.35 * Math.sin(s.phase);
        const a = s.alpha * twinkle;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${COLORS[s.hue]}, ${a.toFixed(3)})`;
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      if (document.hidden) {
        running = false;
        cancelAnimationFrame(rafId);
      } else if (!running) {
        running = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(draw);
      }
    };

    resize();
    rafId = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      running = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <canvas ref={canvasRef} className="starfield-bg absolute inset-0" />
      <svg
        className="absolute left-1/2 top-1/3 h-[720px] w-[720px] -translate-x-1/2 -translate-y-1/2 opacity-[0.13] sm:h-[980px] sm:w-[980px]"
        viewBox="0 0 600 600"
        fill="none"
      >
        <g className="origin-center animate-[spin_180s_linear_infinite]">
          <circle cx="300" cy="300" r="280" stroke="#d4af37" strokeWidth="0.8" strokeDasharray="3 6" />
          <circle cx="300" cy="300" r="262" stroke="#3ec6c0" strokeWidth="0.6" />
          <circle cx="300" cy="300" r="210" stroke="#d4af37" strokeWidth="0.5" strokeDasharray="12 8" />
          {Array.from({ length: 24 }).map((_, i) => {
            const angle = (i * 15 * Math.PI) / 180;
            return (
              <line
                key={i}
                x1={300 + Math.cos(angle) * 210}
                y1={300 + Math.sin(angle) * 210}
                x2={300 + Math.cos(angle) * 280}
                y2={300 + Math.sin(angle) * 280}
                stroke="#d4af37"
                strokeWidth="0.6"
                opacity="0.6"
              />
            );
          })}
        </g>
        <g className="origin-center animate-[spin_120s_linear_infinite_reverse]">
          <polygon
            points="300,90 482,195 482,405 300,510 118,405 118,195"
            stroke="#3ec6c0"
            strokeWidth="0.7"
          />
          <polygon
            points="300,130 448,216 448,384 300,470 152,384 152,216"
            stroke="#d4af37"
            strokeWidth="0.5"
          />
        </g>
      </svg>
    </div>
  );
}
