# End-to-End Testing Checklist

Test the full delivery lifecycle in order. Each ✅ must pass before proceeding.

---

## A. Prerequisites

- [ ] Migration SQL executed successfully
- [ ] Customer PWA running (port 5173 or deployed URL)
- [ ] Rider API server running (port 8080 or deployed URL)  
- [ ] Rider PWA running (port 5174 or deployed URL)
- [ ] At least one rider account created and approved (`approved=true`)
- [ ] Rider has coordinates in `riders.latitude` / `riders.longitude`
- [ ] Razorpay test keys configured
- [ ] Resend API key configured with verified sender domain

---

## B. Customer Authentication

- [ ] Navigate to Customer PWA → `/login`
- [ ] Enter email → "Code sent" toast appears
- [ ] Check email for 8-digit OTP
- [ ] Enter OTP → redirects to `/dashboard`
- [ ] Refresh page → stays logged in
- [ ] Check `users` table has row for this email

---

## C. Rider Authentication & Registration

- [ ] Navigate to Rider PWA → `/login`
- [ ] Enter rider email → OTP sent
- [ ] Verify OTP → redirected
- [ ] If no rider profile: redirected to `/register`
- [ ] Fill full name, phone, vehicle type → submit
- [ ] Check `riders` table has new row (`approved=false`)
- [ ] Run SQL: `UPDATE riders SET approved=true, is_active=true WHERE user_id='...'`
- [ ] Rider dashboard loads

---

## D. Rider Goes Online + Location

- [ ] On Rider PWA dashboard: toggle "Go Online"
- [ ] Browser location permission prompt appears → Allow
- [ ] Toggle shows "Online · Ready to deliver"
- [ ] Check DB: `riders.online=true`, `latitude` and `longitude` populated

---

## E. Create Delivery + Payment

- [ ] On Customer PWA: tap "Send a parcel"
- [ ] Fill pickup address (use GPS or type)
- [ ] Fill delivery address
- [ ] Fill sender name, receiver name, receiver phone
- [ ] Fill receiver email (valid, accessible for OTP)
- [ ] Select parcel type → fare shows in INR
- [ ] Tap "Continue · Pay ₹X"
- [ ] Razorpay checkout modal opens
- [ ] Use test card: `4111 1111 1111 1111` / any future expiry / any CVV
- [ ] Payment succeeds → success toast with tracking ID
- [ ] If rider is online: toast mentions "Rider assigned!" + shows 8-digit OTP

---

## F. Verify Rider Assignment

- [ ] Check `deliveries` table: `status='Pickup Assigned'`, `assigned_rider_id` populated
- [ ] Check `deliveries` table: `pickup_otp_hash` populated (SHA-256)
- [ ] Check `deliveries` table: `pickup_otp_encrypted` populated (AES ciphertext)
- [ ] Check `deliveries` table: `pickup_otp_expires` is ~30 min from now
- [ ] Check `rider_assignments` table: row exists with correct `rider_id` + `delivery_id`
- [ ] Check `delivery_status` table: row with `status='Pickup Assigned'`

---

## G. Customer Sees Pickup OTP

- [ ] Navigate to Customer PWA → `/track/TRKXXXXXXXX`
- [ ] OTP card shows with 8-digit number (amber card)
- [ ] Countdown timer shows ~30 minutes
- [ ] Refresh page → OTP still visible (served from server, not localStorage)
- [ ] Open tracking page in incognito/different browser → OTP still visible

---

## H. Rider Receives Assignment (Realtime)

- [ ] On Rider PWA dashboard: "New Assignment!" toast appears automatically (no refresh)
- [ ] Assignments tab → "Pending" shows the delivery
- [ ] Delivery card shows correct pickup/delivery addresses and parcel type

---

## I. Rider Verifies Pickup OTP

- [ ] Tap delivery in Rider PWA → delivery detail page
- [ ] Status shows "Pickup Assigned"
- [ ] Progress bar shows correct step
- [ ] OTP input field visible
- [ ] Enter WRONG OTP → "Invalid pickup OTP" error
- [ ] Enter CORRECT OTP (from customer tracking page) → "Pickup Verified ✓" toast
- [ ] Check DB: `deliveries.status='Picked Up'`
- [ ] Check DB: `deliveries.pickup_verified_at` populated
- [ ] Customer tracking page updates automatically (realtime)

---

## J. Status Progression

- [ ] Rider PWA shows "Picked Up" status + "Start Journey" button
- [ ] Tap "Start Journey · Mark In Transit"
- [ ] DB: `status='In Transit'` ✓ + `delivery_status` history row
- [ ] Customer tracking page updates in real time
- [ ] Rider PWA shows "In Transit" status + "Arrived" button
- [ ] Tap "Arrived · Mark Out for Delivery"
- [ ] DB: `status='Out for Delivery'` ✓

---

## K. Delivery OTP Generated

- [ ] Check `delivery_verification_otps` table: row with `kind='delivery'`, `verified_at=null`
- [ ] Check receiver email inbox: 8-digit OTP email received
- [ ] OTP expires in ~1 hour

---

## L. Rider Verifies Delivery OTP

- [ ] Rider PWA delivery detail: "Verify Delivery" card visible
- [ ] Enter WRONG OTP → "Invalid delivery OTP" error
- [ ] Check `delivery_verification_otps.attempts` incremented
- [ ] Enter CORRECT OTP (from receiver email)
- [ ] "Delivery Complete! 🎉" toast
- [ ] DB: `deliveries.status='Delivered'`
- [ ] DB: `delivery_verification_otps.verified_at` populated
- [ ] DB: `earnings` row created with correct amount

---

## M. Post-Delivery Verification

- [ ] Customer tracking page shows "Delivered" with green celebration card
- [ ] Customer history page shows delivery with "Delivered" status
- [ ] Rider PWA Delivered tab shows the delivery
- [ ] Rider PWA Earnings page shows correct amount added
- [ ] Rider stats: "Delivered Today" count incremented

---

## N. Edge Cases

- [ ] Create delivery with no riders online → "assignment pending" toast, no OTP shown
- [ ] Pickup OTP expires after 30 min → OTP card hidden on customer tracking page
- [ ] Attempt >5 delivery OTP tries → "Too many attempts" error
- [ ] Rider tries to access another rider's delivery → 403 Forbidden

---

## O. Realtime Health

- [ ] Open Customer tracking page + Rider delivery detail simultaneously
- [ ] Advance a status on Rider side → Customer page updates within 2 seconds
- [ ] No manual refresh required

---

## Quick DB Verification Queries

```sql
-- Full delivery lifecycle check
SELECT 
  d.tracking_id,
  d.status,
  d.assigned_rider_id,
  d.pickup_otp_hash IS NOT NULL as has_pickup_otp,
  d.pickup_otp_encrypted IS NOT NULL as has_encrypted_otp,
  d.pickup_verified_at,
  r.full_name as rider_name,
  e.amount as earnings
FROM deliveries d
LEFT JOIN riders r ON r.id = d.assigned_rider_id
LEFT JOIN earnings e ON e.delivery_id = d.id
ORDER BY d.created_at DESC
LIMIT 5;

-- Check delivery OTPs
SELECT delivery_id, kind, attempts, expires_at, verified_at
FROM delivery_verification_otps
ORDER BY created_at DESC
LIMIT 5;

-- Check rider is eligible for assignment
SELECT id, full_name, approved, online, available, is_active,
       latitude IS NOT NULL as has_location
FROM riders;
```
