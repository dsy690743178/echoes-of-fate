import { Award, ListTree, Moon, Orbit, ScrollText, Sun, Volume2, VolumeX } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';
import { playClick } from '../../utils/sound';

export default function TopBar() {
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const toggleSound = useGameStore((s) => s.toggleSound);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const readingDetail = useGameStore((s) => s.readingDetail);
  const toggleReadingDetail = useGameStore((s) => s.toggleReadingDetail);
  const themeMode = useGameStore((s) => s.themeMode);
  const toggleThemeMode = useGameStore((s) => s.toggleThemeMode);
  const conciseMode = readingDetail === 'concise';

  const openModal = (m: 'achievements' | 'talents') => {
    playClick(soundEnabled);
    setActiveModal(m);
  };

  return (
    <header className="relative z-20 mx-auto w-full max-w-[1440px] px-4 pt-5 sm:px-6">
      <div
        className={`glass-panel flex flex-col gap-3 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 ${
          conciseMode ? 'py-2.5' : 'gap-4 py-3.5'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className={`seal-stamp flex shrink-0 items-center justify-center rounded-lg ${conciseMode ? 'h-10 w-10' : 'h-12 w-12 sm:h-14 sm:w-14'}`}>
            <span className={`font-serif font-bold text-amber-50 ${conciseMode ? 'text-xl' : 'text-2xl sm:text-3xl'}`}>命</span>
          </div>
          <div>
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
              <h1 className={`font-serif font-bold tracking-[0.16em] gold-text ${conciseMode ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl'}`}>命途回响</h1>
              <span className={`font-serif tracking-[0.2em] text-spirit ${conciseMode ? 'text-sm' : 'text-base sm:text-lg'}`}>月光宝盒</span>
            </div>
            <p className="detail-note mt-0.5 text-xs tracking-[0.24em] text-slate-400">
              一掷因果 · 照见命途
              <span className="ml-2 hidden whitespace-nowrap font-mono text-[10px] tracking-widest text-slate-400 lg:inline">
                ECHOES OF FATE
              </span>
            </p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={toggleReadingDetail}
            title={readingDetail === 'full' ? '当前：详尽批注 · 点击收起解释性小字' : '当前：简洁阅读 · 点击展开批注'}
            className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs transition ${
              readingDetail === 'full'
                ? 'border-gold/45 bg-gold/15 text-gold-light'
                : 'border-slate-700 bg-slate-900/60 text-slate-200 hover:text-gold-light'
            }`}
          >
            <ListTree className="h-4 w-4" />
            <span>{readingDetail === 'full' ? '详' : '简'}</span>
          </button>

          <button
            type="button"
            onClick={toggleThemeMode}
            aria-label="切换配色模式（自动/暗夜/明亮）"
            title={
              themeMode === 'auto'
                ? '当前：自动（按系统时间 17:30–05:30 暗夜）'
                : themeMode === 'light'
                  ? '当前：明亮配色'
                  : '当前：暗夜配色'
            }
            className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900/60 px-3 text-xs text-slate-200 transition hover:border-gold/40 hover:text-gold-light"
          >
            {themeMode === 'auto' ? <Orbit className="h-4 w-4" /> : themeMode === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            <span className="detail-note hidden sm:inline">{themeMode === 'auto' ? '自动' : themeMode === 'light' ? '暗夜' : '明亮'}</span>
          </button>

          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
            title={soundEnabled ? '音效已开启' : '音效已关闭'}
            className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-xs transition ${
              soundEnabled
                ? 'border-gold/30 bg-gold/10 text-gold-light'
                : 'border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200'
            }`}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            <span className="detail-note hidden sm:inline">{soundEnabled ? '音律' : '静音'}</span>
          </button>

          {!conciseMode && (
            <>
              <button
                type="button"
                onClick={() => openModal('talents')}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/60 px-3 text-xs text-slate-200 transition hover:border-gold/40 hover:text-gold-light"
              >
                <ScrollText className="h-4 w-4 text-gold/80" />
                天赋图鉴
              </button>

              <button
                type="button"
                onClick={() => openModal('achievements')}
                className="flex h-10 items-center gap-1.5 rounded-xl border border-slate-700/80 bg-slate-900/60 px-3 text-xs text-slate-200 transition hover:border-gold/40 hover:text-gold-light"
              >
                <Award className="h-4 w-4 text-gold/80" />
                成就图鉴
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
