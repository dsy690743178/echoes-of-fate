import { Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import type { DestinyProfile } from '../../engine/attributes';
import { useGameStore } from '../../store/useGameStore';

export default function DestinyProfileCard({ profile }: { profile: DestinyProfile }) {
  const readingDetail = useGameStore((s) => s.readingDetail);
  const conciseMode = readingDetail === 'concise';
  return (
    <div className={`relative overflow-hidden rounded-xl border border-gold/25 bg-gradient-to-br from-gold/[0.08] via-slate-900/40 to-spirit/[0.06] ${conciseMode ? 'p-3' : 'p-4'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex shrink-0 items-center gap-2 whitespace-nowrap text-xs tracking-widest text-gold/80">
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          命格倾向
        </div>
        <motion.span
          key={profile.subtitle}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="min-w-0 truncate text-right text-[11px] text-slate-400"
          title={profile.subtitle}
        >
          {profile.subtitle}
        </motion.span>
      </div>

      <motion.div
        key={profile.name}
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className={`font-serif font-semibold tracking-[0.2em] gold-text ${conciseMode ? 'mt-1 text-xl' : 'mt-1.5 text-2xl'}`}
      >
        {profile.name}
      </motion.div>

      <div className={`text-xs text-slate-300 ${conciseMode ? 'mt-1.5 line-clamp-2 leading-relaxed' : 'mt-2 space-y-1 leading-relaxed'}`}>
        {(conciseMode ? profile.lines.slice(0, 1) : profile.lines).map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>

      {profile.tags.length > 0 && (
        <div className={`flex flex-wrap gap-1.5 ${conciseMode ? 'mt-2' : 'mt-3'}`}>
          {(conciseMode ? profile.tags.slice(0, 3) : profile.tags).map((tag) => (
            <span
              key={tag.label}
              className={`rounded-full border px-2 py-0.5 text-[11px] ${
                tag.tone === 'gold'
                  ? 'border-gold/40 bg-gold/10 text-gold-light'
                  : tag.tone === 'violet'
                    ? 'border-purple-400/35 bg-purple-500/10 text-purple-300'
                    : 'border-spirit/35 bg-spirit/10 text-spirit'
              }`}
            >
              {tag.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
