'use client';

import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { formatPhone } from '@/lib/auth';
import { UserIcon } from '../icons';
import { useStore } from '../store';
import { useAuth } from './auth-provider';

/** "Log in" for visitors; the customer's initial, with a small menu, once logged in. */
export function AccountButton({
  compact = false,
  className = '',
}: {
  /** Icon only, with the menu opening to the right. For the left side of phone headers. */
  compact?: boolean;
  className?: string;
}) {
  const { user, logOut, openLogin } = useAuth();
  const { toast } = useStore();
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setMenuOpen(false);
      button.current?.focus();
    };
    window.addEventListener('pointerdown', onPointer);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('keydown', onKey);
    };
  }, [menuOpen]);

  const round = user || compact;

  return (
    <div ref={root} className={`relative ${className}`}>
      {/* One button for both states, so focus can return to it when the popup closes. */}
      <button
        ref={button}
        type="button"
        onClick={() => (user ? setMenuOpen((open) => !open) : openLogin())}
        aria-label={user ? `Account, ${user.name}` : 'Log in'}
        aria-expanded={user ? menuOpen : undefined}
        aria-haspopup={user ? undefined : 'dialog'}
        className={`grid h-11 place-items-center rounded-full text-forest-900 transition-colors ${
          round ? 'w-11 hover:bg-mint-100' : 'px-2'
        }`}
      >
        {user ? (
          <motion.span
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 420, damping: 22 }}
            className="grid size-8 place-items-center rounded-full bg-forest-900 text-sm font-semibold text-gold-soft"
          >
            {Array.from(user.name)[0]?.toUpperCase()}
          </motion.span>
        ) : compact ? (
          <UserIcon size={21} />
        ) : (
          <span className="link-draw whitespace-nowrap text-[0.78rem] font-semibold uppercase tracking-[0.2em]">
            Log in
          </span>
        )}
      </button>

      <AnimatePresence>
        {user && menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.18 } }}
            transition={{ duration: 0.35 }}
            className={`absolute top-full mt-2 w-60 rounded-2xl border border-forest-900/10 bg-ivory p-5 shadow-[0_24px_60px_-24px_rgba(8,36,26,0.5)] ${
              compact ? 'left-0 origin-top-left' : 'right-0 origin-top-right'
            }`}
          >
            <p className="break-words font-display text-2xl leading-tight text-forest-900">
              {user.name}
            </p>
            <p className="mt-1 truncate text-sm text-muted">
              {user.phone ? formatPhone(user.phone) : user.email}
            </p>
            <button
              type="button"
              onClick={async () => {
                setMenuOpen(false);
                button.current?.focus();
                try {
                  await logOut();
                  toast('You’re logged out');
                } catch {
                  toast('We couldn’t log you out. Please try again.');
                }
              }}
              className="link-draw mt-4 text-sm font-semibold text-forest-800"
            >
              Log out
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
