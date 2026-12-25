import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowRight, MoonStar, ShieldCheck, Sparkles } from 'lucide-react';
import type { ActiveSimCard, SimRunState } from '../../types';
import { RARITY_META } from '../../data/talents';
import { getAttrLabel, getOptionPreview, getPublicChoicePercent, getVisibleOptions } from '../../engine/simEngine';
import { ECHO_LINE_META, echoLineOf, isEchoEvent, renderNpcTokens } from '../../engine/narrative';
import { sceneArtForEvent } from '../../data/sceneArt';
import SceneBanner from '../art/SceneBanner';
import { useTypewriter } from '../../hooks/useTypewriter';
import { useGameStore } from '../../store/useGameStore';
import ParticleBurst from '../effects/ParticleBurst';
import { playAnomalyWhisper, playBreakthrough, playDeathSound, playEcho, playSagaOpen } from '../../utils/sound';
import { fetchAiEnhance } from '../../utils/aiNarrative';

interface EventCardProps {
  card: ActiveSimCard;
  sim: SimRunState;
  speed: number;
}

const OPTION_NUMERALS = ['壹', '贰', '叁', '肆'];

export default function EventCard({ card, sim, speed }: EventCardProps) {
  const simChoose = useGameStore((s) => s.simChoose);
  const soundEnabled = useGameStore((s) => s.soundEnabled);
  const readingDetail = useGameStore((s) => s.readingDetail);
  const conciseMode = readingDetail === 'concise';

  const ev = card.event;
  const record = card.record;
  const resolved = Boolean(record);
  const isAnomaly = Boolean(ev.anomalyTag);
  const cps = speed >= 4 ? 600 : speed >= 2 ? 220 : 75;
  const { display, done, skip } = useTypewriter(ev.text, cps);

  const [aiPolished, setAiPolished] = useState<string | null>(null);
  const evText = ev.text ?? '';
  const canPolish =
    !conciseMode && !isAnomaly && (ev.rarity === 'epic' || ev.rarity === 'legendary' || (Boolean(ev.keyEvent) && ev.rarity === 'rare')) && evText.length <= 160;

  useEffect(() => {
    setAiPolished(null);
    if (!canPolish) return;
    let cancelled = false;
    const genreLabel = ev.genre === 'wuxia' ? '武侠江湖' : ev.genre === 'market' ? '年代市井' : '';
    void fetchAiEnhance('polish', { title: ev.title, text: evText, type: ev.type, genreLabel }).then((res) => {
      if (!cancelled && res) setAiPolished(res);
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ev.id, ev.text, canPolish]);

  useEffect(() => {
    if (record?.ascended) playBreakthrough(soundEnabled);
    else if (record?.died) playDeathSound(soundEnabled);
    else if (record && record.flagsAdded.some((f) => f.startsWith('realm_'))) playBreakthrough(soundEnabled);
    else if (isAnomaly || ev.tags?.includes('horror')) playAnomalyWhisper(soundEnabled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ev.id, record?.order]);

  const echoLine = echoLineOf(ev);
  const isEcho = isEchoEvent(ev);
  const isChapterDestiny = Boolean(ev.tags?.includes('chapter_destiny'));
  const isKeyChoice = Boolean(ev.keyEvent) || ev.rarity === 'epic' || ev.rarity === 'legendary' || isChapterDestiny;
  const isAttrInteract = Boolean(ev.tags?.includes('attr_interact'));
  const npcBadge = ev.npcRole
    ? `故人 · ${renderNpcTokens(
        ev.npcRole === 'friend'
          ? '{npc_friend}'
          : ev.npcRole === 'rival'
            ? '{npc_rival}'
            : ev.npcRole === 'mentor'
              ? '{npc_mentor}'
              : '{npc_crush}',
        sim,
      )}`
    : null;

  const isHorror = Boolean(ev.tags?.includes('horror'));
  const isSagaCard = Boolean(
    ev.tags?.includes('thread_saga') || ev.tags?.includes('legacy') || ev.tags?.includes('cameo') || ev.tags?.includes('npc_cameo'),
  );

  // 回响 2.0：回响卡登场时单独给一声清越余音；长卷续章用卷轴展开音，恐怖事件用低语音
  useEffect(() => {
    if (isSagaCard) playSagaOpen(soundEnabled);
    else if (echoLine) playEcho(soundEnabled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ev.id]);

  const options = getVisibleOptions(ev, sim);
  const rm = RARITY_META[ev.rarity] ?? RARITY_META.common;
  const sceneArt = sceneArtForEvent(ev, {
    age: card.age,
    enteredCultivation: sim.flags.includes('entered_cultivation'),
    gender: sim.gender,
  });

  const choose = (idx: number) => {
    if (resolved || !sim.alive) return;
    simChoose(idx);
  };

  return (
    <motion.div
      key={`${ev.id}-${card.age}-${record?.order ?? 'pending'}`}
      initial={{ opacity: 0, y: 18, scale: 0.985 }}
      animate={
        record?.died
          ? { opacity: 1, y: 0, scale: 1, x: [0, -7, 7, -4, 4, 0] }
          : { opacity: 1, y: 0, scale: 1, x: 0 }
      }
      transition={{
        opacity: { duration: 0.35 },
        y: { duration: 0.35 },
        x: { duration: 0.5, delay: 0.1 },
      }}
      onClick={() => {
        if (!done) skip();
      }}
      style={{
        borderColor: isAnomaly
          ? 'rgba(192,132,252,0.55)'
          : isHorror
            ? 'rgba(244,114,182,0.45)'
            : isSagaCard
              ? 'rgba(212,175,55,0.55)'
              : record?.died
            ? 'rgba(212,175,55,0.5)'
            : record?.waiverText
              ? 'rgba(62,198,192,0.6)'
              : rm.border,
        boxShadow: isAnomaly
          ? '0 0 40px -10px rgba(192,132,252,0.35), inset 0 1px 0 rgba(255,255,255,0.08)'
          : record?.waiverText
            ? '0 0 44px -10px rgba(62,198,192,0.45), inset 0 1px 0 rgba(255,255,255,0.12)'
            : `0 20px 50px -24px rgba(0,0,0,0.85), 0 0 28px -14px ${rm.glow}`,
      }}
      className={`glass-panel relative overflow-hidden ${conciseMode ? 'p-4 sm:p-5' : 'p-6 sm:p-8'} ${
        isAnomaly ? 'bg-gradient-to-b from-[#19122c]/90 via-[#0f1020]/92 to-[#0b0b18]/95' : ''
      } ${record?.died ? 'bg-gradient-to-b from-[#1a1528]/92 via-[#101322]/95 to-[#0b0c17]' : ''}`}
    >
      {/* 异常卡牌边缘裂纹与星图 */}
      {isAnomaly && (
        <>
          <svg viewBox="0 0 200 200" className="pointer-events-none absolute right-0 top-0 h-36 w-36 opacity-45" fill="none">
            <path d="M200 12 L158 28 L146 52 L118 60 M158 28 L162 50" stroke="rgba(192,132,252,0.7)" strokeWidth="1.1" />
            <circle cx="120" cy="46" r="1.5" fill="#c084fc" />
            <circle cx="170" cy="80" r="1.2" fill="#d4af37" />
            <path d="M136 34 L142 32 L144 38 Z" stroke="#c084fc" strokeWidth="0.8" />
          </svg>
          <svg viewBox="0 0 200 200" className="pointer-events-none absolute bottom-0 left-0 h-32 w-32 opacity-35" fill="none">
            <path d="M0 188 L38 166 L52 140 L84 132" stroke="rgba(192,132,252,0.6)" strokeWidth="1" />
          </svg>
        </>
      )}

      {/* 顶部标签栏 */}
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span
            className="rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
            style={{
              borderColor: isAnomaly ? 'rgba(192,132,252,0.4)' : rm.border,
              color: isAnomaly ? '#e9d5ff' : rm.accent,
              backgroundColor: isAnomaly ? 'rgba(192,132,252,0.12)' : 'var(--fate-pill-bg)',
            }}
          >
            {isAnomaly ? '命途微澜' : rm.label}
          </span>
          <span className="rounded-full bg-white/[0.05] px-2.5 py-0.5 text-[11px] text-slate-300">{ev.type}</span>
          {isEcho && (
            <span
              className="flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
              style={
                echoLine
                  ? { borderColor: ECHO_LINE_META[echoLine].border, color: ECHO_LINE_META[echoLine].ink, backgroundColor: ECHO_LINE_META[echoLine].bg }
                  : { borderColor: 'rgba(212,175,55,0.45)', color: 'var(--ink-gold-bright)', backgroundColor: 'rgba(212,175,55,0.12)' }
              }
            >
              <Sparkles className="h-3 w-3" />
              {echoLine ? ECHO_LINE_META[echoLine].label : '岁月回响'}
            </span>
          )}
          {npcBadge && (
            <span className="rounded-full border border-spirit/35 bg-spirit/10 px-2.5 py-0.5 text-[11px] font-medium text-spirit">{npcBadge}</span>
          )}
          {isChapterDestiny && (
            <span className="flex items-center gap-1 rounded-full border border-gold/50 bg-gold/10 px-2.5 py-0.5 text-[11px] font-medium text-gold-light">
              <Sparkles className="h-3 w-3" />
              命运抉择
            </span>
          )}
          {isAnomaly && <MoonStar className="h-3.5 w-3.5 text-purple-300/80" />}
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span className="font-mono text-gold-light">{card.age} 岁</span>
          {!done && <span className="detail-note text-[10px] text-slate-500">（点击卡牌速显）</span>}
        </div>
      </div>

      {/* 事件标题与正文 */}
      <h3
        className={`relative ${conciseMode ? 'mt-2' : 'mt-4'} font-serif text-2xl font-semibold tracking-wider sm:text-3xl ${
          isAnomaly ? 'text-purple-100' : 'gold-text'
        }`}
      >
        {ev.title}
      </h3>

      {(record?.died || record?.ascended) && (
        <ParticleBurst key={`burst-${record.order}`} tone={record.ascended ? 'ascension' : isAnomaly ? 'anomaly' : 'gold'} />
      )}

      {sceneArt && <SceneBanner src={sceneArt.src} caption={sceneArt.caption} className={conciseMode ? 'mt-3' : 'mt-4'} />}

      {aiPolished && (
        <motion.div
          initial={{ opacity: 0, x: -4 }}
          animate={{ opacity: 1, x: 0 }}
          className="detail-note relative mt-3 inline-flex items-center gap-1 rounded-md border border-gold/25 bg-gold/[0.06] px-2 py-0.5 text-[10px] text-gold-light/90"
        >
          <Sparkles className="h-2.5 w-2.5" />
          灵笔润色
        </motion.div>
      )}
      {(evText.trim().length > 0 || !record) && (
        <div className={`reading-body relative whitespace-pre-line font-serif text-slate-100 ${conciseMode ? 'mt-1.5 min-h-0 text-[15px] leading-relaxed' : 'mt-2 min-h-[72px] text-[16px] sm:text-[17px]'}`}>
          {aiPolished ?? display}
          {!done && !aiPolished && <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse bg-gold/70 align-middle" />}
        </div>
      )}

      {/* 选项区 */}
      {!resolved && sim.alive && (
        <div className={`relative space-y-2.5 ${conciseMode ? 'mt-3.5' : 'mt-6'}`} onClick={(e) => e.stopPropagation()}>
          {isKeyChoice && !conciseMode && (
            <p className="flex items-center gap-1.5 text-[11px] tracking-wider text-gold-light/85">
              <Sparkles className="h-3 w-3" />
              关键抉择 · 已为你标出后果倾向与风险，落子无悔
            </p>
          )}
          {!isKeyChoice && isAttrInteract && !conciseMode && (
            <p className="flex items-center gap-1.5 text-[11px] tracking-wider text-spirit">
              <Sparkles className="h-3 w-3" />
              六维感应 · 顺遂度与风险已按你当前的六维属性推演
            </p>
          )}
          <AnimatePresence>
            {options.map((opt, idx) => {
              const preview = isKeyChoice || isAttrInteract ? getOptionPreview(opt, sim) : null;
              const pct = getPublicChoicePercent(ev, idx, sim);
              return (
                <motion.button
                  key={opt.label}
                  type="button"
                  data-option-index={idx}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: Math.min(idx * 0.08, 0.3) + (done ? 0 : 0.1), duration: 0.3 }}
                  onClick={() => choose(idx)}
                  className={`group flex w-full items-start justify-between gap-3 rounded-xl border px-4 text-left transition ${
                    conciseMode ? 'py-2.5' : 'py-3.5'
                  } ${opt.talentTags?.length
                      ? 'border-gold/40 bg-gold/[0.08] hover:bg-gold/15'
                      : 'border-white/10 bg-slate-950/55 hover:border-gold/45 hover:bg-gold/[0.06]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-start gap-3">
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-serif ${
                        opt.talentTags?.length
                          ? 'border-gold/50 text-gold-light'
                          : 'border-slate-700 text-slate-400 group-hover:border-gold/50 group-hover:text-gold-light'
                      }`}
                    >
                      {OPTION_NUMERALS[idx] ?? idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <span className="text-sm font-medium text-slate-100 sm:text-[15px]">{renderNpcTokens(opt.label, sim)}</span>
                      {preview && (isKeyChoice || isAttrInteract) && (
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {isAttrInteract && preview.favorable !== undefined && (
                            <span
                              title="顺遂度：按你当前六维命盘满足条件的分支计算出的正向结果权重占比"
                              className={`rounded border px-1.5 py-0.5 font-medium ${
                                preview.favorable >= 65
                                  ? 'border-spirit/40 bg-spirit/10 text-spirit'
                                  : preview.favorable >= 40
                                    ? 'border-gold/30 bg-gold/10 text-gold-light'
                                    : 'border-rose-400/35 bg-rose-500/10 text-rose-300'
                              }`}
                            >
                              顺遂 {preview.favorable}%
                            </span>
                          )}
                          {(isKeyChoice || !conciseMode) && preview.deltas.map((d) => (
                            <span
                              key={d.key}
                              className={`rounded border px-1.5 py-0.5 font-mono ${
                                d.value > 0
                                  ? 'border-gold/25 bg-gold/[0.07] text-gold-light/90'
                                  : 'border-rose-400/25 bg-rose-500/[0.08] text-rose-200/90'
                              }`}
                            >
                              {getAttrLabel(d.key)} {d.value > 0 ? `+${d.value}` : d.value}
                            </span>
                          ))}
                          {(isKeyChoice || !conciseMode) && preview.random && (
                            <span className="rounded border border-sky-400/25 bg-sky-500/[0.08] px-1.5 py-0.5 text-sky-200/90">结果难料</span>
                          )}
                          {(isKeyChoice || !conciseMode) && preview.risk >= 0.16 && (
                            <span
                              className={`rounded border px-1.5 py-0.5 ${
                                preview.risk >= 0.5
                                  ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                                  : 'border-amber-400/30 bg-amber-500/10 text-amber-200'
                              }`}
                            >
                              风险{preview.risk >= 0.5 ? '高' : '中'}
                            </span>
                          )}
                          {preview.deltas.length === 0 && !preview.random && preview.risk < 0.16 && preview.favorable === undefined && (
                            <span className="rounded border border-slate-600/60 bg-slate-800/40 px-1.5 py-0.5 text-slate-300">后果平稳</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5 pt-0.5">
                    {opt.talentTags?.length ? (
                      <span className="flex items-center gap-1 text-[11px] text-gold-light">
                        <Sparkles className="h-3 w-3" />
                        命格感应
                      </span>
                    ) : null}
                    {isKeyChoice ? (
                      <span
                        title="命途倾向：按当前命盘推演的倾向占比，并非实时玩家统计"
                        className="flex items-center gap-1.5 rounded-md border border-gold/35 bg-gold/[0.08] px-2 py-0.5 text-[11px] text-gold-light"
                      >
                        <span className="detail-note">倾向</span>
                        <span className="font-mono font-bold">{pct}%</span>
                        <span className="relative h-1 w-10 overflow-hidden rounded-full bg-slate-700/70">
                          <span
                            className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-gold to-gold-light"
                            style={{ width: `${Math.max(4, Math.min(100, pct))}%` }}
                          />
                        </span>
                      </span>
                    ) : (
                      <span
                        title="命途倾向参考值（按当前选择与命盘推演，并非实时玩家统计）"
                        className="detail-note rounded-md border border-slate-700/60 px-1.5 py-0.5 font-mono text-[11px] text-slate-400"
                      >
                        倾向 {pct}%
                      </span>
                    )}
                    <ArrowRight className="h-4 w-4 text-slate-600 transition group-hover:translate-x-1 group-hover:text-gold-light" />
                  </div>
                </motion.button>
              );
            })}
          </AnimatePresence>
          <p className="detail-note pt-1 text-right text-[11px] text-slate-500">键盘数字 1 / 2 / 3 可直接抉择</p>
        </div>
      )}

      {/* 结果与结算区 */}
      {record && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: done ? 0.05 : 0.2 }}
          className={`relative border-white/10 ${evText.trim().length > 0 ? `border-t ${conciseMode ? 'mt-3.5 pt-3.5' : 'mt-6 pt-5'}` : conciseMode ? 'mt-1.5 pt-0' : 'mt-3 pt-0'}`}
        >
          {record.chosenOption && (
            <div className="mb-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-500">你的抉择</span>
              <span className="rounded-md border border-gold/30 bg-gold/10 px-2 py-0.5 font-serif text-gold-light">
                {record.chosenOption}
              </span>
            </div>
          )}

          {record.outcomeText && (
            <p className="reading-body font-serif text-[15px] text-slate-200 sm:text-[16px]">{record.outcomeText}</p>
          )}

          {/* 属性增减反馈徽章 */}
          {Object.keys(record.effects).some((k) => k !== 'karma') && (
            <div className="mt-4 flex flex-wrap gap-2">
              {Object.entries(record.effects).filter(([k]) => k !== 'karma').map(([k, v], i) => (
                <motion.span
                  key={k}
                  initial={{ opacity: 0, scale: 0.85, y: 6 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ delay: 0.08 * i, duration: 0.25 }}
                  className={`rounded-lg border px-2.5 py-1 font-mono text-xs font-semibold ${
                    v > 0
                      ? 'border-gold/35 bg-gold/10 text-gold-light'
                      : 'border-rose-400/25 bg-rose-500/10 text-rose-200'
                  }`}
                >
                  {getAttrLabel(k)} {v > 0 ? `+${v}` : v}
                </motion.span>
              ))}
            </div>
          )}

          {/* 天赋护命豁免 */}
          {record.waiverText && (
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-spirit/45 bg-spirit/[0.08] p-3.5">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-spirit" />
              <div>
                <p className="text-xs font-semibold tracking-widest text-spirit">命格护佑 · 死里逃生</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-100">{record.waiverText}</p>
              </div>
            </div>
          )}

          {/* 飞升登仙结局 */}
          {record.ascended && (
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="mt-5 rounded-2xl border border-spirit/60 bg-gradient-to-r from-spirit/[0.16] via-gold/[0.12] to-purple-500/[0.14] p-5 shadow-[0_0_40px_-10px_rgba(62,198,192,0.5)]"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-serif text-xl font-bold tracking-[0.3em] gold-text">白日飞升 · 功德圆满</p>
                  <p className="mt-2 font-serif text-sm leading-relaxed text-slate-100 sm:text-base">
                    九霄雷散，仙乐缥缈。你踏着自云端垂落的接引天梯一步步向上，最后回望了一眼人间的青山绿水与红尘灯火。从此仙籍有名，长生不再是残卷上的两个字。
                  </p>
                </div>
                <div className="flex h-14 w-14 shrink-0 -rotate-6 items-center justify-center rounded-lg border border-gold bg-gradient-to-br from-gold-light to-gold text-slate-950 shadow-lg">
                  <span className="font-serif text-xl font-bold">登仙</span>
                </div>
              </div>
            </motion.div>
          )}

          {/* 死亡结局 */}
          {record.died && (
            <div className="mt-5 rounded-2xl border border-gold/30 bg-gradient-to-r from-gold/[0.07] via-purple-900/15 to-transparent p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="font-serif text-lg font-semibold tracking-[0.25em] text-gold-light">此生落幕</p>
                  <p className="mt-2 font-serif text-sm leading-relaxed text-slate-100 sm:text-base">{record.deathText}</p>
                  {record.anomalyTag || sim.deathType === 'anomaly' ? (
                    <p className="mt-2.5 font-serif text-sm tracking-widest text-purple-300">命途异常，因果未散</p>
                  ) : null}
                </div>
                <div className="seal-stamp flex h-14 w-14 shrink-0 -rotate-6 items-center justify-center rounded-lg">
                  <span className="font-serif text-xl font-bold text-amber-50">归寂</span>
                </div>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}
