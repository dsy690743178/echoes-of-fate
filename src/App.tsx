import { useEffect } from 'react';
import StarfieldCanvas from './components/background/StarfieldCanvas';
import ToastHost from './components/layout/ToastHost';
import TopBar from './components/layout/TopBar';
import HomePage from './pages/HomePage';
import SimPage from './pages/SimPage';
import SummaryPage from './pages/SummaryPage';
import MoonlightBoxModal from './components/box/MoonlightBoxModal';
import AchievementModal from './components/modals/AchievementModal';
import TalentCodexModal from './components/modals/TalentCodexModal';
import LaunchPreviewModal from './components/modals/LaunchPreviewModal';
import { computeFinalAttributes, deriveDestinyProfile } from './engine/attributes';
import { TALENT_MAP, useGameStore } from './store/useGameStore';

export default function App() {
  const view = useGameStore((s) => s.view);
  const innate = useGameStore((s) => s.innate);
  const bonus = useGameStore((s) => s.bonus);
  const selectedIds = useGameStore((s) => s.selectedTalents);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawSeed = params.get('seed');
    if (!rawSeed) return;
    const clean = rawSeed.trim().toUpperCase().slice(0, 20);
    window.history.replaceState({}, '', window.location.pathname);
    if (!clean) return;
    const state = useGameStore.getState();
    state.applySeed(clean);
    state.setView('home');
    state.showToast(`已承接友人命签 #${clean}，择定三枚天赋即可开启同签人生`, 'gold');
  }, []);

  const closeModal = () => setActiveModal(null);

  const selectedTalents = selectedIds.map((id) => TALENT_MAP[id]).filter(Boolean);
  const finalAttributes = computeFinalAttributes(innate, bonus, selectedTalents);
  const profile = deriveDestinyProfile(innate, finalAttributes, selectedTalents);

  return (
    <div className="relative min-h-screen w-full">
      <StarfieldCanvas />

      {view === 'home' && (
        <>
          <div className="pointer-events-none fixed left-5 top-1/2 z-0 hidden -translate-y-1/2 select-none 2xl:block">
            <p className="vertical-poem font-serif text-xs text-gold/25">命由己作 · 运随心转</p>
          </div>
          <div className="pointer-events-none fixed right-5 top-1/2 z-0 hidden -translate-y-1/2 select-none 2xl:block">
            <p className="vertical-poem font-serif text-xs text-spirit/25">一念星霜 · 万世回响</p>
          </div>
          <div className="relative z-10 flex min-h-screen flex-col">
            <TopBar />
            <HomePage />
            <footer className="relative z-10 border-t border-white/[0.04] py-4 text-center text-[11px] tracking-widest text-slate-600">
              命途回响 · 月光宝盒 <span className="mx-2 text-gold/30">◆</span> 原创人生推演与多维叙事
            </footer>
          </div>
        </>
      )}

      {view === 'sim' && <SimPage />}
      {view === 'summary' && <SummaryPage />}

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
