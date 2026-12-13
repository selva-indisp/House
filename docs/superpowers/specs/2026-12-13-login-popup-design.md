# Login and signup popup (UI only)

Approved 2026-12-13.

## Intent
Shoppers need accounts before checkout, payment and order tracking can exist. This
work adds the login and signup screens only, in the style of the existing storefront.

## Goals
- One popup for login and signup, opened from the header.
- Phone number, then a 6-digit texted code; or Continue with Google.
- New numbers are asked for a name after the code.
- Smooth, modern motion that matches the bag drawer and the rest of the site.

## Non-goals
Sending texts, real Google sign-in, sessions, bff or Contentful changes, checkout, orders.

## Anti-goals
- Looking real in production before it is. It must not go live until real login is connected.
- Disturbing the bag or wishlist saved in the browser.

## Approaches
1. **Popup in the web app with the existing `motion` library (picked).** Matches the site
   exactly and adds no dependency. We own focus and keyboard handling.
2. A login provider's ready-made popup. Faster to connect later, but hard to match to the
   brand, and it commits to a provider before that decision is made.
3. A separate /login page. Simple, but takes shoppers away from what they were browsing,
   and a popup was asked for.

## Design
- **Header:** "Log in" beside wishlist and bag. On phones, an icon next to the menu button.
  Logged in: the customer's initial, with a small menu to log out.
- **Popup:** emerald crest panel beside an ivory form on computers; bottom sheet on phones.
- **Phone:** +91 fixed, Indian mobile numbers only (10 digits starting 6-9).
- **Code:** six boxes, auto-advance, paste, submits itself, Change number, 30 second resend
  timer, shake and message on a wrong code.
- **Name:** new numbers only.
- **Welcome:** gold tick draws itself, then the popup closes.
- **Motion:** steps glide, the popup resizes smoothly, calmer with reduced motion.

## Until the real login is connected
All pretend behaviour is in `web/src/lib/auth.ts`: any code works except 000000, Google is
simulated, and logins reset on refresh.

## Left to the builder
Copy, exact timings, component boundaries.
