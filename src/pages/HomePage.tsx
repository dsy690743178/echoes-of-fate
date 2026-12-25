import { useMemo, useState } from 'react';
import { Play } from 'lucide-react';
import SidebarInfo from '../components/layout/SidebarInfo';
import MoonlightBoxCard from '../components/box/MoonlightBoxCard';
import LaunchBanner from '../components/layout/LaunchBanner';
import AstrolabePanel from '../components/attributes/AstrolabePanel';
import AttributePanel from '../components/attributes/AttributePanel';
import TalentSection from '../components/talents/TalentSection';
import { computeFinalAttributes, deriveDestinyProfile } from '../engine/attributes';
import { TALENT_MAP, useGameStore } from '../store/useGameStore';

export default function HomePage() {
  const innate = useGameStore((s) => s.innate);
  const bonus = useGameStore((s) => s.bonus);
  const selectedIds = useGameStore((s) => s.selectedTalents);
  const sim = useGameStore((s) => s.sim);
  const lastVerdict = useGameStore((s) => s.lastVerdict);
  const setView = useGameStore((s) => s.setView);
  const abandonCurrentLife = useGameStore((s) => s.abandonCurrentLife);
  const showToast = useGameStore((s) => s.showToast);
  const readingDetail = useGameStore((s) => s.readingDetail);
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const selectedTalents = useMemo(
    () => selectedIds.map((id) => TALENT_MAP[id]).filter(Boolean),
    [selectedIds],
  );
  const finalAttributes = useMemo(
    () => computeFinalAttributes(innate, bonus, selectedTalents),
    [innate, bonus, selectedTalents],
  );
  const profile = useMemo(
    () => deriveDestinyProfile(innate, finalAttributes, selectedTalents),
    [innate, finalAttributes, selectedTalents],
  );

  const hasUnfinished = Boolean(sim && (sim.alive || !lastVerdict));
  // 需求1：精简模式下只保留核心操作区（属性/天赋/推演），隐藏侧边栏与说明文字
  const conciseMode = readingDetail === 'concise';

  return (
    <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-3 py-4 sm:px-6 sm:py-5">
      {sim && hasUnfinished && (
        <div className="glass-panel mb-4 flex flex-col justify-between gap-3 border-spirit/40 bg-spirit/[0.04] px-4 py-3.5 sm:mb-5 sm:flex-row sm:items-center sm:px-5">
          <p className="text-xs leading-relaxed text-slate-200 sm:text-sm">
            {sim.alive ? (
              <>
                你有一段未走完的
                <span className={sim.world === 'xiuxian' || sim.flags.includes('entered_cultivation') ? 'text-spirit' : 'text-gold-light'}>
                  「{sim.world === 'xiuxian' ? '修仙残卷' : sim.flags.includes('entered_cultivation') ? '凡尘入道' : '凡尘人间'}」
                </span>
                人生停在 <span className="font-mono text-base font-bold text-gold-light">{sim.age}</span> 岁，进度已为你保留。
              </>
            ) : (
              <>你有一段人生已至终章（{sim.age} 岁），尚未凝练因果结算。</>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setView('sim')}
              className="flex items-center gap-1.5 rounded-xl bg-spirit/20 px-4 py-2 text-xs font-medium text-spirit transition hover:bg-spirit/30"
            >
              <Play className="h-3.5 w-3.5" />
              {sim.alive ? '继续这段人生' : '返回此生结算'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!confirmDiscard) {
                  setConfirmDiscard(true);
                  window.setTimeout(() => setConfirmDiscard(false), 3500);
                  return;
                }
                abandonCurrentLife();
                setConfirmDiscard(false);
                showToast('已放下前尘旧卷，可重新择天赋开启新局', 'gold');
              }}
              className={`rounded-xl border px-3 py-2 text-xs transition ${
                confirmDiscard
                  ? 'border-rose-400/60 bg-rose-500/15 text-rose-200'
                  : 'border-slate-700/80 text-slate-400 hover:text-slate-200'
              }`}
            >
              {confirmDiscard ? '再点一次确认放下此生' : '放下此生 · 另起新局'}
            </button>
          </div>
        </div>
      )}

      <div className={`grid grid-cols-1 items-start gap-3 lg:grid-cols-12 ${conciseMode ? '' : 'sm:gap-5'}`}>
        <div className={`space-y-3 ${conciseMode ? 'order-1 lg:col-span-8 xl:col-span-9' : 'order-1 sm:order-2 lg:col-span-9 sm:space-y-5'}`}>
          <AstrolabePanel finalAttributes={finalAttributes} profile={profile} />
          {conciseMode && <AttributePanel finalAttributes={finalAttributes} />}
          <div id="talent-section">
            <TalentSection />
          </div>
          {!conciseMode && <AttributePanel finalAttributes={finalAttributes} />}
          <LaunchBanner finalAttributes={finalAttributes} profile={profile} />
        </div>

        {conciseMode ? (
          <div className="order-2 space-y-3 lg:col-span-4 xl:col-span-3">
            <MoonlightBoxCard />
            <SidebarInfo compact />
          </div>
        ) : (
          <div className="order-2 lg:order-1 lg:col-span-3">
            <SidebarInfo />
          </div>
        )}
      </div>
    </main>
  );
}
