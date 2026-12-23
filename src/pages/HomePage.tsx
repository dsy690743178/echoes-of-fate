import { useMemo } from 'react';
import { Play } from 'lucide-react';
import SidebarInfo from '../components/layout/SidebarInfo';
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
  const setView = useGameStore((s) => s.setView);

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

  return (
    <main className="relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">
      {/* 未走完人生继续提示 */}
      {sim?.alive && sim.history.length > 0 && (
        <div className="glass-panel mb-5 flex flex-wrap items-center justify-between gap-3 border-spirit/35 px-5 py-3">
          <p className="text-xs text-slate-200">
            有一段未走完的<span className={sim.world === 'xiuxian' ? 'text-spirit' : 'text-gold-light'}>「{sim.world === 'xiuxian' ? '修仙残卷' : '凡尘人间'}」</span>
            人生正停在 <span className="font-mono font-bold text-gold-light">{sim.age}</span> 岁。
          </p>
          <button
            type="button"
            onClick={() => setView('sim')}
            className="flex items-center gap-1.5 rounded-lg bg-spirit/20 px-3 py-1.5 text-xs font-medium text-spirit transition hover:bg-spirit/30"
          >
            <Play className="h-3.5 w-3.5" />
            继续这段人生
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="order-1 space-y-5 lg:order-2 lg:col-span-9">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            <div className="xl:col-span-5">
              <AstrolabePanel finalAttributes={finalAttributes} profile={profile} />
            </div>
            <div className="xl:col-span-7">
              <AttributePanel finalAttributes={finalAttributes} />
            </div>
          </div>

          <div id="talent-section">
            <TalentSection />
          </div>

          <LaunchBanner finalAttributes={finalAttributes} profile={profile} />
        </div>

        <div className="order-2 lg:order-1 lg:col-span-3">
          <SidebarInfo />
        </div>
      </div>
    </main>
  );
}
