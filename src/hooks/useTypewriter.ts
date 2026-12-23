import { useEffect, useState } from 'react';

export function useTypewriter(text: string, cps = 65) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    setCount(0);
    if (!text) return;
    const intervalMs = Math.max(8, Math.round(1000 / cps));
    const timer = window.setInterval(() => {
      setCount((c) => {
        if (c >= text.length) {
          window.clearInterval(timer);
          return c;
        }
        return Math.min(text.length, c + Math.max(1, Math.round(cps / 45)));
      });
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [text, cps]);

  return {
    display: text.slice(0, count),
    done: count >= text.length,
    skip: () => setCount(text.length),
  };
}
