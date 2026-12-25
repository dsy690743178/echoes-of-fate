import { useState } from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, Sparkles, SlidersHorizontal } from 'lucide-react';
import { RARITY_META } from '../../data/talents';
import { getFreePoolTotal, sumAttributes, type DestinyProfile } from '../../engine/attributes';
import type { Attributes } from '../../types';
import { TALENT_MAP, useGameStore } from '../../store/useGameStore';
import { playChime } from '../../utils/sound';
import Modal from '../modals/Modal';

interface LaunchBannerProps {
  finalAttributes: Attributes;
  profile: DestinyProfile;
}

export default function LaunchBanner({ finalAttributes, profile }: LaunchBannerProps) {
  const selected = useGameStore((s) => s.selectedTalents);
  const bonus = useGameStore((s) => s.bonus);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const showToast = useGameStore((s) => s.showToast);
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const readingDetail = useGameStore((s) => s.readingDetail);
  const conciseMode = readingDetail === 'concise';
  const [shake, setShake] = useState(0);
  const [pointsModalOpen, setPointsModalOpen] = useState(false);

  const ready = selected.length === 3;
  const selectedDefs = selected.map((id) => TALENT_MAP[id]).filter(Boolean);
  // 自由点总额随天赋增减（如「缺陷」-1、「慧根」+1/+3），不能写死为 10
  const freeTotal = getFreePoolTotal(selectedDefs);
  const freeLeft = Math.max(0, freeTotal - sumAttributes(bonus));

  const proceedLaunch = () => {
    setPointsModalOpen(false);
    playChime(soundEnabled);
    setActiveModal('launch');
  };

  const handleLaunch = () => {
    if (!ready) {
      setShake((n) => n + 1);
      showToast(`尚缺 ${3 - selected.length} 枚携带天赋，择满三枚方可入凡`, 'gold');
      document.getElementById('talent-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (freeLeft > 0) {
      setPointsModalOpen(true);
      return;
    }
    proceedLaunch();
  };

  const backToConfigure = () => {
    setPointsModalOpen(false);
    window.setTimeout(() => {
      document.getElementById('attribute-tuner')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    showToast('请分配剩余自由属性点，完成后再次点击「推演这一生」', 'spirit');
  };

  return (
    <section className={`glass-panel relative overflow-hidden ${conciseMode ? 'p-4' : 'p-5 sm:p-6'}`}>
      <div className="detail-note pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(ellipse_at_right,rgba(212,175,55,0.14),transparent_70%)]" />
      <div className={`relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between ${conciseMode ? 'lg:flex-row lg:items-center' : ''}`}>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="detail-note text-xs tracking-[0.25em] text-spirit">此生卷首</span>
            <span className={`font-serif font-semibold tracking-widest gold-text ${conciseMode ? 'text-lg' : 'text-xl'}`}>{profile.name}</span>
            <span className="detail-note text-xs text-slate-400">六维总值 {sumAttributes(finalAttributes)}</span>
            {conciseMode && !ready && (
              <span className="text-xs text-slate-400">天赋 {selected.length}/3</span>
            )}
            {freeLeft > 0 && (
              <button
                type="button"
                onClick={() => document.getElementById('attribute-tuner')?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
                className="rounded-md border border-gold/30 bg-gold/10 px-2 py-0.5 text-[11px] text-gold-light transition hover:bg-gold/20"
              >
                自由余点 {freeLeft} 未配
              </button>
            )}
          </div>

          <div className="detail-note mt-3 flex flex-wrap items-center gap-2">
            {selectedDefs.length === 0 ? (
              <span className="text-xs text-slate-500">尚未择定天赋 —— 往上择取三枚天赋星签，推演方可启程。</span>
            ) : (
              selectedDefs.map((t) => (
                <span
                  key={t.id}
                  className={`rounded-lg border px-2.5 py-1 font-serif text-xs font-medium ${RARITY_META[t.rarity].badgeClass}`}
                >
                  {t.name}
                </span>
              ))
            )}
            {selectedDefs.length > 0 && selected.length < 3 && (
              <span className="text-xs text-gold-light/80">（还需 {3 - selected.length} 枚）</span>
            )}
          </div>
        </div>

        <motion.div
          key={shake}
          animate={shake > 0 ? { x: [0, -8, 8, -5, 5, 0] } : {}}
          transition={{ duration: 0.4 }}
          className="shrink-0"
        >
          <button
            type="button"
            onClick={handleLaunch}
            className={`group flex w-full items-center justify-center gap-3 rounded-2xl px-8 font-serif font-bold tracking-[0.22em] ${
              conciseMode ? 'py-3 text-base sm:text-lg' : 'py-4 text-lg sm:text-xl'
            } sm:w-auto sm:min-w-[240px] ${
              ready ? 'btn-gold' : 'btn-gold opacity-90 saturate-75'
            }`}
          >
            <Sparkles className={`h-5 w-5 ${ready ? '' : 'opacity-70'}`} />
            推演这一生
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </button>
        </motion.div>
      </div>

      {createPortal(
      <Modal
        open={pointsModalOpen}
        onClose={() => setPointsModalOpen(false)}
        title="尚有自由属性点未配置"
        subtitle={`自由余点 ${freeLeft} / ${freeTotal} 未分配`}
        maxWidth="max-w-lg"
      >
        <div className="rounded-2xl border border-gold/30 bg-gold/[0.06] p-4 text-sm leading-relaxed text-slate-200">
          <p className="flex items-center gap-2 font-medium text-gold-light">
            <AlertTriangle className="h-4 w-4" />
            你还有 <span className="font-mono text-lg font-bold">{freeLeft}</span> 点自由属性点没有配置
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-300 sm:text-sm">
            若直接推演，这部分未配置的自由余点将不会算入本局开局六维（出生后的基础属性会偏低一些）。
          </p>
        </div>

        <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            onClick={proceedLaunch}
            className="rounded-xl border border-rose-400/35 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200 transition hover:bg-rose-500/20 sm:text-sm"
          >
            确认丢弃属性继续
          </button>
          <button
            type="button"
            onClick={backToConfigure}
            className="btn-gold flex items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-bold tracking-wider"
          >
            <SlidersHorizontal className="h-4 w-4" />
            返回继续分配
          </button>
        </div>
        <p className="detail-note mt-3 text-center text-[11px] text-slate-500">「返回继续分配」将带你回到上方自由加点面板，配置完毕后再点「推演这一生」即可。</p>
      </Modal>,
      document.body,
      )}
    </section>
  );
}
