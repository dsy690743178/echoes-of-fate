import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import Modal from '../modals/Modal';
import { BOX_REQUIRED_CAUSALITY, BOX_REQUIRED_MARKS } from './MoonlightBoxCard';
import { useGameStore } from '../../store/useGameStore';

type MotifKind = 'crack' | 'coin' | 'dream' | 'mirror' | 'door';

const LOCKED_SLOTS: { numeral: string; motif: MotifKind }[] = [
  { numeral: '贰', motif: 'crack' },
  { numeral: '叁', motif: 'coin' },
  { numeral: '肆', motif: 'dream' },
  { numeral: '伍', motif: 'mirror' },
  { numeral: '陆', motif: 'door' },
];

export default function MoonlightBoxModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const meta = useGameStore((s) => s.meta);
  const showToast = useGameStore((s) => s.showToast);
  const setView = useGameStore((s) => s.setView);

  const canOpenXiuxian = meta.unlockedWorlds.includes('xiuxian');

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="月光宝盒"
      subtitle="多维命途容器 · 星位之间，藏着尚未照见的命轨"
      maxWidth="max-w-5xl"
      accentClass="text-spirit"
    >
      {/* 星盘顶饰 */}
      <div className="relative mb-4 flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-spirit/20 bg-gradient-to-b from-spirit/[0.06] via-transparent to-purple-500/[0.06] px-4 py-3 text-center">
        <div className="relative flex h-20 w-20 items-center justify-center">
          <motion.svg
            viewBox="0 0 120 120"
            className="absolute inset-0 h-full w-full"
            animate={{ rotate: 360 }}
            transition={{ duration: 70, repeat: Infinity, ease: 'linear' }}
          >
            <circle cx="60" cy="60" r="56" fill="none" stroke="rgba(62,198,192,0.3)" strokeWidth="0.8" strokeDasharray="2 4" />
            <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(212,175,55,0.35)" strokeWidth="0.8" />
            {Array.from({ length: 8 }).map((_, i) => {
              const a = (i * 45 * Math.PI) / 180;
              return (
                <circle
                  key={i}
                  cx={60 + Math.cos(a) * 51}
                  cy={60 + Math.sin(a) * 51}
                  r="1.5"
                  fill={i % 2 === 0 ? '#3ec6c0' : '#d4af37'}
                />
              );
            })}
          </motion.svg>
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-gold/50 bg-gradient-to-br from-spirit/25 via-slate-900 to-purple-900/40 shadow-[0_0_28px_rgba(62,198,192,0.35)]">
            <span className="font-serif text-xl font-bold text-gold-light">月匣</span>
          </div>
        </div>
        <p className="mt-2 font-serif text-sm tracking-[0.3em] text-gold-light/90">盒开一线光 · 万世照前尘</p>
        <p className="detail-note mt-1 text-xs text-slate-400">
          凡尘之上尚有他世。此刻唯有第一卷星位被微光唤醒，余下五处星轨仍在浓雾之中。
        </p>
      </div>

      {/* 六星位 */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {/* 修仙残卷（唯一已点亮槽位） */}
        <motion.div
          animate={{
            boxShadow: [
              '0 0 22px -8px rgba(62,198,192,0.35)',
              '0 0 34px -6px rgba(212,175,55,0.4)',
              '0 0 22px -8px rgba(62,198,192,0.35)',
            ],
          }}
          transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
          className="relative flex min-h-[250px] flex-col overflow-hidden rounded-2xl border border-spirit/45 bg-gradient-to-b from-spirit/[0.12] via-slate-950/85 to-gold/[0.06] p-4"
        >
          <div className="flex items-center justify-between">
            <span className="rounded-full border border-spirit/40 bg-spirit/15 px-2.5 py-0.5 text-[11px] font-medium text-spirit">
              {canOpenXiuxian ? '已点亮 · 第一卷 · 仙缘感应' : '已点亮 · 第一卷'}
            </span>
            <Sparkles className="h-4 w-4 text-gold-light" />
          </div>

          <div className="mt-3 flex items-center gap-3">
            <svg viewBox="0 0 64 64" className="h-14 w-14 shrink-0" fill="none">
              <rect x="14" y="12" width="36" height="40" rx="4" stroke="#3ec6c0" strokeWidth="1.6" fill="rgba(62,198,192,0.1)" />
              <line x1="12" y1="12" x2="52" y2="12" stroke="#d4af37" strokeWidth="2.4" strokeLinecap="round" />
              <line x1="12" y1="52" x2="52" y2="52" stroke="#d4af37" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M32 24 C25 30 24 37 32 42 C40 37 39 30 32 24 Z" stroke="#d4af37" strokeWidth="1.4" fill="rgba(212,175,55,0.18)" />
              <line x1="32" y1="27" x2="32" y2="40" stroke="#3ec6c0" strokeWidth="1" />
            </svg>
            <div>
              <h3 className="font-serif text-2xl font-semibold tracking-[0.2em] gold-text">修仙残卷</h3>
              <p className="mt-1 text-xs text-slate-300">灵根 · 悟性 · 道心 · 机缘</p>
            </div>
          </div>

          <p className="detail-note mt-2 text-xs leading-relaxed text-slate-300">
            残卷之上字句斑驳，唯「长生」二字隐约可辨。仙途已融入凡尘：16 岁前后，仙门慧眼、旧书残卷、武馆高人皆有可能叩门，入道者自淬体而始。
          </p>

          <div className="mt-auto pt-3">
            {canOpenXiuxian ? (
              <div className="space-y-1.5 rounded-xl border border-spirit/20 bg-spirit/[0.06] p-3 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">仙缘感应</span>
                  <span className="text-spirit">已常驻凡尘命盘</span>
                </div>
                <p className="detail-note leading-relaxed text-slate-400">
                  此后每次入凡自动携带仙缘加持：16 岁必逢一次匣中仙缘抉择，入不入道由你定夺。
                </p>
              </div>
            ) : (
              <div className="space-y-1.5 rounded-xl border border-white/[0.06] bg-slate-950/50 p-3 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">轮回印记</span>
                  <span className="font-mono text-purple-300">
                    {meta.reincarnationMarks} / {BOX_REQUIRED_MARKS}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">因果点</span>
                  <span className="font-mono text-gold-light">
                    {meta.causality} / {BOX_REQUIRED_CAUSALITY}
                  </span>
                </div>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                if (canOpenXiuxian) {
                  onClose();
                  setView('home');
                  showToast('仙缘感应已随命盘同行：每次入凡自动携带仙缘加持', 'spirit');
                } else {
                  showToast('仙缘已散入凡尘，16 岁前后可自然遇仙缘；积满印记与因果可唤醒宝盒常驻加持', 'spirit');
                }
              }}
              className={`mt-3 w-full rounded-xl py-2.5 text-xs font-semibold tracking-[0.2em] transition ${
                canOpenXiuxian
                  ? 'btn-gold'
                  : 'border border-spirit/35 bg-spirit/10 text-spirit hover:bg-spirit/20'
              }`}
            >
              {canOpenXiuxian ? '携仙缘入凡' : '凝神感应'}
            </button>
          </div>
        </motion.div>

        {/* 其余未照见星位（简洁模式收起未解锁占位） */}
        {LOCKED_SLOTS.map((slot) => (
          <button
            key={slot.numeral}
            type="button"
            onClick={() => showToast('此世尚未照见', 'violet')}
            className="detail-note group relative flex min-h-[250px] flex-col items-center justify-between overflow-hidden rounded-2xl border border-gold/[0.16] bg-gradient-to-b from-slate-900/70 via-[#0b0f20]/90 to-[#0b0c1a] p-4 text-center transition hover:border-gold/35 hover:bg-slate-900/80"
          >
            {/* 古旧裂纹纹理 */}
            <svg viewBox="0 0 200 300" className="pointer-events-none absolute inset-0 h-full w-full opacity-25" fill="none">
              <path d="M8 0 L26 38 L19 52 L44 86" stroke="rgba(212,175,55,0.45)" strokeWidth="0.8" />
              <path d="M26 38 L40 34" stroke="rgba(212,175,55,0.35)" strokeWidth="0.7" />
              <path d="M192 300 L174 266 L182 248 L158 222" stroke="rgba(212,175,55,0.4)" strokeWidth="0.8" />
            </svg>
            <div className="pointer-events-none absolute left-1/2 top-1/2 h-36 w-36 -translate-x-1/2 -translate-y-1/2 rounded-full bg-purple-500/[0.05] blur-2xl transition group-hover:bg-purple-500/[0.09]" />

            <div className="relative flex w-full items-center justify-between text-[11px] text-slate-500">
              <span className="font-serif tracking-widest">星位 · {slot.numeral}</span>
              <span className="rounded border border-gold/15 px-1.5 py-0.5 font-serif text-gold/40">?</span>
            </div>

            <div className="relative flex flex-col items-center py-1">
              <div className="flex h-16 w-16 items-center justify-center rounded-full border border-gold/20 bg-slate-950/60 shadow-[inset_0_0_20px_rgba(212,175,55,0.06)] transition group-hover:scale-105">
                <MotifSvg kind={slot.motif} />
              </div>
              <p className="mt-3 font-serif text-lg tracking-[0.3em] text-slate-400">未照见</p>
              <p className="mt-2 font-serif text-xs tracking-widest text-slate-500 transition group-hover:text-purple-200/80">
                此世尚未照见
              </p>
            </div>

            <div className="relative flex w-full items-center justify-center gap-1.5 text-[10px] text-slate-600">
              <span className="h-px w-8 bg-gradient-to-r from-transparent to-gold/25" />
              <span>雾锁星轨</span>
              <span className="h-px w-8 bg-gradient-to-l from-transparent to-gold/25" />
            </div>
          </button>
        ))}
      </div>

      {/* 底部印记栏 */}
      <div className="detail-note mt-4 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-gold/20 bg-slate-950/60 px-5 py-3">
        <div className="font-serif text-sm tracking-widest text-slate-200">
          轮回印记 <span className="font-mono text-lg font-bold text-purple-300">{meta.reincarnationMarks}</span>
          <span className="mx-2 text-slate-500">/</span>需要 <span className="font-mono text-gold-light">{BOX_REQUIRED_MARKS}</span>
        </div>
        <p className="detail-note text-xs text-slate-500">未照见之星位，唯待因果深时，自现微光。</p>
      </div>
    </Modal>
  );
}

function MotifSvg({ kind }: { kind: MotifKind }) {
  const stroke = 'rgba(212,175,55,0.65)';
  switch (kind) {
    case 'crack':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none">
          <circle cx="24" cy="24" r="17" stroke={stroke} strokeWidth="1.2" strokeDasharray="4 3" />
          <path d="M24 9 L20 20 L27 24 L21 38 M20 20 L13 22" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
        </svg>
      );
    case 'coin':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none">
          <circle cx="24" cy="24" r="17" stroke={stroke} strokeWidth="1.3" />
          <circle cx="24" cy="24" r="13" stroke={stroke} strokeWidth="0.6" opacity="0.5" />
          <rect x="19" y="19" width="10" height="10" stroke={stroke} strokeWidth="1.3" />
        </svg>
      );
    case 'dream':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none">
          <path d="M10 20 Q17 14 24 20 T38 20" stroke={stroke} strokeWidth="1.2" strokeLinecap="round" />
          <path d="M8 27 Q16 20 24 27 T40 27" stroke={stroke} strokeWidth="1.2" strokeLinecap="round" opacity="0.75" />
          <path d="M14 34 Q19 29 24 34 T34 34" stroke={stroke} strokeWidth="1.1" strokeLinecap="round" opacity="0.5" />
          <circle cx="24" cy="12" r="2" fill={stroke} />
        </svg>
      );
    case 'mirror':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none">
          <circle cx="24" cy="24" r="16" stroke={stroke} strokeWidth="1.3" />
          <circle cx="24" cy="24" r="10.5" stroke={stroke} strokeWidth="0.9" opacity="0.7" />
          <circle cx="24" cy="24" r="5" stroke={stroke} strokeWidth="0.9" opacity="0.5" />
          <line x1="24" y1="5" x2="24" y2="43" stroke={stroke} strokeWidth="0.7" strokeDasharray="2 3" />
        </svg>
      );
    case 'door':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10" fill="none">
          <path d="M14 40 V10 Q24 6 34 10 V40" stroke={stroke} strokeWidth="1.3" />
          <line x1="26" y1="11" x2="26" y2="39" stroke="#3ec6c0" strokeWidth="1.2" opacity="0.8" />
          <circle cx="23" cy="25" r="1.3" fill={stroke} />
        </svg>
      );
  }
}
