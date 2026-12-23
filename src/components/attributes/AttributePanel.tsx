import { useState } from 'react';
import { Minus, Plus, RotateCcw, SlidersHorizontal, CornerDownLeft } from 'lucide-react';
import {
  ATTRIBUTE_META,
  ATTRIBUTE_ORDER,
  FREE_SINGLE_CAP,
  FREE_TOTAL,
  INNATE_SINGLE_CAP,
  SOFT_CAP,
  sumAttributes,
} from '../../engine/attributes';
import { useGameStore } from '../../store/useGameStore';
import { getDailySeedCode } from '../../engine/rng';
import type { Attributes } from '../../types';

const BAR_MAX = 14;
const SHORT_HINT: Record<string, string> = {
  looks: '社交 · 机遇',
  intelligence: '学业 · 科研',
  constitution: '健康 · 寿元',
  family: '资源 · 起点',
  luck: '奇遇 · 转机',
  insight: '领悟 · 仙缘',
};

export default function AttributePanel({ finalAttributes }: { finalAttributes: Attributes }) {
  const innate = useGameStore((s) => s.innate);
  const bonus = useGameStore((s) => s.bonus);
  const changeBonus = useGameStore((s) => s.changeBonus);
  const resetBonus = useGameStore((s) => s.resetBonus);
  const applySeed = useGameStore((s) => s.applySeed);
  const selectedIds = useGameStore((s) => s.selectedTalents);
  const [seedInput, setSeedInput] = useState('');

  const freeUsed = sumAttributes(bonus);
  const freeLeft = FREE_TOTAL - freeUsed;

  const submitSeed = (value: string) => {
    if (!value.trim()) return;
    applySeed(value);
    setSeedInput('');
  };

  return (
    <section className="glass-panel flex h-full flex-col p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-gold" />
          <h2 className="font-serif text-lg font-semibold tracking-widest text-slate-100">属性分配</h2>
          <span className="hidden text-xs text-slate-500 md:inline">天生十点 + 自由十点</span>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="rounded-lg border border-slate-700/70 bg-slate-900/60 px-3 py-1 text-xs text-slate-300">
            自由余点 <FreePointsBadge value={freeLeft} highlight={freeLeft > 0} />
          </div>
          <button
            type="button"
            onClick={resetBonus}
            disabled={freeUsed === 0}
            className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/60 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-gold/40 hover:text-gold-light disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" />
            重置
          </button>
        </div>
      </div>

      <div className="mt-3 space-y-2">
        {ATTRIBUTE_ORDER.map((key) => {
          const meta = ATTRIBUTE_META[key];
          const total = finalAttributes[key];
          const b = bonus[key];
          const talentDelta = total - innate[key] - b;
          const canMinus = b > 0;
          const canPlus = freeLeft > 0 && b < FREE_SINGLE_CAP;
          const overSoft = total >= SOFT_CAP;
          const freePct = Math.min((b / BAR_MAX) * 100, 100);
          const innatePct = Math.min((innate[key] / BAR_MAX) * 100, 100 - freePct);
          const talentPct = Math.min((Math.max(talentDelta, 0) / BAR_MAX) * 100, Math.max(0, 100 - freePct - innatePct));

          return (
            <div
              key={key}
              title={meta.hint}
              className="rounded-xl border border-white/[0.05] bg-white/[0.02] px-3 py-2 transition hover:border-gold/20 hover:bg-white/[0.035]"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-100">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: meta.color }} />
                      {meta.label}
                    </span>
                    <span className="text-[11px] text-slate-500">{SHORT_HINT[key]}</span>
                    {overSoft && (
                      <span
                        title={`软上限 ${SOFT_CAP} 已破：触发特殊命格标签`}
                        className="rounded border border-gold/40 bg-gold/15 px-1.5 text-[10px] font-medium text-gold-light"
                      >
                        破限·{meta.softCapNote}
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[10px] leading-tight text-slate-500">
                    天生 <span className="text-slate-300">{innate[key]}</span>
                    {b > 0 && (
                      <>
                        {' '}· 自由 <span className="text-gold-light">+{b}</span>
                      </>
                    )}
                    {talentDelta !== 0 && (
                      <>
                        {' '}· 天赋{' '}
                        <span className={talentDelta > 0 ? 'text-spirit' : 'text-rose-300'}>
                          {talentDelta > 0 ? `+${talentDelta}` : talentDelta}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <div
                    className={`w-8 text-center font-mono text-xl font-bold ${
                      overSoft ? 'text-gold-light' : 'text-slate-50'
                    }`}
                  >
                    {total}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`减少${meta.label}`}
                      disabled={!canMinus}
                      onClick={() => changeBonus(key, -1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-600/60 bg-slate-900/70 text-slate-200 transition hover:border-gold/50 hover:text-gold-light active:scale-90 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label={`增加${meta.label}`}
                      disabled={!canPlus}
                      onClick={() => changeBonus(key, 1)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold/40 bg-gold/15 text-gold-light transition hover:bg-gold/25 active:scale-90 disabled:cursor-not-allowed disabled:opacity-30"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-1.5 flex h-1 w-full overflow-hidden rounded-full bg-slate-800/80">
                <div className="h-full bg-slate-400/60 transition-all duration-300" style={{ width: `${innatePct}%` }} />
                <div className="h-full bg-gold transition-all duration-300" style={{ width: `${freePct}%` }} />
                <div className="h-full bg-spirit transition-all duration-300" style={{ width: `${talentPct}%` }} />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="flex items-center gap-1">
            <i className="h-1.5 w-1.5 rounded-full bg-slate-400/70" />
            天生（≤{INNATE_SINGLE_CAP}）
          </span>
          <span className="flex items-center gap-1">
            <i className="h-1.5 w-1.5 rounded-full bg-gold" />
            自由（单项 ≤{FREE_SINGLE_CAP}）
          </span>
          <span className="flex items-center gap-1">
            <i className="h-1.5 w-1.5 rounded-full bg-spirit" />
            天赋修正（{selectedIds.length}/3）
          </span>
        </div>
        <span className="text-slate-500">软上限 {SOFT_CAP} 破限生特殊命格</span>
      </div>

      <div className="mt-auto pt-3">
        <div className="flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
          <span className="text-xs text-slate-400">命签：</span>
          <input
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value.toUpperCase())}
            onKeyDown={(e) => {
              if (e.key === 'Enter') submitSeed(seedInput);
            }}
            placeholder="输入命签复现起点"
            maxLength={20}
            className="min-w-0 flex-1 rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:font-sans placeholder:text-slate-600 focus:border-gold/50 focus:outline-none"
          />
          <button
            type="button"
            disabled={!seedInput.trim()}
            onClick={() => submitSeed(seedInput)}
            className="flex items-center gap-1 rounded-lg border border-gold/35 bg-gold/10 px-2.5 py-1.5 text-xs text-gold-light transition hover:bg-gold/20 disabled:opacity-40"
          >
            <CornerDownLeft className="h-3 w-3" />
            落定
          </button>
          <button
            type="button"
            onClick={() => submitSeed(getDailySeedCode())}
            className="rounded-lg border border-spirit/30 bg-spirit/10 px-2.5 py-1.5 text-xs text-spirit transition hover:bg-spirit/20"
          >
            今日命途签
          </button>
        </div>
      </div>
    </section>
  );
}

function FreePointsBadge({ value, highlight }: { value: number; highlight: boolean }) {
  return (
    <span className={`ml-1 font-mono text-sm font-bold ${highlight ? 'text-gold-light' : 'text-slate-400'}`}>{value}</span>
  );
}
