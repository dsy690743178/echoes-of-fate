import { useEffect, useRef, useState } from 'react';
import { GitBranch, MoonStar } from 'lucide-react';
import type { SimEventRecord } from '../../types';

export default function TimelinePanel({ history }: { history: SimEventRecord[] }) {
  const [openOrder, setOpenOrder] = useState<number | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [history.length]);

  const keyCount = history.filter((h) => h.key).length;

  return (
    <section className="glass-panel flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-gold" />
          <h3 className="font-serif text-base font-semibold tracking-widest text-slate-100">人生时间轴</h3>
        </div>
        <span className="text-[10px] text-slate-500">关键节点 {keyCount}</span>
      </div>

      <div ref={scrollRef} className="max-h-[380px] overflow-y-auto px-4 py-4 lg:max-h-[56vh]">
        {history.length === 0 ? (
          <p className="py-8 text-center font-serif text-xs text-slate-500">命途尚未落笔</p>
        ) : (
          <div className="relative space-y-1.5 before:absolute before:bottom-2 before:left-[42px] before:top-2 before:w-px before:bg-gold/15">
            {history.map((h) => {
              const open = openOrder === h.order;
              const dotColor = h.died
                ? 'bg-gold ring-gold/30'
                : h.anomalyTag
                  ? 'bg-purple-400 ring-purple-400/30'
                  : h.key
                    ? 'bg-gold-light ring-gold/20'
                    : 'bg-slate-500 ring-transparent';
              return (
                <button
                  key={`${h.order}-${h.eventId}`}
                  type="button"
                  onClick={() => setOpenOrder(open ? null : h.order)}
                  className={`relative flex w-full items-start gap-3 rounded-lg px-1 py-1.5 text-left transition hover:bg-white/[0.04] ${
                    open ? 'bg-white/[0.05]' : ''
                  }`}
                >
                  <span className="w-8 shrink-0 pt-0.5 text-right font-mono text-xs text-slate-400">{h.age}岁</span>
                  <span className={`relative z-10 mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ring-4 ${dotColor}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`truncate text-xs ${
                          h.died
                            ? 'font-semibold text-gold-light'
                            : h.anomalyTag
                              ? 'font-medium text-purple-200'
                              : h.key
                                ? 'font-medium text-slate-100'
                                : 'text-slate-300'
                        }`}
                      >
                        {h.title}
                      </span>
                      {h.anomalyTag && <MoonStar className="h-3 w-3 shrink-0 text-purple-300" />}
                    </div>
                    {h.chosenOption && (
                      <p className="mt-0.5 truncate text-[10px] text-gold-light/70">择：{h.chosenOption}</p>
                    )}
                    {open && (
                      <p className="mt-1.5 rounded-md bg-slate-950/60 p-2 text-[11px] leading-relaxed text-slate-300">
                        {h.outcomeText || h.text}
                        {h.waiverText ? `\n${h.waiverText}` : ''}
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
      <p className="border-t border-white/[0.05] px-4 py-2 text-center text-[10px] text-slate-500">点击节点可展开当年往事</p>
    </section>
  );
}
