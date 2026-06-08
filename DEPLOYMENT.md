# Deployment Instructions

## Prerequisites

- Node.js 20+
- pnpm 9+
- Supabase project (existing)
- Razorpay account (test or live keys)
- Resend account + verified domain
- Mapbox account (free tier sufficient)

---

## Step 1 — Run Database Migration

Open **Supabase Dashboard → SQL Editor** and run:

```
COMPLETE_MIGRATION.sql
```

This is idempotent — safe to run even if partially applied before.

**Verify the migration succeeded:**
```sql
-- Check enum values
SELECT unnest(enum_range(NULL::delivery_status_enum));
-- Expected: Order Created, Pickup Assigned, Picked Up, In Transit, Out for Delivery, Delivered, Cancelled

-- Check deliveries columns
SELECT column_name FROM information_schema.columns
WHERE table_name = 'deliveries' AND column_name IN
('pickup_otp_encrypted','pickup_otp_expires','pickup_otp_hash','pickup_verified_at','assigned_rider_id');

-- Check delivery_verification_otps exists
SELECT COUNT(*) FROM delivery_verification_otps;
```

---

## Step 2 — Generate OTP Encryption Key

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Save the output — this is your `OTP_ENCRYPTION_KEY`. Keep it secret and consistent across deployments.

---

## Step 3 — Customer PWA Setup

### Environment Variables

Create `artifacts/shop/.env` (or set as Replit Secrets):

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=noreply@yourdomain.com
OTP_ENCRYPTION_KEY=<64-char hex from Step 2>
VITE_OTP_LENGTH=8
VITE_MAPBOX_TOKEN=pk.eyJ1...
```

### Build & Run

```bash
cd artifacts/shop
pnpm install
pnpm dev          # development
pnpm build        # production build
pnpm preview      # preview production build
```

---

## Step 4 — Rider API Server Setup

### Environment Variables

Create `artifacts/api-server/.env` (or set as Replit Secrets):

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
SUPABASE_SERVICE_ROLE_KEY=eyJhbGci...
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=noreply@yourdomain.com
PORT=8080
```

### Build & Run

```bash
cd artifacts/api-server
pnpm install
pnpm dev          # development with hot reload
pnpm build        # production build
node dist/index.js  # run production build
```

---

## Step 5 — Rider PWA Setup

### Environment Variables

Create `artifacts/rider-pwa/.env`:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGci...
VITE_API_BASE_URL=https://your-api-server.domain.com/api
```

> `VITE_API_BASE_URL` must point to the running Rider API server from Step 4.

### Build & Run

```bash
cd artifacts/rider-pwa
pnpm install
pnpm dev          # development
pnpm build        # production build
```

---

## Step 6 — Supabase Auth Configuration

In **Supabase Dashboard → Authentication → Email Templates**:

1. Set **OTP expiry** to match `VITE_OTP_LENGTH=8` digits
2. Enable **Email OTP** provider
3. Set **OTP length** to 8 in Auth settings

In **Supabase Dashboard → Authentication → URL Configuration**:

- Add your Customer PWA URL to Site URL
- Add your Rider PWA URL to Redirect URLs

---

## Step 7 — Approve First Rider

After a rider registers through the Rider PWA, approve them via SQL:

```sql
UPDATE riders
SET approved = true, is_active = true
WHERE user_id = (SELECT id FROM auth.users WHERE email = 'rider@example.com');
```

---

## Environment Variables Quick Reference

| Variable | Used By | Required | Description |
|---|---|---|---|
| `VITE_SUPABASE_URL` | Both PWAs + API | ✅ | Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | Both PWAs | ✅ | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Customer server + Rider API | ✅ | Service role (never expose client-side) |
| `RAZORPAY_KEY_ID` | Customer server | ✅ | Razorpay public key |
| `RAZORPAY_KEY_SECRET` | Customer server | ✅ | Razorpay secret |
| `RESEND_API_KEY` | Customer server + Rider API | ✅ | Resend email API key |
| `RESEND_FROM_EMAIL` | Customer server + Rider API | ✅ | Verified sender address |
| `OTP_ENCRYPTION_KEY` | Customer server | ✅ | 64-char hex for AES-256-GCM |
| `VITE_OTP_LENGTH` | Customer PWA | ⬜ | OTP digit count (default: 8) |
| `VITE_MAPBOX_TOKEN` | Customer PWA | ⬜ | For location search & map preview |
| `VITE_API_BASE_URL` | Rider PWA | ✅ | Rider API server base URL |
