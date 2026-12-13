'use client';

import { motion, useAnimate, useReducedMotion } from 'motion/react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { CODE_LENGTH, cleanPhone, formatPhone, isMobile } from '@/lib/auth';
import { ArrowIcon, GoogleIcon } from '../icons';
import { Arch } from './arch';
import { CodeInput } from './code-input';

const FIELD =
  'flex h-14 items-center rounded-2xl border bg-white text-forest-900 transition-[border-color,box-shadow] duration-300 focus-within:border-forest-700 focus-within:shadow-[0_0_0_4px_rgba(30,107,72,0.12)]';

/** Moves the cursor into a step as it arrives, without the page jumping mid-slide. */
function useFocusOnArrival<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return ref;
}

function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h2 className="font-display text-4xl leading-tight text-forest-900">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-muted">{children}</p>
    </>
  );
}

function ErrorText({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} role="alert" className="min-h-7 pt-2 text-sm text-rose">
      {children}
    </p>
  );
}

function SubmitButton({ busy, busyText, text }: { busy: boolean; busyText: string; text: string }) {
  return (
    <button type="submit" aria-disabled={busy} className="btn btn-primary mt-2 w-full">
      {busy ? (
        <>
          <span className="size-4 animate-spin rounded-full border-2 border-ivory/30 border-t-gold" />
          {busyText}
        </>
      ) : (
        <>
          {text} <ArrowIcon size={16} />
        </>
      )}
    </button>
  );
}

export function PhoneStep({
  phone,
  onPhone,
  onSubmit,
  onGoogle,
  busy,
  error,
  onError,
}: {
  phone: string;
  onPhone: (phone: string) => void;
  onSubmit: () => void;
  onGoogle: () => void;
  busy: 'send' | 'google' | null;
  error: string;
  onError: (message: string) => void;
}) {
  const input = useFocusOnArrival<HTMLInputElement>();

  return (
    <>
      <Heading title="Welcome in">
        Log in or create an account with your mobile number. We’ll text you a code.
      </Heading>
      <form
        noValidate
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          if (isMobile(phone)) return onSubmit();
          onError('Enter a 10-digit mobile number that starts with 6, 7, 8 or 9.');
          input.current?.focus();
        }}
      >
        <label htmlFor="login-phone" className="text-sm font-semibold text-forest-900">
          Mobile number
        </label>
        <div className={`mt-2 ${FIELD} ${error ? 'border-rose/60' : 'border-forest-900/15'}`}>
          <span className="border-r border-forest-900/10 px-4 text-base font-medium text-muted">
            +91
          </span>
          <input
            ref={input}
            id="login-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="98765 43210"
            value={phone}
            onChange={(e) => onPhone(cleanPhone(e.target.value))}
            aria-invalid={Boolean(error)}
            aria-describedby="login-phone-error"
            className="h-full min-w-0 flex-1 bg-transparent px-4 text-base font-medium tabular-nums tracking-[0.08em] outline-none placeholder:font-normal placeholder:text-muted/50"
          />
        </div>
        <ErrorText id="login-phone-error">{error}</ErrorText>
        <SubmitButton busy={busy === 'send'} busyText="Sending" text="Send code" />
      </form>

      <div className="my-5 flex items-center gap-4 text-sm text-muted">
        <span className="h-px flex-1 bg-forest-900/10" />
        or
        <span className="h-px flex-1 bg-forest-900/10" />
      </div>

      <button
        type="button"
        onClick={() => !busy && onGoogle()}
        aria-disabled={busy === 'google'}
        className="flex h-[3.25rem] w-full items-center justify-center gap-3 rounded-full border border-forest-900/15 bg-white text-[0.95rem] font-semibold text-ink transition-[background-color,border-color,transform] duration-500 ease-silk hover:border-forest-900/30 hover:bg-mint-50 active:scale-[0.97]"
      >
        {busy === 'google' ? (
          <span className="size-5 animate-spin rounded-full border-2 border-forest-900/15 border-t-forest-700" />
        ) : (
          <GoogleIcon size={20} />
        )}
        {busy === 'google' ? 'Connecting to Google' : 'Continue with Google'}
      </button>
    </>
  );
}

function ResendButton({ readyAt, onResend }: { readyAt: number; onResend: () => void }) {
  const [now, setNow] = useState(() => Date.now());
  const seconds = Math.max(Math.ceil((readyAt - now) / 1000), 0);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => {
      setNow(Date.now());
      if (Date.now() >= readyAt) window.clearInterval(timer);
    }, 500);
    return () => window.clearInterval(timer);
  }, [readyAt]);

  if (seconds > 0) {
    return <span className="tabular-nums text-muted">Resend code in {seconds}s</span>;
  }
  return (
    <button type="button" onClick={onResend} className="link-draw font-semibold text-forest-800">
      Resend code
    </button>
  );
}

export function CodeStep({
  phone,
  onVerify,
  onChangeNumber,
  onResend,
  resendAt,
  busy,
  error,
  onError,
  failures,
}: {
  phone: string;
  onVerify: (code: string) => void;
  onChangeNumber: () => void;
  onResend: () => void;
  resendAt: number;
  busy: 'verify' | 'resend' | null;
  error: string;
  onError: (message: string) => void;
  /** How many wrong codes so far. Each new one clears the boxes and shakes them. */
  failures: number;
}) {
  const [code, setCode] = useState('');
  const input = useFocusOnArrival<HTMLInputElement>();
  const [boxes, animate] = useAnimate<HTMLDivElement>();
  const reduced = useReducedMotion();
  const handled = useRef(failures);

  useEffect(() => {
    if (failures === handled.current) return;
    handled.current = failures;
    setCode('');
    input.current?.focus();
    if (!reduced) animate(boxes.current, { x: [0, -9, 8, -6, 4, 0] }, { duration: 0.45 });
  }, [failures, reduced, animate, boxes, input]);

  return (
    <>
      <Heading title="Enter your code">
        We sent {CODE_LENGTH} digits to{' '}
        <span className="whitespace-nowrap font-semibold text-forest-900">
          {formatPhone(phone)}
        </span>
        .{' '}
        <button
          type="button"
          onClick={() => !busy && onChangeNumber()}
          className="link-draw whitespace-nowrap font-semibold text-forest-800"
        >
          Change number
        </button>
      </Heading>
      <div ref={boxes} className="mt-7">
        <CodeInput
          ref={input}
          value={code}
          invalid={Boolean(error)}
          describedBy="login-code-error"
          onChange={(next) => {
            if (busy) return;
            setCode(next);
            if (error) onError('');
            if (next.length === CODE_LENGTH && next !== code) onVerify(next);
          }}
        />
      </div>
      <ErrorText id="login-code-error">{error}</ErrorText>
      <div className="mt-3 flex h-8 items-center text-sm">
        {busy ? (
          <output className="flex items-center gap-2.5 text-muted">
            <span className="size-4 animate-spin rounded-full border-2 border-forest-900/15 border-t-forest-700" />
            {busy === 'verify' ? 'Checking your code' : 'Sending a new code'}
          </output>
        ) : (
          <ResendButton
            readyAt={resendAt}
            onResend={() => {
              setCode('');
              onResend();
              input.current?.focus();
            }}
          />
        )}
      </div>
    </>
  );
}

export function NameStep({
  onSubmit,
  busy,
  error,
  onError,
}: {
  onSubmit: (name: string) => void;
  busy: boolean;
  error: string;
  onError: (message: string) => void;
}) {
  const [name, setName] = useState('');
  const input = useFocusOnArrival<HTMLInputElement>();

  return (
    <>
      <Heading title="What should we call you?">
        You’re new here, so we’ll set up your account with this name.
      </Heading>
      <form
        noValidate
        className="mt-7"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          if (name.trim()) return onSubmit(name);
          onError('Enter your name to continue.');
          input.current?.focus();
        }}
      >
        <label htmlFor="login-name" className="text-sm font-semibold text-forest-900">
          Your name
        </label>
        <div className={`mt-2 ${FIELD} ${error ? 'border-rose/60' : 'border-forest-900/15'}`}>
          <input
            ref={input}
            id="login-name"
            autoComplete="name"
            maxLength={60}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (error) onError('');
            }}
            aria-invalid={Boolean(error)}
            aria-describedby="login-name-error"
            className="h-full min-w-0 flex-1 bg-transparent px-5 text-base font-medium outline-none"
          />
        </div>
        <ErrorText id="login-name-error">{error}</ErrorText>
        <SubmitButton busy={busy} busyText="Creating" text="Create account" />
      </form>
    </>
  );
}

export function WelcomeStep({ name, returning }: { name: string; returning: boolean }) {
  const heading = useFocusOnArrival<HTMLHeadingElement>();

  return (
    <div className="flex flex-col items-center py-4 text-center">
      <Arch className="h-36">
        <svg viewBox="0 0 48 48" className="mt-3 size-14" fill="none" aria-hidden="true">
          <motion.path
            d="M11 25.5 20.5 35 38 15"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{
              pathLength: { delay: 0.55, duration: 0.5 },
              opacity: { delay: 0.55, duration: 0.05 },
            }}
          />
        </svg>
      </Arch>
      <h2
        ref={heading}
        tabIndex={-1}
        className="mt-6 max-w-full break-words font-display text-4xl leading-tight text-forest-900 outline-none"
      >
        {returning ? 'Welcome back' : 'Welcome'}, {name}
      </h2>
      <p className="mt-2 text-sm text-muted">You’re logged in.</p>
    </div>
  );
}
