import { useEffect, useRef, useState } from 'react';

export function useAnimatedNumbers(targets: number[]): number[] {
  const [display, setDisplay] = useState<number[]>(targets);
  const currentRef = useRef<number[]>([...targets]);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const tick = () => {
      let changed = false;
      const next = currentRef.current.map((cur, i) => {
        const target = targets[i] ?? cur;
        const diff = target - cur;
        if (Math.abs(diff) < 0.02) return target;
        changed = true;
        return cur + diff * 0.22;
      });
      currentRef.current = next;
      setDisplay(next);
      if (changed) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    if (rafRef.current === null) {
      rafRef.current = requestAnimationFrame(tick);
    }

    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(targets)]);

  return display;
}
