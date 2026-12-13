'use client';

import { motion } from 'motion/react';
import type { ReactNode } from 'react';

const draw = (delay: number) => ({
  initial: { pathLength: 0, opacity: 0 },
  animate: { pathLength: 1, opacity: 1 },
  transition: {
    pathLength: { delay, duration: 1.3, ease: [0.65, 0, 0.35, 1] as const },
    opacity: { delay, duration: 0.2 },
  },
});

/** The crest's temple arch as a gold line that draws itself around its children. */
export function Arch({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`relative grid aspect-[100/124] place-items-center text-gold ${className}`}>
      <svg
        viewBox="0 0 100 124"
        fill="none"
        stroke="currentColor"
        className="absolute inset-0 size-full overflow-visible"
        aria-hidden="true"
      >
        <motion.path d="M8 120 V52 A42 42 0 0 1 92 52 V120 Z" strokeWidth="0.6" {...draw(0.15)} />
        <motion.path
          d="M13 115 V52.5 A37 37 0 0 1 87 52.5 V115 Z"
          strokeWidth="0.6"
          strokeOpacity="0.45"
          {...draw(0.3)}
        />
      </svg>
      {children}
    </div>
  );
}
