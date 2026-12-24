import { useEffect, useRef } from 'react';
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
import ArchiveModal from './components/modals/ArchiveModal';
import { computeFinalAttributes, deriveDestinyProfile } from './engine/attributes';
import { TALENT_MAP, useGameStore } from './store/useGameStore';

export default function App() {
  const view = useGameStore((s) => s.view);
  const innate = useGameStore((s) => s.innate);
  const bonus = useGameStore((s) => s.bonus);
  const selectedIds = useGameStore((s) => s.selectedTalents);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const devMode = useGameStore((s) => s.devMode);
  const setDevMode = useGameStore((s) => s.setDevMode);
  const readingLarge = useGameStore((s) => s.readingLarge);

  const footerTap = useRef({ count: 0, last: 0 });

  useEffect(() => {
    const url = new URL(window.location.href);
    const rawSeed = url.searchParams.get('seed');
    const rawIr = url.searchParams.get('ir');
    const dev = url.searchParams.get('dev');
    if (!rawSeed && dev !== '1') return;

    const state = useGameStore.getState();
    if (rawSeed) {
      const clean = rawSeed.trim().toUpperCase().slice(0, 20);
      if (clean) {
        state.applySeed(clean);
        if (rawIr !== null && Number.isFinite(Number(rawIr))) state.applyInnateSalt(Number(rawIr));
        state.setView('home');
        state.showToast(`已承接友人命签 #${clean}，择定三枚天赋即可开启同签人生`, 'gold');
      }
    }
    if (dev === '1') {
      useGameStore.setState({ devMode: true });
    }
    url.searchParams.delete('seed');
    url.searchParams.delete('ir');
    url.searchParams.delete('dev');
    window.history.replaceState({}, '', url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') + url.hash);
  }, []);

  const closeModal = () => setActiveModal(null);

  const handleVersionTap = () => {
    const now = Date.now();
    const st = footerTap.current;
    st.count = now - st.last < 1500 ? st.count + 1 : 1;
    st.last = now;
    if (st.count >= 5) {
      st.count = 0;
      setDevMode(!devMode);
    }
  };

  const selectedTalents = selectedIds.map((id) => TALENT_MAP[id]).filter(Boolean);
  const finalAttributes = computeFinalAttributes(innate, bonus, selectedTalents);
  const profile = deriveDestinyProfile(innate, finalAttributes, selectedTalents);

  return (
    <div className="relative min-h-screen w-full" data-reading={readingLarge ? 'large' : 'normal'}>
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
          </div>
        </>
      )}

      {view === 'sim' && <SimPage />}
      {view === 'summary' && <SummaryPage />}

      <footer className="relative z-10 py-4 text-center text-xs tracking-widest text-slate-400">
        <button
          type="button"
          onClick={handleVersionTap}
          title="命途回响 v1.2.0"
          className="rounded-lg px-3 py-1.5 transition hover:text-gold-light"
        >
          命途回响 · 月光宝盒 <span className="font-mono text-gold/60">v1.2.0</span>
          <span className="mx-2 text-gold/30">◆</span>
          原创人生推演与多维叙事
        </button>
      </footer>

      <AchievementModal open={activeModal === 'achievements'} onClose={closeModal} />
      <TalentCodexModal open={activeModal === 'talents'} onClose={closeModal} />
      <MoonlightBoxModal open={activeModal === 'box'} onClose={closeModal} />
      <LaunchPreviewModal
        open={activeModal === 'launch'}
        onClose={closeModal}
        finalAttributes={finalAttributes}
        profile={profile}
      />
      <ArchiveModal />
      <ToastHost />
    </div>
  );
}
