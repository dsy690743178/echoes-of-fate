import { AnimatePresence, motion } from 'framer-motion';
import { MoonStar } from 'lucide-react';
import { useGameStore } from '../../store/useGameStore';

export default function ToastHost() {
  const toast = useGameStore((s) => s.toast);

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-6 z-[70] flex justify-center px-4">
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.97 }}
            transition={{ duration: 0.25 }}
            className={`flex items-center gap-2.5 rounded-2xl border px-5 py-3 text-sm shadow-2xl backdrop-blur-md ${
              toast.tone === 'violet'
                ? 'border-purple-400/40 bg-[#17112e]/90 text-purple-100'
                : toast.tone === 'gold'
                  ? 'border-gold/45 bg-[#1c170c]/92 text-gold-light'
                  : 'border-spirit/40 bg-[#0d1f24]/92 text-spirit'
            }`}
          >
            <MoonStar className="h-4 w-4 shrink-0 opacity-80" />
            <span className="font-serif tracking-wider">{toast.text}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
