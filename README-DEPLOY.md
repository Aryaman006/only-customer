# Deploying to Vercel

This app is a Next.js 15 (App Router) application. **Vercel is the production platform.** Lovable is used only as the code editor / source repository — its preview iframe cannot run Next.js SSR, middleware, or route handlers.

---

## 1. One-time setup

1. Push the Lovable repo to GitHub (Lovable → GitHub integration).
2. In Vercel: **Add New… → Project → Import** the GitHub repo.
3. Framework preset: **Next.js** (auto-detected). Build command, install command, and output directory: leave defaults. Do not override.
4. Add the environment variables below (Production **and** Preview scope).
5. Click **Deploy**.

Subsequent pushes to the default branch deploy automatically. Pull requests get Preview deployments.

---

## 2. Environment variables

Add every variable below for both **Production** and **Preview** environments in *Vercel → Project → Settings → Environment Variables*.

### Public (exposed to browser — must be `NEXT_PUBLIC_*`)

| Name | Purpose |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase publishable/anon key |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Mapbox public token (pickup/drop maps) |
| `NEXT_PUBLIC_OTP_LENGTH` | OTP length (e.g. `6`) |

### Server-only (never prefixed `NEXT_PUBLIC_`)

| Name | Purpose |
|---|---|
| `SUPABASE_URL` | Same value as `NEXT_PUBLIC_SUPABASE_URL` (used by admin client) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key — bypasses RLS; server only |
| `RAZORPAY_KEY_ID` | Razorpay key ID |
| `RAZORPAY_KEY_SECRET` | Razorpay key secret (HMAC + order creation) |
| `RESEND_API_KEY` | Resend API key for delivery notification emails |
| `RESEND_FROM_EMAIL` | Verified sender, e.g. `Deliveries <noreply@yourdomain.com>` |
| `OTP_ENCRYPTION_KEY` | 32-byte base64 key used to decrypt the stored pickup OTP |

> Never expose `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `RESEND_API_KEY`, or `OTP_ENCRYPTION_KEY` to the browser. They must not be prefixed `NEXT_PUBLIC_`.

---

## 3. Build verification (already passing)

```
npx next build
```

Latest run output (truncated):

```
Route (app)                                 Size  First Load JS
┌ ƒ /                                      141 B         103 kB
├ ○ /_not-found                            141 B         103 kB
├ ƒ /api/notify/delivery                   141 B         103 kB
├ ƒ /api/otp/pickup                        141 B         103 kB
├ ƒ /api/razorpay/order                    141 B         103 kB
├ ƒ /api/razorpay/verify                   141 B         103 kB
├ ○ /create                              35.1 kB         224 kB
├ ○ /dashboard                           4.62 kB         187 kB
├ ○ /history                             1.98 kB         188 kB
├ ○ /login                               2.97 kB         189 kB
├ ○ /profile                             3.47 kB         193 kB
├ ○ /rider                               4.65 kB         203 kB
├ ○ /track                               2.82 kB         118 kB
├ ƒ /track/[id]                          5.65 kB         201 kB
└ ƒ /verify-otp                          6.42 kB         192 kB
```

- `ƒ` = server-rendered on demand (route handlers + dynamic pages)
- `○` = pre-rendered static
- All four API routes present: `/api/notify/delivery`, `/api/otp/pickup`, `/api/razorpay/order`, `/api/razorpay/verify`.

### Middleware

`middleware.ts` is at the project root and runs on every request (matcher excludes `_next/static`, `_next/image`, and static asset extensions). It calls `updateSession()` from `src/lib/supabase/middleware.ts` to refresh the Supabase auth cookie on each request. After deploy, Vercel's build summary shows **"Middleware: 1"** under Functions — confirm this in the Vercel deployment overview.

### PWA assets

The following ship from `public/` (Next.js serves `public/*` at the site root):

```
public/
  favicon.ico
  favicon.png
  icon-192.png
  icon-512.png
  icon-maskable-192.png
  manifest.webmanifest
  only-logo.png
  opengraph.jpg
  robots.txt
  sw.js
```

The manifest is linked from `src/app/layout.tsx`. The service worker `/sw.js` is registered by `<PwaRegister />` (also in `layout.tsx`) **only** on the production origin — `isPreviewHost()` skips registration in dev, in the Lovable preview, and when `?sw=off` is passed.

---

## 4. Post-deploy verification on Vercel

Run these against your live Vercel URL (replace `https://YOUR.vercel.app`).

### Routes return 200 / expected status
```bash
curl -I https://YOUR.vercel.app/                   # 200
curl -I https://YOUR.vercel.app/login              # 200
curl -I https://YOUR.vercel.app/manifest.webmanifest # 200, content-type application/manifest+json
curl -I https://YOUR.vercel.app/sw.js              # 200, content-type application/javascript
```

### Middleware is executing
In Vercel → Deployment → **Functions** tab: a `middleware` entry must appear. In Logs, every navigation should produce a middleware invocation line. If you see `Set-Cookie: sb-...` on an authenticated response, SSR cookie auth is working.

### API routes
```bash
# Razorpay order (requires authenticated cookie; expect 401 unauthenticated, 200 with valid session + body)
curl -X POST https://YOUR.vercel.app/api/razorpay/order \
  -H "Content-Type: application/json" -d '{"amount":10000,"currency":"INR"}'

# Razorpay verify (POST with signature payload — expect 400 on bad signature, never 500)
curl -X POST https://YOUR.vercel.app/api/razorpay/verify \
  -H "Content-Type: application/json" -d '{}'

# Resend (delivery notify — expect 401 unauthenticated)
curl -X POST https://YOUR.vercel.app/api/notify/delivery \
  -H "Content-Type: application/json" -d '{}'

# OTP pickup (expect 401 unauthenticated)
curl -X POST https://YOUR.vercel.app/api/otp/pickup \
  -H "Content-Type: application/json" -d '{}'
```

Any `500` from these endpoints on a well-formed authenticated request → check Vercel function logs; the most common cause is a missing env var from Section 2.

---

## 5. End-to-end smoke test (manual, in the browser on the Vercel URL)

| # | Step | Pass criteria |
|---|---|---|
| 1 | **Login** — open `/login`, enter phone/email | Supabase sends OTP, redirects to `/verify-otp` |
| 2 | **OTP verification** — enter code at `/verify-otp` | Cookie `sb-<project>-auth-token` set; redirect to `/dashboard` |
| 3 | **Dashboard** — `/dashboard` loads with user's deliveries | List renders, no console errors, network 200s |
| 4 | **Create delivery** — `/create`, pick pickup + drop on Mapbox, submit | Mapbox tiles load; form transitions to payment |
| 5 | **Razorpay payment** — Razorpay checkout opens, pay with test card `4111 1111 1111 1111` | `/api/razorpay/order` returns 200 with `orderId`; `/api/razorpay/verify` returns 200; delivery row inserted |
| 6 | **Rider assignment** — after verify, rider auto-assigned via `assignRiderForDelivery` | Delivery row has `rider_id`; visible on `/rider` if logged in as a rider |
| 7 | **Tracking page** — open `/track/<deliveryId>` | Status + map render; updates reflect Supabase row |
| 8 | **History page** — `/history` | Past deliveries listed for the logged-in user |
| 9 | **Email notification** — trigger a status change | Resend dashboard shows a sent email; recipient receives it |
| 10 | **PWA** — DevTools → Application → Manifest + Service Worker | Manifest parsed without errors; `/sw.js` shows "activated and is running" on production origin only |

---

## 6. Notes / known constraints

- **Do not test on `*.lovable.app`** — Lovable's static hosting cannot run Next.js. The build only validates compilation; all runtime verification must happen on Vercel.
- **Service worker** is disabled on Lovable preview hosts and on `?sw=off` for safe debugging.
- **Custom domain**: configure in Vercel → Project → Domains. Update `NEXT_PUBLIC_*` env vars only if URLs change.
- **Rollback**: Vercel keeps every deployment; use **Promote to Production** on a previous build if needed.
