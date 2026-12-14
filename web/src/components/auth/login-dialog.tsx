'use client';

import { useLenis } from 'lenis/react';
import { AnimatePresence, motion } from 'motion/react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createAccount, RESEND_SECONDS, sendCode, type User, verifyCode } from '@/lib/auth';
import { CloseIcon } from '../icons';
import { Crest } from '../logo';
import { Arch } from './arch';
import { useAuth } from './auth-provider';
import { CodeStep, NameStep, PhoneStep, WelcomeStep } from './login-steps';

type Step = 'phone' | 'code' | 'name' | 'welcome';
type Busy = 'send' | 'google' | 'verify' | 'resend' | 'name' | null;

const WELCOME_MS = 2400;

const slide = {
  enter: (direction: number) => ({ opacity: 0, x: 56 * direction }),
  rest: { opacity: 1, x: 0 },
  leave: (direction: number) => ({ opacity: 0, x: -56 * direction }),
};

/** How much of the screen the on-screen keyboard covers, so the sheet can sit above it. */
function useKeyboardInset() {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const update = () => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop;
      // Pinch-zoom also shrinks the visible area, and small gaps are browser toolbars.
      setInset(viewport.scale === 1 && covered > 120 ? covered : 0);
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, []);
  return inset;
}

export function LoginDialog() {
  const { loginOpen } = useAuth();
  return <AnimatePresence>{loginOpen && <Dialog key="login" />}</AnimatePresence>;
}

function Dialog() {
  const { loginOpen, closeLogin, logIn } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const lenis = useLenis();
  const keyboard = useKeyboardInset();
  const [asSheet] = useState(() => window.matchMedia('(max-width: 639px)').matches);

  const [step, setStep] = useState<Step>('phone');
  const [direction, setDirection] = useState(1);
  const [phone, setPhone] = useState('');
  const [sent, setSent] = useState({ phone: '', resendAt: 0 });
  const [busy, setBusy] = useState<Busy>(null);
  const [error, setError] = useState('');
  const [failures, setFailures] = useState(0);
  const [welcome, setWelcome] = useState({ name: '', returning: false });
  const [height, setHeight] = useState<number>();

  // The browser's own modal dialog keeps focus inside and hands it back when closed.
  useLayoutEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);

  useEffect(() => {
    lenis?.stop();
    const page = document.documentElement;
    // Fill the space the scrollbar leaves, so the page behind doesn't shift sideways.
    page.style.paddingRight = `${window.innerWidth - page.clientWidth}px`;
    page.style.overflow = 'hidden';
    return () => {
      lenis?.start();
      page.style.paddingRight = '';
      page.style.overflow = '';
    };
  }, [lenis]);

  // Pressing Back at Google can bring this page back as it was, with the button still busy.
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => e.persisted && setBusy(null);
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  useEffect(() => {
    if (step !== 'welcome') return;
    const timer = window.setTimeout(closeLogin, WELCOME_MS);
    return () => window.clearTimeout(timer);
  }, [step, closeLogin]);

  const measure = useCallback((el: HTMLDivElement | null) => {
    if (!el) return;
    const observer = new ResizeObserver(() => setHeight(el.offsetHeight));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // A reply that arrives after the popup was closed must not log anyone in.
  const open = useRef(false);
  useLayoutEffect(() => {
    open.current = loginOpen;
    return () => {
      open.current = false;
    };
  }, [loginOpen]);

  async function run<T>(name: Busy, call: () => Promise<T>, done: (result: T) => void) {
    setBusy(name);
    setError('');
    try {
      const result = await call();
      if (open.current) done(result);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  function go(next: Step, towards = 1) {
    setDirection(towards);
    setError('');
    setStep(next);
  }

  function finish(user: User, returning: boolean) {
    logIn(user);
    setWelcome({ name: user.name, returning });
    go('welcome');
  }

  function goToGoogle() {
    setBusy('google');
    setError('');
    const { pathname, search, hash } = window.location;
    const next = encodeURIComponent(pathname + search + hash);
    // Not a Next.js link: those load in advance, which would start a login nobody asked for.
    window.location.assign(`/auth/google?next=${next}`);
  }

  function send(reason: 'send' | 'resend') {
    run(
      reason,
      () => sendCode(phone),
      () => {
        setSent({ phone, resendAt: Date.now() + RESEND_SECONDS * 1000 });
        if (reason === 'send') go('code');
      },
    );
  }

  return (
    <dialog
      ref={dialog}
      aria-label="Log in or sign up"
      data-lenis-prevent
      onCancel={(e) => {
        e.preventDefault();
        closeLogin();
      }}
      onClose={(e) => {
        if (!e.currentTarget.open) closeLogin();
      }}
      style={{ paddingBottom: keyboard }}
      className="fixed inset-0 m-0 grid size-full max-h-none max-w-none place-items-end overflow-hidden bg-transparent backdrop:bg-transparent sm:place-items-center"
    >
      <motion.button
        type="button"
        tabIndex={-1}
        aria-label="Close login"
        onClick={closeLogin}
        className="absolute inset-0 cursor-default bg-forest-950/60"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.4 }}
      />
      <motion.div
        initial={asSheet ? { y: '100%' } : { opacity: 0, y: 36, scale: 0.97 }}
        animate={asSheet ? { y: 0 } : { opacity: 1, y: 0, scale: 1 }}
        exit={
          asSheet
            ? { y: '100%', transition: { duration: 0.35, ease: [0.65, 0, 0.35, 1] } }
            : { opacity: 0, y: 20, scale: 0.98, transition: { duration: 0.25 } }
        }
        transition={
          asSheet
            ? { type: 'spring', stiffness: 260, damping: 32 }
            : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }
        }
        className="relative grid max-h-[calc(100%-1.5rem)] w-full overflow-y-auto overscroll-contain rounded-t-[1.75rem] bg-ivory shadow-[0_40px_100px_-30px_rgba(8,36,26,0.7)] sm:w-[calc(100%-3rem)] sm:max-w-[460px] sm:rounded-[1.75rem] md:max-w-[860px] md:grid-cols-[0.82fr_1fr]"
      >
        <div className="relative hidden flex-col items-center justify-center overflow-hidden bg-forest-900 px-8 py-12 text-center text-ivory md:flex">
          <div className="pattern-bg pointer-events-none absolute inset-0 opacity-[0.07] invert" />
          <Arch className="h-60">
            <Crest tone="light" className="mt-3 h-32" />
          </Arch>
          <p className="relative mt-8 max-w-[15rem] font-display text-[1.7rem] leading-tight">
            Made with love, and kept for you.
          </p>
        </div>

        <motion.div
          initial={false}
          animate={{ height: height ?? 'auto' }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden md:h-auto"
        >
          <div
            ref={measure}
            className="relative flex flex-col justify-center px-6 pb-[max(2rem,env(safe-area-inset-bottom))] pt-7 sm:px-10 sm:py-11 md:min-h-[540px]"
          >
            <Crest className="mb-5 h-14 self-start md:hidden" />
            <AnimatePresence mode="popLayout" initial={false} custom={direction}>
              <motion.div
                key={step}
                custom={direction}
                variants={slide}
                initial="enter"
                animate="rest"
                exit="leave"
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              >
                {step === 'phone' && (
                  <PhoneStep
                    phone={phone}
                    onPhone={(next) => {
                      setPhone(next);
                      setError('');
                    }}
                    onSubmit={() => {
                      // Going back and forth with the same number shouldn't send another text.
                      if (sent.phone === phone && Date.now() < sent.resendAt) go('code');
                      else send('send');
                    }}
                    onGoogle={goToGoogle}
                    busy={busy === 'send' || busy === 'google' ? busy : null}
                    error={error}
                    onError={setError}
                  />
                )}
                {step === 'code' && (
                  <CodeStep
                    phone={phone}
                    onVerify={(code) =>
                      run(
                        'verify',
                        () => verifyCode(phone, code),
                        (result) => {
                          if (!result.ok) {
                            setError('That code isn’t right. Check the message and try again.');
                            setFailures((n) => n + 1);
                          } else if (result.user) {
                            finish(result.user, true);
                          } else {
                            go('name');
                          }
                        },
                      )
                    }
                    onChangeNumber={() => go('phone', -1)}
                    onResend={() => send('resend')}
                    resendAt={sent.resendAt}
                    busy={busy === 'verify' || busy === 'resend' ? busy : null}
                    error={error}
                    onError={setError}
                    failures={failures}
                  />
                )}
                {step === 'name' && (
                  <NameStep
                    onSubmit={(name) =>
                      run(
                        'name',
                        () => createAccount(phone, name),
                        (user) => finish(user, false),
                      )
                    }
                    busy={busy === 'name'}
                    error={error}
                    onError={setError}
                  />
                )}
                {step === 'welcome' && <WelcomeStep {...welcome} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>

        <button
          type="button"
          onClick={closeLogin}
          aria-label="Close"
          className="absolute right-4 top-4 grid size-11 place-items-center rounded-full border border-forest-900/15 bg-ivory text-forest-900 transition-transform duration-500 ease-silk hover:rotate-90"
        >
          <CloseIcon />
        </button>
      </motion.div>
    </dialog>
  );
}
