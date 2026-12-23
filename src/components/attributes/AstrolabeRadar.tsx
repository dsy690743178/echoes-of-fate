import { ATTRIBUTE_META, ATTRIBUTE_ORDER, SOFT_CAP } from '../../engine/attributes';
import type { Attributes } from '../../types';
import { useAnimatedNumbers } from '../../hooks/useAnimatedNumbers';

interface AstrolabeRadarProps {
  attributes: Attributes;
  bonus: Attributes;
}

const SCALE_MAX = 12;

export default function AstrolabeRadar({ attributes, bonus }: AstrolabeRadarProps) {
  const targets = ATTRIBUTE_ORDER.map((k) => attributes[k]);
  const animated = useAnimatedNumbers(targets);

  const cx = 155;
  const cy = 146;
  const radius = 96;
  const angleFor = (i: number) => ((-90 + i * 60) * Math.PI) / 180;

  const pointAt = (i: number, value: number, maxR = radius) => {
    const a = angleFor(i);
    const r = (Math.min(value, SCALE_MAX) / SCALE_MAX) * maxR;
    return { x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r };
  };

  const ringPolygon = (ratio: number) =>
    ATTRIBUTE_ORDER.map((_, i) => {
      const a = angleFor(i);
      return `${(cx + Math.cos(a) * radius * ratio).toFixed(2)},${(cy + Math.sin(a) * radius * ratio).toFixed(2)}`;
    }).join(' ');

  const dataPoints = animated
    .map((v, i) => {
      const p = pointAt(i, v);
      return `${p.x.toFixed(2)},${p.y.toFixed(2)}`;
    })
    .join(' ');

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

        {/* 外圈星轨刻度 */}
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

        {/* 六维网格 */}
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

        {/* 轴线与标签 */}
        {ATTRIBUTE_ORDER.map((k, i) => {
          const a = angleFor(i);
          const end = pointAt(i, SCALE_MAX);
          const lx = cx + Math.cos(a) * (radius + 40);
          const ly = cy + Math.sin(a) * (radius + 38);
          const total = attributes[k];
          const overCap = total >= SOFT_CAP;
          return (
            <g key={k}>
              <line x1={cx} y1={cy} x2={end.x} y2={end.y} stroke="rgba(148,163,184,0.22)" strokeWidth="0.8" />
              <text
                x={lx}
                y={ly - 3}
                textAnchor="middle"
                className="fill-slate-200 text-[12px] font-medium"
              >
                {ATTRIBUTE_META[k].label}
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

        {/* 数据多边形 */}
        <polygon points={dataPoints} fill="url(#radarFill)" stroke="#d4af37" strokeWidth="1.8" filter="url(#radarGlow)" />

        {/* 顶点光点 */}
        {animated.map((v, i) => {
          const p = pointAt(i, v);
          const k = ATTRIBUTE_ORDER[i];
          const isBonus = bonus[k] > 0;
          return (
            <g key={k}>
              <circle cx={p.x} cy={p.y} r={isBonus ? 6 : 4.5} fill={ATTRIBUTE_META[k].color} opacity="0.22" />
              <circle cx={p.x} cy={p.y} r={isBonus ? 3.4 : 2.6} fill={isBonus ? '#f3d98b' : '#f8fafc'} />
            </g>
          );
        })}

        <circle cx={cx} cy={cy} r="3" fill="#d4af37" opacity="0.8" />
      </svg>
    </div>
  );
}
