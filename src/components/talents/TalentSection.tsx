import { AnimatePresence, motion } from 'framer-motion';
import { Layers, ListChecks, RefreshCw, Sparkles, Undo2, X } from 'lucide-react';
import { RARITY_META } from '../../data/talents';
import { TALENT_MAP, useGameStore } from '../../store/useGameStore';
import TalentCard from './TalentCard';
import type { TalentDef } from '../../types';

export default function TalentSection() {
  const mode = useGameStore((s) => s.mode);
  const setMode = useGameStore((s) => s.setMode);
  const drawn = useGameStore((s) => s.drawnTalents);
  const selected = useGameStore((s) => s.selectedTalents);
  const drawCount = useGameStore((s) => s.drawCount);
  const drawTalents = useGameStore((s) => s.drawTalents);
  const toggleTalent = useGameStore((s) => s.toggleTalent);
  const draftCurrent = useGameStore((s) => s.draftCurrent);
  const draftHistory = useGameStore((s) => s.draftHistory);
  const draftPick = useGameStore((s) => s.draftPick);
  const draftReroll = useGameStore((s) => s.draftReroll);
  const draftUndo = useGameStore((s) => s.draftUndo);
  const clearTalents = useGameStore((s) => s.clearTalents);

  const drawnDefs = drawn.map((id) => TALENT_MAP[id]).filter(Boolean);
  const selectedDefs = selected.map((id) => TALENT_MAP[id]).filter(Boolean);
  const draftDefs = draftCurrent.candidates.map((id) => TALENT_MAP[id]).filter(Boolean);

  return (
    <section className="glass-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-gold" />
          <h2 className="font-serif text-lg font-semibold tracking-widest text-slate-100">天赋择取</h2>
          <span className="hidden text-xs text-slate-400 sm:inline">天赋入命，吉凶难料</span>
        </div>

        <div className="flex rounded-xl border border-gold/20 bg-slate-950/70 p-1">
          <button
            type="button"
            onClick={() => setMode('three')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              mode === 'three' ? 'bg-spirit/20 text-spirit shadow-inner' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            三选一（三轮）
          </button>
          <button
            type="button"
            onClick={() => setMode('ten')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              mode === 'ten' ? 'bg-gold/20 text-gold-light shadow-inner' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            十连选三
          </button>
        </div>
      </div>

      {/* 已选 3 槽位 */}
      <div className="mt-3 rounded-xl border border-gold/15 bg-slate-950/40 p-3">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs text-slate-300">
            携带命格 <span className="font-mono font-bold text-gold-light">{selected.length}</span> / 3
            {mode === 'three' && selected.length > 0 && (
              <span className="ml-2 text-[11px] text-slate-500">点击最后一枚已选星签也可回退</span>
            )}
          </span>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={clearTalents}
              className="text-[11px] text-slate-400 transition hover:text-gold-light"
            >
              {mode === 'three' ? '全部重择' : '清空重择'}
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((slot) => {
            const t = selectedDefs[slot];
            if (!t) {
              return (
                <div
                  key={slot}
                  className="flex h-10 items-center justify-center rounded-lg border border-dashed border-slate-700/80 text-[11px] text-slate-600"
                >
                  第 {slot + 1} 签 · 待定
                </div>
              );
            }
            const rm = RARITY_META[t.rarity];
            const isLastDraft = mode === 'three' && slot === selectedDefs.length - 1;
            if (isLastDraft) {
              return (
                <button
                  key={t.id}
                  type="button"
                  title="回退上一次选择，重新择这枚"
                  onClick={draftUndo}
                  className="flex h-10 items-center justify-between gap-1 rounded-lg border px-2.5 text-left transition hover:brightness-125"
                  style={{ borderColor: rm.border, backgroundColor: 'rgba(15,23,42,0.7)' }}
                >
                  <span className={`truncate font-serif text-xs font-medium sm:text-sm ${rm.textClass}`}>{t.name}</span>
                  <Undo2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                </button>
              );
            }
            return (
              <div
                key={t.id}
                className="flex h-10 items-center justify-between gap-1 rounded-lg border px-2.5"
                style={{ borderColor: rm.border, backgroundColor: 'rgba(15,23,42,0.7)' }}
              >
                <span className={`truncate font-serif text-xs font-medium sm:text-sm ${rm.textClass}`}>{t.name}</span>
                {mode === 'ten' && (
                  <button
                    type="button"
                    aria-label={`撤下${t.name}`}
                    onClick={() => toggleTalent(t.id)}
                    className="shrink-0 rounded p-0.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 抽卡区 */}
      {mode === 'ten' ? (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-400">
              {drawn.length > 0
                ? `十连星签已展开 · 点击卡牌择 3 枚携带（已择 ${selected.length}/3）`
                : '十连观星将展开十枚原创天赋签，择三枚伴随此生。'}
            </p>
            <button
              type="button"
              onClick={drawTalents}
              className="btn-gold flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold tracking-wider"
            >
              {drawn.length > 0 ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              {drawn.length > 0 ? '换一批星签' : '十连观星'}
            </button>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`ten-${drawCount}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
            >
              {drawn.length === 0
                ? Array.from({ length: 10 }).map((_, i) => <TalentCardPlaceholder key={i} index={i} />)
                : drawnDefs.map((t, i) => (
                    <TalentCardItem
                      key={t.id}
                      talent={t}
                      index={i}
                      drawKey={drawCount}
                      selected={selected.includes(t.id)}
                      selectable
                      dimmed={selected.length >= 3 && !selected.includes(t.id)}
                      onClick={() => toggleTalent(t.id)}
                    />
                  ))}
            </motion.div>
          </AnimatePresence>
        </>
      ) : (
        <div className="mt-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-slate-300">
              {selected.length >= 3 ? (
                <span className="text-spirit">三签皆已入命 · 可下拉点击「推演这一生」启程</span>
              ) : (
                <>
                  第 <span className="font-mono font-bold text-gold-light">{selected.length + 1}</span> / 3 择 · 点选一枚，自动进入下一择
                </>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={draftHistory.length === 0}
                onClick={draftUndo}
                className="flex items-center gap-1.5 rounded-xl border border-slate-600/80 bg-slate-900/70 px-3 py-2 text-xs text-slate-200 transition hover:border-gold/40 hover:text-gold-light disabled:cursor-not-allowed disabled:opacity-35"
              >
                <Undo2 className="h-3.5 w-3.5" />
                回退上一择
              </button>
              <button
                type="button"
                disabled={draftCurrent.rerolled || selected.length >= 3}
                onClick={draftReroll}
                title={draftCurrent.rerolled ? '本轮换批次数已用完（回退上一择不会重置已用的换批次数）' : '本轮固定仅可换一批 1 次'}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition ${
                  draftCurrent.rerolled || selected.length >= 3
                    ? 'cursor-not-allowed border-slate-800 bg-slate-900/50 text-slate-500'
                    : 'border-spirit/40 bg-spirit/10 text-spirit hover:bg-spirit/20'
                }`}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                {draftCurrent.rerolled ? '本轮已换批（0 次）' : '本轮换一批（限 1 次）'}
              </button>
            </div>
          </div>

          <p className="mt-2 text-[11px] leading-relaxed text-slate-500">
            三选一连续择三次，可回退重选。候选池混有「凶签」坏天赋，也可能刷出「劫命 · 早夭」签（降生即可能夭折）；十连选三池则不含凶劫签。
          </p>

          {selected.length < 3 ? (
            <AnimatePresence mode="wait">
              <motion.div
                key={`draft-${selected.length}-${draftCurrent.rerolled}-${draftCurrent.candidates.join(',')}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
                className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
              >
                {draftDefs.map((t, i) => (
                  <TalentCardItem
                    key={t.id}
                    talent={t}
                    index={i}
                    drawKey={`draft-${selected.length}-${draftCurrent.rerolled}`}
                    selectable
                    onClick={() => draftPick(t.id)}
                  />
                ))}
              </motion.div>
            </AnimatePresence>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              {selectedDefs.map((t, i) => (
                <TalentCardItem key={t.id} talent={t} index={i} drawKey={`final-${i}`} selectable={false} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function TalentCardPlaceholder({ index, tall = false }: { index: number; tall?: boolean }) {
  return (
    <div
      className={`flex min-h-[192px] flex-col items-center justify-center rounded-2xl border border-dashed border-gold/15 bg-slate-950/25 p-4 ${tall ? 'min-h-[200px]' : ''}`}
    >
      <div className="font-serif text-xl text-gold/20">{(index + 1).toString().padStart(2, '0')}</div>
      <p className="mt-2 font-serif text-xs tracking-widest text-slate-600">未启星签</p>
    </div>
  );
}

function TalentCardItem({
  talent,
  index,
  drawKey,
  selected = false,
  selectable = false,
  dimmed = false,
  onClick,
}: {
  talent: TalentDef;
  index: number;
  drawKey: number | string;
  selected?: boolean;
  selectable?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
}) {
  return (
    <div className={`h-full transition-opacity ${dimmed ? 'opacity-55 hover:opacity-100' : ''}`}>
      <TalentCard
        talent={talent}
        index={index}
        drawKey={drawKey}
        selected={selected}
        selectable={selectable}
        onClick={onClick}
      />
    </div>
  );
}
