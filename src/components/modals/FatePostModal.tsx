import { useEffect, useState } from 'react';
import { CalendarClock, Check, Compass, Link2, ScrollText, Sparkles } from 'lucide-react';
import Modal from './Modal';
import { useGameStore } from '../../store/useGameStore';
import { ATTRIBUTE_META, ATTRIBUTE_ORDER, computeFinalAttributes, getFreePoolTotal, rollInnateAttributes, sumAttributes } from '../../engine/attributes';
import { createRng, getTodayKey } from '../../engine/rng';
import { GENRE_META, genreForSeed } from '../../engine/narrative';
import { dailyVerseForSeed } from '../../engine/dailyVerse';
import { RARITY_META } from '../../data/talents';
import { TALENT_MAP } from '../../store/useGameStore';
import type { FatePost } from '../../utils/fatePost';

function hexInnateForPost(seed: string, salt: number) {
  return rollInnateAttributes(createRng(`${seed}:innate:${salt}`));
}

function formatCnDate(label: string) {
  const [y, m, d] = label.split('-');
  if (!y || !m || !d) return label;
  return `${y} 年 ${Number(m)} 月 ${Number(d)} 日`;
}

export default function FatePostModal() {
  const activeModal = useGameStore((s) => s.activeModal);
  const data = useGameStore((s) => s.fateModalData);
  const setActiveModal = useGameStore((s) => s.setActiveModal);
  const sim = useGameStore((s) => s.sim);
  const selectedTalents = useGameStore((s) => s.selectedTalents);
  const bonus = useGameStore((s) => s.bonus);
  const currentSeed = useGameStore((s) => s.seed);

  const startFateRun = useGameStore((s) => s.startFateRun);
  const applyFatePostToDraft = useGameStore((s) => s.applyFatePostToDraft);
  const changeSeedDraft = useGameStore((s) => s.changeSeedDraft);
  const applyDailyDraft = useGameStore((s) => s.applyDailyDraft);
  const autoFillBonus = useGameStore((s) => s.autoFillBonus);
  const showToast = useGameStore((s) => s.showToast);

  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [dailyChoice, setDailyChoice] = useState<'recommended' | 'current'>('recommended');

  const isOpen = activeModal === 'fate' && Boolean(data);

  useEffect(() => {
    if (!isOpen) {
      setConfirmOverwrite(false);
      setDailyChoice('recommended');
    }
  }, [isOpen, data]);

  const close = () => setActiveModal(null);
  const hasOngoing = Boolean(sim && sim.alive && !sim.settled);
  const freeUsed = sumAttributes(bonus);
  const draftFreeTotal = getFreePoolTotal(selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean));
  const freeLeft = Math.max(0, draftFreeTotal - freeUsed);

  const scrollToTalents = () => {
    window.setTimeout(() => {
      document.getElementById('talent-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
  };

  let title = '命帖已至';
  let subtitle = '';
  if (data?.kind === 'post') {
    title = data.post.metaCard ? '故人相邀 · 命帖已至' : '接帖同行 · 同命开局';
    subtitle = data.post.metaCard ? '收下故人留下的命帖，从完全相同的起点再活一世' : '命签、天赋与六维起点已封装在这张命帖里';
  } else if (data?.kind === 'seed') {
    title = '命签识别成功 · 请确认如何开局';
    subtitle = `命签 #${data.seed} · 系统已自动忽略多余文字与符号`;
  } else if (data?.kind === 'daily') {
    title = '今日天命帖';
    subtitle = `${formatCnDate(data.dateLabel)} · 天下人共此一命签`;
  }

  return (
    <Modal open={isOpen} onClose={close} title={title} subtitle={subtitle} maxWidth="max-w-2xl">
      {data?.kind === 'post' && (() => {
        const post: FatePost = data.post;
        const talentDefs = post.talents.map((id) => TALENT_MAP[id]).filter(Boolean);
        const baseInnate = hexInnateForPost(post.seed, post.innateSalt);
        const finalAttrs = computeFinalAttributes(baseInnate, post.bonus, talentDefs);
        const genreMeta = GENRE_META[genreForSeed(post.seed)];
        const m = post.metaCard;
        const bonusSum = sumAttributes(post.bonus);

        return (
          <div className="space-y-4">
            {/* 故人战绩名片 */}
            <div className="rounded-2xl border border-gold/30 bg-gradient-to-br from-gold/[0.09] via-slate-950/60 to-spirit/[0.06] p-4 sm:p-5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5 text-gold-light">
                  <ScrollText className="h-3.5 w-3.5" />
                  {m ? '寄帖人留下的此生战绩' : '一张纯命帖'}
                </span>
                <span className="font-mono">命签 #{post.seed}{post.innateSalt > 0 ? ` · 第${post.innateSalt + 1}投` : ''}</span>
              </div>
              {m ? (
                <>
                  <div className="mt-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="font-serif text-2xl font-bold gold-text sm:text-3xl">{m.evaluation}</span>
                    <span className="font-serif text-lg text-slate-100 sm:text-xl">《{m.title}》</span>
                  </div>
                  <p className="mt-2 text-xs text-slate-300 sm:text-sm">
                    {m.isCult ? `仙寿 ${m.age} 载` : m.endedByChoice ? `收于 ${m.age} 岁（主动留白）` : `享年 ${m.age} 岁`}
                    {m.realm ? ` · ${m.realm}` : ''}
                    {m.score > 0 ? (
                      <>
                        {' '}· 人生评分 <span className="font-mono font-semibold text-gold-light">{m.score}</span>
                      </>
                    ) : null}
                  </p>
                  {m.epitaph && <p className="mt-3 border-l-2 border-gold/35 pl-3 font-serif text-xs leading-relaxed text-slate-300 sm:text-sm">“{m.epitaph}”</p>}
                </>
              ) : (
                <p className="mt-2.5 text-sm text-slate-200">寄帖人只留下了命签与开局配置，尚未写下这一世的评语——结局将由你亲手书写。</p>
              )}
            </div>

            {/* 将完整继承的起点 */}
            <div className="rounded-2xl border border-spirit/25 bg-spirit/[0.04] p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold tracking-wider text-spirit">
                <Sparkles className="h-3.5 w-3.5" />
                你将原样继承的起点（与故人分毫不差）
              </p>

              {talentDefs.length > 0 ? (
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {talentDefs.map((t) => (
                    <div key={t.id} className={`rounded-xl border px-3 py-2.5 ${RARITY_META[t.rarity].badgeClass}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-serif text-sm font-semibold">{t.name}</span>
                        <span className="text-[10px] opacity-75">{RARITY_META[t.rarity].label}</span>
                      </div>
                      <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed opacity-90">{t.description}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-400">此命帖未指定天赋，入凡时系统将按公共池补全。</p>
              )}

              <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {ATTRIBUTE_ORDER.map((k) => (
                  <div key={k} className="rounded-lg border border-white/[0.06] bg-slate-950/50 px-2 py-2 text-center">
                    <p className="text-[11px] text-slate-400">{ATTRIBUTE_META[k].label}</p>
                    <p className="mt-0.5 font-mono text-lg font-bold text-slate-100">{finalAttrs[k]}</p>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
                <span className="rounded-md border border-white/10 bg-slate-900/60 px-2 py-1 text-slate-300">
                  自由加点 {bonusSum} / {getFreePoolTotal(talentDefs)}
                </span>
                <span
                  className={`rounded-md border px-2 py-1 ${
                    post.bless
                      ? 'border-gold/40 bg-gold/15 text-gold-light'
                      : 'border-slate-700 bg-slate-900/60 text-slate-300'
                  }`}
                >
                  {post.bless ? '带月光宝盒仙缘加持（16 岁必逢仙缘）' : '凡人自修 · 无额外仙缘加持（与故人一致）'}
                </span>
                <span className="rounded-md border border-spirit/25 bg-spirit/10 px-2 py-1 text-spirit">
                  命卷 · {genreMeta.label}
                </span>
              </div>
            </div>

            <p className="detail-note rounded-xl border border-white/[0.06] bg-slate-950/40 px-3.5 py-2.5 text-xs leading-relaxed text-slate-300">
              你的命签、三枚天赋、六维与仙缘加持与故人<strong className="text-gold-light">完全相同</strong>；推演途中<strong className="text-slate-100">不显示任何故人选择提示</strong>，每一步都由你自己决定。走到结算页时，可以展开「同命帖对照」看看同一手牌在你手中走出了怎样的天地。
            </p>

            {hasOngoing && (
              <p className="text-xs text-amber-200/85">
                你当前还有一段未走完的 {sim?.age} 岁人生：直接开局前系统会自动备份当前人生到「自动备份槽」，也可先关闭去存档。
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={close}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs text-slate-300 transition hover:text-white"
              >
                暂不接收
              </button>
              <button
                type="button"
                onClick={() => {
                  applyFatePostToDraft(post);
                  window.setTimeout(() => document.getElementById('attribute-tuner')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 150);
                }}
                className="rounded-xl border border-spirit/35 bg-spirit/10 px-4 py-2.5 text-xs font-medium text-spirit transition hover:bg-spirit/20"
              >
                放入命盘 · 我再调整
              </button>
              <button
                type="button"
                onClick={() => {
                  if (hasOngoing && !confirmOverwrite) {
                    setConfirmOverwrite(true);
                    return;
                  }
                  startFateRun(post, hasOngoing ? confirmOverwrite : true);
                }}
                className={`rounded-xl px-5 py-2.5 text-xs font-bold tracking-wider sm:text-sm ${
                  hasOngoing && confirmOverwrite
                    ? 'border border-rose-400/60 bg-rose-500/20 text-rose-100'
                    : 'btn-gold'
                }`}
              >
                {hasOngoing
                  ? confirmOverwrite
                    ? '确认放下旧世 · 携命帖入凡'
                    : '放下旧世 · 携命帖入凡'
                  : '携此命帖入凡 · 开始破局'}
              </button>
            </div>
          </div>
        );
      })()}

      {data?.kind === 'seed' && (() => {
        const { seed, salt } = data;
        const baseInnate = hexInnateForPost(seed, salt);
        const finalAttrs = computeFinalAttributes(baseInnate, bonus, selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean));
        const genreMeta = GENRE_META[genreForSeed(seed)];

        return (
          <div className="space-y-4">
            <div className="rounded-2xl border border-gold/30 bg-gold/[0.05] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-xs text-gold-light">
                  <Link2 className="h-3.5 w-3.5" />
                  识别出的命签
                </span>
                <span className="font-mono text-lg font-bold tracking-wider text-gold-light">#{seed}</span>
              </div>
              <p className="mt-2 text-xs text-slate-300">
                命卷：{genreMeta.label}（{genreMeta.subtitle}）
                {salt > 0 ? ` · 先天重掷第 ${salt + 1} 投` : ''}
                {seed === currentSeed ? ' · 与当前命盘命签相同' : ''}
              </p>
              <div className="mt-3 grid grid-cols-6 gap-1.5 text-center">
                {ATTRIBUTE_ORDER.map((k) => (
                  <div key={k} className="rounded-lg bg-slate-950/50 py-1.5">
                    <p className="text-[10px] text-slate-400">{ATTRIBUTE_META[k].label}</p>
                    <p className="font-mono text-sm font-bold text-slate-100">{finalAttrs[k]}</p>
                  </div>
                ))}
              </div>
              <p className="detail-note mt-2 text-[11px] text-slate-500">上方六维已暂按你当前自由点 {freeUsed}/{draftFreeTotal} 点试算预览，换签本身不会清空你的自由点。</p>
            </div>

            <div className="rounded-xl border border-white/[0.06] bg-slate-950/40 p-3.5 text-xs leading-relaxed text-slate-300">
              <p>当前你的命盘草稿：<span className="text-slate-100">已选天赋 {selectedTalents.length} / 3 枚</span>，<span className="text-slate-100">自由点已配 {freeUsed} / {draftFreeTotal} 点</span>。</p>
              <p className="detail-note mt-1 text-slate-400">注意：只输入命签码只能继承「命格种子与先天六维」，不含好友的天赋、自由点和仙缘加持。若对方已给你完整「命帖口令（MT1. 开头）」或链接，直接粘贴进来可完整继承。</p>
            </div>

            <div className="flex flex-col gap-2.5">
              {selectedTalents.length === 3 ? (
                <button
                  type="button"
                  onClick={() => {
                    changeSeedDraft(seed, salt, true);
                    setActiveModal('launch');
                  }}
                  className="btn-gold flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold sm:text-sm"
                >
                  <Check className="h-4 w-4" />
                  携我已选的 3 枚天赋换此命签 · 直接看开局预览
                </button>
              ) : selectedTalents.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    changeSeedDraft(seed, salt, true);
                    scrollToTalents();
                    showToast(`已换到命签 #${seed}，保留了你的 ${selectedTalents.length} 枚天赋与自由点，请补满 3 枚`, 'spirit');
                  }}
                  className="btn-gold flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold sm:text-sm"
                >
                  <Compass className="h-4 w-4" />
                  保留我已选的 {selectedTalents.length} 枚天赋换命签，去补选剩余天赋
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => {
                  changeSeedDraft(seed, salt, false);
                  scrollToTalents();
                  showToast(`已落定命签 #${seed}（自由点已保留），请在天赋区重新择取三枚天赋`, 'gold');
                }}
                className={`rounded-xl border px-4 py-3 text-xs font-medium transition ${
                  selectedTalents.length === 0
                    ? 'btn-gold'
                    : 'border-gold/35 bg-gold/10 text-gold-light hover:bg-gold/20'
                }`}
              >
                落定命签并清空天赋草稿（保留我的 {freeUsed} 点自由点），重新三选一
              </button>

              <button type="button" onClick={close} className="rounded-xl border border-slate-700 py-2.5 text-xs text-slate-300 hover:text-white">
                取消，不动当前命盘
              </button>
            </div>
          </div>
        );
      })()}

      {data?.kind === 'daily' && (() => {
        const { dailySeed, recommendedTalents } = data;
        const verse = dailyVerseForSeed(dailySeed);
        const canUseCurrent = selectedTalents.length === 3;
        const effectiveChoice = dailyChoice === 'current' && canUseCurrent ? 'current' : 'recommended';
        const useTalents = effectiveChoice === 'recommended' ? recommendedTalents : selectedTalents;
        const previewInnate = hexInnateForPost(dailySeed, 0);
        const previewAttrs = computeFinalAttributes(previewInnate, bonus, useTalents.map((id) => TALENT_MAP[id]).filter(Boolean));

        return (
          <div className="space-y-4">
            <div className="relative overflow-hidden rounded-2xl border border-spirit/35 bg-gradient-to-br from-spirit/[0.1] via-slate-950/70 to-gold/[0.06] p-5 text-center sm:p-6">
              <div className="mx-auto flex w-fit items-center gap-1.5 rounded-full border border-spirit/30 bg-spirit/10 px-3 py-1 text-[11px] text-spirit">
                <CalendarClock className="h-3 w-3" />
                {formatCnDate(data.dateLabel)} · 全服统一命签 #{dailySeed}
              </div>
              <p className="mt-4 font-serif text-lg font-semibold leading-relaxed tracking-[0.12em] text-slate-50 sm:text-2xl">{verse.poem}</p>
              <p className="mt-2.5 text-xs text-slate-300 sm:text-sm">{verse.note}</p>
              {currentSeed === dailySeed && (
                <p className="mt-2 text-[11px] text-gold-light/85">你当前命盘正是今日命签</p>
              )}
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => setDailyChoice('recommended')}
                className={`w-full rounded-xl border p-3.5 text-left transition ${
                  effectiveChoice === 'recommended'
                    ? 'border-gold/50 bg-gold/[0.08]'
                    : 'border-slate-700/70 bg-slate-900/40 hover:border-gold/25'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-semibold text-gold-light">
                  <span>方案一 · 携今日同行三天赋开局</span>
                  {effectiveChoice === 'recommended' && <Check className="h-3.5 w-3.5" />}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {recommendedTalents.map((id) => {
                    const t = TALENT_MAP[id];
                    if (!t) return null;
                    return (
                      <span key={id} className={`rounded-lg border px-2.5 py-1 font-serif text-xs ${RARITY_META[t.rarity].badgeClass}`}>
                        {t.name}
                      </span>
                    );
                  })}
                </div>
                <p className="detail-note mt-2 text-[11px] text-slate-400">来自今日命签的公共池首轮推荐，全国玩家开局池完全一致。</p>
              </button>

              {canUseCurrent ? (
                <button
                  type="button"
                  onClick={() => setDailyChoice('current')}
                  className={`w-full rounded-xl border p-3.5 text-left transition ${
                    effectiveChoice === 'current'
                      ? 'border-gold/50 bg-gold/[0.08]'
                      : 'border-slate-700/70 bg-slate-900/40 hover:border-gold/25'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-100">
                    <span>方案二 · 携我自己已选的 3 枚天赋</span>
                    {effectiveChoice === 'current' && <Check className="h-3.5 w-3.5 text-gold-light" />}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {selectedTalents.map((id) => {
                      const t = TALENT_MAP[id];
                      return t ? (
                        <span key={id} className={`rounded-lg border px-2.5 py-1 font-serif text-xs ${RARITY_META[t.rarity].badgeClass}`}>
                          {t.name}
                        </span>
                      ) : null;
                    })}
                  </div>
                </button>
              ) : (
                <div className="rounded-xl border border-slate-700/60 bg-slate-900/30 p-3 text-xs text-slate-300">
                  你已自选 {selectedTalents.length}/3 枚天赋（尚未选满）。
                  <button
                    type="button"
                    onClick={() => {
                      applyDailyDraft('keep-current-draft', dailySeed);
                      scrollToTalents();
                      showToast('已换到今日命签并保留你的自由点与已选天赋，请补满 3 枚天赋', 'spirit');
                    }}
                    className="ml-2 text-gold-light underline underline-offset-4 hover:text-gold"
                  >
                    点这里只落定今日命签，保留已选天赋去补选
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-slate-950/40 px-3.5 py-2.5 text-xs text-slate-300">
              <span>自由点沿用你已配的 <strong className="text-slate-100">{freeUsed}/{draftFreeTotal}</strong> 点（切签不清自由点）{freeLeft > 0 ? `，还差 ${freeLeft} 点未配` : '（已配满）'}。</span>
              {freeLeft > 0 && (
                <button
                  type="button"
                  onClick={autoFillBonus}
                  className="rounded-lg border border-gold/35 bg-gold/10 px-2.5 py-1 text-[11px] text-gold-light hover:bg-gold/20"
                >
                  一键配满余下 {freeLeft} 点
                </button>
              )}
            </div>

            <p className="detail-note text-center font-mono text-xs text-slate-400">
              试算今日入凡六维：{ATTRIBUTE_ORDER.map((k) => `${ATTRIBUTE_META[k].label} ${previewAttrs[k]}`).join(' · ')}
            </p>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button type="button" onClick={close} className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs text-slate-300 hover:text-white">
                先看看，不改命盘
              </button>
              <button
                type="button"
                onClick={() => {
                  applyDailyDraft(effectiveChoice, dailySeed);
                  setActiveModal('launch');
                }}
                className="btn-gold rounded-xl px-5 py-2.5 text-xs font-bold tracking-wider sm:text-sm"
              >
                落定今日命途 · 看开局预览
              </button>
            </div>
          </div>
        );
      })()}
      {!data && (
        <div className="py-6 text-center text-xs text-slate-400">今日日期 {getTodayKey()}，命帖数据未载入，请关闭后重试。</div>
      )}
    </Modal>
  );
}
