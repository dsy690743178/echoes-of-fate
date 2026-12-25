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
  /** 精简模式：取消最小高度与 h-full 拉伸，卡片高度完全贴合内容，消除底部留白 */
  concise?: boolean;
  onClick?: () => void;
}

export default function TalentCard({
  talent,
  index,
  drawKey,
  selected = false,
  selectable = false,
  compact = false,
  concise = false,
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
  const curse = Boolean(talent.curse);
  const stillbirth = Boolean(talent.effects.tags?.includes('stillbirth'));
  const borderColor = selected ? r.accent : stillbirth ? 'rgba(192,132,252,0.7)' : curse ? 'rgba(244,63,94,0.5)' : r.border;
  const glowColor = stillbirth ? 'rgba(192,132,252,0.5)' : curse ? 'rgba(244,63,94,0.38)' : r.glow;

  return (
    <motion.button
      type="button"
      key={`${drawKey}-${index}-${talent.id}`}
      initial={concise ? { opacity: 0 } : { opacity: 0, rotateY: -85, y: 16 }}
      animate={concise ? { opacity: 1 } : { opacity: 1, rotateY: 0, y: 0 }}
      transition={{ delay: concise ? index * 0.02 : index * 0.045, duration: concise ? 0.18 : 0.45, ease: [0.22, 1, 0.36, 1] }}
      whileHover={selectable && !concise ? { y: -4 } : undefined}
      onClick={onClick}
      disabled={!selectable}
      style={{
        transformPerspective: 900,
        borderColor,
        boxShadow: selected
          ? `0 0 26px -4px ${glowColor}, inset 0 1px 0 rgba(255,255,255,0.14), 0 0 0 1px ${r.accent}`
          : `0 0 20px -8px ${glowColor}, inset 0 1px 0 rgba(255,255,255,0.06)`,
      }}
      className={`group relative flex w-full flex-col overflow-hidden rounded-2xl border bg-gradient-to-b from-slate-900/90 to-slate-950/95 text-left transition-opacity ${
        concise
          ? 'min-h-0 h-auto p-3'
          : `h-full p-3 sm:p-3.5 ${compact ? 'min-h-[166px]' : 'min-h-[192px]'}`
      } ${selectable ? 'cursor-pointer' : 'cursor-default opacity-95'}`}
    >
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-16 opacity-40"
        style={{
          background: `radial-gradient(ellipse at 50% 0%, ${curse ? glowColor : r.glow}, transparent 70%)`,
        }}
      />

      <div className="relative flex items-center justify-between gap-1.5">
        {curse ? (
          <span className="flex items-center gap-1.5">
            <span
              className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                stillbirth
                  ? 'border-purple-400/60 bg-purple-950/80 text-purple-200'
                  : 'border-rose-400/50 bg-rose-950/70 text-rose-300'
              }`}
            >
              {stillbirth ? '劫命 · 早夭' : '凶签'}
            </span>
            {!concise && <span className="text-[10px] text-slate-500">{r.label}</span>}
          </span>
        ) : (
          <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${r.badgeClass}`}>{r.label}</span>
        )}
        {selected ? (
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gold text-slate-950 shadow">
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          </span>
        ) : talent.crossWorldKey ? (
          <MoonStar className="h-3.5 w-3.5 text-purple-300/70" />
        ) : null}
      </div>

      <h3 className={`relative font-serif font-semibold tracking-wider ${concise ? 'mt-1.5 text-base' : `mt-2 ${compact ? 'text-lg' : 'text-base sm:text-lg'}`} ${r.textClass}`}>
        {talent.name}
      </h3>

      <div className={`relative flex flex-wrap gap-1 ${concise ? 'mt-1' : 'mt-1.5'}`}>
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
        {talent.effects.freePoints ? (
          <span
            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
              talent.effects.freePoints > 0 ? 'bg-gold/10 text-gold-light' : 'bg-rose-500/10 text-rose-300'
            }`}
          >
            自由点 {talent.effects.freePoints > 0 ? `+${talent.effects.freePoints}` : talent.effects.freePoints}
          </span>
        ) : null}
      </div>

      <p className={`relative font-sans leading-relaxed text-slate-300 ${concise ? 'mt-1.5 line-clamp-2 text-xs' : `mt-1.5 ${compact ? 'line-clamp-3 text-xs' : 'line-clamp-3 sm:line-clamp-2 text-xs'}`}`}>
        {talent.description}
      </p>

      {talent.flavor && (
        <p className={`detail-note relative font-serif text-[10px] italic text-slate-500 ${concise ? 'hidden' : 'mt-auto line-clamp-1 pt-1'}`}>
          「{talent.flavor}」
        </p>
      )}
    </motion.button>
  );
}
