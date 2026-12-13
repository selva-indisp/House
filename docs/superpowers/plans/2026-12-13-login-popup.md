# Login Popup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** A login/signup popup in the storefront header: phone + code, name for new numbers, or Google. UI only.

**Architecture:** `lib/auth.ts` holds phone rules and pretend async calls, the only file to replace when real login arrives. `AuthProvider` holds the user and popup state. The popup is a native `<dialog>` (focus trap and Escape built in) animated with `motion`.

**Tech Stack:** Next.js 16, React 19, Tailwind 4, motion, vitest. No new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-13-login-popup-design.md`

## Global Constraints
- +91 only: 10 digits starting 6-9. Code: 6 digits. Resend after 30 seconds.
- Any code works except `000000`. Logins reset on refresh.
- No changes to the bff, bag or wishlist. No commits unless the user asks.

## Review Focus
- Number pasted as `+91 98765 43210` or `098765 43210`: keeps the 10 digits (Task 1 test).
- `+91` typed one key at a time: never becomes a wrong, valid-looking number (Task 1 test).
- Popup closed while a code is being checked: must not log in afterwards (Task 4 check).
- Change number, then the same number again within 30s: no second text (Task 4 check).
- Returning number: skips the name step (Task 1 test).

### Task 1: Phone rules and pretend login
**Files:** Create `web/src/lib/auth.ts`, `web/src/lib/auth.spec.ts`

**Produces:** `type User = { name: string; phone?: string; email?: string }`;
`cleanPhone(input: string): string`; `isMobile(phone: string): boolean`; `formatPhone(phone: string): string`;
`sendCode(phone): Promise<void>`; `verifyCode(phone, code): Promise<{ ok: false } | { ok: true; user: User | null }>` (null = new number);
`createAccount(phone, name): Promise<User>`; `logInWithGoogle(): Promise<User>`

- [ ] Write tests for the rules above, run `pnpm --filter web test`, see them fail, implement, see them pass

### Task 2: Popup
**Files:** Create `web/src/components/auth/{auth-provider,login-dialog,login-steps,code-input}.tsx`; modify `icons.tsx`, `providers.tsx`

**Produces:** `useAuth(): { user: User | null; logIn(user: User): void; logOut(): void; loginOpen: boolean; openLogin(): void; closeLogin(): void }`

- [ ] Build provider, dialog shell, steps and code boxes; `pnpm --filter web typecheck` passes

### Task 3: Header
**Files:** Create `web/src/components/auth/account-button.tsx`; modify `header.tsx`

- [ ] One button element for both states so focus returns to it after login; beside the menu button below `sm`, beside the bag from `sm`

### Task 4: Verify
- [ ] `pnpm --filter web test`, `pnpm --filter web typecheck`, `pnpm check`
- [ ] Browser: full phone flow, wrong code, change number, Google, log out, Escape, close mid-check, phone and desktop sizes
