# Google Login Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [x]`) syntax for tracking.

**Goal:** Customers log in with Google through AWS Cognito and stay logged in for 14 days.

**Architecture:** The website's server sends the browser to Cognito, which sends it to Google and back. The bff swaps the login code for tokens and is the only code that knows the Cognito secret. The website keeps the session in an httpOnly cookie.

**Tech Stack:** AWS Cognito and CloudFormation, NestJS 12, Next.js 16.4, Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-14-google-login-design.md`. It holds every API with its payloads, error codes and settings. Read it first.

## Global Constraints

- Commit or push only when the owner asks. Never `branding/`. The repo is public.
- Never print, log or commit a secret. The owner pastes the Google and Cognito secrets themself.
- Ask the owner before creating or changing anything in AWS or on Vercel.
- Don't touch the git stash "Phone login with AWS Cognito, parked 2026-12-14" or the old pool `house`. Copying code out of the stash is fine: `git show 'stash@{0}^3:<path>'` for its new files, `git show 'stash@{0}:<path>'` for its changed ones.
- The phone steps in the popup keep working as they do now.
- No new packages.
- Read the guides in `web/node_modules/next/dist/docs/` for route handlers, cookies and server actions before writing website code (`web/AGENTS.md`).

## Review Focus

1. A `next` such as `//evil.com`, `/\evil.com` or `https://evil.com`: the customer ends on our own homepage. Test in Task 4.
2. A callback with a wrong or missing `state`, or opened twice: no login, the `failed` message, no crash. Test in Task 4.
3. Cognito is down for a moment while someone is logged in: they stay logged in (cookie kept). Test in Task 4.
4. A Google account without a name: the account button and greeting still work. Tests in Tasks 2 and 5.
5. A wrong Cognito secret: answers `login_failed`, not `session_expired`, so nobody is logged out by our mistake. Test in Task 2.

---

### Task 1: Cognito user pool and Google client

Needs the owner twice. It comes first because a pool's sign-in names can't be changed later, so the first real Google login has to prove them.

**Files:**
- Create: `infra/google-login.yaml`
- Create: `docs/google-login-setup.md`

**Interfaces:**
- Produces: stack `house-google-login` with outputs `LoginAddress`, `WebClientId`, `UserPoolId`, `GoogleRedirectUri`.

- [x] **Step 1: Write the template.** Parameters: `DomainPrefix`, `GoogleClientId` (default empty), `GoogleClientSecret` (`NoEcho`, default empty). Condition `HasGoogle`: both are filled in. Resources:
  - `UserPool`: name `house-customers`, `UsernameAttributes: [email, phone_number]`, no `Schema`, `UserPoolTier: ESSENTIALS`, `DeletionProtection: ACTIVE`, `DeletionPolicy` and `UpdateReplacePolicy: Retain`
  - `Domain`: `DomainPrefix`
  - `Google` (if `HasGoogle`): scopes `openid email profile` and the mapping in the spec
  - `Client` (if `HasGoogle`, depends on `Google`): everything under "Cognito app client" in the spec, `ExplicitAuthFlows: [ALLOW_REFRESH_TOKEN_AUTH]`
- [x] **Step 2: Validate** with CloudFormation `ValidateTemplate`. Expected: no error.
- [x] **Step 3: Show the owner the settings, get a yes, create the stack** without the Google values. Expected: `CREATE_COMPLETE`, and an output with the redirect address.
- [x] **Step 4: Write `docs/google-login-setup.md`:** the Google Cloud steps with the real addresses filled in, then how to update the stack in the AWS console with the Google client ID and secret. Say that Google shows the secret only once and that address changes can take up to a few hours to work.
- [x] **Step 5: The owner follows it.** Expected: `UPDATE_COMPLETE`.
- [x] **Step 6: Prove it with a real login.** The owner opens the `/oauth2/authorize` address with the localhost callback and picks an account. Expected: the browser lands on `http://localhost:3000/auth/callback?code=...` (a 404 page for now), and the pool has one user with `email`, `email_verified=true` and `name`. If Cognito asks for a phone number instead, recreate the pool with `UsernameAttributes: [email]` before going on.

### Task 2: Bff calls to Cognito

**Files:**
- Create: `bff/src/auth/auth-error.ts`, `bff/src/auth/auth.types.ts`, `bff/src/auth/cognito.ts`
- Test: `bff/src/auth/cognito.spec.ts`
- Modify: `bff/.env.example`

**Interfaces:**
- Consumes: `traceCall` from `bff/src/logging/trace.ts`.
- Produces:
  - `class AuthError extends HttpException { code: AuthErrorCode }` with only the codes in the spec
  - `class Customer { id: string; name: string | null; email: string | null; phone: string | null }`
  - `class LoginStart { url; state; verifier }`, `class Session { session; expiresAt; user: Customer }`, `class StartBody { callbackUrl }`, `class FinishBody { code; verifier; callbackUrl }`, all strings
  - `class Cognito` with `loginUrl(callbackUrl: string, state: string, challenge: string): string`, `swapCode(code: string, verifier: string, callbackUrl: string): Promise<{ refreshToken: string; customer: Customer }>`, `customer(refreshToken: string): Promise<Customer>`, `revoke(refreshToken: string): Promise<void>`

- [x] **Step 1: Write the failing tests**, faking only `fetch`:
  - `loginUrl` has exactly the parameters in the spec, with the callback address encoded
  - `swapCode` and `customer` send the body and `Authorization` header in the spec and read the customer from the ID token
  - a token without `name` gives `name: null`
  - `invalid_grant` gives `code_expired` from `swapCode` and `session_expired` from `customer`
  - `invalid_client`, a 500, a timeout, an answer that isn't JSON, and an ID token with another `aud` each give `login_failed`
  - any missing setting gives `login_unavailable` and no `fetch`
  - `revoke` sends `token=` and resolves on an empty 200
- [x] **Step 2: Run** `pnpm --filter bff exec vitest run src/auth`. Expected: FAIL, module not found.
- [x] **Step 3: Implement.** 10 s timeout per call. Wrap each in `traceCall` as `Cognito token` or `Cognito revoke`. Log Cognito's `error` value when it isn't `invalid_grant`, and never a body. Add the three settings to `.env.example`, with blank values.
- [x] **Step 4: Run the tests again.** Expected: PASS.

### Task 3: Bff endpoints

**Files:**
- Create: `bff/src/auth/auth.service.ts`, `bff/src/auth/auth.controller.ts`, `bff/src/auth/auth.module.ts`
- Test: `bff/src/auth/auth.spec.ts`, and extend `bff/src/docs/docs.spec.ts`, `bff/src/logging/logging.spec.ts`
- Modify: `bff/src/app.module.ts`, `bff/src/docs/docs.ts`, `bff/AGENTS.md`

**Interfaces:**
- Consumes: everything Task 2 produces.
- Produces: the four endpoints under "Bff APIs" in the spec.

- [x] **Step 1: Write the failing tests** against the running app, as `app.spec.ts` does:
  - `start` answers 200, and the `code_challenge` in `url` is the SHA-256 of `verifier` in base64url; two calls give different `state` and `verifier`
  - `finish` answers 200 with the spec's body, and `expiresAt` is 14 days from now
  - `me` and `logout` answer 200 and 204; without a Bearer session, 401 `session_expired` and no `fetch`
  - a missing, non-text or over-long field answers 400 `invalid_request` (limits: code and verifier 2048, callbackUrl 500, session 4096)
  - a `callbackUrl` that isn't `https://` or `http://localhost` answers 400 `invalid_request`
  - every endpoint without `x-api-key` answers 401
  - the docs list the four addresses, and the logs of a whole login contain no code, verifier, session, name or email
- [x] **Step 2: Run** `pnpm --filter bff test`. Expected: the new tests FAIL.
- [x] **Step 3: Implement**, with `@HttpCode(200)` on `start` and `finish`, and Swagger descriptions on all four.
- [x] **Step 4: Run** `pnpm --filter bff test && pnpm --filter bff typecheck`. Expected: PASS.

### Task 4: Website login addresses

**Files:**
- Create: `web/src/lib/session.ts`, `web/src/lib/google-login.ts`, `web/src/lib/auth-actions.ts`, `web/src/app/auth/google/route.ts`, `web/src/app/auth/callback/route.ts`, `web/src/app/api/me/route.ts`
- Modify: `web/src/lib/bff.ts`, `web/src/lib/auth.ts`
- Test: `web/src/lib/google-login.spec.ts`, `web/src/app/auth/callback/route.spec.ts`, `web/src/app/api/me/route.spec.ts`, and extend `web/src/lib/bff.spec.ts`

**Interfaces:**
- Consumes: the endpoints from Task 3.
- Produces:
  - `callBff<T>(method: 'GET' | 'POST', path: string, options?: { body?: unknown; session?: string }): Promise<T>`, throwing `BffError { status: number; code?: string }`; `readBff` keeps its signature
  - `safeNext(next: string | null, origin: string): string` and `withLogin(next: string, result: 'done' | 'failed'): string` in `google-login.ts`
  - `logOut(): Promise<void>` server action
  - `LOGGED_IN_COOKIE = 'hoab_in'` in `auth.ts`
  - the addresses under "Website addresses" in the spec

- [x] **Step 1: Write the failing tests:**
  - `safeNext`: `/shop?tag=gold` stays; `null`, `//evil.com`, `/\evil.com`, `https://evil.com` and `/auth/callback` become `/`
  - `withLogin('/shop?tag=gold', 'done')` is `/shop?tag=gold&login=done`
  - callback, right `state`: sets `hoab_session` (httpOnly) and `hoab_in`, deletes `hoab_login`, goes to `next` with `login=done`
  - callback with a wrong `state`, no `hoab_login`, `?error=access_denied`, or a bff error: no session cookies, goes to `login=failed`
  - `/api/me`: 401 `session_expired` clears the cookies and answers `{ user: null }`; a 502, or a 401 without a code, keeps them and answers 502; every answer has `cache-control: private, no-store`
- [x] **Step 2: Run** `pnpm --filter web test`. Expected: the new tests FAIL.
- [x] **Step 3: Implement**, starting from the stash's `session.ts`, `auth-actions.ts` (only `logOut`), `api/me/route.ts` and `bff.ts`. Cookies: `sameSite: 'lax'`, `secure` in production. A customer without a name gets their email as `user.name`, so `User.name` stays a string.
- [x] **Step 4: Run** `pnpm --filter web test && pnpm --filter web typecheck`. Expected: PASS.

### Task 5: Connect the popup

**Files:**
- Modify: `web/src/components/auth/auth-provider.tsx`, `web/src/components/auth/account-button.tsx`, `web/src/components/auth/login-dialog.tsx`, `web/src/components/auth/login-steps.tsx`, `web/src/lib/auth.ts`, `web/src/lib/auth.spec.ts`

**Interfaces:**
- Consumes: `/auth/google?next=`, `/api/me`, `logOut()`, `LOGGED_IN_COOKIE`, `?login=`.
- Produces: `useAuth().logOut` returns `Promise<void>`.

- [x] **Step 1: The Google button** shows "Connecting to Google" and goes to `/auth/google?next=<this page>` with `window.location.assign`. Not a Next.js link, because links are opened in advance and would start logins nobody asked for. Reset the button on `pageshow`, so it isn't stuck when the customer presses Back at Google.
- [x] **Step 2: Remove `logInWithGoogle`** and its test.
- [x] **Step 3: On page load**, if `hoab_in` is set, ask `/api/me`. Then read `login` from the address, show the message in the spec, and take it out with `history.replaceState`.
- [x] **Step 4: Log out** awaits the server action. If it fails, the customer sees "We couldn't log you out. Please try again."
- [x] **Step 5: Run** `pnpm --filter web test && pnpm --filter web typecheck && pnpm --filter web build`. Expected: PASS, and the pages are still static.

### Task 6: Try it, then go live

- [ ] **Step 1: Locally.** The owner puts the three Cognito settings in `bff/.env` and logs in with their own Google account. Check: the name shows; it survives a refresh; they return to the page they left; cancelling at Google shows the message; log out works and stays after a refresh; the phone steps still work; phone and desktop sizes look right. Read the bff log: no private values.
- [ ] **Step 2: Vercel.** The owner adds the three settings to `house-bff` (production), and replaces the guessable `BFF_API_KEY` in both projects, because the bff now serves customer details.
- [ ] **Step 3: Commit and push** when the owner says so. The bff goes live first, then the website.
- [ ] **Step 4: Log in once on anbudanbhuvi.com** and check the bff logs for errors.
