import { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, Sparkles } from 'lucide-react';
import { RARITY_META } from '../../data/talents';
import { sumAttributes } from '../../engine/attributes';
import type { DestinyProfile } from '../../engine/attributes';
import type { Attributes } from '../../types';
import { TALENT_MAP, useGameStore } from '../../store/useGameStore';
import { playChime } from '../../utils/sound';

interface LaunchBannerProps {
  finalAttributes: Attributes;
  profile: DestinyProfile;
}

export default function LaunchBanner({ finalAttributes, profile }: LaunchBannerProps) {
  const selected = useGameStore((s) => s.selectedTalents);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const showToast = useGameStore((s) => s.showToast);
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const [shake, setShake] = useState(0);

  const ready = selected.length === 3;
  const selectedDefs = selected.map((id) => TALENT_MAP[id]).filter(Boolean);

  const handleLaunch = () => {
    if (!ready) {
      setShake((n) => n + 1);
      showToast(`尚缺 ${3 - selected.length} 枚携带天赋，择满三枚方可入凡`, 'gold');
      document.getElementById('talent-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    playChime(soundEnabled);
    setActiveModal('launch');
  };

  return (
    <section className="glass-panel relative overflow-hidden p-5 sm:p-6">
      <div className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(ellipse_at_right,rgba(212,175,55,0.14),transparent_70%)]" />
      <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="text-xs tracking-[0.25em] text-spirit">此生卷首</span>
            <span className="font-serif text-xl font-semibold tracking-widest gold-text">{profile.name}</span>
            <span className="text-xs text-slate-400">六维总值 {sumAttributes(finalAttributes)}</span>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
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
            className={`group flex w-full items-center justify-center gap-3 rounded-2xl px-8 py-4 font-serif text-lg font-bold tracking-[0.22em] sm:w-auto sm:min-w-[260px] sm:text-xl ${
              ready ? 'btn-gold' : 'btn-gold opacity-90 saturate-75'
            }`}
          >
            <Sparkles className={`h-5 w-5 ${ready ? '' : 'opacity-70'}`} />
            推演这一生
            <ArrowRight className="h-5 w-5 transition-transform group-hover:translate-x-1" />
          </button>
        </motion.div>
      </div>
    </section>
  );
}
