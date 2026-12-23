import { AnimatePresence, motion } from 'framer-motion';
import { Layers, ListChecks, RefreshCw, Sparkles, X } from 'lucide-react';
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
  const pickThreeCard = useGameStore((s) => s.pickThreeCard);
  const clearTalents = useGameStore((s) => s.clearTalents);

  const drawnDefs = drawn.map((id) => TALENT_MAP[id]).filter(Boolean);
  const selectedDefs = selected.map((id) => TALENT_MAP[id]).filter(Boolean);

  return (
    <section className="glass-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-gold" />
          <h2 className="font-serif text-lg font-semibold tracking-widest text-slate-100">天赋择取</h2>
          <span className="hidden text-xs text-slate-400 sm:inline">天赋入命，抉择无常</span>
        </div>

        <div className="flex rounded-xl border border-gold/20 bg-slate-950/70 p-1">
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
          <button
            type="button"
            onClick={() => setMode('three')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              mode === 'three' ? 'bg-spirit/20 text-spirit shadow-inner' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            三选一简化
          </button>
        </div>
      </div>

      {/* 已选 3 槽位 */}
      <div className="mt-3 rounded-xl border border-gold/15 bg-slate-950/40 p-3">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs text-slate-300">
            携带命格 <span className="font-mono font-bold text-gold-light">{selected.length}</span> / 3
          </span>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={clearTalents}
              className="text-[11px] text-slate-400 transition hover:text-gold-light"
            >
              清空重择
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
                  命格槽 {slot + 1}
                </div>
              );
            }
            const rm = RARITY_META[t.rarity];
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
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={drawTalents}
                className="btn-gold flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold tracking-wider"
              >
                {drawn.length > 0 ? <RefreshCw className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                {drawn.length > 0 ? '换一批星签' : '十连观星'}
              </button>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={`ten-${drawCount}`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-5"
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
            <p className="text-xs text-slate-400">
              {selected.length >= 3
                ? '三签皆已入命，可重新推演择取。'
                : `三选一模式 · 第 ${selected.length + 1} / 3 轮：从下方三枚星签中择一枚`}
            </p>
            {drawn.length === 0 && selected.length < 3 && (
              <button
                type="button"
                onClick={drawTalents}
                className="btn-gold flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold"
              >
                <Sparkles className="h-4 w-4" />
                抽取本轮三签
              </button>
            )}
            {selected.length >= 3 && (
              <button
                type="button"
                onClick={clearTalents}
                className="rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 text-xs text-gold-light hover:bg-gold/20"
              >
                重新三选一
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            {drawn.length > 0 && selected.length < 3 ? (
              drawnDefs.map((t, i) => (
                <TalentCardItem
                  key={`${drawCount}-${t.id}`}
                  talent={t}
                  index={i}
                  drawKey={`three-${drawCount}`}
                  selectable
                  onClick={() => pickThreeCard(t.id)}
                />
              ))
            ) : (
              [0, 1, 2].map((i) => <TalentCardPlaceholder key={i} index={i} tall />)
            )}
          </div>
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
