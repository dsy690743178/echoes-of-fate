import { ChevronRight, MoonStar } from 'lucide-react';
import { motion } from 'framer-motion';
import { useGameStore } from '../../store/useGameStore';

export const BOX_REQUIRED_CAUSALITY = 50;
export const BOX_REQUIRED_MARKS = 3;

export default function MoonlightBoxCard() {
  const causality = useGameStore((s) => s.meta.causality);
  const marks = useGameStore((s) => s.meta.reincarnationMarks);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const progress = Math.min(100, Math.round(((causality / BOX_REQUIRED_CAUSALITY + marks / BOX_REQUIRED_MARKS) / 2) * 100));

  return (
    <button
      type="button"
      onClick={() => setActiveModal('box')}
      className="glass-panel group relative w-full overflow-hidden p-4 text-left transition hover:border-spirit/45"
    >
      <div className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full bg-spirit/15 blur-2xl transition group-hover:bg-spirit/25" />
      <div className="relative flex items-center justify-between">
        <div className="flex items-center gap-2">
          <MoonStar className="h-4 w-4 text-spirit" />
          <h3 className="font-serif text-base font-semibold tracking-widest text-slate-100">月光宝盒</h3>
        </div>
        <ChevronRight className="h-4 w-4 text-slate-500 transition group-hover:translate-x-0.5 group-hover:text-spirit" />
      </div>

      <div className="relative mt-3 flex items-center gap-3">
        {/* 微缩星盘宝盒 */}
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
          <motion.svg
            viewBox="0 0 64 64"
            className="absolute inset-0 h-full w-full"
            animate={{ rotate: 360 }}
            transition={{ duration: 90, repeat: Infinity, ease: 'linear' }}
          >
            <circle cx="32" cy="32" r="29" fill="none" stroke="rgba(62,198,192,0.35)" strokeWidth="1" strokeDasharray="3 3" />
            <polygon points="32,6 54,19 54,45 32,58 10,45 10,19" fill="rgba(62,198,192,0.06)" stroke="rgba(212,175,55,0.45)" strokeWidth="1" />
          </motion.svg>
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-gold/40 bg-gradient-to-br from-spirit/30 to-indigo-950 shadow-[0_0_16px_rgba(62,198,192,0.35)]">
            <span className="font-serif text-base font-bold text-gold-light">匣</span>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-spirit">首卷星位 · 已点亮</span>
            <span className="text-[11px] text-slate-400">余星未照见</span>
          </div>
          <p className="mt-1 font-serif text-sm font-semibold text-gold-light">修仙残卷</p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div className="h-full rounded-full bg-gradient-to-r from-spirit to-gold" style={{ width: `${Math.max(progress, 4)}%` }} />
          </div>
        </div>
      </div>

      <p className="relative mt-2.5 text-[11px] text-slate-400">
        轮回印记 {marks} / {BOX_REQUIRED_MARKS} · 因果 {causality} / {BOX_REQUIRED_CAUSALITY}
      </p>
    </button>
  );
}
