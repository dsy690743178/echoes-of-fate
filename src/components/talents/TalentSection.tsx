import { AnimatePresence, motion } from 'framer-motion';
import { BookOpen, ListChecks, RefreshCw, Sparkles, Undo2 } from 'lucide-react';
import { RARITY_META } from '../../data/talents';
import { TALENT_MAP, useGameStore } from '../../store/useGameStore';
import TalentCard from './TalentCard';
import type { TalentDef } from '../../types';

export default function TalentSection() {
  const selected = useGameStore((s) => s.selectedTalents);
  const draftCurrent = useGameStore((s) => s.draftCurrent);
  const draftHistory = useGameStore((s) => s.draftHistory);
  const draftPick = useGameStore((s) => s.draftPick);
  const draftReroll = useGameStore((s) => s.draftReroll);
  const draftUndo = useGameStore((s) => s.draftUndo);
  const readingDetail = useGameStore((s) => s.readingDetail);
  const conciseMode = readingDetail === 'concise';
  const unlockedHiddenCount = useGameStore((s) => s.meta.unlockedTalents.length);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  const selectedDefs = selected.map((id) => TALENT_MAP[id]).filter(Boolean);
  const draftDefs = draftCurrent.candidates.map((id) => TALENT_MAP[id]).filter(Boolean);

  if (conciseMode) {
    return (
      <section className="glass-panel p-3.5">
        {/* 精简单行头部：标题 + 进度 + 可用操作（不可用按钮直接不占位） */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 text-gold" />
            <h2 className="font-serif text-base font-semibold tracking-widest text-slate-100">天赋择取</h2>
            <span className="rounded-full border border-gold/30 bg-gold/10 px-2 py-0.5 font-mono text-[11px] text-gold-light">
              {selected.length} / 3
            </span>
            {selected.length < 3 && <span className="text-xs text-slate-400">第 {selected.length + 1} 择</span>}
          </div>
          <div className="flex items-center gap-1.5">
            {!draftCurrent.rerolled && selected.length < 3 && (
              <button
                type="button"
                onClick={draftReroll}
                title="本轮换一批候选（限 1 次）"
                className="flex items-center gap-1 rounded-lg border border-spirit/35 bg-spirit/10 px-2.5 py-1.5 text-xs text-spirit transition hover:bg-spirit/20"
              >
                <RefreshCw className="h-3 w-3" />
                换一批
              </button>
            )}
            {draftHistory.length > 0 && (
              <button
                type="button"
                onClick={draftUndo}
                className="flex items-center gap-1 rounded-lg border border-slate-600/70 bg-slate-900/70 px-2.5 py-1.5 text-xs text-slate-200 transition hover:border-gold/40 hover:text-gold-light"
              >
                <Undo2 className="h-3 w-3" />
                回退
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveModal('talents')}
              className="flex items-center gap-1 rounded-lg border border-gold/30 bg-gold/10 px-2.5 py-1.5 text-xs text-gold-light transition hover:bg-gold/15"
              title={unlockedHiddenCount > 0 ? `天赋图鉴（含已解锁隐藏天赋 ${unlockedHiddenCount} 枚）` : '天赋图鉴'}
            >
              <BookOpen className="h-3.5 w-3.5" />
              图鉴
            </button>
          </div>
        </div>

        {/* 已选签紧凑横向签片：不摆空框、不另起大块面板 */}
        {selectedDefs.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {selectedDefs.map((t, slot) => {
              const rm = RARITY_META[t.rarity];
              const isLastDraft = slot === selectedDefs.length - 1;
              if (isLastDraft) {
                return (
                  <button
                    key={t.id}
                    type="button"
                    title="回退上一次选择，重新择这枚"
                    onClick={draftUndo}
                    className="flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs transition hover:brightness-125"
                    style={{ borderColor: rm.border, backgroundColor: 'var(--fate-tile-bg)' }}
                  >
                    <span className={`font-serif font-medium ${rm.textClass}`}>{t.name}</span>
                    <Undo2 className="h-3 w-3 text-slate-400" />
                  </button>
                );
              }
              return (
                <span
                  key={t.id}
                  className="flex items-center gap-1.5 rounded-lg border px-2 py-1 font-serif text-xs font-medium"
                  style={{ borderColor: rm.border, backgroundColor: 'var(--fate-tile-bg)' }}
                >
                  <span className={`${rm.textClass}`}>{t.name}</span>
                </span>
              );
            })}
            {selected.length === 3 && <span className="ml-1 text-[11px] text-slate-400">三签已定</span>}
          </div>
        )}

        {selected.length < 3 && (
          <AnimatePresence mode="wait">
            <motion.div
              key={`draft-${selected.length}-${draftCurrent.rerolled}-${draftCurrent.candidates.join(',')}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.14 }}
              className="mt-2.5 grid grid-cols-1 items-start gap-2.5 sm:grid-cols-3"
            >
              {draftDefs.map((t, i) => (
                <div key={t.id} className="h-auto">
                  <TalentCard
                    talent={t}
                    concise
                    index={i}
                    drawKey={`draft-${selected.length}-${draftCurrent.rerolled}`}
                    selectable
                    onClick={() => draftPick(t.id)}
                  />
                </div>
              ))}
            </motion.div>
          </AnimatePresence>
        )}
      </section>
    );
  }

  return (
    <section className="glass-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-gold" />
          <h2 className="font-serif text-lg font-semibold tracking-widest text-slate-100">天赋择取</h2>
          <span className="detail-note hidden text-xs text-slate-400 sm:inline">天赋入命，吉凶难料</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {unlockedHiddenCount > 0 && (
            <button
              type="button"
              onClick={() => setActiveModal('talents')}
              className="rounded-xl border border-purple-400/35 bg-purple-500/10 px-3 py-1.5 text-xs text-purple-200 hover:bg-purple-500/20"
            >
              隐藏天赋入池 ({unlockedHiddenCount})
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveModal('talents')}
            className="flex items-center gap-1.5 rounded-xl border border-gold/30 bg-gold/10 px-3 py-1.5 text-xs text-gold-light hover:bg-gold/15"
          >
            <BookOpen className="h-3.5 w-3.5" />
            天赋图鉴
          </button>
          <div className="flex items-center gap-1.5 rounded-xl border border-spirit/30 bg-spirit/10 px-3 py-1.5 text-xs font-medium text-spirit">
            <ListChecks className="h-3.5 w-3.5" />
            三选一（三轮）
          </div>
        </div>
      </div>

      {(
      <div className="mt-3 rounded-xl border border-gold/15 bg-slate-950/40 p-3">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs text-slate-300">
            携带命格 <span className="font-mono font-bold text-gold-light">{selected.length}</span> / 3
            {selected.length > 0 && (
              <span className="ml-2 hidden text-[11px] text-slate-400 sm:inline">只可逐轮择签与回退，命签不变池子不变</span>
            )}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 3 }, (_, slot) => {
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
            const isLastDraft = slot === selectedDefs.length - 1;
            if (isLastDraft) {
              return (
                <button
                  key={t.id}
                  type="button"
                  title="回退上一次选择，重新择这枚"
                  onClick={draftUndo}
                  className="flex h-10 items-center justify-between gap-1 rounded-lg border px-2.5 text-left transition hover:brightness-125"
                  style={{ borderColor: rm.border, backgroundColor: 'var(--fate-tile-bg)' }}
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
                style={{ borderColor: rm.border, backgroundColor: 'var(--fate-tile-bg)' }}
              >
                <span className={`truncate font-serif text-xs font-medium sm:text-sm ${rm.textClass}`}>{t.name}</span>
              </div>
            );
          })}
        </div>
      </div>
      )}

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

        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          三选一连续择三次，可回退重选；每轮换批限 1 次，回退不返还换批次数。重掷天生只换先天六维，不会改变命签与天赋池。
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
          <div className="mt-4 rounded-xl border border-spirit/25 bg-spirit/[0.05] px-4 py-5 text-center">
            <p className="font-serif text-sm font-medium tracking-widest text-spirit">三签皆已入命，命盘已定</p>
            <p className="mt-1.5 text-xs text-slate-400">
              天赋展示已收起 · 可下拉点击「推演这一生」启程；如需调整，点上方最后一枚星签或「回退上一择」
            </p>
          </div>
        )}
      </div>
    </section>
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
