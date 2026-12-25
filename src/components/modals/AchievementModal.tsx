import { useState } from 'react';
import { Award, Lock, MoonStar, Sparkles } from 'lucide-react';
import { ACHIEVEMENTS } from '../../data/achievements';
import type { AchievementCategory } from '../../types';
import { useGameStore } from '../../store/useGameStore';
import Modal from './Modal';

const FILTERS: { key: AchievementCategory | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'mortal', label: '凡尘' },
  { key: 'cross', label: '跨世' },
  { key: 'xiuxian', label: '仙途' },
  { key: 'saga', label: '长卷收集册' },
  { key: 'hidden', label: '隐秘' },
];

const CATEGORY_LABEL: Record<AchievementCategory, string> = {
  mortal: '凡尘',
  cross: '跨世',
  xiuxian: '仙途',
  saga: '长卷',
  hidden: '隐秘',
};

export default function AchievementModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [filter, setFilter] = useState<AchievementCategory | 'all'>('all');
  const realAchievements = useGameStore((s) => s.meta.achievements);

  const list = ACHIEVEMENTS.filter((a) => (filter === 'all' ? true : a.category === filter));
  const unlockedCount = ACHIEVEMENTS.filter((a) => realAchievements.includes(a.id)).length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="成就图鉴"
      subtitle="铭刻每一世的高光与不甘 · 未竟之事只留一线模糊提示"
      maxWidth="max-w-4xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-xl px-3 py-1.5 text-xs transition ${
                filter === f.key
                  ? 'bg-gold/20 text-gold-light border border-gold/40'
                  : 'border border-transparent bg-slate-900/50 text-slate-400 hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-slate-400">
          已点亮 <span className="font-mono font-bold text-gold-light">{unlockedCount}</span> / {ACHIEVEMENTS.length} 枚星印
          <span className="ml-2 text-gold-light/80">
            长卷收集{' '}
            <span className="font-mono font-bold">
              {ACHIEVEMENTS.filter((a) => a.category === 'saga' && realAchievements.includes(a.id)).length}
            </span>{' '}
            / {ACHIEVEMENTS.filter((a) => a.category === 'saga').length}
          </span>
        </span>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {list.map((a) => {
          const unlocked = realAchievements.includes(a.id);
          const secretLocked = a.secret && !unlocked;
          return (
            <div
              key={a.id}
              className={`relative flex flex-col rounded-2xl border p-4 transition ${
                unlocked
                  ? 'border-gold/40 bg-gradient-to-br from-gold/[0.1] to-slate-950/80'
                  : secretLocked
                    ? 'border-purple-400/20 bg-gradient-to-br from-purple-950/25 to-slate-950/80'
                    : 'border-white/[0.07] bg-slate-950/50'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border ${
                    unlocked
                      ? 'border-gold/50 bg-gold/20 text-gold-light'
                      : secretLocked
                        ? 'border-purple-400/30 bg-purple-500/10 text-purple-300'
                        : 'border-slate-700/80 bg-slate-900 text-slate-500'
                  }`}
                >
                  {unlocked ? (
                    <Award className="h-5 w-5" />
                  ) : secretLocked ? (
                    <MoonStar className="h-5 w-5" />
                  ) : (
                    <Lock className="h-4 w-4" />
                  )}
                </div>
                <span className="rounded-md border border-white/10 px-2 py-0.5 text-[10px] text-slate-400">
                  {CATEGORY_LABEL[a.category]}
                </span>
              </div>

              <h3
                className={`mt-3 font-serif text-base font-semibold tracking-widest ${
                  unlocked ? 'text-gold-light' : secretLocked ? 'text-purple-200/80' : 'text-slate-300'
                }`}
              >
                {secretLocked ? '???' : a.title}
              </h3>
              <p className={`mt-1.5 text-xs leading-relaxed ${secretLocked ? 'text-purple-200/60' : 'text-slate-400'}`}>
                {a.hint}
              </p>

              <div className="mt-auto flex items-center gap-1 pt-3 text-[11px]">
                {unlocked ? (
                  <span className="flex items-center gap-1 text-gold-light/90">
                    <Sparkles className="h-3 w-3" />
                    已点亮
                  </span>
                ) : (
                  <span className="detail-note text-slate-500">未竟 · 缘法未到</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}
