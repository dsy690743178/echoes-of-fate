import { useEffect, useState } from 'react';
import { Copy, Play, ScrollText } from 'lucide-react';
import { ATTRIBUTE_META, ATTRIBUTE_ORDER, getFreePoolTotal, sumAttributes, type DestinyProfile } from '../../engine/attributes';
import { createRng } from '../../engine/rng';
import { GENRE_META, genreForSeed } from '../../engine/narrative';
import { RARITY_META } from '../../data/talents';
import type { Attributes } from '../../types';
import { TALENT_MAP, useGameStore } from '../../store/useGameStore';
import { buildFatePostFull, buildFatePostLink, encodeFatePost } from '../../utils/fatePost';
import Modal from './Modal';

const PROLOGUES = [
  '人间的第一缕风拂过窗棂时，你还不知这一世会写下怎样的名字。',
  '晨光穿过旧巷的青瓦落在你掌心，命运的薄雾在这一刻悄然散开。',
  '你攥紧稚嫩的拳头来到世上，前尘旧事如烟，唯有天赋的微光留在血脉里。',
  '星轨在无人得见的高处轻轻一转，一段崭新的人间岁月就此开篇。',
];

interface LaunchPreviewModalProps {
  open: boolean;
  onClose: () => void;
  finalAttributes: Attributes;
  profile: DestinyProfile;
}

export default function LaunchPreviewModal({ open, onClose, finalAttributes, profile }: LaunchPreviewModalProps) {
  const seed = useGameStore((s) => s.seed);
  const innateSalt = useGameStore((s) => s.innateSalt);
  const selected = useGameStore((s) => s.selectedTalents);
  const showToast = useGameStore((s) => s.showToast);
  const startSimulation = useGameStore((s) => s.startSimulation);
  const sim = useGameStore((s) => s.sim);
  const xiuxianUnlocked = useGameStore((s) => s.meta.unlockedWorlds.includes('xiuxian'));
  const bonus = useGameStore((s) => s.bonus);
  const autoFillBonus = useGameStore((s) => s.autoFillBonus);
  const setView = useGameStore((s) => s.setView);
  const readingDetail = useGameStore((s) => s.readingDetail);
  const conciseMode = readingDetail === 'concise';
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);

  const hasOngoing = Boolean(sim?.alive);

  useEffect(() => {
    if (!open) setConfirmOverwrite(false);
  }, [open]);

  const talents = selected.map((id) => TALENT_MAP[id]).filter(Boolean);
  const prologue = PROLOGUES[Math.floor(createRng(`${seed}:prologue`)() * PROLOGUES.length)];
  const lifeGenre = genreForSeed(seed);
  const genreMeta = GENRE_META[lifeGenre];
  const profileLines = conciseMode ? profile.lines.slice(0, 1) : profile.lines;

  const copyFateCard = async () => {
    const attrText = ATTRIBUTE_ORDER.map((k) => `${ATTRIBUTE_META[k].label}${finalAttributes[k]}`).join(' ');
    const post = buildFatePostFull(seed, innateSalt, bonus, selected, xiuxianUnlocked, 'mortal');
    const code = encodeFatePost(post);
    const link = buildFatePostLink(post);
    const text = `【命途回响：月光宝盒 · 命帖相邀】\n命格：${profile.name}｜命卷：${genreMeta.label}\n六维：${attrText}\n天赋：${talents.map((t) => t.name).join('、')}\n命帖口令：${code}\n点链接直接接帖，完整继承我的三枚天赋、六维与仙缘加持起点（不带你路标，全凭你破局）：${link}`;
    try {
      await navigator.clipboard.writeText(text);
      showToast('命帖口令与链接已复制，好友接帖可完整继承你的开局', 'gold');
    } catch {
      showToast('当前环境不支持自动复制，请手动记录命签编号', 'gold');
    }
  };

  // 底部操作栏悬挂在弹窗底部：再长的人生卷首也不必滚到底才能开局
  const footer = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="detail-note flex items-center gap-1.5 text-xs text-slate-400">
        <ScrollText className="h-3.5 w-3.5 text-gold/70" />
        同命签与同样抉择，命轨分毫不差
      </p>
      <div className="ml-auto flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={() => void copyFateCard()}
          className="detail-note flex items-center gap-1.5 rounded-xl border border-spirit/35 bg-spirit/10 px-4 py-2.5 text-xs font-medium text-spirit transition hover:bg-spirit/20"
        >
          <Copy className="h-3.5 w-3.5" />
          复制命帖邀请
        </button>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs text-slate-300 transition hover:text-white"
        >
          再斟酌
        </button>
        <button
          type="button"
          onClick={() => {
            if (hasOngoing && !confirmOverwrite) {
              setConfirmOverwrite(true);
              return;
            }
            startSimulation('mortal', true);
          }}
          className={`rounded-xl px-6 py-2.5 text-sm font-bold tracking-widest ${
            hasOngoing && confirmOverwrite
              ? 'border border-rose-400/60 bg-rose-500/20 text-rose-100'
              : 'btn-gold'
          }`}
        >
          {hasOngoing
            ? confirmOverwrite
              ? '再点一次 · 放下旧世重新启卷'
              : '放下旧世 · 重新推演'
            : '启卷入凡 · 开始推演'}
        </button>
      </div>
    </div>
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="命盘已定 · 因果将启"
      subtitle={`命签编号 #${seed} · 携带三枚天赋入凡`}
      maxWidth="max-w-2xl"
      footer={footer}
    >
      <div className={`relative overflow-hidden rounded-2xl border border-gold/35 bg-gradient-to-b from-gold/[0.08] via-slate-950/70 to-spirit/[0.06] ${conciseMode ? 'p-3.5' : 'p-5 sm:p-6'}`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="detail-note text-xs tracking-[0.3em] text-spirit">此生判词</p>
            <h3 className={`font-serif font-bold tracking-[0.25em] gold-text ${conciseMode ? 'text-2xl' : 'mt-1.5 text-3xl'}`}>{profile.name}</h3>
            {!conciseMode && <p className="mt-2 text-xs leading-relaxed text-slate-300">{profileLines.join(' ')}</p>}
          </div>
          <div className={`seal-stamp flex shrink-0 -rotate-6 items-center justify-center rounded-lg ${conciseMode ? 'h-14 w-14' : 'h-16 w-16'}`}>
            <span className="px-1 text-center font-serif text-xs font-bold leading-tight text-amber-50">
              {profile.name.slice(0, 2)}
              <br />
              之命
            </span>
          </div>
        </div>

        <p className="detail-note mt-4 rounded-xl border-l-2 border-gold/50 bg-slate-950/40 px-3.5 py-2.5 font-serif text-sm leading-relaxed text-slate-200">
          {prologue}
        </p>
        <div className="detail-note mt-3 rounded-xl border border-gold/20 bg-gradient-to-r from-gold/[0.06] to-transparent px-3.5 py-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-serif text-xs font-semibold tracking-widest text-gold-light">此生命卷 · {genreMeta.label}</p>
            <span className="text-[11px] text-gold-light/75">{genreMeta.subtitle}</span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-300">{genreMeta.tagLine}</p>
        </div>
        {xiuxianUnlocked ? (
          <p className="mt-2.5 rounded-xl border border-spirit/20 bg-spirit/[0.05] px-3.5 py-2 text-[11px] leading-relaxed text-spirit">
            月光宝盒「仙缘感应」加持中：本世 16 岁必逢一次匣中仙缘抉择。
            {!conciseMode && (
              <span className="mt-0.5 block text-slate-300">
                仙缘已融入凡尘：16 岁前后可能照见仙缘（悟性、体质、福缘出众者更易被看中），入道者自淬体修起。
              </span>
            )}
          </p>
        ) : (
          !conciseMode && (
            <p className="mt-2.5 rounded-xl border border-spirit/20 bg-spirit/[0.05] px-3.5 py-2 text-[11px] leading-relaxed text-slate-300">
              仙缘已融入凡尘：16 岁前后可能照见仙缘（悟性、体质、福缘出众者更易被看中），入道者自淬体修起。
            </p>
          )
        )}

        <div className={`grid grid-cols-3 gap-2.5 sm:grid-cols-6 ${conciseMode ? 'mt-3.5' : 'mt-5'}`}>
          {ATTRIBUTE_ORDER.map((k) => (
            <div key={k} className="rounded-xl border border-white/[0.07] bg-slate-950/50 py-2.5 text-center">
              <p className="text-[11px] text-slate-400">{ATTRIBUTE_META[k].label}</p>
              <p className="mt-0.5 font-mono text-lg font-bold text-slate-100">{finalAttributes[k]}</p>
            </div>
          ))}
        </div>

        {conciseMode ? (
          <div className="mt-3.5 flex flex-wrap gap-2">
            {talents.map((t) => (
              <span
                key={t.id}
                className={`rounded-lg border px-3 py-1.5 font-serif text-xs font-medium ${RARITY_META[t.rarity].badgeClass}`}
              >
                {t.name}
              </span>
            ))}
          </div>
        ) : (
          <div className="mt-5 space-y-2">
            {talents.map((t) => (
              <div
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5"
                style={{ borderColor: RARITY_META[t.rarity].border, backgroundColor: 'var(--fate-tile-bg)' }}
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className={`font-serif text-sm font-semibold ${RARITY_META[t.rarity].textClass}`}>{t.name}</span>
                  <span className="text-xs text-slate-300">{t.description}</span>
                </div>
                <span className={`rounded px-1.5 py-0.5 text-[10px] ${RARITY_META[t.rarity].badgeClass}`}>
                  {RARITY_META[t.rarity].label}
                </span>
              </div>
            ))}
          </div>
        )}

        {(!conciseMode || getFreePoolTotal(talents) - sumAttributes(bonus) > 0) && (
          <div className={`flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 ${conciseMode ? 'mt-3' : 'mt-4'}`}>
            <span className="flex items-center gap-2">
              {!conciseMode && <span>六维总评 {sumAttributes(finalAttributes)}</span>}
              {getFreePoolTotal(talents) - sumAttributes(bonus) > 0 && (
                <button
                  type="button"
                  onClick={autoFillBonus}
                  className="rounded-md border border-gold/35 bg-gold/10 px-2 py-0.5 text-[11px] text-gold-light hover:bg-gold/20"
                >
                  自由余点 {getFreePoolTotal(talents) - sumAttributes(bonus)} 未配 · 一键配满
                </button>
              )}
            </span>
            {!conciseMode && <span>同命帖继承天赋与六维，起点分毫不差</span>}
          </div>
        )}
      </div>

      {hasOngoing && sim && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-spirit/35 bg-spirit/[0.06] px-4 py-3 text-xs text-slate-200">
          <span>
            你仍有一段停在 <span className="font-mono font-bold text-gold-light">{sim.age}</span> 岁的未走完人生，可直接续玩，不必重开。
          </span>
          <button
            type="button"
            onClick={() => {
              onClose();
              setView('sim');
            }}
            className="flex items-center gap-1.5 rounded-lg bg-spirit/20 px-3 py-1.5 font-medium text-spirit transition hover:bg-spirit/30"
          >
            <Play className="h-3.5 w-3.5" />
            返回未走完的人生
          </button>
        </div>
      )}
    </Modal>
  );
}
