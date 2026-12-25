import { useState } from 'react';
import { sceneImageUrl } from '../../data/sceneArt';

interface SceneBannerProps {
  src: string;
  caption?: string;
  className?: string;
}

export default function SceneBanner({ src, caption, className = '' }: SceneBannerProps) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;

  return (
    <div className={`relative overflow-hidden rounded-xl border border-gold/25 bg-slate-950/40 ${className}`}>
      <img
        src={sceneImageUrl(src)}
        alt={caption ?? ''}
        loading="lazy"
        onError={() => setFailed(true)}
        className="h-40 w-full object-cover sm:h-48"
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/65 to-transparent" />
      {caption && (
        <span className="detail-note absolute bottom-2 left-3 font-serif text-[11px] tracking-[0.3em] text-amber-100/90">{caption}</span>
      )}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.22))]" />
    </div>
  );
}
