# Google login with AWS Cognito: design

Approved by the owner on 2026-12-14. Drawing: `docs/diagrams/google-login.excalidraw`.

## Goal

Customers log in with their Google account. Each gets one permanent ID from AWS Cognito, so that
phase 2 can save addresses and other details under it in DynamoDB.

**Not in this phase:** DynamoDB, addresses, linking a Google account to a phone account, our own
login address (`auth.anbudanbhuvi.com`). Phone login stays in the popup as it is today: pretend.
The parked phone login stays in its git stash.

## Approaches

1. **Cognito in front of Google, through the bff (chosen).** AWS keeps the customer list, and the
   website and bff keep their current split. Costs two redirects during login.
2. The bff talks to Google directly. Fewer steps, but we would have to build the customer list and
   sessions ourselves, and the owner wants AWS for login.
3. The browser talks to Cognito with AWS Amplify. Less bff code, but page scripts could read the
   tokens.

## Decisions

- **New user pool `house-customers`** in `ap-south-1`. The old pool `house` requires a phone number,
  which Google doesn't give, and that can't be changed. The new pool accepts email or phone as
  sign-in names and requires neither, so phone login can join it later.
- We ask Google for name and email only.
- The bff uses the pool's web endpoints with `fetch`. No AWS SDK and no AWS keys.
- **Session:** Cognito's refresh token, 14 days, in the `hoab_session` cookie (httpOnly). The access
  token is never used or sent to the website. Refresh token rotation is off.
- The ID token is read without checking its signature, because it comes straight from Cognito over
  HTTPS. The bff does check `aud` and `token_use`.
- `hoab_in=1` is a second cookie that scripts can read. It only says whether to ask `/api/me`, so
  pages stay the same for everyone.
- `hoab_login` is a third cookie (httpOnly, path `/auth`, 10 minutes) that holds `state`, `verifier`
  and the page to return to while the customer is at Google.

## Bff APIs

Every request needs `x-api-key`. Only the website's server calls them.

### `POST /auth/google/start`

Makes the address that starts a login. Calls nothing.

```
{ "callbackUrl": "https://anbudanbhuvi.com/auth/callback" }
```

`200`

```
{
  "url": "https://<pool domain>/oauth2/authorize?response_type=code&client_id=...&redirect_uri=...&identity_provider=Google&scope=openid%20email%20profile&state=...&code_challenge=...&code_challenge_method=S256",
  "state": "<32 random bytes, base64url>",
  "verifier": "<32 random bytes, base64url>"
}
```

### `POST /auth/google/finish`

Calls Cognito `POST /oauth2/token` with `grant_type=authorization_code`.

```
{
  "code": "<from the callback address>",
  "verifier": "<from start>",
  "callbackUrl": "https://anbudanbhuvi.com/auth/callback"
}
```

`200`

```
{
  "session": "<refresh token>",
  "expiresAt": "2026-12-28T10:00:00.000Z",
  "user": { "id": "a1b2c3d4-...", "name": "Asha", "email": "asha@example.com", "phone": null }
}
```

`name`, `email` and `phone` can each be null.

### `GET /auth/me`

Header `Authorization: Bearer <session>`. Calls Cognito `POST /oauth2/token` with
`grant_type=refresh_token`.

`200`

```
{ "id": "a1b2c3d4-...", "name": "Asha", "email": "asha@example.com", "phone": null }
```

### `POST /auth/logout`

Header `Authorization: Bearer <session>`, no body. Calls Cognito `POST /oauth2/revoke`.

`204`, no body.

### Errors

```
{ "statusCode": 401, "message": "The session is missing, expired or no longer valid", "code": "session_expired" }
```

| Status | `code` | When | Endpoints |
|---|---|---|---|
| 400 | `invalid_request` | A field is missing, not text or too long | start, finish |
| 400 | `code_expired` | Cognito answers `invalid_grant` to a login code | finish |
| 401 | `session_expired` | No session, or Cognito answers `invalid_grant` to it | me, logout (no session) |
| 401 | none | Wrong `x-api-key` | all |
| 502 | `login_failed` | Any other Cognito error, a timeout or an answer we don't understand | finish, me, logout |
| 503 | `login_unavailable` | Cognito settings are missing | all |

## Cognito APIs

All on `https://<pool domain>`. Server calls send `Authorization: Basic base64(client ID:client secret)`
and `Content-Type: application/x-www-form-urlencoded`.

### `GET /oauth2/authorize` (the browser, not the bff)

Sent by redirect to the `url` above. Ends at the callback address with `?code=...&state=...`, or
`?error=...&error_description=...&state=...`.

### `POST /oauth2/token`, swapping the code

```
grant_type=authorization_code&client_id=...&code=...&redirect_uri=...&code_verifier=...
```

`200`

```
{ "access_token": "...", "id_token": "...", "refresh_token": "...", "token_type": "Bearer", "expires_in": 3600 }
```

### `POST /oauth2/token`, using the session

```
grant_type=refresh_token&client_id=...&refresh_token=...
```

`200`: as above, without `refresh_token`.

The ID token holds, among others:

```
{ "sub": "a1b2c3d4-...", "aud": "<client ID>", "token_use": "id", "name": "Asha", "email": "asha@example.com", "email_verified": true }
```

### `POST /oauth2/revoke`

```
token=<refresh token>&revoke_associated_sessions=LINKED
```

`LINKED` also ends Cognito's own browser session, so the next login can use another account.

`200`, empty body. Also `200` when the token was already cancelled.

### Errors

`400` with `{ "error": "invalid_request" | "invalid_client" | "invalid_grant" | "unauthorized_client" | "unsupported_grant_type" }`.
Only `invalid_grant` can be the customer's doing; everything else is our set-up.

## Website addresses

| Address | Called by | Does | Calls on the bff |
|---|---|---|---|
| `GET /auth/google?next=/shop` | The button | Sets `hoab_login`, redirects (302) to `url` | `POST /auth/google/start` |
| `GET /auth/callback?code&state` | Cognito | Checks `state`, sets the session cookies, redirects to `next` | `POST /auth/google/finish` |
| `GET /api/me` | The page, if `hoab_in` is set | Answers `{ "user": { "name", "email", "phone" } }` or `{ "user": null }` | `GET /auth/me` |
| `logOut()` server action | The account menu | Clears the cookies, then cancels the session | `POST /auth/logout` |

- The callback address is always `<origin of the request>/auth/callback`.
- `next` must be a path on our own site. Anything else becomes `/`.
- After login the customer returns to `next` with `login=done` added, and sees "Welcome, <name>".
  After a failure or cancelling it is `login=failed`, and sees "We couldn't log you in with Google.
  Please try again." The page then removes `login` from the address.

## Settings

| Where | Name | Secret |
|---|---|---|
| bff | `COGNITO_DOMAIN`, such as `https://<prefix>.auth.ap-south-1.amazoncognito.com` | no |
| bff | `COGNITO_CLIENT_ID` | no |
| bff | `COGNITO_CLIENT_SECRET` | yes |

Without them the bff still starts, and login answers 503. The website needs nothing new.

**Cognito app client:** has a secret; only Google as provider; authorization code grant; scopes
`openid email profile`; callbacks `https://anbudanbhuvi.com/auth/callback` and
`http://localhost:3000/auth/callback`; refresh token 14 days; token revocation on.

**Google mapping in Cognito:** `email` to `email`, `email_verified` to `email_verified`, `name` to
`name`.

**Google Cloud client:** web application; audience External; scopes `openid`, `userinfo.email`,
`userinfo.profile`; authorised domain `amazoncognito.com`; JavaScript origin `https://<pool domain>`;
redirect address `https://<pool domain>/oauth2/idpresponse`.

## Cost

Free up to 10,000 customers a month who log in through Google.
