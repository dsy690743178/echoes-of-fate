import { ATTRIBUTE_META, ATTRIBUTE_ORDER, SOFT_CAP } from '../../engine/attributes';
import { useAnimatedNumbers } from '../../hooks/useAnimatedNumbers';
import type { SimAttributes } from '../../types';

interface AstrolabeRadarProps {
  attributes: SimAttributes;
  bonus?: Record<string, number>;
  keys?: string[];
  labels?: Record<string, string>;
  colors?: Record<string, string>;
  scaleMax?: number;
}

export default function AstrolabeRadar({ attributes, bonus = {}, keys, labels, colors, scaleMax = 12 }: AstrolabeRadarProps) {
  const axisKeys = keys ?? ATTRIBUTE_ORDER;
  const n = axisKeys.length;
  const targets = axisKeys.map((k) => attributes[k] ?? 0);
  const animated = useAnimatedNumbers(targets);

  const cx = 155;
  const cy = 146;
  const radius = 96;
  const angleFor = (i: number) => ((-90 + (i * 360) / n) * Math.PI) / 180;

  const pointAt = (i: number, value: number, maxR = radius) => {
    const a = angleFor(i);
    const r = (Math.min(value, scaleMax) / scaleMax) * maxR;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  };

  const ringPolygon = (ratio: number) =>
    axisKeys
      .map((_, i) => {
        const a = angleFor(i);
        return `${(cx + Math.cos(a) * radius * ratio).toFixed(2)},${(cy + Math.sin(a) * radius * ratio).toFixed(2)}`;
      })
      .join(' ');

  const dataPoints = animated
    .map((v, i) => {
      const p = pointAt(i, v);
      return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
    })
    .join(' ');

  const labelOf = (k: string) => labels?.[k] ?? ATTRIBUTE_META[k as keyof typeof ATTRIBUTE_META]?.label ?? k;
  const colorOf = (k: string) =>
    colors?.[k] ?? ATTRIBUTE_META[k as keyof typeof ATTRIBUTE_META]?.color ?? '#d4af37';

  return (
    <div className="relative mx-auto w-full max-w-[330px] select-none">
      <svg viewBox="0 0 310 292" className="w-full overflow-visible">
        <defs>
          <linearGradient id="radarFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3ec6c0" stopOpacity="0.38" />
            <stop offset="55%" stopColor="#d4af37" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#a855f7" stopOpacity="0.28" />
          </linearGradient>
          <filter id="radarGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        <circle cx={cx} cy={cy} r={radius + 18} fill="none" stroke="rgba(212,175,55,0.14)" strokeWidth="0.8" />
        <circle
          cx={cx}
          cy={cy}
          r={radius + 22}
          fill="none"
          stroke="rgba(212,175,55,0.18)"
          strokeWidth="0.7"
          strokeDasharray="2 5"
        />
        {Array.from({ length: 36 }).map((_, i) => {
          const a = ((i * 10 - 90) * Math.PI) / 180;
          const r1 = radius + 18;
          const r2 = i % 6 === 0 ? radius + 25 : radius + 21;
          return (
            <line
              key={i}
              x1={cx + Math.cos(a) * r1}
              y1={cy + Math.sin(a) * r1}
              x2={cx + Math.cos(a) * r2}
              y2={cy + Math.sin(a) * r2}
              stroke="rgba(212,175,55,0.35)"
              strokeWidth="0.8"
            />
          );
        })}

        {[0.25, 0.5, 0.75, 1].map((r) => (
          <polygon
            key={r}
            points={ringPolygon(r)}
            fill={r === 1 ? 'rgba(212,175,55,0.02)' : 'none'}
            stroke="rgba(212,175,55,0.18)"
            strokeWidth={r === 1 ? 1.2 : 0.8}
            strokeDasharray={r === 0.5 ? '3 3' : undefined}
          />
        ))}

        {axisKeys.map((k, i) => {
          const a = angleFor(i);
          const end = pointAt(i, scaleMax);
          const lx = cx + Math.cos(a) * (radius + 40);
          const ly = cy + Math.sin(a) * (radius + 38);
          const total = attributes[k] ?? 0;
          const overCap = total >= SOFT_CAP;
          return (
            <g key={k}>
              <line x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="rgba(148,163,184,0.22)" strokeWidth="0.8" />
              <text x={lx} y={ly - 3} textAnchor="middle" className="fill-slate-200 text-[12px] font-medium">
                {labelOf(k)}
              </text>
              <text
                x={lx}
                y={ly + 13}
                textAnchor="middle"
                className={overCap ? 'fill-gold-light text-[12px] font-bold' : 'fill-spirit text-[12px] font-semibold'}
              >
                {total}
              </text>
            </g>
          );
        })}

        <polygon points={dataPoints} fill="url(#radarFill)" stroke="#d4af37" strokeWidth="1.8" filter="url(#radarGlow)" />

        {animated.map((v, i) => {
          const p = pointAt(i, v);
          const k = axisKeys[i];
          const isBonus = (bonus[k] ?? 0) > 0;
          return (
            <g key={k}>
              <circle cx={p.x} cy={p.y} r={isBonus ? 6 : 4.5} fill={colorOf(k)} opacity="0.22" />
              <circle cx={p.x} cy={p.y} r={isBonus ? 3.4 : 2.6} fill={isBonus ? '#f3d98b' : '#f8fafc'} />
            </g>
          );
        })}

        <circle cx={cx} cy={cy} r="3" fill="#d4af37" opacity="0.8" />
      </svg>
    </div>
  );
}
