import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  ChevronLeft,
  ChevronRight,
  FastForward,
  Home,
  Pause,
  Play,
  SkipForward,
  Type,
  Volume2,
  VolumeX,
} from 'lucide-react';
import TimelinePanel from '../components/sim/TimelinePanel';
import EventCard from '../components/sim/EventCard';
import Modal from '../components/modals/Modal';
import { ATTRIBUTE_META, ATTRIBUTE_ORDER } from '../engine/attributes';
import { getAttrLabel, getCurrentXiuxianLifespan, getVisibleOptions, hasPendingChoice } from '../engine/simEngine';
import { REALM_LABELS, REALM_POWER } from '../engine/verdict';
import { RARITY_META } from '../data/talents';
import { TALENT_MAP, useGameStore } from '../store/useGameStore';
import { getGenderMeta, type SimAttributes } from '../types';
import { GENRE_META, activeMysteryHint, chapterForAge, temperamentSummary } from '../engine/narrative';

const XIUXIAN_KEYS = ['spiritRoot', 'comprehension', 'daoHeart', 'serendipity', 'karma'];
const XIUXIAN_LABELS: Record<string, string> = {
  spiritRoot: '灵根',
  comprehension: '悟性',
  daoHeart: '道心',
  serendipity: '机缘',
  karma: '业力',
};
const XIUXIAN_COLORS: Record<string, string> = {
  spiritRoot: '#3ec6c0',
  comprehension: '#60a5fa',
  daoHeart: '#d4af37',
  serendipity: '#e879a9',
  karma: '#c084fc',
};

function mortalStageLabel(age: number): string {
  if (age <= 2) return '襁褓婴孩';
  if (age <= 6) return '垂髫稚童';
  if (age <= 12) return '总角少年';
  if (age <= 18) return '青葱年华';
  if (age <= 29) return '弱冠之年';
  if (age <= 39) return '而立岁月';
  if (age <= 49) return '不惑之途';
  if (age <= 59) return '知命之年';
  if (age <= 69) return '花甲晚晴';
  if (age <= 79) return '古稀之年';
  if (age <= 89) return '耄耋之寿';
  return '期颐高寿';
}

function xiuxianRealmLabel(attrs: SimAttributes, flags: string[]): string {
  void attrs;
  if (flags.includes('ascended')) return '仙籍登名';
  const best = flags.reduce((max, f) => (f.startsWith('realm_') ? Math.max(max, REALM_POWER[f] ?? 0) : max), 0);
  if (best === 0 && flags.includes('entered_cultivation')) return '淬体';
  const flag = Object.keys(REALM_POWER).find((k) => REALM_POWER[k] === best) ?? 'realm_mortal';
  return `${REALM_LABELS[flag] ?? '凡人'}境`;
}

export default function SimPage() {
  const sim = useGameStore((s) => s.sim);
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const toggleSound = useGameStore((s) => s.toggleSound);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const setView = useGameStore((s) => s.setView);
  const simChoose = useGameStore((s) => s.simChoose);
  const simContinue = useGameStore((s) => s.simContinue);
  const simAutoStep = useGameStore((s) => s.simAutoStep);
  const simFastForward = useGameStore((s) => s.simFastForward);
  const simNarrativeFastForward = useGameStore((s) => s.simNarrativeFastForward);
  const devMode = useGameStore((s) => s.devMode);
  const readingLarge = useGameStore((s) => s.readingLarge);
  const toggleReadingLarge = useGameStore((s) => s.toggleReadingLarge);
  const simRetreat = useGameStore((s) => s.simRetreat);
  const settleCurrentLife = useGameStore((s) => s.settleCurrentLife);
  const autoDecide = useGameStore((s) => s.autoDecide);
  const setAutoDecide = useGameStore((s) => s.setAutoDecide);

  const [autoPlay, setAutoPlay] = useState(false);
  const [resumeAfterChoice, setResumeAfterChoice] = useState<'auto' | 'fast' | null>(null);
  const [speed, setSpeed] = useState(1);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [reviewOrder, setReviewOrder] = useState<number | null>(null);
  const [flash, setFlash] = useState<Record<string, { delta: number; ts: number }>>({});
  const prevAttrs = useRef<Record<string, number> | null>(null);

  // 属性变动飘标追踪
  useEffect(() => {
    if (!sim) return;
    if (prevAttrs.current) {
      const additions: Record<string, { delta: number; ts: number }> = {};
      for (const [k, v] of Object.entries(sim.attributes)) {
        const prev = prevAttrs.current[k];
        if (prev !== undefined && prev !== v) {
          additions[k] = { delta: v - prev, ts: Date.now() };
        }
      }
      if (Object.keys(additions).length > 0) {
        setFlash((f) => ({ ...f, ...additions }));
      }
    }
    prevAttrs.current = { ...sim.attributes };
  }, [sim?.attributes, sim]);

  useEffect(() => {
    if (Object.keys(flash).length === 0) return;
    const t = window.setTimeout(() => {
      const now = Date.now();
      setFlash((cur) => {
        const next: typeof cur = {};
        for (const [k, v] of Object.entries(cur)) {
          if (now - v.ts < 1200) next[k] = v;
        }
        return next;
      });
    }, 400);
    return () => window.clearTimeout(t);
  }, [flash]);

  // 自动播放定时器：直接读 getState，不因 sim 更新而重置节拍
  useEffect(() => {
    if (!autoPlay) return;
    if (!sim?.alive) {
      setAutoPlay(false);
      return;
    }
    const ms = speed === 1 ? 1450 : speed === 2 ? 720 : 300;
    const id = window.setInterval(() => {
      const state = useGameStore.getState();
      const s = state.sim;
      if (!s || !s.alive) {
        setAutoPlay(false);
        setResumeAfterChoice(null);
        return;
      }
      if (!state.autoDecide) {
        if (hasPendingChoice(s)) {
          setAutoPlay(false);
          setResumeAfterChoice('auto');
          return;
        }
        if (s.activeCard?.event.anomalyTag && !s.activeCard.record) {
          setAutoPlay(false);
          setResumeAfterChoice(null);
          return;
        }
      }
      simAutoStep();
      const after = useGameStore.getState();
      if (!after.autoDecide && after.sim?.alive && hasPendingChoice(after.sim)) {
        setAutoPlay(false);
        setResumeAfterChoice('auto');
      }
    }, ms);
    return () => window.clearInterval(id);
  }, [autoPlay, speed, sim?.alive, simAutoStep]);

  // 遇到异常事件自动暂停，不让玩家错过罕见伏笔
  useEffect(() => {
    if (sim?.activeCard?.event.anomalyTag && autoPlay) {
      setAutoPlay(false);
      setResumeAfterChoice(null);
    }
  }, [sim?.activeCard?.event.id, sim?.activeCard?.event.anomalyTag, autoPlay]);

  const activeCard = sim?.activeCard;
  const isChoicePending = Boolean(activeCard && !activeCard.record && sim?.alive);

  // 未勾选自动决策时：玩家在抉择点选完后，自动接着上次的推演方式继续跑
  useEffect(() => {
    if (!resumeAfterChoice || !sim?.alive || isChoicePending) return;
    if (resumeAfterChoice === 'auto') {
      setResumeAfterChoice(null);
      setAutoPlay(true);
      return;
    }
    simFastForward();
    const cur = useGameStore.getState().sim;
    setResumeAfterChoice(cur?.alive && hasPendingChoice(cur) ? 'fast' : null);
  }, [resumeAfterChoice, isChoicePending, sim?.alive, simFastForward]);

  // 键盘快捷键：1/2/3 抉择，Space 继续；复盘弹窗开启时改为左右方向键翻页
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (reviewOrder !== null && sim) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const idx = sim.history.findIndex((h) => h.order === reviewOrder);
          const nextIdx = e.key === 'ArrowLeft' ? idx - 1 : idx + 1;
          if (idx >= 0 && nextIdx >= 0 && nextIdx < sim.history.length) {
            setReviewOrder(sim.history[nextIdx].order);
          }
        }
        return;
      }
      if (useGameStore.getState().activeModal || !sim?.alive) return;
      if (isChoicePending && activeCard) {
        const opts = getVisibleOptions(activeCard.event, sim);
        const idx = parseInt(e.key, 10) - 1;
        if (!Number.isNaN(idx) && idx >= 0 && idx < opts.length) {
          e.preventDefault();
          simChoose(idx);
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        simContinue();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [sim, activeCard, isChoicePending, simChoose, simContinue, reviewOrder]);

  const isXiuxian = sim?.world === 'xiuxian';
  const isCultivation = isXiuxian || Boolean(sim?.flags.includes('entered_cultivation'));
  const keys = useMemo(() => (isCultivation ? XIUXIAN_KEYS : ATTRIBUTE_ORDER), [isCultivation]);
  const labels = isCultivation ? XIUXIAN_LABELS : Object.fromEntries(ATTRIBUTE_ORDER.map((k) => [k, ATTRIBUTE_META[k].label]));
  const colors = isCultivation
    ? XIUXIAN_COLORS
    : Object.fromEntries(ATTRIBUTE_ORDER.map((k) => [k, ATTRIBUTE_META[k].color]));

  if (!sim) {
    return (
      <div className="relative z-10 flex min-h-screen items-center justify-center">
        <button type="button" onClick={() => setView('home')} className="btn-gold rounded-xl px-6 py-3 text-sm">
          返回命盘
        </button>
      </div>
    );
  }

  const stageText = isCultivation ? xiuxianRealmLabel(sim.attributes, sim.flags) : mortalStageLabel(sim.age);
  const genderMeta = getGenderMeta(sim.gender);
  const genreMeta = GENRE_META[sim.genre ?? 'classic'];
  const currentChapter = chapterForAge(sim.age);
  const temperText = temperamentSummary(sim);
  const mysteryHint = sim.alive && !isCultivation ? activeMysteryHint(sim) : null;
  const rootLabelFlag = sim.flags.find((f) => f.startsWith('spirit_root_label_'));
  const rootTier = rootLabelFlag ? rootLabelFlag.replace('spirit_root_label_', '') : null;

  const reviewIdx = reviewOrder !== null ? sim.history.findIndex((h) => h.order === reviewOrder) : -1;
  const reviewRecord = reviewIdx >= 0 ? sim.history[reviewIdx] : null;
  const reviewPrev = reviewIdx > 0 ? sim.history[reviewIdx - 1] : null;
  const reviewNext = reviewIdx >= 0 && reviewIdx < sim.history.length - 1 ? sim.history[reviewIdx + 1] : null;

  return (
    <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-3 pb-4 pt-3 sm:px-6 sm:pt-4">
      {/* 顶部栏：年龄、命签、入口 */}
      <header className="glass-panel flex flex-wrap items-center justify-between gap-3 px-3 py-2.5 sm:px-6 sm:py-3">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => {
              setAutoPlay(false);
              setView('home');
            }}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/60 px-2.5 py-1.5 text-xs text-slate-300 transition hover:text-gold-light"
          >
            <Home className="h-3.5 w-3.5" />
            命盘
          </button>
          <div className="flex items-baseline gap-2.5">
            <motion.span
              key={sim.age}
              initial={{ y: -8, opacity: 0.4 }}
              animate={{ y: 0, opacity: 1 }}
              className="font-serif text-4xl font-bold gold-text sm:text-5xl"
            >
              {sim.age}
            </motion.span>
            <span className="font-serif text-lg text-slate-200">岁</span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs ${
                isCultivation
                  ? 'border-spirit/40 bg-spirit/10 text-spirit'
                  : 'border-gold/25 bg-gold/5 text-gold-light/90'
              }`}
            >
              {stageText}
            </span>
            <span
              title={genderMeta.label}
              className="rounded-full border border-purple-300/25 bg-purple-400/10 px-2.5 py-0.5 text-xs text-purple-200"
            >
              {genderMeta.short}
            </span>
            {isCultivation && !isXiuxian && (
              <span className="hidden rounded-full border border-spirit/25 bg-spirit/5 px-2 py-0.5 text-[11px] text-spirit sm:inline">
                凡尘入道
              </span>
            )}
            {!isCultivation && sim.genre && sim.genre !== 'classic' && (
              <span
                title={`${genreMeta.subtitle} · ${genreMeta.tagLine}`}
                className="hidden rounded-full border border-gold/30 bg-gold/[0.06] px-2.5 py-0.5 text-xs text-gold-light/90 md:inline"
              >
                {genreMeta.label}卷
              </span>
            )}
          </div>
          {isXiuxian && rootTier && (
            <span className="hidden rounded-md border border-spirit/30 bg-spirit/5 px-2 py-0.5 text-xs text-spirit md:inline">
              {rootTier} · {sim.flags.some((f) => f === 'ascended') ? '已登仙' : '仙途推演中'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="hidden rounded-md border border-gold/15 bg-slate-950/40 px-2.5 py-1 font-mono text-xs text-slate-400 sm:inline">
            命签 #{sim.seed}
          </span>
          <button
            type="button"
            onClick={toggleReadingLarge}
            title={readingLarge ? '当前大字阅读，点击切回标准字号' : '切换大字阅读'}
            className={`flex h-9 items-center gap-1 rounded-lg border px-2 text-xs transition ${readingLarge ? 'border-gold/45 bg-gold/15 text-gold-light' : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:text-gold-light'}`}
          >
            <Type className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700/80 bg-slate-900/60 text-slate-300 hover:text-gold-light"
            title={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={() => setActiveModal('achievements')}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/60 px-3 text-xs text-slate-200 hover:border-gold/40"
          >
            <Award className="h-3.5 w-3.5 text-gold" />
            成就
          </button>
        </div>
      </header>

      {/* 实时属性数值条（带增减飘标） */}
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
        <span className="font-serif font-medium tracking-widest text-gold-light">
          {currentChapter.numeral} · {currentChapter.title}
        </span>
        <span className="text-slate-400">{currentChapter.motto}</span>
        <span className="text-slate-600">|</span>
        <span>
          性情 · <span className="text-slate-200">{temperText}</span>
        </span>
      </div>

      <div className={`mt-3 grid grid-cols-3 gap-2 sm:gap-2.5 ${isCultivation ? 'sm:grid-cols-5' : 'sm:grid-cols-6'}`}>
        {keys.map((k) => {
          const val = sim.attributes[k] ?? 0;
          const f = flash[k];
          const showFlash = f && Date.now() - f.ts < 1100;
          return (
            <div key={k} className="glass-panel relative flex items-center justify-between px-2.5 py-2 sm:px-3.5 sm:py-2.5">
              <div className="flex items-center gap-1 text-xs text-slate-300 sm:gap-1.5">
                <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: colors[k] }} />
                {labels[k] ?? getAttrLabel(k)}
              </div>
              <div className="flex items-center gap-1">
                <span className={`font-mono text-base font-bold sm:text-lg ${val >= 8 ? 'text-gold-light' : 'text-slate-50'}`}>{val}</span>
                <AnimatePresence>
                  {showFlash && (
                    <motion.span
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -12 }}
                      className={`absolute right-2 top-0 font-mono text-xs font-bold ${f.delta > 0 ? 'text-gold-light' : 'text-rose-300'}`}
                    >
                      {f.delta > 0 ? `+${f.delta}` : f.delta}
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </div>
          );
        })}
      </div>

      {/* 主内容：左雷达+时间轴，右事件卡 */}
      <main className="mt-4 grid flex-1 grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="order-2 space-y-4 lg:order-1 lg:col-span-3">
          <section className="glass-panel p-4">
            <div className="flex items-center justify-between text-xs">
              <span className="font-serif tracking-widest text-slate-300">命格与天赋</span>
              {sim.anomalies.length > 0 && (
                <span className="rounded-full border border-purple-400/30 bg-purple-500/10 px-2 py-0.5 text-[10px] text-purple-300">
                  命途微澜 ×{sim.anomalies.length}
                </span>
              )}
            </div>

            {isCultivation && (
              <div className="mt-2 rounded-xl border border-spirit/20 bg-spirit/[0.04] p-3 text-xs">
                {(() => {
                  const life = getCurrentXiuxianLifespan(sim);
                  const lifeStageLabel = !isXiuxian && life.label === '凡人' ? '淬体' : life.label;
                  const pctLeft = Math.max(0, Math.min(100, Math.round((1 - sim.age / life.limit) * 100)));
                  return (
                    <>
                      <div className="flex items-center justify-between text-slate-300">
                        <span>寿元上限 · {lifeStageLabel}境</span>
                        <span className="font-mono text-spirit">{sim.age} / {life.limit}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all ${pctLeft < 15 ? 'bg-purple-400' : 'bg-gradient-to-r from-spirit to-gold'}`}
                          style={{ width: `${Math.max(pctLeft, 2)}%` }}
                        />
                      </div>
                      {!isXiuxian && sim.cultivationStartAge !== undefined && (
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          于 {sim.cultivationStartAge} 岁凡尘入道 · 突破境界可增长寿元
                        </p>
                      )}
                      {(sim.attributes.karma ?? 0) >= 8 && (
                        <p className="mt-2 text-[11px] text-purple-300">业力深重（{sim.attributes.karma}）：心魔与天雷威势加重，宜静心化解。</p>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
            <div className="mt-2 flex flex-wrap justify-center gap-1.5">
              {sim.talentIds.map((id) => {
                const t = TALENT_MAP[id];
                if (!t) return null;
                return (
                  <span
                    key={id}
                    title={t.description}
                    className={`rounded-md border px-2 py-0.5 text-[10px] ${RARITY_META[t.rarity].badgeClass}`}
                  >
                    {t.name}
                  </span>
                );
              })}
            </div>
          </section>

          <TimelinePanel
            history={sim.history}
            selectedOrder={reviewOrder}
            onSelect={(ord) => {
              setAutoPlay(false);
              setReviewOrder(ord);
            }}
          />
        </div>

        <div className="order-1 flex flex-col lg:order-2 lg:col-span-9">
          {sim.lastInterlude && (
            <div className="mb-3 rounded-2xl border border-gold/25 bg-gradient-to-r from-gold/[0.07] via-slate-900/75 to-spirit/[0.05] px-4 py-3 shadow-sm">
              <p className="font-serif text-xs font-semibold tracking-[0.22em] text-gold-light">岁月掠影 · 翻过一页</p>
              <p className="reading-body mt-1 text-sm text-slate-200">{sim.lastInterlude}</p>
            </div>
          )}

          <div className="flex-1">
            <AnimatePresence mode="wait">
              {activeCard ? (
                <EventCard key={`${sim.age}-${activeCard.event.id}-${activeCard.record?.order ?? 'choice'}`} card={activeCard} sim={sim} speed={speed} />
              ) : (
                <div key="empty-card" className="glass-panel p-10 text-center font-serif text-slate-400">
                  流年更迭，静待落笔……
                </div>
              )}
            </AnimatePresence>
          </div>

          {mysteryHint && (
            <p className="mt-3 rounded-xl border border-purple-400/20 bg-purple-500/[0.04] px-3.5 py-2.5 text-xs italic leading-relaxed text-purple-200/85">
              命途余音：{mysteryHint}
            </p>
          )}

          {sim.alive && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>已走过 {sim.totalEvents ?? sim.history.length} 段际遇 · 每个抉择都会写入此生因果与性情</span>
              <button
                type="button"
                title="主动在此处搁笔，此世将以「留白」卷结算并收进人生卷宗（不会重复结算）"
                onClick={() => {
                  if (!confirmEnd) {
                    setConfirmEnd(true);
                    window.setTimeout(() => setConfirmEnd(false), 3000);
                  } else {
                    setAutoPlay(false);
                    settleCurrentLife();
                  }
                }}
                className={`transition ${confirmEnd ? 'text-gold-light underline' : 'text-slate-400 hover:text-slate-200'}`}
              >
                {confirmEnd ? '再点确认：以「留白」收笔' : '在此收笔（留白）'}
              </button>
            </div>
          )}
        </div>
      </main>

      {/* 底部控制栏：吸底不遮挡内容，移动端全按钮可见 */}
      <div className="sticky bottom-0 z-30 mt-4 rounded-2xl border border-gold/20 bg-[#0b0f1e]/95 px-3 py-2.5 shadow-[0_-10px_32px_rgba(0,0,0,0.5)] backdrop-blur-md sm:px-4 sm:py-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!sim.alive || isChoicePending}
            onClick={() => {
              setAutoPlay(false);
              setResumeAfterChoice(null);
              simContinue();
            }}
            className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-bold tracking-wider transition sm:gap-2 sm:px-6 sm:py-3 sm:text-sm sm:tracking-widest ${
              sim.alive && !isChoicePending
                ? 'btn-gold'
                : 'cursor-not-allowed border border-slate-800 bg-slate-900/60 text-slate-500'
            }`}
          >
            {sim.alive ? (
              <>
                <span className="hidden sm:inline">{isChoicePending ? '请先择一抉择' : '继续推演'}</span>
                <span className="sm:hidden">{isChoicePending ? '请先抉择' : '继续推演'}</span>
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </>
            ) : (
              '此生已至终章'
            )}
          </button>

          {!sim.alive && (
            <button
              type="button"
              onClick={() => {
                setAutoPlay(false);
                setResumeAfterChoice(null);
                settleCurrentLife();
              }}
              className="btn-gold flex flex-1 animate-pulse items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold tracking-widest sm:flex-none sm:px-7 sm:py-3 sm:text-sm"
            >
              {sim.flags.includes('ascended') ? '白日飞升 · 登仙结算' : '命途结算 · 凝练因果'}
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          {sim.alive && (
            <>
              {isCultivation && (
                <>
                  <button
                    type="button"
                    disabled={isChoicePending}
                    title={isChoicePending ? '请先定夺当前抉择，再入定闭关' : '闭关十载，遇关键抉择自动停下'}
                    onClick={() => {
                      setAutoPlay(false);
                      setResumeAfterChoice(null);
                      simRetreat(10);
                    }}
                    className="rounded-xl border border-spirit/40 bg-spirit/10 px-2.5 py-2.5 text-xs font-medium text-spirit transition hover:bg-spirit/20 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    闭关十载
                  </button>
                  <button
                    type="button"
                    disabled={isChoicePending}
                    title={isChoicePending ? '请先定夺当前抉择，再入定闭关' : '闭关一甲子，遇关键抉择自动停下'}
                    onClick={() => {
                      setAutoPlay(false);
                      setResumeAfterChoice(null);
                      simRetreat(60);
                    }}
                    className="rounded-xl border border-spirit/30 bg-spirit/[0.06] px-2.5 py-2.5 text-xs text-spirit/90 transition hover:bg-spirit/15 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    闭关一甲子
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  if (autoPlay) {
                    setAutoPlay(false);
                    setResumeAfterChoice(null);
                  } else {
                    setResumeAfterChoice(null);
                    setAutoPlay(true);
                  }
                }}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition sm:px-4 ${
                  autoPlay
                    ? 'border-gold/50 bg-gold/15 text-gold-light'
                    : 'border-slate-700 bg-slate-900/70 text-slate-200 hover:border-gold/30'
                }`}
              >
                {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {autoPlay ? '暂停推演' : '自动推演'}
              </button>

              <div className="flex rounded-xl border border-slate-700/80 bg-slate-950/60 p-0.5 sm:p-1">
                {[1, 2, 4].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setSpeed(s)}
                    className={`rounded-lg px-2 py-1 font-mono text-[11px] transition sm:px-2.5 sm:py-1.5 sm:text-xs ${
                      speed === s ? 'bg-gold/20 text-gold-light' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                disabled={isChoicePending}
                title={isChoicePending ? '请先定夺当前抉择，再翻向下一页' : '岁月快进：推进到下一折、下一处关键剧情或抉择关口即停，并写下「岁月掠影」'}
                onClick={() => {
                  setAutoPlay(false);
                  setResumeAfterChoice(null);
                  simNarrativeFastForward();
                }}
                className="flex items-center gap-1 rounded-xl border border-gold/40 bg-gold/10 px-3 py-2.5 text-xs font-medium text-gold-light transition hover:bg-gold/20 disabled:cursor-not-allowed disabled:opacity-40 sm:gap-1.5 sm:px-3.5"
              >
                <FastForward className="h-3.5 w-3.5" />
                岁月快进
              </button>

              {devMode && (
                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    simFastForward();
                    const cur = useGameStore.getState().sim;
                    setResumeAfterChoice(cur?.alive && !useGameStore.getState().autoDecide && hasPendingChoice(cur) ? 'fast' : null);
                  }}
                  title="开发者测试工具：一键推演至人生终点（普通玩家默认不显示）"
                  className="flex items-center gap-1 rounded-xl border border-spirit/30 bg-spirit/10 px-3 py-2.5 text-xs text-spirit transition hover:bg-spirit/20 sm:gap-1.5 sm:px-3.5"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  速览此生（测试）
                </button>
              )}

              <label
                title="勾选后，自动推演会替你选择选项；取消勾选则遇到抉择点暂停，由你亲自定夺"
                className={`flex cursor-pointer select-none items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs transition ${
                  autoDecide
                    ? 'border-gold/35 bg-gold/[0.08] text-gold-light'
                    : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:border-gold/30'
                }`}
              >
                <input
                  type="checkbox"
                  checked={autoDecide}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setAutoDecide(checked);
                    if (!checked && autoPlay) {
                      const cur = useGameStore.getState().sim;
                      if (cur && hasPendingChoice(cur)) {
                        setAutoPlay(false);
                        setResumeAfterChoice('auto');
                      }
                    }
                  }}
                  className="h-3.5 w-3.5 accent-amber-400 [color-scheme:dark]"
                />
                自动决策
              </label>
            </>
          )}
        </div>

        <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
          <span className="flex items-center gap-1.5">
            <FastForward className="h-3 w-3 shrink-0 text-gold/60" />
            {autoPlay
              ? `自动推演中 · ${speed} 倍速${autoDecide ? ' · 自动抉择' : ' · 遇抉择即停'}`
              : resumeAfterChoice === 'fast' && isChoicePending
                ? '已停在抉择点 · 选好后将自动继续速览此生'
                : isChoicePending
                  ? '请定夺上方选项 · 每个抉择都会写入此生因果'
                  : `自动决策已${autoDecide ? '开启' : '关闭（抉择由你定）'}`}
          </span>
          <span className="hidden text-slate-500 sm:inline">空格键继续 · 数字键择选</span>
        </div>
      </div>

      {/* 人生时间轴往事复盘弹窗 */}
      <Modal
        open={reviewOrder !== null && Boolean(reviewRecord)}
        onClose={() => setReviewOrder(null)}
        title={reviewRecord ? `${reviewRecord.age} 岁 · ${reviewRecord.title}` : '往事复盘'}
        subtitle={
          reviewRecord
            ? `第 ${reviewIdx + 1} / ${sim.history.length} 段际遇 · ${reviewRecord.type}${reviewRecord.anomalyTag ? ' · 命途微澜' : reviewRecord.key ? ' · 关键节点' : ''}`
            : undefined
        }
        maxWidth="max-w-2xl"
      >
        {reviewRecord && (
          <div className="space-y-4">
            <div>
              <p className="text-xs font-medium tracking-widest text-slate-400">当时情景</p>
              <p className="reading-body mt-1.5 rounded-2xl border border-white/[0.07] bg-slate-950/50 p-4 font-serif text-base text-slate-100 sm:text-lg">
                {reviewRecord.text}
              </p>
            </div>

            {reviewRecord.chosenOption && (
              <div>
                <p className="text-xs font-medium tracking-widest text-gold/80">你的抉择</p>
                <p className="mt-1.5 rounded-xl border border-gold/30 bg-gold/[0.08] px-4 py-2.5 font-serif text-sm font-semibold text-gold-light sm:text-base">
                  择「{reviewRecord.chosenOption}」
                </p>
              </div>
            )}

            <div>
              <p className="text-xs font-medium tracking-widest text-slate-400">{reviewRecord.died ? '人生终章' : '当年回响'}</p>
              <p
                className={`reading-body mt-1.5 rounded-2xl border p-4 font-serif text-base ${
                  reviewRecord.died
                    ? 'border-gold/40 bg-gold/[0.07] text-amber-50'
                    : reviewRecord.anomalyTag
                      ? 'border-purple-400/30 bg-purple-500/[0.07] text-purple-100'
                      : 'border-spirit/20 bg-spirit/[0.04] text-slate-200'
                }`}
              >
                {reviewRecord.died ? reviewRecord.deathText : reviewRecord.outcomeText || reviewRecord.text}
              </p>
              {reviewRecord.waiverText && (
                <p className="mt-2 rounded-xl border border-spirit/40 bg-spirit/10 px-3.5 py-2 text-xs text-spirit">
                  护命回响：{reviewRecord.waiverText}
                </p>
              )}
            </div>

            {Object.keys(reviewRecord.effects ?? {}).length > 0 && (
              <div>
                <p className="text-xs font-medium tracking-widest text-slate-400">数值变动</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {Object.entries(reviewRecord.effects).map(([k, v]) => (
                    <span
                      key={k}
                      className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${
                        (v ?? 0) >= 0
                          ? 'border-gold/30 bg-gold/10 text-gold-light'
                          : 'border-rose-400/35 bg-rose-500/10 text-rose-300'
                      }`}
                    >
                      {getAttrLabel(k)} {(v ?? 0) >= 0 ? `+${v}` : v}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
              <button
                type="button"
                disabled={!reviewPrev}
                onClick={() => reviewPrev && setReviewOrder(reviewPrev.order)}
                className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-xs text-slate-200 transition hover:border-gold/40 hover:text-gold-light disabled:cursor-not-allowed disabled:opacity-35"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                上一段往事
              </button>
              <span className="text-xs text-slate-500">
                {reviewIdx + 1} / {sim.history.length} · 方向键 ← → 翻页
              </span>
              <button
                type="button"
                disabled={!reviewNext}
                onClick={() => reviewNext && setReviewOrder(reviewNext.order)}
                className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900/70 px-3.5 py-2 text-xs text-slate-200 transition hover:border-gold/40 hover:text-gold-light disabled:cursor-not-allowed disabled:opacity-35"
              >
                下一段往事
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
