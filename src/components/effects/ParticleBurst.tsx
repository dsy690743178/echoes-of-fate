import { useMemo } from 'react';
import { motion } from 'framer-motion';

interface ParticleBurstProps {
  tone?: 'gold' | 'ascension' | 'anomaly';
}

export default function ParticleBurst({ tone = 'gold' }: ParticleBurstProps) {
  const particles = useMemo(() => {
    const count = 30;
    return Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
      const dist = 90 + Math.random() * 190;
      return {
        id: i,
        tx: Math.cos(angle) * dist,
        ty: Math.sin(angle) * dist - 40,
        size: 3 + Math.random() * 5,
        rotate: (Math.random() - 0.5) * 220,
        delay: Math.random() * 0.15,
        color:
          tone === 'ascension'
            ? i % 2 === 0
              ? '#f3d98b'
              : '#3ec6c0'
            : tone === 'anomaly'
              ? i % 3 === 0
                ? '#d4af37'
                : '#c084fc'
              : i % 4 === 0
                ? '#c084fc'
                : '#f3d98b',
      };
    });
  }, [tone]);

  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center overflow-hidden">
      {particles.map((p) => (
        <motion.div
          key={p.id}
          initial={{ opacity: 0.95, scale: 0.2, x: 0, y: 0, rotate: 0 }}
          animate={{ opacity: 0, scale: [0.3, 1.4, 0.5], x: p.tx, y: p.ty, rotate: p.rotate }}
          transition={{ duration: 1.6, delay: p.delay, ease: [0.16, 1, 0.3, 1] }}
          style={{
            position: 'absolute',
            width: p.size,
            height: p.size,
            borderRadius: p.id % 3 === 0 ? '1px' : '999px',
            backgroundColor: p.color,
            boxShadow: `0 0 12px ${p.color}`,
          }}
        />
      ))}
    </div>
  );
}
