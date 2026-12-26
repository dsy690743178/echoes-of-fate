import { Dices, Orbit } from 'lucide-react';
import type { DestinyProfile } from '../../engine/attributes';
import { ATTRIBUTE_ORDER, getAttributeCap, getFreePoolTotal, isHexagonInnate } from '../../engine/attributes';
import { TALENT_MAP } from '../../data/talents';
import { useGameStore } from '../../store/useGameStore';
import AstrolabeRadar from './AstrolabeRadar';
import DestinyProfileCard from './DestinyProfileCard';
import type { Attributes } from '../../types';

interface AstrolabePanelProps {
  finalAttributes: Attributes;
  profile: DestinyProfile;
}

export default function AstrolabePanel({ finalAttributes, profile }: AstrolabePanelProps) {
  const bonus = useGameStore((s) => s.bonus);
  const seed = useGameStore((s) => s.seed);
  const innateSalt = useGameStore((s) => s.innateSalt);
  const innate = useGameStore((s) => s.innate);
  const selectedTalents = useGameStore((s) => s.selectedTalents);
  const rerollInnate = useGameStore((s) => s.rerollInnate);
  const hexagon = isHexagonInnate(innate);
  const talentDefs = selectedTalents.map((id) => TALENT_MAP[id]).filter(Boolean);
  const freeTotal = getFreePoolTotal(talentDefs);
  const attrCap = getAttributeCap(talentDefs);
  const mortalMaxVal = Math.max(0, ...ATTRIBUTE_ORDER.map((k) => finalAttributes[k] ?? 0));
  const radarScaleMax = Math.max(12, Math.min(20, Math.ceil(mortalMaxVal / 4) * 4));
  const readingDetail = useGameStore((s) => s.readingDetail);
  const conciseMode = readingDetail === 'concise';

  return (
    <section className={`glass-panel flex flex-col ${conciseMode ? 'p-3.5' : 'p-5 sm:p-6'}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Orbit className="h-4 w-4 text-gold" />
          <h2 className="font-serif text-lg font-semibold tracking-widest text-slate-100">六维命盘</h2>
          {hexagon && (
            <span className="rounded-full border border-gold/45 bg-gold/15 px-2.5 py-0.5 text-xs font-semibold text-gold-light">
              六边形战士
            </span>
          )}
        </div>
        <span className="rounded-md border border-gold/20 bg-gold/5 px-2 py-0.5 font-mono text-[11px] tracking-wider text-gold-light/90">
          命签 #{seed}{innateSalt > 0 ? ` · 天生第${innateSalt + 1}投` : ''}
        </span>
      </div>

      <div className={`grid grid-cols-1 items-center gap-3 sm:grid-cols-12 ${conciseMode ? 'mt-1.5' : 'mt-1 sm:gap-6 lg:gap-6'}`}>
        <div className={`mx-auto w-full sm:col-span-5 ${conciseMode ? 'max-w-[205px] lg:col-span-4' : 'max-w-[310px] sm:col-span-6 lg:col-span-5'}`}>
          <AstrolabeRadar attributes={finalAttributes} bonus={bonus} scaleMax={radarScaleMax} />
        </div>
        <div className={`sm:col-span-7 ${conciseMode ? 'lg:col-span-8' : 'sm:col-span-6 lg:col-span-7'}`}>
          <DestinyProfileCard profile={profile} />
        </div>
      </div>

      <div className={`flex flex-wrap items-center justify-between gap-2.5 ${conciseMode ? 'mt-2' : 'mt-4'}`}>
        <p className={`text-xs text-slate-300 ${conciseMode ? 'text-[11px] text-slate-400' : 'max-w-xl leading-relaxed'}`}>
          {conciseMode ? (
            <>自由 {freeTotal} 点可配{attrCap > 10 ? ` · 上限 ${attrCap}` : ''} · 重掷只换先天，不动命签与天赋</>
          ) : (
            <>天生十二点已定基，自由{freeTotal}点任你书{attrCap > 10 ? `（单项上限${attrCap}点）` : ''}。重掷天生只换先天六维，<span className="text-gold-light">不改命签、不动已选天赋</span>。</>
          )}
        </p>
        <button
          type="button"
          onClick={rerollInnate}
          disabled={innateSalt >= 1}
          title={innateSalt >= 1 ? '本世天生已重掷过一次，完整走完这一世入轮回后方可再掷' : '仅重掷先天六维（保底每维至少 1 点，有机会触发六边形战士），不会刷新天赋候选'}
          className={`flex shrink-0 items-center gap-1.5 rounded-xl border border-spirit/35 bg-spirit/10 font-medium text-spirit transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 ${innateSalt >= 1 ? '' : 'hover:bg-spirit/20'} ${conciseMode ? 'px-2.5 py-1.5 text-xs' : 'px-3.5 py-2 text-xs'}`}
        >
          <Dices className="h-3.5 w-3.5" />
          重掷天生
        </button>
      </div>
    </section>
  );
}
