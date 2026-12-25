import { useState } from 'react';
import { Dices, Minus, Plus, RotateCcw, CornerDownLeft } from 'lucide-react';
import { ATTRIBUTE_META, ATTRIBUTE_ORDER, SOFT_CAP, sumAttributes } from '../../engine/attributes';
import { getAttributeCap, getFreePoolTotal } from '../../engine/attributes';
import { TALENT_MAP, useGameStore } from '../../store/useGameStore';
import type { Attributes } from '../../types';

export default function AttributePanel({ finalAttributes }: { finalAttributes: Attributes }) {
  const bonus = useGameStore((s) => s.bonus);
  const changeBonus = useGameStore((s) => s.changeBonus);
  const resetBonus = useGameStore((s) => s.resetBonus);
  const randomizeBonus = useGameStore((s) => s.randomizeBonus);
  const selectedIds = useGameStore((s) => s.selectedTalents);
  const submitSeedInput = useGameStore((s) => s.submitSeedInput);
  const openDailyFateModal = useGameStore((s) => s.openDailyFateModal);
  const showToast = useGameStore((s) => s.showToast);
  const readingDetail = useGameStore((s) => s.readingDetail);
  const conciseMode = readingDetail === 'concise';
  const [seedInput, setSeedInput] = useState('');

  const talents = selectedIds.map((id) => TALENT_MAP[id]).filter(Boolean);
  const freeTotal = getFreePoolTotal(talents);
  const attrCap = getAttributeCap(talents);
  const capBroken = attrCap > 10;
  const freeUsed = sumAttributes(bonus);
  const freeLeft = freeTotal - freeUsed;

  const submitSeed = (value: string) => {
    if (!value.trim()) return;
    // 走统一解析与确认弹窗：支持 MT1. 命帖、链接、#命签码、整段文案，绝不静默清空天赋或自由点
    if (submitSeedInput(value)) setSeedInput('');
  };

  return (
    <section id="attribute-tuner" className={`glass-panel ${conciseMode ? 'p-3.5' : 'p-4 sm:p-5'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-300">
          自由加点
          <span className="ml-2 text-[11px] text-slate-500">
            自由余点 <span className={`font-mono font-bold ${freeLeft > 0 ? 'text-gold-light' : 'text-slate-400'}`}>{freeLeft}</span> / {freeTotal}
          </span>
          {capBroken && (
            <span className="detail-note ml-2 rounded-md border border-gold/40 bg-gold/10 px-1.5 py-0.5 text-[11px] text-gold-light">
              天赋破限中 · 单项上限 {attrCap}
            </span>
          )}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              randomizeBonus();
              showToast('已随机分配自由属性（未超单项上限）', 'gold');
            }}
            disabled={freeLeft < 0}
            title={`把 ${freeTotal} 点自由属性随机分配到六维（不超单项上限 ${attrCap}）`}
            className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/60 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-gold/40 hover:text-gold-light disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Dices className="h-3 w-3" />
            随机分配
          </button>
          <button
            type="button"
            onClick={resetBonus}
            disabled={freeUsed === 0}
            className="flex items-center gap-1 rounded-lg border border-slate-700/80 bg-slate-900/60 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-gold/40 hover:text-gold-light disabled:cursor-not-allowed disabled:opacity-40"
          >
            <RotateCcw className="h-3 w-3" />
            重置加点
          </button>
        </div>
      </div>

      <div className={`grid grid-cols-2 gap-2 sm:grid-cols-3 ${conciseMode ? 'mt-2.5 xl:grid-cols-6' : 'mt-3 xl:grid-cols-6'}`}>
        {ATTRIBUTE_ORDER.map((key) => {
          const meta = ATTRIBUTE_META[key];
          const total = finalAttributes[key];
          const b = bonus[key];
          const canMinus = b > 0;
          const canPlus = freeLeft > 0 && total < attrCap;
          const overSoft = total >= SOFT_CAP;

          return (
            <div
              key={key}
              title={meta.hint}
              className={`rounded-xl border px-2.5 py-2 transition ${
                b > 0 ? 'border-gold/25 bg-gold/[0.04]' : 'border-white/[0.05] bg-white/[0.02]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="flex items-center gap-1.5 text-xs text-slate-300">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: meta.color }} />
                  {meta.label}
                </span>
                <span className={`font-mono text-base font-bold ${overSoft ? 'text-gold-light' : 'text-slate-50'}`}>{total}</span>
              </div>
              <div className="mt-1.5 flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`减少${meta.label}`}
                  disabled={!canMinus}
                  onClick={() => changeBonus(key, -1)}
                  className="flex h-6 flex-1 items-center justify-center rounded-md border border-slate-600/50 bg-slate-900/70 text-slate-200 transition hover:border-gold/50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  aria-label={`增加${meta.label}`}
                  disabled={!canPlus}
                  onClick={() => changeBonus(key, 1)}
                  className="flex h-6 flex-1 items-center justify-center rounded-md border border-gold/35 bg-gold/10 text-gold-light transition hover:bg-gold/20 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className={`flex flex-wrap items-center gap-2 border-t border-white/[0.05] ${conciseMode ? 'mt-2.5 pt-2' : 'mt-3 pt-3'}`}>
        <span className="text-xs text-slate-400">命签：</span>
        <input
          value={seedInput}
          onChange={(e) => setSeedInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') submitSeed(seedInput);
          }}
          placeholder="粘贴命帖口令 / 链接 / #命签码"
          maxLength={3000}
          title="可直接粘贴好友发来的完整文案或链接，也可输入 #Q9W2E7 或 Q9W2E7"
          className="min-w-[120px] flex-1 rounded-lg border border-slate-700/80 bg-slate-950/70 px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:font-sans placeholder:text-slate-600 focus:border-gold/50 focus:outline-none"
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
          onClick={openDailyFateModal}
          title="打开今日天命帖（不会直接清空你已选的天赋和自由点）"
          className="rounded-lg border border-spirit/30 bg-spirit/10 px-2.5 py-1.5 text-xs text-spirit transition hover:bg-spirit/20"
        >
          今日命途签
        </button>
      </div>
    </section>
  );
}
