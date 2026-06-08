-- ============================================================
-- COMPLETE MIGRATION: Production-Ready Delivery Platform
-- Run this in Supabase Dashboard → SQL Editor
-- Safe to re-run (uses IF NOT EXISTS / IF EXISTS throughout)
-- ============================================================

-- ──────────────────────────────────────────────────────────────
-- 1. Ensure delivery_status_enum has all required values
--    (Supabase enums cannot be altered inside transactions)
-- ──────────────────────────────────────────────────────────────
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'delivery_status_enum' AND e.enumlabel = 'Order Created'
  ) THEN ALTER TYPE delivery_status_enum ADD VALUE 'Order Created'; END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'delivery_status_enum' AND e.enumlabel = 'Pickup Assigned'
  ) THEN ALTER TYPE delivery_status_enum ADD VALUE 'Pickup Assigned'; END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'delivery_status_enum' AND e.enumlabel = 'Picked Up'
  ) THEN ALTER TYPE delivery_status_enum ADD VALUE 'Picked Up'; END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'delivery_status_enum' AND e.enumlabel = 'In Transit'
  ) THEN ALTER TYPE delivery_status_enum ADD VALUE 'In Transit'; END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'delivery_status_enum' AND e.enumlabel = 'Out for Delivery'
  ) THEN ALTER TYPE delivery_status_enum ADD VALUE 'Out for Delivery'; END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'delivery_status_enum' AND e.enumlabel = 'Delivered'
  ) THEN ALTER TYPE delivery_status_enum ADD VALUE 'Delivered'; END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'delivery_status_enum' AND e.enumlabel = 'Cancelled'
  ) THEN ALTER TYPE delivery_status_enum ADD VALUE 'Cancelled'; END IF;
END $$;

-- ──────────────────────────────────────────────────────────────
-- 2. Riders table — ensure all required columns exist
-- ──────────────────────────────────────────────────────────────
ALTER TABLE public.riders
  ADD COLUMN IF NOT EXISTS online     boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS available  boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS is_active  boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS latitude   double precision,
  ADD COLUMN IF NOT EXISTS longitude  double precision,
  ADD COLUMN IF NOT EXISTS last_seen_at timestamptz;

-- ──────────────────────────────────────────────────────────────
-- 3. Deliveries table — ensure all required columns exist
-- ──────────────────────────────────────────────────────────────
ALTER TABLE public.deliveries
  ADD COLUMN IF NOT EXISTS assigned_rider_id    uuid REFERENCES public.riders(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS assignment_pending   boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS pickup_otp_hash      text,
  ADD COLUMN IF NOT EXISTS pickup_otp_encrypted text,   -- AES-256-GCM ciphertext for customer display
  ADD COLUMN IF NOT EXISTS pickup_otp_expires   timestamptz,
  ADD COLUMN IF NOT EXISTS pickup_verified_at   timestamptz;

-- ──────────────────────────────────────────────────────────────
-- 4. rider_assignments table
-- ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.rider_assignments (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  rider_id    uuid NOT NULL REFERENCES public.riders(id)    ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  accepted_at timestamptz,
  rejected_at timestamptz,
  status      text NOT NULL DEFAULT 'active'  -- active | accepted | rejected | cancelled
);

CREATE INDEX IF NOT EXISTS idx_rider_assignments_rider    ON public.rider_assignments(rider_id);
CREATE INDEX IF NOT EXISTS idx_rider_assignments_delivery ON public.rider_assignments(delivery_id);

-- ──────────────────────────────────────────────────────────────
-- 5. delivery_verification_otps — for delivery completion OTPs
-- ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.delivery_verification_otps (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  delivery_id uuid NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  otp_hash    text NOT NULL,
  attempts    int  NOT NULL DEFAULT 0,
  expires_at  timestamptz NOT NULL,
  verified_at timestamptz,
  kind        text NOT NULL DEFAULT 'delivery',  -- 'pickup' | 'delivery'
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_dvo_delivery ON public.delivery_verification_otps(delivery_id, kind);

-- ──────────────────────────────────────────────────────────────
-- 6. earnings table
-- ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.earnings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id    uuid NOT NULL REFERENCES public.riders(id) ON DELETE CASCADE,
  delivery_id uuid NOT NULL REFERENCES public.deliveries(id) ON DELETE CASCADE,
  amount      numeric(10,2) NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_earnings_rider    ON public.earnings(rider_id);
CREATE INDEX IF NOT EXISTS idx_earnings_delivery ON public.earnings(delivery_id);

-- ──────────────────────────────────────────────────────────────
-- 7. users table
-- ──────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.users (
  id         uuid PRIMARY KEY,
  email      text,
  name       text,
  phone      text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- ──────────────────────────────────────────────────────────────
-- 8. RLS policies — drop & recreate cleanly
-- ──────────────────────────────────────────────────────────────

-- rider_assignments
ALTER TABLE public.rider_assignments ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "riders_view_own_assignments"  ON public.rider_assignments;
DROP POLICY IF EXISTS "Riders view own assignments"  ON public.rider_assignments;
DROP POLICY IF EXISTS "Admins manage all assignments" ON public.rider_assignments;

CREATE POLICY "riders_view_own_assignments"
  ON public.rider_assignments FOR SELECT TO authenticated
  USING (rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid()));

-- deliveries — customers view own, riders view assigned
ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "customers_view_own_deliveries"    ON public.deliveries;
DROP POLICY IF EXISTS "riders_view_assigned_deliveries"  ON public.deliveries;
DROP POLICY IF EXISTS "Riders view assigned deliveries"  ON public.deliveries;

CREATE POLICY "customers_view_own_deliveries"
  ON public.deliveries FOR SELECT TO authenticated
  USING (customer_id = auth.uid());

CREATE POLICY "riders_view_assigned_deliveries"
  ON public.deliveries FOR SELECT TO authenticated
  USING (
    assigned_rider_id IN (
      SELECT id FROM public.riders WHERE user_id = auth.uid()
    )
  );

-- delivery_status — customers see own, riders see assigned
ALTER TABLE public.delivery_status ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "customers_view_status"            ON public.delivery_status;
DROP POLICY IF EXISTS "riders_view_status"               ON public.delivery_status;
DROP POLICY IF EXISTS "Riders view status for assigned deliveries" ON public.delivery_status;

CREATE POLICY "customers_view_status"
  ON public.delivery_status FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.deliveries d
      WHERE d.id = delivery_status.delivery_id
        AND d.customer_id = auth.uid()
    )
  );

CREATE POLICY "riders_view_status"
  ON public.delivery_status FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.deliveries d
      JOIN public.riders r ON r.id = d.assigned_rider_id
      WHERE d.id = delivery_status.delivery_id
        AND r.user_id = auth.uid()
    )
  );

-- riders — everyone can see their own row
ALTER TABLE public.riders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "riders_view_own_profile"   ON public.riders;
DROP POLICY IF EXISTS "riders_update_own_profile"  ON public.riders;

CREATE POLICY "riders_view_own_profile"
  ON public.riders FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "riders_update_own_profile"
  ON public.riders FOR UPDATE TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "riders_insert_own_profile"
  ON public.riders FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

-- earnings — riders see own
ALTER TABLE public.earnings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "riders_view_own_earnings" ON public.earnings;

CREATE POLICY "riders_view_own_earnings"
  ON public.earnings FOR SELECT TO authenticated
  USING (rider_id IN (SELECT id FROM public.riders WHERE user_id = auth.uid()));

-- ──────────────────────────────────────────────────────────────
-- 9. Realtime — enable on tables that need live updates
-- ──────────────────────────────────────────────────────────────
ALTER TABLE public.rider_assignments REPLICA IDENTITY FULL;
ALTER TABLE public.deliveries        REPLICA IDENTITY FULL;
ALTER TABLE public.delivery_status   REPLICA IDENTITY FULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='rider_assignments') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.rider_assignments;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='deliveries') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.deliveries;
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname='supabase_realtime' AND tablename='delivery_status') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.delivery_status;
  END IF;
END $$;

-- ──────────────────────────────────────────────────────────────
-- 10. Indexes for performance
-- ──────────────────────────────────────────────────────────────
CREATE INDEX IF NOT EXISTS idx_deliveries_customer    ON public.deliveries(customer_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_rider       ON public.deliveries(assigned_rider_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_tracking    ON public.deliveries(tracking_id);
CREATE INDEX IF NOT EXISTS idx_deliveries_status      ON public.deliveries(status);
CREATE INDEX IF NOT EXISTS idx_delivery_status_del    ON public.delivery_status(delivery_id);
CREATE INDEX IF NOT EXISTS idx_riders_user            ON public.riders(user_id);
CREATE INDEX IF NOT EXISTS idx_riders_online          ON public.riders(online, available, is_active, approved);
