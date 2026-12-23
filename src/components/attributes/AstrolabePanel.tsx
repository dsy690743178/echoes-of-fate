import { Dices, Orbit } from 'lucide-react';
import type { DestinyProfile } from '../../engine/attributes';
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
  const rerollInnate = useGameStore((s) => s.rerollInnate);

  return (
    <section className="glass-panel flex flex-col p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Orbit className="h-4 w-4 text-gold" />
          <h2 className="font-serif text-lg font-semibold tracking-widest text-slate-100">六维命盘</h2>
        </div>
        <span className="rounded-md border border-gold/20 bg-gold/5 px-2 py-0.5 font-mono text-[11px] tracking-wider text-gold-light/90">
          命签 #{seed}
        </span>
      </div>

      <div className="mt-1 grid grid-cols-1 items-center gap-4 sm:grid-cols-12 sm:gap-6">
        <div className="mx-auto w-full max-w-[310px] sm:col-span-6 lg:col-span-5 lg:col-start-2">
          <AstrolabeRadar attributes={finalAttributes} bonus={bonus} />
        </div>
        <div className="sm:col-span-6 lg:col-span-5">
          <DestinyProfileCard profile={profile} />
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-[11px] leading-relaxed text-slate-400">
          天生十点已定基，自由十点任你书。同命签可复现同一起点。
        </p>
        <button
          type="button"
          onClick={rerollInnate}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-spirit/35 bg-spirit/10 px-3.5 py-2 text-xs font-medium text-spirit transition hover:bg-spirit/20 active:scale-95"
        >
          <Dices className="h-3.5 w-3.5" />
          重掷天生
        </button>
      </div>
    </section>
  );
}
