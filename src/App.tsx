import { useMemo } from 'react';
import StarfieldCanvas from './components/background/StarfieldCanvas';
import TopBar from './components/layout/TopBar';
import SidebarInfo from './components/layout/SidebarInfo';
import LaunchBanner from './components/layout/LaunchBanner';
import ToastHost from './components/layout/ToastHost';
import AstrolabePanel from './components/attributes/AstrolabePanel';
import AttributePanel from './components/attributes/AttributePanel';
import TalentSection from './components/talents/TalentSection';
import MoonlightBoxModal from './components/box/MoonlightBoxModal';
import AchievementModal from './components/modals/AchievementModal';
import TalentCodexModal from './components/modals/TalentCodexModal';
import LaunchPreviewModal from './components/modals/LaunchPreviewModal';
import { computeFinalAttributes, deriveDestinyProfile } from './engine/attributes';
import { TALENT_MAP, useGameStore } from './store/useGameStore';

export default function App() {
  const innate = useGameStore((s) => s.innate);
  const bonus = useGameStore((s) => s.bonus);
  const selectedIds = useGameStore((s) => s.selectedTalents);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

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

  const closeModal = () => setActiveModal(null);

  return (
    <div className="relative min-h-screen w-full">
      <StarfieldCanvas />

      {/* 桌面宽屏两侧竖排点缀 */}
      <div className="pointer-events-none fixed left-5 top-1/2 z-0 hidden -translate-y-1/2 select-none 2xl:block">
        <p className="vertical-poem font-serif text-xs text-gold/25">命由己作 · 运随心转</p>
      </div>
      <div className="pointer-events-none fixed right-5 top-1/2 z-0 hidden -translate-y-1/2 select-none 2xl:block">
        <p className="vertical-poem font-serif text-xs text-spirit/25">一念星霜 · 万世回响</p>
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <TopBar />

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* 中央主玩法区 */}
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

            {/* 侧/底部传承信息栏 */}
            <div className="order-2 lg:order-1 lg:col-span-3">
              <SidebarInfo />
            </div>
          </div>
        </main>

        <footer className="relative z-10 border-t border-white/[0.04] py-4 text-center text-[11px] tracking-widest text-slate-600">
          命途回响 · 月光宝盒 <span className="mx-2 text-gold/30">◆</span> 原创人生推演与多维叙事
        </footer>
      </div>

      <AchievementModal open={activeModal === 'achievements'} onClose={closeModal} />
      <TalentCodexModal open={activeModal === 'talents'} onClose={closeModal} />
      <MoonlightBoxModal open={activeModal === 'box'} onClose={closeModal} />
      <LaunchPreviewModal
        open={activeModal === 'launch'}
        onClose={closeModal}
        finalAttributes={finalAttributes}
        profile={profile}
      />
      <ToastHost />
    </div>
  );
}
