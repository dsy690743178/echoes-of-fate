import { useEffect, useRef } from 'react';
import StarfieldCanvas from './components/background/StarfieldCanvas';
import SceneFxOverlay from './components/effects/SceneFxOverlay';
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
import FatePostModal from './components/modals/FatePostModal';
import DevUnlockModal from './components/modals/DevUnlockModal';
import { parseFateInput } from './utils/fatePost';
import { computeFinalAttributes, deriveDestinyProfile } from './engine/attributes';
import { resolveThemeByTime, TALENT_MAP, useGameStore } from './store/useGameStore';

export default function App() {
  const view = useGameStore((s) => s.view);
  const innate = useGameStore((s) => s.innate);
  const bonus = useGameStore((s) => s.bonus);
  const selectedIds = useGameStore((s) => s.selectedTalents);
  const activeModal = useGameStore((s) => s.activeModal);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const setDevMode = useGameStore((s) => s.setDevMode);
  const themeMode = useGameStore((s) => s.themeMode);
  const readingDetail = useGameStore((s) => s.readingDetail);

  const footerTap = useRef({ count: 0, last: 0 });

  // 需求2：auto 模式按系统时间解析出实际明暗（17:30–05:30 暗夜）；手动 dark/light 不随时间变
  const resolvedTheme = themeMode === 'auto' ? resolveThemeByTime(new Date()) : themeMode;

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme;
  }, [resolvedTheme]);

  // 简/详阅读态挂到根节点，供 `.detail-note` 全局隐藏次要说明
  useEffect(() => {
    document.documentElement.dataset.detail = readingDetail;
  }, [readingDetail]);

  useEffect(() => {
    const url = new URL(window.location.href);
    const hasFp = url.searchParams.has('fp');
    const rawSeed = url.searchParams.get('seed');
    const dev = url.searchParams.get('dev');
    if (!hasFp && !rawSeed && !dev) return;

    const state = useGameStore.getState();
    if (hasFp || rawSeed) {
      // 不静默改命盘：解析链接中的命帖/命签后弹出确认卡，由用户主动选择是否接帖（保护当前未走完人生与天赋草稿）
      const res = parseFateInput(url.search);
      if (res.ok && res.kind === 'post') {
        state.openFateModal({ kind: 'post', post: res.post });
      } else if (res.ok && res.kind === 'seed') {
        state.openFateModal({ kind: 'seed', seed: res.seed, salt: res.salt });
      } else {
        state.showToast('这条命帖链接似乎不完整，已为你保留当前进度，可让对方重新复制完整链接', 'violet');
      }
    }
    // 安全约束：URL 中的 dev 参数不再直接开启开发者模式（开启仅能通过连点版本号 + 管理员口令验证）
    if (dev && state.devMode) {
      useGameStore.setState({ devMode: false });
    }
    url.searchParams.delete('fp');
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
      // 已是开发者模式时连点 5 次直接关闭（退出免密）；未开启时必须弹出管理员口令输入框，正确才开启
      if (useGameStore.getState().devMode) {
        setDevMode(false);
      } else {
        useGameStore.getState().setDevUnlockOpen(true);
      }
    }
  };

  const selectedTalents = selectedIds.map((id) => TALENT_MAP[id]).filter(Boolean);
  const finalAttributes = computeFinalAttributes(innate, bonus, selectedTalents);
  const profile = deriveDestinyProfile(innate, finalAttributes, selectedTalents);

  return (
    <div className="relative min-h-screen w-full" data-theme={resolvedTheme} data-detail={readingDetail}>
      <StarfieldCanvas />
      <SceneFxOverlay />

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
          title="命途回响 v1.5.1"
          className="rounded-lg px-3 py-1.5 transition hover:text-gold-light"
        >
          命途回响 · 月光宝盒 <span className="font-mono text-gold/60">v1.5.1</span>
          <span className="detail-note mx-2 text-gold/30">◆</span>
          <span className="detail-note">原创人生推演与多维叙事</span>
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
      <FatePostModal />
      <DevUnlockModal />
      <ToastHost />
    </div>
  );
}
