import { motion } from 'framer-motion';
import { Check, MoonStar, Sparkles } from 'lucide-react';
import type { AttributeKey, TalentDef } from '../../types';
import { ATTRIBUTE_META } from '../../engine/attributes';
import { RARITY_META } from '../../data/talents';

interface TalentCardProps {
  talent: TalentDef | null;
  index: number;
  drawKey: number | string;
  selected?: boolean;
  selectable?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

export default function TalentCard({
  talent,
  index,
  drawKey,
  selected = false,
  selectable = false,
  compact = false,
  onClick,
}: TalentCardProps) {
  if (!talent) {
    return (
      <div className="flex h-full min-h-[192px] flex-col items-center justify-center rounded-2xl border border-dashed border-gold/20 bg-slate-950/30 p-4 text-center">
        <Sparkles className="h-5 w-5 text-gold/40" />
        <p className="mt-2 font-serif text-sm tracking-widest text-slate-500">待启星签</p>
      </div>
    );
  }

  const r = RARITY_META[talent.rarity];
  const attrEntries = Object.entries(talent.effects.attributes ?? {}) as [AttributeKey, number][];
  const waiver = talent.effects.tags?.includes('death_waiver') || talent.effects.tags?.includes('soul_echo');

  return (
    <motion.button
      type="button"
      key={`${drawKey}-${index}-${talent.id}`}
      initial={{ opacity: 0, rotateY: -85, y: 16 }}
      animate={{ opacity: 1, rotateY: 0, y: 0 }}
      transition={{ delay: index * 0.045, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      whileHover={selectable ? { y: -4 } : undefined}
      onClick={onClick}
      disabled={!selectable}
      style={{
        transformPerspective: 900,
        borderColor: selected ? r.accent : r.border,
        boxShadow: selected
          ? `0 0 26px -4px ${r.glow}, inset 0 1px 0 rgba(255,255,255,0.14), 0 0 0 1px ${r.accent}`
          : `0 0 20px -8px ${r.glow}, inset 0 1px 0 rgba(255,255,255,0.06)`,
      }}
      className={`group relative flex h-full w-full flex-col overflow-hidden rounded-2xl border bg-gradient-to-b from-slate-900/90 via-slate-950/90 to-slate-950/95 p-3 sm:p-3.5 text-left transition-opacity ${
        compact ? 'min-h-[166px]' : 'min-h-[192px]'
      } ${selectable ? 'cursor-pointer' : 'cursor-default opacity-95'}`}
    >
      {/* 顶部稀有度光晕 */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-40"
        style={{ background: `radial-gradient(ellipse at 50% 0%, ${r.glow}, transparent 70%)` }}
      />

      <div className="relative flex items-center justify-between">
        <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${r.badgeClass}`}>{r.label}</span>
        {selected ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold text-slate-950 shadow">
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
        ) : talent.crossWorldKey ? (
          <MoonStar className="h-3.5 w-3.5 text-purple-300/70" />
        ) : null}
      </div>

      <h3 className={`relative mt-2 font-serif ${compact ? 'text-lg' : 'text-base sm:text-lg'} font-semibold tracking-wider ${r.textClass}`}>
        {talent.name}
      </h3>

      <div className="relative mt-1.5 flex flex-wrap gap-1">
        {attrEntries.map(([k, v]) => (
          <span
            key={k}
            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
              v > 0 ? 'bg-gold/10 text-gold-light' : 'bg-rose-500/10 text-rose-300'
            }`}
          >
            {ATTRIBUTE_META[k].label} {v > 0 ? `+${v}` : v}
          </span>
        ))}
        {waiver && (
          <span className="rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">护命</span>
        )}
      </div>

      <p className={`relative mt-1.5 ${compact ? 'line-clamp-3 text-xs' : 'line-clamp-3 sm:line-clamp-2 text-xs'} leading-relaxed text-slate-300`}>
        {talent.description}
      </p>

      {talent.flavor && (
        <p className="relative mt-auto line-clamp-1 pt-1 font-serif text-[10px] italic text-slate-500">
          「{talent.flavor}」
        </p>
      )}
    </motion.button>
  );
}
