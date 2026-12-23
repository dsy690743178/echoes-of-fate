import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Award,
  FastForward,
  Home,
  Pause,
  Play,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import AstrolabeRadar from '../components/attributes/AstrolabeRadar';
import TimelinePanel from '../components/sim/TimelinePanel';
import EventCard from '../components/sim/EventCard';
import { ATTRIBUTE_META, ATTRIBUTE_ORDER } from '../engine/attributes';
import { getAttrLabel, getCurrentXiuxianLifespan, getVisibleOptions } from '../engine/simEngine';
import { REALM_LABELS, REALM_POWER } from '../engine/verdict';
import { RARITY_META } from '../data/talents';
import { TALENT_MAP, useGameStore } from '../store/useGameStore';
import type { SimAttributes } from '../types';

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
  const simRetreat = useGameStore((s) => s.simRetreat);
  const settleCurrentLife = useGameStore((s) => s.settleCurrentLife);

  const [autoPlay, setAutoPlay] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [confirmEnd, setConfirmEnd] = useState(false);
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
      const s = useGameStore.getState().sim;
      if (!s || !s.alive) {
        setAutoPlay(false);
        return;
      }
      simAutoStep();
    }, ms);
    return () => window.clearInterval(id);
  }, [autoPlay, speed, sim?.alive, simAutoStep]);

  // 遇到异常事件自动暂停，不让玩家错过罕见伏笔
  useEffect(() => {
    if (sim?.activeCard?.event.anomalyTag && autoPlay) {
      setAutoPlay(false);
    }
  }, [sim?.activeCard?.event.id, sim?.activeCard?.event.anomalyTag, autoPlay]);

  const activeCard = sim?.activeCard;
  const isChoicePending = Boolean(activeCard && !activeCard.record && sim?.alive);

  // 键盘快捷键：1/2/3 抉择，Space 继续
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (useGameStore.getState().activeModal || !sim?.alive) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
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
  }, [sim, activeCard, isChoicePending, simChoose, simContinue]);

  const isXiuxian = sim?.world === 'xiuxian';
  const keys = useMemo(() => (isXiuxian ? XIUXIAN_KEYS : ATTRIBUTE_ORDER), [isXiuxian]);
  const labels = isXiuxian ? XIUXIAN_LABELS : Object.fromEntries(ATTRIBUTE_ORDER.map((k) => [k, ATTRIBUTE_META[k].label]));
  const colors = isXiuxian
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

  const stageText = isXiuxian ? xiuxianRealmLabel(sim.attributes, sim.flags) : mortalStageLabel(sim.age);
  const rootLabelFlag = sim.flags.find((f) => f.startsWith('spirit_root_label_'));
  const rootTier = rootLabelFlag ? rootLabelFlag.replace('spirit_root_label_', '') : null;

  return (
    <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-[1440px] flex-col px-4 pb-28 pt-4 sm:px-6">
      {/* 顶部栏：年龄、命签、入口 */}
      <header className="glass-panel flex flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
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
                isXiuxian
                  ? 'border-spirit/40 bg-spirit/10 text-spirit'
                  : 'border-gold/25 bg-gold/5 text-gold-light/90'
              }`}
            >
              {stageText}
            </span>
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
      <div className="mt-3 grid grid-cols-3 gap-2.5 sm:grid-cols-6">
        {keys.map((k) => {
          const val = sim.attributes[k] ?? 0;
          const f = flash[k];
          const showFlash = f && Date.now() - f.ts < 1100;
          return (
            <div key={k} className="glass-panel relative flex items-center justify-between px-3.5 py-2.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-300">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: colors[k] }} />
                {labels[k] ?? getAttrLabel(k)}
              </div>
              <div className="flex items-center gap-1.5">
                <span className={`font-mono text-lg font-bold ${val >= 8 ? 'text-gold-light' : 'text-slate-50'}`}>{val}</span>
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
              <span className="font-serif tracking-widest text-slate-300">{isXiuxian ? '仙途五维' : '命盘六维'}</span>
              {sim.anomalies.length > 0 && (
                <span className="rounded-full border border-purple-400/30 bg-purple-500/10 px-2 py-0.5 text-[10px] text-purple-300">
                  命途微澜 ×{sim.anomalies.length}
                </span>
              )}
            </div>
            <div className="mx-auto mt-1 max-w-[220px]">
              <AstrolabeRadar
                attributes={sim.attributes}
                keys={keys}
                labels={labels}
                colors={colors}
                scaleMax={isXiuxian ? 22 : 12}
              />
            </div>

            {isXiuxian && (
              <div className="mt-2 rounded-xl border border-spirit/20 bg-spirit/[0.04] p-3 text-xs">
                {(() => {
                  const life = getCurrentXiuxianLifespan(sim);
                  const pctLeft = Math.max(0, Math.min(100, Math.round((1 - sim.age / life.limit) * 100)));
                  return (
                    <>
                      <div className="flex items-center justify-between text-slate-300">
                        <span>寿元上限 · {life.label}境</span>
                        <span className="font-mono text-spirit">{sim.age} / {life.limit}</span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full transition-all ${pctLeft < 15 ? 'bg-purple-400' : 'bg-gradient-to-r from-spirit to-gold'}`}
                          style={{ width: `${Math.max(pctLeft, 2)}%` }}
                        />
                      </div>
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

          <TimelinePanel history={sim.history} />
        </div>

        <div className="order-1 flex flex-col lg:order-2 lg:col-span-9">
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

          {sim.alive && (
            <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
              <span>已走过 {sim.history.length} 段际遇 · 每个抉择都会写入此生因果</span>
              <button
                type="button"
                onClick={() => {
                  if (!confirmEnd) {
                    setConfirmEnd(true);
                    window.setTimeout(() => setConfirmEnd(false), 3000);
                  } else {
                    setAutoPlay(false);
                    settleCurrentLife();
                  }
                }}
                className={`transition ${confirmEnd ? 'text-gold-light underline' : 'text-slate-500 hover:text-slate-300'}`}
              >
                {confirmEnd ? '再次点击确认提前收笔' : '提前落幕此世'}
              </button>
            </div>
          )}
        </div>
      </main>

      {/* 底部控制栏 */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-gold/15 bg-[#0b0f1e]/92 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!sim.alive || isChoicePending}
              onClick={() => {
                setAutoPlay(false);
                simContinue();
              }}
              className={`flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold tracking-widest transition ${
                sim.alive && !isChoicePending
                  ? 'btn-gold'
                  : 'cursor-not-allowed border border-slate-800 bg-slate-900/60 text-slate-500'
              }`}
            >
              {sim.alive ? (
                <>
                  {isChoicePending ? '请先在上方择一抉择' : '继续推演'}
                  <ArrowRight className="h-4 w-4" />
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
                  settleCurrentLife();
                }}
                className="btn-gold flex animate-pulse items-center gap-2 rounded-xl px-7 py-3 text-sm font-bold tracking-widest"
              >
                {sim.flags.includes('ascended') ? '白日飞升 · 登仙结算' : '命途结算 · 凝练因果'}
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {sim.alive && (
              <>
                {isXiuxian && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlay(false);
                        simRetreat(10);
                      }}
                      className="rounded-xl border border-spirit/40 bg-spirit/10 px-3.5 py-3 text-xs font-medium text-spirit transition hover:bg-spirit/20"
                    >
                      闭关十载
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAutoPlay(false);
                        simRetreat(60);
                      }}
                      className="rounded-xl border border-spirit/30 bg-spirit/[0.06] px-3 py-3 text-xs text-spirit/90 transition hover:bg-spirit/15"
                    >
                      闭关一甲子
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setAutoPlay((a) => !a)}
                  className={`flex items-center gap-1.5 rounded-xl border px-4 py-3 text-xs font-medium transition ${
                    autoPlay
                      ? 'border-gold/50 bg-gold/15 text-gold-light'
                      : 'border-slate-700 bg-slate-900/70 text-slate-200 hover:border-gold/30'
                  }`}
                >
                  {autoPlay ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  {autoPlay ? '暂停推演' : '自动推演'}
                </button>

                <div className="flex rounded-xl border border-slate-700/80 bg-slate-950/60 p-1">
                  {[1, 2, 4].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSpeed(s)}
                      className={`rounded-lg px-2.5 py-1.5 font-mono text-xs transition ${
                        speed === s ? 'bg-gold/20 text-gold-light' : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {s}x
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setAutoPlay(false);
                    simFastForward();
                  }}
                  title="以你的命格自动抉择，直接推演至此生终点"
                  className="hidden items-center gap-1.5 rounded-xl border border-spirit/30 bg-spirit/10 px-3.5 py-3 text-xs text-spirit transition hover:bg-spirit/20 sm:flex"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                  速览此生
                </button>
              </>
            )}
          </div>

          <div className="hidden items-center gap-2 text-xs text-slate-400 md:flex">
            <FastForward className="h-3.5 w-3.5 text-gold/50" />
            <span>{autoPlay ? `自动推演中 · ${speed} 倍速` : '空格键继续 · 数字键择选'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
