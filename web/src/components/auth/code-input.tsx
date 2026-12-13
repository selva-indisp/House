'use client';

import { AnimatePresence, motion } from 'motion/react';
import { type Ref, useState } from 'react';
import { CODE_LENGTH } from '@/lib/auth';

/**
 * Six boxes drawn behind one real input. A single input lets phones offer the code from the
 * message, and makes paste and backspace work the way people expect.
 */
export function CodeInput({
  value,
  onChange,
  invalid,
  describedBy,
  ref,
}: {
  value: string;
  onChange: (code: string) => void;
  invalid: boolean;
  describedBy?: string;
  ref: Ref<HTMLInputElement>;
}) {
  const [focused, setFocused] = useState(false);
  const active = Math.min(value.length, CODE_LENGTH - 1);

  return (
    <div className="relative">
      <div aria-hidden="true" className="grid grid-cols-6 gap-2 sm:gap-2.5">
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <div
            // biome-ignore lint/suspicious/noArrayIndexKey: the boxes never move
            key={i}
            className={`relative grid h-14 place-items-center rounded-xl border bg-white font-display text-3xl text-forest-900 transition-colors duration-300 ${
              invalid
                ? 'border-rose/60'
                : value[i]
                  ? 'border-forest-700/50'
                  : 'border-forest-900/15'
            }`}
          >
            <AnimatePresence initial={false}>
              {value[i] && (
                <motion.span
                  key={value[i]}
                  initial={{ opacity: 0, y: 10, scale: 0.7 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.7, transition: { duration: 0.12 } }}
                  transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                  className="col-start-1 row-start-1 leading-none"
                >
                  {value[i]}
                </motion.span>
              )}
            </AnimatePresence>
            {focused && i === active && (
              <motion.span
                layoutId="code-box"
                transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                className="absolute -inset-px rounded-xl border-2 border-forest-700 shadow-[0_0_0_4px_rgba(30,107,72,0.12)]"
              />
            )}
          </div>
        ))}
      </div>
      <input
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, CODE_LENGTH))}
        // Keep typing at the end: the boxes have no caret to show any other position.
        onSelect={(e) => {
          const { value: text, selectionStart, selectionEnd } = e.currentTarget;
          if (selectionStart !== text.length || selectionEnd !== text.length) {
            e.currentTarget.setSelectionRange(text.length, text.length);
          }
        }}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label={`${CODE_LENGTH}-digit code`}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        className="absolute inset-0 size-full cursor-text bg-transparent text-base text-transparent caret-transparent outline-none selection:bg-transparent"
      />
    </div>
  );
}
