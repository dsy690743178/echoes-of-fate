import { useEffect, useState } from 'react';

export function useTypewriter(text: string | undefined, cps = 65) {
  const safe = text ?? '';
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(0);
    if (!safe) return;
    const intervalMs = Math.max(8, Math.round(1000 / cps));
    const timer = window.setInterval(() => {
      setCount((c) => {
        if (c >= safe.length) {
          window.clearInterval(timer);
          return c;
        }
        return Math.min(safe.length, c + Math.max(1, Math.round(cps / 45)));
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [safe, cps]);

  return {
    display: safe.slice(0, count),
    done: count >= safe.length,
    skip: () => setCount(safe.length),
  };
}
