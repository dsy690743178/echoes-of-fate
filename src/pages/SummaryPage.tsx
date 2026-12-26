import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import QRCode from 'qrcode';
import {
  Award,
  Check,
  Copy,
  Download,
  Link2,
  MoonStar,
  QrCode,
  RotateCcw,
  Share2,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import AstrolabeRadar from '../components/attributes/AstrolabeRadar';
import { ACHIEVEMENTS } from '../data/achievements';
import { RARITY_META } from '../data/talents';
import { ATTRIBUTE_META, ATTRIBUTE_ORDER } from '../engine/attributes';
import { getGenderMeta } from '../types';
import { getCultivationRealmLabel } from '../engine/verdict';
import { ECHO_LINE_META, GENRE_META, lifeChronicle, npcRoster, pickLifeHighlight, temperamentSummary } from '../engine/narrative';
import SceneBanner from '../components/art/SceneBanner';
import { randomSeedCode } from '../engine/rng';
import { BookOpen } from 'lucide-react';
import { XIUXIAN_BOX_CAUSALITY, XIUXIAN_BOX_MARKS, TALENT_MAP, useGameStore } from '../store/useGameStore';
import { renderShareCardCanvas } from '../utils/shareCard';
import { sceneArtForHighlight, sceneImageUrl } from '../data/sceneArt';
import { renderChronicleCanvas } from '../utils/chronicleCard';
import { buildFatePostFull, buildFatePostLink, encodeFatePost } from '../utils/fatePost';
import { computeDaoName } from '../utils/daoNameHelper';
import { fetchAiEnhance } from '../utils/aiNarrative';

export { computeDaoName };

function bondShortLabel(bond: number): string {
  if (bond >= 12) return '至交';
  if (bond >= 4) return '亲近';
  if (bond > -4) return '平常';
  if (bond > -12) return '疏远';
  return '决裂';
}

export default function SummaryPage() {
  const sim = useGameStore((s) => s.sim);
  const verdict = useGameStore((s) => s.lastVerdict);
  const meta = useGameStore((s) => s.meta);
  const panelBonus = useGameStore((s) => s.bonus);
  const newlyAchievements = useGameStore((s) => s.newlyAchievements);
  const newlyTalents = useGameStore((s) => s.newlyTalents);
  const worldJustUnlocked = useGameStore((s) => s.worldJustUnlocked);
  const replaySameSeed = useGameStore((s) => s.replaySameSeed);
  const applySeed = useGameStore((s) => s.applySeed);
  const setView = useGameStore((s) => s.setView);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const equipHiddenTalentStart = useGameStore((s) => s.equipHiddenTalentStart);
  const readingDetail = useGameStore((s) => s.readingDetail);
  const toggleReadingDetail = useGameStore((s) => s.toggleReadingDetail);
  const showToast = useGameStore((s) => s.showToast);

  const [aiEpitaph, setAiEpitaph] = useState<string | null>(null);
  const [aiDaoName, setAiDaoName] = useState<string | null>(null);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiVariant, setAiVariant] = useState(0);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [sharePanelOpen, setSharePanelOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastRequestRef = useRef(0);
  const epitaphReqSeqRef = useRef(0);

  const sharePost = useMemo(() => {
    if (!sim || !verdict) return null;
    const originBonus = sim.originSnapshot?.bonus ?? panelBonus;
    const bless = sim.flags.includes('box_immortal_blessing') || (sim.originSnapshot?.extraFlags ?? []).includes('box_immortal_blessing');
    const isCult = sim.world === 'xiuxian' || sim.flags.includes('entered_cultivation');
    return buildFatePostFull(
      sim.seed,
      sim.innateSalt ?? sim.originSnapshot?.innateSalt ?? 0,
      originBonus,
      sim.talentIds,
      bless,
      sim.world,
      {
        evaluation: verdict.evaluation,
        title: verdict.title,
        age: sim.age,
        endedByChoice: Boolean(sim.endedByChoice || sim.alive),
        realm: isCult ? getCultivationRealmLabel(sim) : undefined,
        score: verdict.score,
        isCult,
        epitaph: verdict.epitaph.replace(/\s+/g, ' ').slice(0, 60),
      },
    );
  }, [sim, verdict, panelBonus]);

  const shareLink = useMemo(() => {
    if (!sharePost || typeof window === 'undefined') return '';
    return buildFatePostLink(sharePost);
  }, [sharePost]);

  const endedByChoice = Boolean(sim?.endedByChoice || (sim && sim.alive));

  const lifeHighlight = useMemo(() => (sim ? pickLifeHighlight(sim) : null), [sim]);
  const npcList = useMemo(() => (sim ? npcRoster(sim) : []), [sim]);
  const chronicle = useMemo(() => (sim ? lifeChronicle(sim) : []), [sim]);
  const isCultForArt = Boolean(sim && (sim.world === 'xiuxian' || sim.flags.includes('entered_cultivation')));
  const highlightArt = useMemo(() => {
    if (!sim || !lifeHighlight) return null;
    return sceneArtForHighlight(
      {
        key: lifeHighlight.record.eventId,
        title: lifeHighlight.record.title,
        text: lifeHighlight.blurb,
        age: lifeHighlight.record.age,
        gender: sim.gender,
      },
      isCultForArt,
    );
  }, [sim, lifeHighlight, isCultForArt]);
  // 结算页关键节点统一去重配图：高光卡用过的图不再复用，保证每张卡片画面各不相同
  const keyEventArts = useMemo(() => {
    const map = new Map<number, ReturnType<typeof sceneArtForHighlight>>();
    if (!verdict) return map;
    const used = new Set<string>();
    if (highlightArt?.src) used.add(highlightArt.src);
    for (const ev of verdict.keyEvents) {
      const art = sceneArtForHighlight(
        {
          key: `${sim?.seed ?? ''}-${ev.order}-${ev.title}`,
          title: ev.title,
          text: `${ev.text ?? ''} ${ev.outcomeText ?? ''} ${ev.deathText ?? ''}`,
          age: ev.age,
          gender: sim?.gender,
          anomalyTag: ev.anomalyTag ?? undefined,
          died: ev.died,
        },
        isCultForArt,
        used,
      );
      if (art?.src) used.add(art.src);
      map.set(ev.order, art);
    }
    return map;
  }, [verdict, sim?.seed, sim?.gender, isCultForArt, highlightArt]);

  const isWeChat = typeof navigator !== 'undefined' && /MicroMessenger/i.test(navigator.userAgent);

  const runAiEpitaph = (variant: number, manual = false) => {
    if (!sim || !verdict) return;
    const now = Date.now();
    if (manual && now - lastRequestRef.current < 4500) {
      showToast('天机酝酿中，请稍候片刻再求一版', 'gold');
      return;
    }
    lastRequestRef.current = now;
    const reqSeq = ++epitaphReqSeqRef.current;
    setAiBusy(true);
    const topFlags = sim.flags.slice(-12);
    void fetchAiEnhance(
      'epitaph',
      {
        world: sim.world,
        pathLabel:
          sim.world === 'xiuxian' ? '仙门直入修仙' : sim.flags.includes('entered_cultivation') ? '凡尘入道（自淬体修至仙途）' : '凡尘人间',
        genreLabel: sim.world === 'xiuxian' ? '修仙' : sim.flags.includes('entered_cultivation') ? '凡尘入道' : GENRE_META[sim.genre ?? 'classic'].label,
        temperament: temperamentSummary(sim),
        gender: getGenderMeta(sim.gender).label,
        evaluation: verdict.evaluation,
        title: verdict.title,
        age: sim.age,
        epitaphLocal: verdict.epitaph,
        talents: sim.talentIds.map((id) => TALENT_MAP[id]?.name ?? id),
        highlights: verdict.keyEvents.slice(0, 5).map((h) => `${h.age}岁${h.title}`),
        anomaly: verdict.anomalyEnding,
        flagsHint: topFlags,
      },
      variant,
    ).then((res) => {
      if (reqSeq !== epitaphReqSeqRef.current) return; // 已有更新的请求发出，丢弃本次过期响应
      setAiBusy(false);
      if (res) setAiEpitaph(res);
      else if (manual) showToast('天机暂隐，已为你保留本地命途判词', 'spirit');
    });
  };

  useEffect(() => {
    setAiEpitaph(null);
    setAiDaoName(null);
    setAiVariant(0);
    runAiEpitaph(0, false);
    if (sim?.world === 'xiuxian' || sim?.flags.includes('entered_cultivation')) {
      void fetchAiEnhance(
        'daoName',
        { realm: getCultivationRealmLabel(sim), startAge: sim.cultivationStartAge, age: sim.age },
        0,
      ).then(
        (res) => {
          if (res) setAiDaoName(res);
        },
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sim?.seed, sim?.world]);

  useEffect(() => {
    let cancelled = false;
    if (!sim || !verdict) return;
    void renderShareCardCanvas(sim, verdict, shareLink)
      .then((canvas) => {
        if (cancelled) return;
        canvasRef.current = canvas;
        setShareUrl(canvas.toDataURL('image/png'));
      })
      .catch((err) => {
        console.warn('share-card render failed', err);
      });
    return () => {
      cancelled = true;
    };
  }, [sim, verdict, shareLink]);

  if (!sim || !verdict) {
    return (
      <div className="relative z-10 flex min-h-screen items-center justify-center">
        <button type="button" onClick={() => setView('home')} className="btn-gold rounded-xl px-6 py-3 text-sm">
          返回命盘
        </button>
      </div>
    );
  }

  const isXiuxian = sim.world === 'xiuxian';
  const isCultivation = isXiuxian || sim.flags.includes('entered_cultivation');
  const conciseMode = readingDetail === 'concise';
  const xiuxianUnlocked = meta.unlockedWorlds.includes('xiuxian');
  // 修仙线终局命盘只展示四个主修维度，去掉容易显示为 0 的业力/根骨因果轴
  const keys = isCultivation ? ['spiritRoot', 'comprehension', 'daoHeart', 'serendipity'] : ATTRIBUTE_ORDER;
  const labels: Record<string, string> = isCultivation
    ? { spiritRoot: '灵根', comprehension: '悟性', daoHeart: '道心', serendipity: '机缘' }
    : Object.fromEntries(ATTRIBUTE_ORDER.map((k) => [k, ATTRIBUTE_META[k].label]));
  const cultMaxVal = isCultivation ? Math.max(0, ...keys.map((k) => sim.attributes[k] ?? 0)) : 0;
  const mortalMaxVal = isCultivation ? 0 : Math.max(0, ...keys.map((k) => sim.attributes[k] ?? 0));
  const radarScaleMax = isCultivation
    ? Math.max(16, Math.min(50, Math.ceil(cultMaxVal / 10) * 10))
    : Math.max(12, Math.min(20, Math.ceil(mortalMaxVal / 4) * 4));
  const genderMeta = getGenderMeta(sim.gender);
  const realmDisplay = isCultivation ? getCultivationRealmLabel(sim) : '';

  const daoName = aiDaoName ?? computeDaoName(sim.seed);

  const copySummary = async () => {
    const ageText = isCultivation
      ? endedByChoice ? `仙途 ${sim.age} 载 · 留白收笔` : `仙寿 ${sim.age} 载`
      : endedByChoice ? `收于 ${sim.age} 岁 · 人生留白` : `享年 ${sim.age} 岁`;
    const text = `【命途回响：月光宝盒】${verdict.title} · ${verdict.evaluation}\n命签 #${sim.seed}｜${genderMeta.label}｜${isCultivation ? `道号 ${daoName} · 终境 ${realmDisplay} · ${ageText}` : ageText}\n天赋：${sim.talentIds.map((id) => TALENT_MAP[id]?.name ?? id).join('、')}\n判词：${aiEpitaph ?? verdict.epitaph}${verdict.anomalyEnding ? '\n【命途异常，因果未散】' : ''}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('此生判词已复制，可分享给你的同路人', 'gold');
    } catch {
      showToast('浏览器限制了复制权限，请下载分享卡或截图', 'gold');
    }
  };

  useEffect(() => {
    if (!shareLink) return;
    let cancelled = false;
    QRCode.toDataURL(shareLink, {
      width: 320,
      margin: 1,
      color: { dark: '#151a30', light: '#f5ecd7' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [shareLink]);

  const shareTextShort = useMemo(() => {
    if (!sim || !verdict) return '';
    const cultText = sim.world === 'xiuxian' ? `仙寿 ${sim.age} 载` : sim.flags.includes('entered_cultivation') ? `凡尘入道，仙寿 ${sim.age} 载` : endedByChoice ? `在 ${sim.age} 岁主动收笔留白` : `享年 ${sim.age} 岁`;
    return `【命途回响：月光宝盒】我寄出这一世的命帖——「${verdict.evaluation}」《${verdict.title}》，${getGenderMeta(sim.gender).short}命，${cultText}，评分 ${verdict.score}（命签 #${sim.seed}）。接我的命帖，你将拿到与我完全相同的三枚天赋与六维起点——换你来活，能比我走得更远吗？`;
  }, [sim, verdict]);

  const copyShareLink = async () => {
    if (!shareLink || !verdict) return;
    const full = `${shareTextShort}\n点这里开启同命签人生：${shareLink}`;
    try {
      await navigator.clipboard.writeText(full);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2200);
      showToast('链接与判词已复制，粘贴到微信聊天或朋友圈即可扩散', 'gold');
    } catch {
      showToast('浏览器限制了复制权限，请手动长按链接复制', 'gold');
    }
  };

  const handleNativeShare = async () => {
    if (!sim || !verdict || !shareLink) return;
    if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
      setSharePanelOpen(true);
      return;
    }

    try {
      const canvas = canvasRef.current;
      if (canvas && typeof navigator.canShare === 'function') {
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (blob) {
          const file = new File([blob], `命途回响-${verdict.evaluation}-${sim.seed}.png`, { type: 'image/png' });
          if (navigator.canShare({ files: [file] })) {
            try {
              await navigator.share({
                title: '命途回响 · 此生结算',
                text: `${shareTextShort}\n同签挑战：${shareLink}`,
                files: [file],
              });
              showToast('已唤起系统分享，可将分享卡与链接一同发给好友', 'gold');
              return;
            } catch (err) {
              if ((err as Error)?.name === 'AbortError') return;
            }
          }
        }
      }
      await navigator.share({
        title: `命途回响 · ${verdict.evaluation}`,
        text: shareTextShort,
        url: shareLink,
      });
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      setSharePanelOpen(true);
    }
  };

  const downloadShareCard = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      showToast('分享卡正在绘制，请稍候一瞬', 'spirit');
      return;
    }
    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `命途回响-${verdict.evaluation}-${sim.seed}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    showToast('分享卡已导出为高清 PNG', 'gold');
  };

  const downloadChronicle = async () => {
    if (!sim || !verdict) return;
    try {
      const canvas = await renderChronicleCanvas({
        seed: sim.seed,
        age: sim.age,
        evaluation: verdict.evaluation,
        verdictTitle: verdict.title,
        epitaph: aiEpitaph ?? verdict.epitaph,
        isCult: isCultForArt,
        chronicle,
      });
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `命途回响-五折人生长卷-${sim.seed}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast('五折人生长卷已导出为长图', 'gold');
    } catch {
      showToast('长卷导出失败，请稍后再试', 'spirit');
    }
  };

  const goNextMortalLife = () => {
    applySeed(randomSeedCode());
    setView('home');
  };

  const copyReplyPost = async () => {
    if (!sim || !verdict || !sharePost || !shareLink || !sim.fateSource) return;
    const fs = sim.fateSource;
    const myAgeTxt = isCultivation
      ? endedByChoice
        ? `仙途 ${sim.age} 载留白收笔`
        : `仙寿 ${sim.age} 载`
      : endedByChoice
        ? `在 ${sim.age} 岁留白收笔`
        : `享年 ${sim.age} 岁`;
    const fsAgeTxt = fs.isCult ? `仙寿 ${fs.age} 载` : fs.endedByChoice ? `收于 ${fs.age} 岁` : `享年 ${fs.age} 岁`;
    const code = encodeFatePost(sharePost);
    const text = `【命帖回帖 · 命签 #${sim.seed}】接了故人的命帖（故人当年「${fs.evaluation}」${fsAgeTxt}，评分 ${fs.score}），我带着完全相同的三枚天赋与六维起点，走出了「${verdict.evaluation}」《${verdict.title}》，${myAgeTxt}，评分 ${verdict.score}。同一手牌，命各不同——这张是我的新命帖，换你来接招看看？\n命帖口令：${code}\n接帖链接：${shareLink}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('回帖已复制，直接粘贴发给故人就能邀他接招', 'gold');
    } catch {
      showToast('浏览器限制了复制权限，请手动复制分享链接发给他', 'gold');
    }
  };

  return (
    <div className="relative z-10 mx-auto w-full max-w-[1280px] px-4 pb-14 pt-6 sm:px-6">
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className={`glass-panel relative overflow-hidden p-6 sm:p-10 ${
          verdict.anomalyEnding
            ? 'border-purple-400/40 bg-gradient-to-br from-purple-950/30 via-slate-950/80 to-slate-950/90'
            : ''
        }`}
      >
        <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-gold/[0.08] blur-3xl" />
        <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-xs tracking-[0.3em] text-spirit">
                {isXiuxian ? '仙途结算' : isCultivation ? '仙途结算' : '此生结算'}
                <span className="detail-note ml-2 text-slate-500">命签 #{sim.seed}</span>
              </p>
              <button
                type="button"
                onClick={toggleReadingDetail}
                title="切换简洁/详尽阅读（不影响分享卡）"
                className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs transition ${readingDetail === 'full' ? 'border-gold/45 bg-gold/15 text-gold-light' : 'border-slate-700/80 bg-slate-900/60 text-slate-300 hover:text-white'}`}
              >
                {readingDetail === 'full' ? '详' : '简'}
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-baseline gap-x-5 gap-y-2">
              <h1 className="font-serif text-4xl font-bold tracking-[0.2em] gold-text sm:text-6xl">{verdict.evaluation}</h1>
              <span className="font-serif text-xl text-slate-200 sm:text-2xl">《{verdict.title}》</span>
            </div>
            <p className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-300">
              <span
                title={genderMeta.label}
                className="rounded-full border border-purple-300/25 bg-purple-400/10 px-2.5 py-0.5 text-xs text-purple-200"
              >
                {genderMeta.short}
              </span>
              <span className="text-slate-600">|</span>
              {isCultivation ? (
                <>
                  <span className="detail-note flex items-center gap-1 text-spirit">
                    道号 · {daoName}
                    {aiDaoName && <Sparkles className="h-3 w-3 text-gold-light" />}
                  </span>
                  <span className="detail-note text-slate-600">|</span>
                  <span>终境 · {realmDisplay}</span>
                  <span className="text-slate-600">|</span>
                  <span>{endedByChoice ? `仙途 ${sim.age} 载` : `仙寿 ${sim.age} 载`}</span>
                  <span className="text-slate-600">|</span>
                  <span>评分 {verdict.score}</span>
                </>
              ) : (
                <>
                  <span>{endedByChoice ? `收于 ${sim.age} 岁（主动留白）` : `享年 ${sim.age} 岁`}</span>
                  <span className="text-slate-600">|</span>
                  <span>人生评分 {verdict.score}</span>
                </>
              )}
            </p>
            <p className="mt-5 max-w-3xl font-serif text-base leading-[2] text-slate-200 sm:text-lg">{verdict.epitaph}</p>

            {aiEpitaph && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 max-w-3xl rounded-xl border border-gold/35 bg-gradient-to-r from-gold/[0.08] via-slate-950/50 to-spirit/[0.05] p-4"
              >
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="flex items-center gap-1.5 font-medium text-gold-light">
                    <Wand2 className="h-3.5 w-3.5" />
                    灵笔天机 · AI 此生判词
                  </span>
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={() => {
                      const nextV = aiVariant + 1;
                      setAiVariant(nextV);
                      runAiEpitaph(nextV, true);
                    }}
                    className="text-gold-light/80 underline decoration-gold/30 underline-offset-4 transition hover:text-gold-light disabled:opacity-40"
                  >
                    {aiBusy ? '天机落笔中…' : '再请一版'}
                  </button>
                </div>
                <p className="font-serif text-[15px] leading-[1.95] text-amber-50/95 sm:text-base">{aiEpitaph}</p>
              </motion.div>
            )}

            {!aiEpitaph && (
              <button
                type="button"
                disabled={aiBusy}
                onClick={() => runAiEpitaph(aiVariant, true)}
                className="mt-4 flex items-center gap-1.5 rounded-lg border border-gold/20 bg-gold/[0.05] px-3 py-1.5 text-xs text-gold-light/85 transition hover:bg-gold/10 disabled:opacity-50"
              >
                <Wand2 className="h-3.5 w-3.5" />
                {aiBusy ? '灵笔酝酿中（本地判词照常可用）…' : '✦ 请 AI 灵笔题写此生判词'}
              </button>
            )}

            {verdict.anomalyEnding && (
              <div className="mt-5 inline-flex flex-col gap-1 rounded-xl border border-purple-400/35 bg-purple-500/10 px-4 py-3">
                <span className="flex items-center gap-2 font-serif text-sm font-semibold tracking-[0.25em] text-purple-200">
                  <MoonStar className="h-4 w-4" />
                  命途异常，因果未散
                </span>
                {verdict.clues.slice(0, 2).map((c, i) => (
                  <span key={i} className="text-xs text-purple-200/70">
                    {c}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-row items-center gap-4 md:flex-col">
            <div className="seal-stamp flex h-24 w-24 shrink-0 -rotate-6 items-center justify-center rounded-xl sm:h-28 sm:w-28">
              <span className="text-center font-serif text-xl font-bold leading-snug text-amber-50 sm:text-2xl">
                {verdict.evaluation.slice(0, 2)}
                <br />
                之印
              </span>
            </div>
            <button
              type="button"
              onClick={() => void copySummary()}
              className="detail-note flex items-center gap-1.5 rounded-xl border border-gold/30 bg-gold/10 px-3 py-2 text-xs text-gold-light transition hover:bg-gold/20"
            >
              <Copy className="h-3.5 w-3.5" />
              复制判词
            </button>
          </div>
        </div>
      </motion.section>

      {(lifeHighlight || npcList.length > 0) && (
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.05 }}
          className="mt-5 grid items-start gap-5 lg:grid-cols-12"
        >
          {lifeHighlight && (
            <div className={`glass-panel overflow-hidden border-gold/30 ${conciseMode ? 'p-4 sm:p-5' : 'p-5 sm:p-6'} ${npcList.length > 0 ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-mono text-xs tracking-[0.3em] text-gold-light/80">这一生最念的一件事</p>
                  <h2 className="mt-1 font-serif text-xl font-bold text-slate-100 sm:text-2xl">{lifeHighlight.record.title}</h2>
                </div>
                <span
                  className="rounded-full border px-3 py-1 text-[11px] font-medium"
                  style={
                    lifeHighlight.line
                      ? {
                          borderColor: ECHO_LINE_META[lifeHighlight.line].border,
                          color: ECHO_LINE_META[lifeHighlight.line].ink,
                          backgroundColor: ECHO_LINE_META[lifeHighlight.line].bg,
                        }
                      : { borderColor: 'rgba(212,175,55,0.4)', color: 'var(--ink-gold-bright)', backgroundColor: 'rgba(212,175,55,0.1)' }
                  }
                >
                  {lifeHighlight.label}
                </span>
              </div>
              {highlightArt && (
                <div className="mt-4">
                  <SceneBanner src={highlightArt.src} caption={highlightArt.caption} />
                </div>
              )}
              <p className="detail-note mt-3 text-[11px] text-slate-400">
                那年你 {lifeHighlight.record.age} 岁
                {lifeHighlight.record.chosenOption ? ` · 你选了「${lifeHighlight.record.chosenOption}」` : ''}
              </p>
              <p className="mt-2 font-serif text-sm leading-[1.95] text-slate-200 sm:text-[15px]">{lifeHighlight.blurb}</p>
              {lifeHighlight.record.chosenOption && lifeHighlight.record.outcomeText && (
                <p className="mt-2 text-xs leading-relaxed text-slate-400">后来 · {lifeHighlight.record.outcomeText}</p>
              )}
            </div>
          )}
          {npcList.length > 0 && (
            <div className={`glass-panel ${conciseMode ? 'p-4 sm:p-5' : 'p-5 sm:p-6'} ${lifeHighlight ? 'lg:col-span-5' : 'lg:col-span-12'}`}>
              <p className="font-mono text-xs tracking-[0.3em] text-spirit">人物关系网 · 一生牵绊</p>
              <h2 className="mt-1 font-serif text-xl font-bold text-slate-100 sm:text-2xl">记住你的人</h2>
              <div className="mt-4 space-y-2.5">
                {npcList.map((n) => (
                  <div key={n.role} className="rounded-xl border border-white/10 bg-slate-950/45 px-3.5 py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-baseline gap-2">
                        <span className="text-sm font-semibold text-slate-100">{n.name}</span>
                        <span className="detail-note text-[11px] text-slate-400">{n.roleLabel}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {n.endingLocked && (
                          <span className="rounded-full border border-gold/45 bg-gold/15 px-2 py-0.5 text-[10px] text-gold-light">
                            关系结局
                          </span>
                        )}
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[11px] ${
                            n.bond >= 10
                              ? 'border-gold/35 bg-gold/10 text-gold-light'
                              : n.bond >= 3
                                ? 'border-sky-400/25 bg-sky-500/[0.08] text-sky-200'
                                : n.bond > -3
                                  ? 'border-slate-600/50 bg-slate-800/40 text-slate-300'
                                  : 'border-rose-400/30 bg-rose-500/10 text-rose-200'
                          }`}
                        >
                          {n.bondLabel}
                        </span>
                      </div>
                    </div>
                    <p className="detail-note mt-1.5 text-[11px] leading-relaxed text-slate-400">{n.trait}</p>
                    {n.trail.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-slate-400">
                        <span className="text-slate-500">羁绊轨迹</span>
                        {n.trail.map((p, idx) => (
                          <span key={`${p.age}-${idx}`} className="inline-flex items-center gap-1">
                            {idx > 0 && <span className="text-slate-600">→</span>}
                            <span
                              className={`rounded border px-1.5 py-0.5 ${
                                p.bond >= 4
                                  ? 'border-gold/30 bg-gold/[0.07] text-gold-light/90'
                                  : p.bond <= -4
                                    ? 'border-rose-400/30 bg-rose-500/[0.07] text-rose-200'
                                    : 'border-slate-600/50 bg-slate-900/50 text-slate-300'
                              }`}
                            >
                              {p.age} 岁 · {bondShortLabel(p.bond)}
                            </span>
                          </span>
                        ))}
                      </div>
                    )}
                    {n.epilogue && (
                      <p className="reading-body mt-1.5 border-l-2 border-gold/25 pl-2.5 text-xs leading-relaxed text-slate-300">
                        {n.epilogue}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </motion.section>
      )}

      {chronicle.some((c) => c.points.length > 0) && (
        <motion.section
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08 }}
          className="glass-panel mt-5 overflow-hidden border-gold/25 p-5 sm:p-7"
        >
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="font-mono text-xs tracking-[0.3em] text-gold-light/80">人生回顾长卷 · 五折</p>
              <h2 className="mt-1 font-serif text-xl font-bold text-slate-100 sm:text-2xl">真正改变命运的几个路口</h2>
              <p className="detail-note mt-1 text-[11px] text-slate-400">
                从旧巷襁褓到暮年回望，五折分节，记下你亲手选过的路与它带来的后果。
              </p>
            </div>
            <button
              type="button"
              onClick={() => void downloadChronicle()}
              className="flex items-center gap-1.5 rounded-xl border border-gold/35 bg-gold/10 px-3.5 py-2 text-xs text-gold-light transition hover:bg-gold/20"
            >
              <Download className="h-3.5 w-3.5" />
              导出人生长卷长图
            </button>
          </div>
          <ol className="mt-5 space-y-5">
            {chronicle.map((ch) => {
              if (conciseMode && ch.points.length === 0) return null;
              return (
                <li key={ch.index} className="relative border-l border-gold/20 pl-4 sm:pl-6">
                  <span className="absolute -left-[5px] top-1.5 h-2.5 w-2.5 rounded-full border border-gold/50 bg-slate-950" />
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-mono text-[11px] tracking-[0.25em] text-gold-light/80">
                      {ch.numeral} · {ch.rangeLabel}
                    </span>
                    <h3 className="font-serif text-lg font-bold text-slate-100">{ch.title}</h3>
                    <span className="detail-note text-[11px] text-slate-500">{ch.motto}</span>
                  </div>
                  {ch.points.length === 0 ? (
                    <p className="detail-note mt-1.5 text-xs text-slate-500">这一折波澜不惊，日子平平稳稳地过去了。</p>
                  ) : (
                    <div className="mt-2.5 space-y-2.5">
                      {ch.points.map((p, idx) => (
                        <div key={`${p.age}-${idx}`} className="rounded-xl border border-white/[0.07] bg-slate-950/40 px-3.5 py-2.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-gold/10 px-1.5 py-0.5 font-mono text-[11px] text-gold-light">{p.age} 岁</span>
                            <span className={`text-sm font-medium ${p.death ? 'text-rose-200' : 'text-slate-100'}`}>{p.title}</span>
                            {p.line && (
                              <span
                                className="rounded-full border px-2 py-0.5 text-[10px]"
                                style={{
                                  borderColor: ECHO_LINE_META[p.line].border,
                                  color: ECHO_LINE_META[p.line].ink,
                                  backgroundColor: ECHO_LINE_META[p.line].bg,
                                }}
                              >
                                {ECHO_LINE_META[p.line].label}
                              </span>
                            )}
                          </div>
                          {p.choice && <p className="mt-1 text-xs text-sky-200/85">那年你选了「{p.choice}」</p>}
                          {!conciseMode && <p className="mt-1 text-xs leading-relaxed text-slate-400">{p.consequence}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
          {conciseMode && (
            <p className="detail-note mt-3 text-[11px] text-slate-500">精简模式只列路口与抉择；切到右上角「详」可展开每个路口的后果。</p>
          )}
        </motion.section>
      )}

      {sim.fateSource && (() => {
        const fs = sim.fateSource!;
        const fsAgeText = fs.isCult ? `仙寿 ${fs.age} 载` : fs.endedByChoice ? `收于 ${fs.age} 岁` : `享年 ${fs.age} 岁`;
        const myAgeText = isCultivation
          ? endedByChoice
            ? `仙途 ${sim.age} 载 · 留白`
            : `仙寿 ${sim.age} 载`
          : endedByChoice
            ? `收于 ${sim.age} 岁`
            : `享年 ${sim.age} 岁`;
        const diff = verdict.score - fs.score;
        const compareLine =
          diff > 0
            ? `这一世你比故人高出了 ${diff} 分——同一手牌，你走出了更开阔的天地！`
            : diff < 0
              ? `这一世比故人低了 ${Math.abs(diff)} 分——只差一线，换几个路口再战必能反超！`
              : '你与故人同分秋色！同一命签竟走出相同分数，缘分不浅。';
        return (
          <motion.section
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="glass-panel mt-5 overflow-hidden border-spirit/35 p-5 sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-mono text-xs tracking-[0.25em] text-spirit">命帖对照 · 同命破局</p>
                <h2 className="mt-1 font-serif text-xl font-bold text-slate-100 sm:text-2xl">同一手牌，两种人生</h2>
              </div>
              <span className="rounded-full border border-gold/30 bg-gold/10 px-3 py-1 text-[11px] text-gold-light">
                命签 #{sim.seed} · 天赋与六维起点完全一致
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-700/70 bg-slate-950/45 p-4">
                <p className="text-xs text-slate-400">故人之卷（寄帖人）</p>
                <p className="mt-2 font-serif text-xl font-bold text-slate-100">
                  「{fs.evaluation}」<span className="ml-1 text-base font-medium">《{fs.title}》</span>
                </p>
                <p className="mt-2 text-xs text-slate-300">
                  {fsAgeText}{fs.realm ? ` · ${fs.realm}` : ''} · 评分 <span className="font-mono font-semibold text-gold-light">{fs.score}</span>
                </p>
                {fs.epitaph && <p className="mt-3 line-clamp-3 font-serif text-xs leading-relaxed text-slate-400">“{fs.epitaph}”</p>}
              </div>

              <div className="rounded-2xl border border-gold/35 bg-gold/[0.05] p-4">
                <p className="text-xs text-gold-light">我之人生（这一世）</p>
                <p className="mt-2 font-serif text-xl font-bold gold-text">
                  「{verdict.evaluation}」<span className="ml-1 text-base font-medium text-slate-100">《{verdict.title}》</span>
                </p>
                <p className="mt-2 text-xs text-slate-200">
                  {myAgeText}{isCultivation && realmDisplay ? ` · ${realmDisplay}` : ''} · 评分 <span className="font-mono font-semibold text-gold-light">{verdict.score}</span>
                </p>
                <p className="mt-3 line-clamp-3 font-serif text-xs leading-relaxed text-slate-300">“{aiEpitaph ?? verdict.epitaph}”</p>
              </div>
            </div>

            <div className="mt-4 flex flex-col justify-between gap-3 rounded-xl border border-spirit/20 bg-spirit/[0.05] px-4 py-3 sm:flex-row sm:items-center">
              <p className="text-xs leading-relaxed text-slate-200 sm:text-sm">{compareLine}</p>
              <button
                type="button"
                onClick={() => void copyReplyPost()}
                className="shrink-0 rounded-xl border border-gold/40 bg-gold/10 px-4 py-2 text-xs font-semibold text-gold-light transition hover:bg-gold/20"
              >
                回帖给故人 · 复制我的新命帖
              </button>
            </div>
            <p className="detail-note mt-2.5 text-[11px] text-slate-500">回帖里会附上你这一世的新命帖，故人收到后点开就能继承你的这套开局，替你再闯一次。</p>
          </motion.section>
        );
      })()}

      {worldJustUnlocked === 'xiuxian' && (
        <motion.section
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="mt-6 rounded-3xl border border-spirit/60 bg-gradient-to-r from-spirit/[0.16] via-slate-900/80 to-gold/[0.12] p-6 shadow-[0_0_40px_-12px_rgba(62,198,192,0.5)] sm:p-8"
        >
          <div className="flex flex-col items-start justify-between gap-5 lg:flex-row lg:items-center">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.3em] text-spirit">
                <Sparkles className="h-4 w-4" />
                月光宝盒共鸣 · 星位洞开
              </div>
              <h2 className="mt-2 font-serif text-2xl font-bold tracking-widest gold-text sm:text-3xl">第一卷「修仙残卷」已开启</h2>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
                经数世因果积攒，你终于照亮了宝盒深处的第一个星位。仙途不再另开一条独立道路，而是化作
                <span className="text-spirit">「仙缘感应」常驻融入你的每一世凡尘</span>
                ：此后每次入凡，16 岁必逢一次匣中仙缘抉择；一旦入道，便从淬体起步，面对灵根悟性、宗门小比、红尘问心与渡劫飞升。
              </p>
            </div>
            <button
              type="button"
              onClick={goNextMortalLife}
              className="btn-gold flex shrink-0 items-center gap-2 rounded-2xl px-7 py-4 font-serif text-base font-bold tracking-widest"
            >
              携仙缘再入凡尘
            </button>
          </div>
        </motion.section>
      )}

      <section className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className={`glass-panel p-5 ${conciseMode && newlyAchievements.length === 0 && newlyTalents.length === 0 ? 'lg:col-span-12' : 'lg:col-span-5'}`}>
          <h3 className="font-serif text-base font-semibold tracking-widest text-gold-light">此生因果结算</h3>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-gold/25 bg-gold/[0.06] p-3.5">
              <p className="text-xs text-slate-400">获得因果点</p>
              <p className="mt-1 font-mono text-3xl font-bold text-gold-light">+{verdict.causalityGain}</p>
              <p className="mt-1 text-[11px] text-slate-500">账户总计 {meta.causality}</p>
            </div>
            <div className="rounded-xl border border-purple-400/25 bg-purple-500/[0.06] p-3.5">
              <p className="text-xs text-slate-400">轮回印记</p>
              <p className="mt-1 font-mono text-3xl font-bold text-purple-200">+{verdict.markGain}</p>
              <p className="mt-1 text-[11px] text-slate-500">账户总计 {meta.reincarnationMarks}</p>
            </div>
          </div>

          {(verdict.fragmentGains.boxFragment > 0 || verdict.fragmentGains.oldCoin > 0 || verdict.fragmentGains.dreamEcho > 0) && (
            <div className="mt-3 flex flex-wrap gap-2 text-xs text-purple-200">
              {verdict.fragmentGains.boxFragment > 0 && <span className="rounded bg-purple-500/10 px-2 py-1">盒之残片 +{verdict.fragmentGains.boxFragment}</span>}
              {verdict.fragmentGains.oldCoin > 0 && <span className="rounded bg-purple-500/10 px-2 py-1">旧铜钱 +{verdict.fragmentGains.oldCoin}</span>}
              {verdict.fragmentGains.dreamEcho > 0 && <span className="rounded bg-purple-500/10 px-2 py-1">梦余响 +{verdict.fragmentGains.dreamEcho}</span>}
            </div>
          )}

          {!xiuxianUnlocked ? (
            <div className="mt-4 rounded-xl border border-spirit/20 bg-spirit/[0.04] p-3.5">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span className="flex items-center gap-1.5">
                  <MoonStar className="h-3.5 w-3.5 text-spirit" />
                  月光宝盒 · 首卷「修仙残卷」
                </span>
                <span className="text-spirit">凝聚中</span>
              </div>
              <div className="mt-2 space-y-1.5 text-[11px] text-slate-400">
                <div className="flex justify-between">
                  <span>轮回印记 {meta.reincarnationMarks} / {XIUXIAN_BOX_MARKS}</span>
                  <span>因果点 {meta.causality} / {XIUXIAN_BOX_CAUSALITY}</span>
                </div>
              </div>
              <p className="detail-note mt-2 text-[11px] leading-relaxed text-slate-500">
                继续入凡经历不同人生；因果与印记积满之日，首卷「仙缘感应」将常驻融入凡尘。
              </p>
            </div>
          ) : (
            <div className="mt-4 rounded-xl border border-spirit/20 bg-spirit/[0.04] px-3.5 py-2.5 text-[11px] leading-relaxed text-spirit/90">
              仙缘感应已常驻：此后入凡 16 岁必逢仙缘抉择，凡尘中亦可自然遇见仙缘。
            </div>
          )}
        </div>

        {(!conciseMode || newlyAchievements.length > 0 || newlyTalents.length > 0) && (
        <div className="glass-panel p-5 lg:col-span-7">
          <h3 className="font-serif text-base font-semibold tracking-widest text-gold-light">图鉴与隐藏命格回响</h3>
          {newlyAchievements.length > 0 || newlyTalents.length > 0 ? (
            <div className="mt-3 space-y-2.5">
              {newlyAchievements.map((id) => {
                const ach = ACHIEVEMENTS.find((a) => a.id === id);
                return (
                  <div key={id} className="flex items-center gap-3 rounded-xl border border-gold/35 bg-gold/[0.07] px-3.5 py-2.5">
                    <Award className="h-5 w-5 shrink-0 text-gold-light" />
                    <div>
                      <p className="text-sm font-semibold text-gold-light">成就点亮 · {ach?.title ?? id}</p>
                      <p className="text-xs text-slate-400">{ach?.hint}</p>
                    </div>
                  </div>
                );
              })}
              {newlyTalents.map((id) => {
                const t = TALENT_MAP[id];
                return (
                  <div key={id} className="rounded-xl border border-purple-400/40 bg-purple-500/[0.1] px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-purple-200">隐藏天赋觉醒 · {t?.name ?? id}</p>
                      <button
                        type="button"
                        onClick={() => equipHiddenTalentStart(id)}
                        className="rounded-lg border border-gold/40 bg-gold/15 px-3 py-1 text-xs font-medium text-gold-light transition hover:bg-gold/25"
                      >
                        携入下一世首签
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-slate-300">{t?.description}</p>
                    <p className="detail-note mt-1 text-[11px] text-purple-200/75">
                      已点亮图鉴；公共三选一池保持命签纯净，点此按钮可直接将它放入下一世首签，再择两枚即可推演。
                    </p>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              本世暂无新图鉴点亮，但你积累的因果点与轮回印记已永久写入命途。图鉴已点亮 {meta.achievements.length} / {ACHIEVEMENTS.length}。
            </p>
          )}
        </div>
        )}
      </section>

      <section className="mt-6 grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="glass-panel p-5 lg:col-span-4">
          <h3 className="font-serif text-base font-semibold tracking-widest text-slate-100">终局命盘</h3>
          <AstrolabeRadar attributes={sim.attributes} keys={keys} labels={labels} scaleMax={radarScaleMax} />
          <div className="detail-note mt-3 space-y-2">
            <p className="text-xs text-slate-400">此生携带天赋</p>
            <div className="flex flex-wrap gap-1.5">
              {sim.talentIds.map((id) => {
                const t = TALENT_MAP[id];
                return t ? (
                  <span key={id} className={`rounded-md border px-2 py-1 text-xs ${RARITY_META[t.rarity].badgeClass}`}>
                    {t.name}
                  </span>
                ) : null;
              })}
            </div>
          </div>
        </div>

        <div className="glass-panel p-5 lg:col-span-8">
          <h3 className="font-serif text-base font-semibold tracking-widest text-slate-100">此生关键节点</h3>
          <div className="mt-4 max-h-[480px] space-y-3 overflow-y-auto pr-1">
            {verdict.keyEvents.map((ev) => {
              const art = keyEventArts.get(ev.order) ?? null;
              return (
                <div key={ev.order} className="overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.02]">
                  {art && (
                    <div className="relative h-28 w-full overflow-hidden sm:h-24">
                      <img src={sceneImageUrl(art.src)} alt={art.caption} loading="lazy" className="h-full w-full object-cover" />
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                      <span className="detail-note absolute bottom-2 left-3 font-serif text-[11px] tracking-[0.25em] text-amber-100/90">{art.caption}</span>
                    </div>
                  )}
                  <div className="flex flex-wrap items-start gap-3 p-3">
                    <span className="shrink-0 rounded bg-gold/10 px-2 py-0.5 font-mono text-xs font-bold text-gold-light">{ev.age} 岁</span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-medium ${ev.anomalyTag ? 'text-purple-200' : 'text-slate-100'}`}>
                        {ev.title}
                        {ev.chosenOption && <span className="ml-2 text-xs text-gold-light/80">· 择「{ev.chosenOption}」</span>}
                      </p>
                      <p className="detail-note mt-1 text-xs leading-relaxed text-slate-400">{ev.died ? ev.deathText : ev.outcomeText || ev.text}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 分享入口：页面不占位展示分享大图，点开分享时再呈现 */}
      <section className="glass-panel mt-6 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="detail-note text-xs tracking-[0.3em] text-spirit">命途定格 · 邀友同签</p>
            <h3 className="mt-1.5 font-serif text-xl font-semibold tracking-widest gold-text sm:text-2xl">分享这一世</h3>
            <p className="detail-note mt-1.5 text-xs leading-relaxed text-slate-400 sm:text-sm">
              专属分享卡已在后台绘好，点击分享即可查看卡片大图、微信扫码或复制链接，不占用结算页版面。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setSharePanelOpen(true)}
              className="btn-gold flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold tracking-wider"
            >
              <Share2 className="h-4 w-4" />
              打开分享卡片
            </button>
            <button
              type="button"
              onClick={() => void copyShareLink()}
              className="flex items-center gap-2 rounded-xl border border-gold/35 bg-gold/10 px-4 py-3 text-xs text-gold-light transition hover:bg-gold/20 sm:text-sm"
            >
              {linkCopied ? <Check className="h-4 w-4" /> : <Link2 className="h-4 w-4" />}
              {linkCopied ? '已复制链接' : '复制挑战链接'}
            </button>
            <button
              type="button"
              onClick={() => void copySummary()}
              className="rounded-xl border border-slate-700/80 px-3 py-3 text-xs text-slate-300 transition hover:text-gold-light sm:text-sm"
            >
              复制判词
            </button>
          </div>
        </div>
      </section>

      <AnimatePresence>
        {sharePanelOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:p-4"
            onClick={() => setSharePanelOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.94, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.96, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel relative my-auto max-h-[94vh] w-full max-w-3xl overflow-y-auto border-gold/30 p-4 sm:p-6"
            >
              <button
                type="button"
                onClick={() => setSharePanelOpen(false)}
                aria-label="关闭分享面板"
                className="absolute right-3.5 top-3.5 z-10 rounded-lg bg-slate-950/70 p-1.5 text-slate-400 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>

              <p className="text-xs tracking-[0.3em] text-spirit">命途定格 · 一卡传世</p>
              <h3 className="mt-1 flex items-center gap-2 font-serif text-lg font-semibold tracking-widest gold-text sm:text-xl">
                <QrCode className="h-5 w-5" />
                分享卡与扩散方式
              </h3>

              {isWeChat && (
                <div className="mt-3 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-emerald-100">
                  你正在微信内浏览：点击右上角「···」可直接「发送给朋友」或「分享到朋友圈」；也可保存左侧卡片图配文案发圈。
                </div>
              )}

              <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start">
                <div className="mx-auto w-full max-w-[230px] shrink-0 sm:mx-0 sm:w-[210px]">
                  <div className="overflow-hidden rounded-xl border border-gold/35 bg-slate-950 shadow-xl">
                    {shareUrl ? (
                      <img src={shareUrl} alt="命途回响分享卡大图" className="block h-auto w-full" />
                    ) : (
                      <div className="flex h-[290px] items-center justify-center text-xs text-slate-500">分享卡绘制中…</div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={downloadShareCard}
                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-gold/35 bg-gold/10 px-3 py-2 text-xs text-gold-light transition hover:bg-gold/20"
                  >
                    <Download className="h-3.5 w-3.5" />
                    保存高清分享图 PNG
                  </button>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-3.5 rounded-2xl border border-white/[0.07] bg-slate-950/50 p-3">
                    {qrDataUrl ? (
                      <img
                        src={qrDataUrl}
                        alt="此生同命签二维码"
                        className="h-24 w-24 shrink-0 rounded-lg border border-gold/30 bg-[#f5ecd7] p-1 sm:h-28 sm:w-28"
                      />
                    ) : (
                      <div className="flex h-24 w-24 shrink-0 items-center justify-center text-[10px] text-slate-500 sm:h-28 sm:w-28">二维码生成中</div>
                    )}
                    <div className="min-w-0 text-xs leading-relaxed text-slate-300">
                      <p className="font-medium text-gold-light">微信「扫一扫」接此命帖</p>
                      <p className="mt-1 text-slate-400">命签 #{sim.seed} · 好友接帖直接继承你的三天赋与六维起点</p>
                    </div>
                  </div>

                  <div className="mt-3 break-all rounded-xl border border-white/10 bg-slate-950/70 px-3 py-2 font-mono text-[11px] text-slate-300">
                    {shareLink}
                  </div>

                  <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => void handleNativeShare()}
                      className="btn-gold flex items-center justify-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold tracking-wider"
                    >
                      <Share2 className="h-3.5 w-3.5" />
                      系统分享（图 + 文案 + 链）
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyShareLink()}
                      className="flex items-center justify-center gap-1.5 rounded-xl border border-gold/35 bg-gold/10 px-3 py-2.5 text-xs text-gold-light transition hover:bg-gold/20"
                    >
                      {linkCopied ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                      {linkCopied ? '已复制命帖与邀请文案' : '复制命帖邀请文案'}
                    </button>
                  </div>
                  <p className="detail-note mt-3 text-[11px] leading-relaxed text-slate-500">
                    发微信好友：点「复制命帖邀请文案」粘贴发送（也可只复制 MT1. 口令给对方粘贴）；发朋友圈：保存左图（右下角已带扫码命帖二维码）直接发圈，好友扫码即可接帖破局。
                  </p>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          onClick={goNextMortalLife}
          className="btn-gold flex items-center gap-2 rounded-2xl px-8 py-4 font-serif text-base font-bold tracking-widest"
        >
          <RotateCcw className="h-4 w-4" />
          再入轮回 · 新命签
        </button>
        <button
          type="button"
          onClick={replaySameSeed}
          title="以完全相同的命签、属性与天赋重开此局，换一套抉择看看命运如何改变"
          className="rounded-2xl border border-gold/40 bg-gold/10 px-6 py-4 text-sm font-medium text-gold-light transition hover:bg-gold/20"
        >
          同命签重活一次
        </button>
        <button
          type="button"
          onClick={() => setActiveModal('archive')}
          className={`flex items-center gap-2 rounded-2xl border border-spirit/35 bg-spirit/10 text-spirit transition hover:bg-spirit/20 ${conciseMode ? 'px-4 py-3 text-xs' : 'px-6 py-4 text-sm'}`}
        >
          <BookOpen className="h-4 w-4" />
          人生卷宗 · 回看此生
        </button>
        <button
          type="button"
          onClick={() => setView('home')}
          className={`rounded-2xl border border-slate-700 text-slate-300 transition hover:text-white ${conciseMode ? 'px-4 py-3 text-xs' : 'px-6 py-4 text-sm'}`}
        >
          返回主命盘
        </button>
      </div>
    </div>
  );
}
