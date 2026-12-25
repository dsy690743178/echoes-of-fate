import { useState } from 'react';
import { Lock, MoonStar } from 'lucide-react';
import { RARITY_META, TALENTS } from '../../data/talents';
import type { Rarity } from '../../types';
import { useGameStore } from '../../store/useGameStore';
import TalentCard from '../talents/TalentCard';
import Modal from './Modal';

const FILTERS: { key: Rarity | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'common', label: '普通' },
  { key: 'rare', label: '稀有' },
  { key: 'epic', label: '史诗' },
  { key: 'legendary', label: '传说' },
  { key: 'hidden', label: '隐藏' },
];

export default function TalentCodexModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [filter, setFilter] = useState<Rarity | 'all'>('all');
  const unlockedHidden = useGameStore((s) => s.meta.unlockedTalents);
  const equipHiddenTalentStart = useGameStore((s) => s.equipHiddenTalentStart);

  const list = TALENTS.filter((t) => (filter === 'all' ? true : t.rarity === filter));
  const totalHidden = TALENTS.filter((t) => t.rarity === 'hidden').length;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="天赋图鉴"
      subtitle="众生禀赋万象 · 隐藏命格需于轮回因果中逐一唤醒"
      maxWidth="max-w-5xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className={`rounded-xl border px-3 py-1.5 text-xs transition ${
                filter === f.key
                  ? 'border-gold/40 bg-gold/20 text-gold-light'
                  : 'border-transparent bg-slate-900/50 text-slate-400 hover:text-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full border border-purple-400/30 bg-purple-500/10 px-2.5 py-1 text-purple-200">
            隐藏命格已觉醒 <span className="font-mono font-bold text-gold-light">{unlockedHidden.length}</span> / {totalHidden}
          </span>
          <span className="detail-note text-slate-500">共收录 {TALENTS.length} 枚原创天赋</span>
        </div>
      </div>

      {unlockedHidden.length > 0 && (
        <p className="mt-3 rounded-xl border border-purple-400/25 bg-purple-500/[0.06] px-3.5 py-2 text-xs text-purple-200">
          已觉醒 {unlockedHidden.length} 枚隐藏天赋：点击对应星签可携入下一世首签，再择两枚即可推演。
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {list.map((t, i) => {
          const isHiddenLocked = t.rarity === 'hidden' && !unlockedHidden.includes(t.id);
          if (isHiddenLocked) {
            return (
              <div
                key={t.id}
                className="relative flex h-[164px] flex-col items-center justify-center rounded-2xl border border-purple-400/30 bg-gradient-to-b from-purple-950/30 to-slate-950/90 p-4 text-center"
                style={{ boxShadow: '0 0 24px -10px rgba(192,132,252,0.25)' }}
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-full border border-purple-400/30 bg-purple-500/10 text-purple-300">
                  <Lock className="h-4 w-4" />
                </div>
                <p className="mt-2.5 font-serif text-base font-semibold tracking-[0.2em] text-purple-200/90">???</p>
                <p className="mt-1.5 line-clamp-2 text-[11px] leading-relaxed text-purple-200/60">{t.unlockHint}</p>
                <span className="absolute right-3 top-3 text-purple-300/60">
                  <MoonStar className="h-3.5 w-3.5" />
                </span>
              </div>
            );
          }
          const isUnlockedHidden = t.rarity === 'hidden' && unlockedHidden.includes(t.id);
          if (isUnlockedHidden) {
            return (
              <div key={t.id} className="flex flex-col gap-1.5">
                <TalentCard
                  talent={t}
                  index={i}
                  drawKey={`codex-${filter}`}
                  selectable
                  onClick={() => equipHiddenTalentStart(t.id)}
                  compact
                />
                <span className="text-center text-[11px] text-purple-200/90">点击携入下一世首签</span>
              </div>
            );
          }
          return (
            <TalentCard
              key={t.id}
              talent={t}
              index={i}
              drawKey={`codex-${filter}`}
              selectable={false}
              compact
            />
          );
        })}
      </div>

      {filter !== 'hidden' && (
        <p className="detail-note mt-4 text-center text-[11px] text-slate-500">
          <span style={{ color: RARITY_META.hidden.accent }}>绛紫星纹</span> 标记的天赋带有不易察觉的前世气息，勿忘留意。
        </p>
      )}
    </Modal>
  );
}
