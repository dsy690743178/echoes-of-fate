import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useGameStore } from '../../store/useGameStore';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
  accentClass?: string;
  /** 可选吸底操作栏：始终悬挂在弹窗底部，不随内容滚动 */
  footer?: ReactNode;
}

export default function Modal({ open, onClose, title, subtitle, children, maxWidth = 'max-w-4xl', accentClass = 'text-gold-light', footer }: ModalProps) {
  const conciseMode = useGameStore((s) => s.readingDetail === 'concise');
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-sm sm:p-6"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className={`relative flex max-h-[88vh] w-full ${maxWidth} flex-col overflow-hidden rounded-3xl border border-gold/30 bg-gradient-to-b from-[#121830] via-[#0d1124] to-[#090c19] shadow-[0_24px_80px_-20px_rgba(0,0,0,0.9)]`}
          >
            <div className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-gold/[0.08] to-transparent" />
            <div className={`relative flex items-start justify-between border-b border-gold/15 ${conciseMode ? 'px-4 py-3' : 'px-5 py-4 sm:px-6 sm:py-5'}`}>
              <div>
                <h2 className={`font-serif font-semibold ${conciseMode ? 'text-lg tracking-[0.14em]' : 'text-xl tracking-[0.18em] sm:text-2xl'} ${accentClass}`}>{title}</h2>
                {subtitle && <p className="detail-note mt-1 text-xs text-slate-400">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="关闭弹窗"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700/80 bg-slate-900/60 text-slate-300 transition hover:border-gold/40 hover:text-gold-light"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className={`relative flex-1 overflow-y-auto ${conciseMode ? 'px-4 py-4' : 'px-5 py-5 sm:px-6'}`}>{children}</div>
            {footer && (
              <div className={`relative z-10 shrink-0 border-t border-gold/15 bg-slate-950/85 backdrop-blur-md ${conciseMode ? 'px-4 py-2.5' : 'px-5 py-3.5 sm:px-6'}`}>
                {footer}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
