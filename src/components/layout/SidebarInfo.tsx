import { useEffect, useState } from 'react';
import { Award, BookOpen, CalendarClock, Coins, History, Sparkles } from 'lucide-react';
import { ACHIEVEMENTS, RECENT_LIVES_MOCK } from '../../data/achievements';
import { getDailySeedCode, getTodayKey } from '../../engine/rng';
import { dailyVerseForSeed } from '../../engine/dailyVerse';
import { useGameStore } from '../../store/useGameStore';
import MoonlightBoxCard from '../box/MoonlightBoxCard';

export default function SidebarInfo({ compact = false }: { compact?: boolean }) {
  const meta = useGameStore((s) => s.meta);
  const recentLives = useGameStore((s) => s.recentLives);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const openDailyFateModal = useGameStore((s) => s.openDailyFateModal);

  const unlockedCount = meta.achievements.length;
  const totalAch = ACHIEVEMENTS.length;
  // 统一使用本地北京时间算法（与 /api/daily-seed 同一 hash 规则）：正式站与 GitHub Pages 永远同码；每 30 秒检查跨午夜自动刷新
  const [nowTick, setNowTick] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(t);
  }, []);
  const nowDate = new Date(nowTick);
  const dailySeed = getDailySeedCode(nowDate);
  const todayLabel = getTodayKey(nowDate).replace(/-/g, '.');
  const verse = dailyVerseForSeed(dailySeed);
  const lives = recentLives.length > 0 ? recentLives.slice(0, 2) : RECENT_LIVES_MOCK;

  if (compact) {
    return (
      <aside className="space-y-3">
        <section className="glass-panel p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-serif font-semibold text-slate-100">
              <Coins className="h-3.5 w-3.5 text-gold" />
              因果传承
            </span>
            <span className="font-mono text-xs text-slate-300">
              因果 <span className="font-bold text-gold-light">{meta.causality}</span> · 印记{' '}
              <span className="font-bold text-purple-300">{meta.reincarnationMarks}</span>
            </span>
          </div>
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setActiveModal('archive')}
              className="flex items-center justify-between rounded-lg border border-gold/25 bg-gold/[0.06] px-2.5 py-2 text-xs text-slate-100 transition hover:border-gold/50"
            >
              <span className="flex items-center gap-1.5">
                <BookOpen className="h-3.5 w-3.5 text-gold" />
                人生卷宗
              </span>
              <span className="font-mono text-[10px] text-spirit">本地</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('achievements')}
              className="flex items-center justify-between rounded-lg border border-gold/25 bg-gold/[0.06] px-2.5 py-2 text-xs text-slate-100 transition hover:border-gold/50"
            >
              <span className="flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5 text-gold" />
                成就图鉴
              </span>
              <span className="font-mono text-[10px] text-gold-light">
                {unlockedCount}/{totalAch}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('talents')}
              className="flex items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 text-xs text-slate-200 transition hover:border-gold/40"
            >
              <span className="flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-purple-300" />
                天赋图鉴
              </span>
            </button>
            <button
              type="button"
              onClick={openDailyFateModal}
              className="flex items-center justify-between rounded-lg border border-spirit/25 bg-spirit/[0.06] px-2.5 py-2 text-xs text-spirit transition hover:bg-spirit/15"
            >
              <span className="flex items-center gap-1.5">
                <CalendarClock className="h-3.5 w-3.5" />
                今日命途
              </span>
            </button>
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px] text-slate-400">
            <span>碎片 {meta.fragments.boxFragment} · 铜钱 {meta.fragments.oldCoin} · 梦余响 {meta.fragments.dreamEcho}</span>
            <span className="font-mono text-spirit/90">#{dailySeed}</span>
          </div>
        </section>

        <section className="glass-panel p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="flex items-center gap-1.5 font-serif font-semibold text-slate-100">
              <History className="h-3.5 w-3.5 text-gold" />
              最近人生
            </span>
            <button type="button" onClick={() => setActiveModal('archive')} className="text-[11px] text-gold-light/85 hover:text-gold-light">
              全部卷宗
            </button>
          </div>
          <div className="mt-2 space-y-1.5">
            {lives.slice(0, 2).map((life) => (
              <button
                key={life.id}
                type="button"
                onClick={() => setActiveModal('archive')}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                  life.anomaly ? 'border-purple-400/25 bg-purple-950/20' : 'border-white/[0.06] bg-white/[0.025] hover:border-gold/25'
                }`}
              >
                <span className="truncate font-serif text-slate-200">{life.title}</span>
                <span className="shrink-0 font-mono text-[11px] text-gold-light">
                  {life.age} 岁 · {life.evaluation}
                </span>
              </button>
            ))}
          </div>
        </section>
      </aside>
    );
  }

  return (
    <aside className="space-y-4">
      {/* 因果传承 */}
      <section className="glass-panel p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Coins className="h-4 w-4 text-gold" />
            <h3 className="font-serif text-base font-semibold tracking-widest text-slate-100">因果传承</h3>
          </div>
          <span className="rounded-full border border-purple-400/30 bg-purple-500/10 px-2 py-0.5 text-[10px] text-purple-300">
            跨世不灭
          </span>
        </div>

        <div className="mt-3 flex items-end justify-between rounded-xl border border-gold/20 bg-gold/[0.05] px-3.5 py-3">
          <div>
            <p className="text-[11px] text-slate-400">因果点</p>
            <p className="font-mono text-2xl font-bold text-gold-light">{meta.causality}</p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-slate-400">轮回印记</p>
            <p className="font-mono text-lg font-semibold text-purple-300">× {meta.reincarnationMarks}</p>
          </div>
        </div>

        <div className="mt-2.5 grid grid-cols-3 gap-2 text-center">
          {[
            { label: '盒之残片', val: meta.fragments.boxFragment },
            { label: '旧铜钱', val: meta.fragments.oldCoin },
            { label: '梦余响', val: meta.fragments.dreamEcho },
          ].map((f) => (
            <div key={f.label} className="rounded-lg border border-white/[0.05] bg-white/[0.02] py-2">
              <p className="font-mono text-sm font-semibold text-slate-200">{f.val}</p>
              <p className="mt-0.5 text-[10px] text-slate-500">{f.label}</p>
            </div>
          ))}
        </div>
        <p className="mt-2.5 text-[11px] leading-relaxed text-slate-500">
          {meta.livesLived && meta.livesLived > 0
            ? `已历经 ${meta.livesLived} 世 · 因果不息，可唤醒隐藏天赋与仙途。`
            : '每一世落幕皆可凝为因果，于来生换得非凡命格与星盒之秘。'}
        </p>
      </section>

      {/* 月光宝盒入口（保留主界面大入口卡） */}
      <MoonlightBoxCard />

      {/* 人生卷宗与本地存档 */}
      <button
        type="button"
        onClick={() => setActiveModal('archive')}
        className="glass-panel w-full p-4 text-left transition hover:border-gold/40"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-gold" />
            <h3 className="font-serif text-base font-semibold tracking-widest text-slate-100">人生卷宗</h3>
          </div>
          <span className="rounded-md border border-spirit/30 bg-spirit/10 px-2 py-0.5 text-[11px] text-spirit">本地留存</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          3 个存档位 · 全世时间轴回溯 · 小说连读与存档导出
        </p>
        <p className="mt-1 text-[11px] text-slate-400">不联网、不注册，人生自动收进本地卷宗库</p>
      </button>

      {/* 成就进度 */}
      <button
        type="button"
        onClick={() => setActiveModal('achievements')}
        className="glass-panel w-full p-4 text-left transition hover:border-gold/40"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-gold" />
            <h3 className="font-serif text-base font-semibold tracking-widest text-slate-100">成就图鉴</h3>
          </div>
          <span className="font-mono text-xs text-gold-light">
            {unlockedCount} / {totalAch}
          </span>
        </div>
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-gold/15">
          <div
            className="h-full rounded-full bg-gradient-to-r from-gold-dim to-gold-light transition-all duration-500"
            style={{ width: `${Math.max(unlockedCount === 0 ? 0 : 6, (unlockedCount / totalAch) * 100)}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] text-slate-400">图鉴深处，还藏着三枚未曾命名的星印。</p>
      </button>

      {/* 最近人生 */}
      <section className="glass-panel p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-gold" />
            <h3 className="font-serif text-base font-semibold tracking-widest text-slate-100">最近人生</h3>
          </div>
          <span className="text-[10px] text-slate-500">{recentLives.length > 0 ? '前尘实录' : '残卷示例'}</span>
        </div>

        <div className="mt-3 space-y-2.5">
          {lives.map((life) => (
            <div
              key={life.id}
              className={`rounded-xl border p-3 transition ${
                life.anomaly
                  ? 'border-purple-400/25 bg-purple-950/20'
                  : 'border-white/[0.06] bg-white/[0.025] hover:border-gold/25'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-serif font-medium text-slate-200">{life.title}</span>
                <span className={life.anomaly ? 'font-mono text-purple-300' : 'font-mono text-slate-400'}>
                  {life.age} 岁
                </span>
              </div>
              <p className={`mt-1 text-[11px] font-medium ${life.anomaly ? 'text-purple-300' : 'text-gold-light'}`}>
                {life.evaluation}
              </p>
              <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-slate-400">{life.ending}</p>
              {life.anomaly && (
                <span className="mt-1.5 inline-block rounded border border-purple-400/30 bg-purple-500/10 px-1.5 py-0.5 text-[10px] text-purple-200">
                  命途异常，因果未散
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 每日命途 */}
      <section className="glass-panel p-4">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-spirit" />
          <h3 className="font-serif text-base font-semibold tracking-widest text-slate-100">每日命途</h3>
        </div>
        <p className="mt-2 font-serif text-xs leading-relaxed text-gold-light/90">{verse.poem}</p>
        <div className="mt-2.5 flex items-center justify-between rounded-xl border border-spirit/20 bg-spirit/[0.05] px-3 py-2.5">
          <div>
            <p className="font-mono text-[11px] text-slate-400">{todayLabel}</p>
            <p className="mt-0.5 font-mono text-xs font-semibold text-spirit">#{dailySeed}</p>
          </div>
          <button
            type="button"
            onClick={openDailyFateModal}
            title="打开今日天命帖：看今日签诗、选推荐天赋或保留自己的天赋进入开局预览"
            className="flex items-center gap-1 rounded-lg border border-spirit/35 bg-spirit/15 px-2.5 py-1.5 text-xs text-spirit transition hover:bg-spirit/20"
          >
            <Sparkles className="h-3 w-3" />
            共赴
          </button>
        </div>
        <p className="mt-2 text-[11px] leading-relaxed text-slate-500">天下人同签同池，点开看今日签诗与开局预览；切签不清你的自由点。</p>
      </section>
    </aside>
  );
}
