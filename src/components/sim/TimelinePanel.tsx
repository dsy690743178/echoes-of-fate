import { useEffect, useRef, useState } from 'react';
import { GitBranch, MoonStar } from 'lucide-react';
import type { SimEventRecord } from '../../types';
import { chapterForAge } from '../../engine/narrative';

interface TimelinePanelProps {
  history: SimEventRecord[];
  selectedOrder?: number | null;
  onSelect?: (order: number) => void;
}

export default function TimelinePanel({ history, selectedOrder = null, onSelect }: TimelinePanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const isInitialMount = useRef(true);
  // 长列表折叠：人生过长时默认只渲染最近 48 条，避免移动端一次挂载上百节点
  const [showAll, setShowAll] = useState(false);
  const COLLAPSE_LIMIT = 48;
  const hiddenCount = !showAll && history.length > COLLAPSE_LIMIT ? history.length - COLLAPSE_LIMIT : 0;
  const visibleHistory = hiddenCount > 0 ? history.slice(hiddenCount) : history;

  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (isInitialMount.current) {
      isInitialMount.current = false;
      el.scrollTop = el.scrollHeight;
      return;
    }
    if (selectedOrder === null) {
      el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    }
  }, [history.length, selectedOrder]);

  const keyCount = history.filter((h) => h.key).length;

  const handleClick = (h: SimEventRecord) => {
    if (onSelect) onSelect(h.order);
    const el = scrollRef.current;
    const target = el?.querySelector(`[data-order="${h.order}"]`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  return (
    <section className="glass-panel flex flex-col overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3">
        <div className="flex items-center gap-2">
          <GitBranch className="h-4 w-4 text-gold" />
          <h3 className="font-serif text-base font-semibold tracking-widest text-slate-100">人生时间轴</h3>
        </div>
        <span className="text-xs text-slate-400">关键节点 {keyCount}</span>
      </div>

      <div ref={scrollRef} className="max-h-[300px] overflow-y-auto px-4 py-4 sm:max-h-[380px] lg:max-h-[56vh]">
        {history.length === 0 ? (
          <p className="py-8 text-center font-serif text-xs text-slate-400">命途尚未落笔</p>
        ) : (
          <div className="relative space-y-1.5 before:absolute before:bottom-2 before:left-[42px] before:top-2 before:w-px before:bg-gold/15">
            {hiddenCount > 0 && (
              <button
                type="button"
                onClick={() => setShowAll(true)}
                className="mb-2 w-full rounded-lg border border-gold/25 bg-gold/[0.05] py-2 text-[11px] text-gold-light/90 transition hover:bg-gold/10"
              >
                展开更早的 {hiddenCount} 段往事（共 {history.length} 段）
              </button>
            )}
            {visibleHistory.map((h, idx) => {
              const ch = chapterForAge(h.age);
              const prevCh = idx > 0 ? chapterForAge(visibleHistory[idx - 1].age).index : 0;
              const showChapterDivider = idx === 0 || ch.index !== prevCh;
              const active = selectedOrder === h.order;
              const dotColor = h.died
                ? 'bg-gold ring-gold/30'
                : h.anomalyTag
                  ? 'bg-purple-400 ring-purple-400/30'
                  : h.key
                    ? 'bg-gold-light ring-gold/20'
                    : 'bg-gold/40 ring-transparent';
              return (
                <div key={`${h.order}-${h.eventId}`}>
                  {showChapterDivider && (
                    <div className="relative z-10 mb-1.5 mt-2 flex items-center gap-2 pl-11 first:mt-0">
                      <span className="rounded-md border border-gold/20 bg-slate-900/90 px-2 py-0.5 font-serif text-[11px] tracking-widest text-gold-light/90">
                        {ch.numeral} · {ch.title}
                      </span>
                      <span className="text-[10px] text-slate-400">{ch.motto}</span>
                    </div>
                  )}
                  <button
                    type="button"
                    data-order={h.order}
                    onClick={() => handleClick(h)}
                    className={`relative flex w-full items-start gap-3 rounded-lg px-1 py-1.5 text-left transition hover:bg-white/[0.04] ${
                      active ? 'bg-gold/[0.08] ring-1 ring-gold/30' : ''
                    }`}
                  >
                    <span className={`w-8 shrink-0 pt-0.5 text-right font-mono text-xs ${active ? 'font-bold text-gold-light' : 'text-slate-400'}`}>
                      {h.age}岁
                    </span>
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
                        <p className="mt-0.5 truncate text-[11px] text-gold-light/80">择：{h.chosenOption}</p>
                      )}
                    </div>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <p className="detail-note border-t border-white/[0.05] px-4 py-2 text-center text-xs text-slate-400">
        点击节点可定位查看当时完整描述，逐条复盘
      </p>
    </section>
  );
}
