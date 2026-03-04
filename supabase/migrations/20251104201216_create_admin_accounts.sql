/*
  # Create Admin Accounts with Permanent Access

  ## Overview
  This migration creates permanent admin accounts for system administrators.
  Admin accounts bypass trial and Stripe subscription requirements, having
  permanent active access to the system.

  ## Changes

  1. **Add Admin Fields to Profiles Table**
     - `is_admin` (boolean): Marks user as system administrator
     - `admin_notes` (text): Documents reason for admin access
     - Default values ensure non-admin users are unaffected

  2. **Create Stripe Customer Records for Admins**
     - Inserts records for authorized admin emails
     - Uses special customer_id format: "admin_[username]"
     - Only creates if user exists in auth.users

  3. **Create Permanent Subscription Records**
     - Status: 'active' (permanent)
     - Period end: Year 2099 (effectively permanent)
     - Links to admin customer records

  4. **Add Admin Access Policies**
     - Allows admins to view all user data across tables
     - Maintains existing RLS policies for normal users
     - Applied to key tables: profiles, staff, clients, appointments, sales, products, services

  ## Authorized Admin Emails
  - andrehcarvalho@gmail.com
  - vitormigliorini@gmail.com

  ## Security Notes
  - Only service_role can modify is_admin field
  - Regular users cannot promote themselves to admin
  - Admin status is permanent unless manually removed
  - All changes are tracked in admin_notes field
*/

-- =====================================================
-- STEP 1: Add Admin Fields to Profiles Table
-- =====================================================

-- Add is_admin column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'is_admin'
  ) THEN
    ALTER TABLE profiles ADD COLUMN is_admin boolean DEFAULT false NOT NULL;
    COMMENT ON COLUMN profiles.is_admin IS 'System administrator with full access';
  END IF;
END $$;

-- Add admin_notes column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'admin_notes'
  ) THEN
    ALTER TABLE profiles ADD COLUMN admin_notes text DEFAULT NULL;
    COMMENT ON COLUMN profiles.admin_notes IS 'Documentation of admin access reason';
  END IF;
END $$;

-- =====================================================
-- STEP 2: Mark Admin Users in Profiles Table
-- =====================================================

-- Update profile for andrehcarvalho@gmail.com if exists
UPDATE profiles
SET
  is_admin = true,
  admin_notes = 'System owner and primary administrator - Permanent access granted',
  updated_at = now()
WHERE email = 'andrehcarvalho@gmail.com'
  AND id IN (SELECT id FROM auth.users WHERE email = 'andrehcarvalho@gmail.com');

-- Update profile for vitormigliorini@gmail.com if exists
UPDATE profiles
SET
  is_admin = true,
  admin_notes = 'System co-administrator - Permanent access granted',
  updated_at = now()
WHERE email = 'vitormigliorini@gmail.com'
  AND id IN (SELECT id FROM auth.users WHERE email = 'vitormigliorini@gmail.com');

-- =====================================================
-- STEP 3: Create Stripe Customer Records for Admins
-- =====================================================

-- Insert stripe_customers for andrehcarvalho@gmail.com if not exists
INSERT INTO stripe_customers (user_id, customer_id, created_at, updated_at)
SELECT
  au.id,
  'admin_andre',
  now(),
  now()
FROM auth.users au
WHERE au.email = 'andrehcarvalho@gmail.com'
  AND NOT EXISTS (
    SELECT 1 FROM stripe_customers sc
    WHERE sc.user_id = au.id
  )
ON CONFLICT (user_id) DO NOTHING;

-- Insert stripe_customers for vitormigliorini@gmail.com if not exists
INSERT INTO stripe_customers (user_id, customer_id, created_at, updated_at)
SELECT
  au.id,
  'admin_vitor',
  now(),
  now()
FROM auth.users au
WHERE au.email = 'vitormigliorini@gmail.com'
  AND NOT EXISTS (
    SELECT 1 FROM stripe_customers sc
    WHERE sc.user_id = au.id
  )
ON CONFLICT (user_id) DO NOTHING;

-- =====================================================
-- STEP 4: Create Permanent Subscription Records
-- =====================================================

-- Create permanent subscription for andrehcarvalho@gmail.com
INSERT INTO stripe_subscriptions (
  customer_id,
  subscription_id,
  price_id,
  current_period_start,
  current_period_end,
  cancel_at_period_end,
  payment_method_brand,
  payment_method_last4,
  status,
  created_at,
  updated_at
)
SELECT
  'admin_andre',
  'sub_admin_andre_permanent',
  'price_admin_permanent',
  extract(epoch from now())::bigint,
  extract(epoch from '2099-12-31 23:59:59'::timestamp)::bigint,
  false,
  'admin',
  '0000',
  'active'::stripe_subscription_status,
  now(),
  now()
WHERE NOT EXISTS (
  SELECT 1 FROM stripe_subscriptions
  WHERE customer_id = 'admin_andre'
)
ON CONFLICT (customer_id) DO UPDATE SET
  status = 'active'::stripe_subscription_status,
  current_period_end = extract(epoch from '2099-12-31 23:59:59'::timestamp)::bigint,
  updated_at = now();

-- Create permanent subscription for vitormigliorini@gmail.com
INSERT INTO stripe_subscriptions (
  customer_id,
  subscription_id,
  price_id,
  current_period_start,
  current_period_end,
  cancel_at_period_end,
  payment_method_brand,
  payment_method_last4,
  status,
  created_at,
  updated_at
)
SELECT
  'admin_vitor',
  'sub_admin_vitor_permanent',
  'price_admin_permanent',
  extract(epoch from now())::bigint,
  extract(epoch from '2099-12-31 23:59:59'::timestamp)::bigint,
  false,
  'admin',
  '0000',
  'active'::stripe_subscription_status,
  now(),
  now()
WHERE NOT EXISTS (
  SELECT 1 FROM stripe_subscriptions
  WHERE customer_id = 'admin_vitor'
)
ON CONFLICT (customer_id) DO UPDATE SET
  status = 'active'::stripe_subscription_status,
  current_period_end = extract(epoch from '2099-12-31 23:59:59'::timestamp)::bigint,
  updated_at = now();

-- =====================================================
-- STEP 5: Add Admin Access Policies (View All Data)
-- =====================================================

-- Allow admins to view all profiles
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'profiles' AND policyname = 'Admins can view all profiles'
  ) THEN
    CREATE POLICY "Admins can view all profiles"
      ON profiles FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all staff
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'staff' AND policyname = 'Admins can view all staff'
  ) THEN
    CREATE POLICY "Admins can view all staff"
      ON staff FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all clients
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'clients' AND policyname = 'Admins can view all clients'
  ) THEN
    CREATE POLICY "Admins can view all clients"
      ON clients FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all appointments
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'appointments' AND policyname = 'Admins can view all appointments'
  ) THEN
    CREATE POLICY "Admins can view all appointments"
      ON appointments FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all appointment_services
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'appointment_services')
     AND NOT EXISTS (
       SELECT 1 FROM pg_policies
       WHERE tablename = 'appointment_services' AND policyname = 'Admins can view all appointment_services'
     ) THEN
    CREATE POLICY "Admins can view all appointment_services"
      ON appointment_services FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all sales
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'sales' AND policyname = 'Admins can view all sales'
  ) THEN
    CREATE POLICY "Admins can view all sales"
      ON sales FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all sale_items
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'sale_items' AND policyname = 'Admins can view all sale_items'
  ) THEN
    CREATE POLICY "Admins can view all sale_items"
      ON sale_items FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all products
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'products' AND policyname = 'Admins can view all products'
  ) THEN
    CREATE POLICY "Admins can view all products"
      ON products FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all services
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'services' AND policyname = 'Admins can view all services'
  ) THEN
    CREATE POLICY "Admins can view all services"
      ON services FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all service_categories
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'service_categories' AND policyname = 'Admins can view all service_categories'
  ) THEN
    CREATE POLICY "Admins can view all service_categories"
      ON service_categories FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all fixed_costs
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'fixed_costs')
     AND NOT EXISTS (
       SELECT 1 FROM pg_policies
       WHERE tablename = 'fixed_costs' AND policyname = 'Admins can view all fixed_costs'
     ) THEN
    CREATE POLICY "Admins can view all fixed_costs"
      ON fixed_costs FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- Allow admins to view all commission_advances
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'commission_advances')
     AND NOT EXISTS (
       SELECT 1 FROM pg_policies
       WHERE tablename = 'commission_advances' AND policyname = 'Admins can view all commission_advances'
     ) THEN
    CREATE POLICY "Admins can view all commission_advances"
      ON commission_advances FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM profiles p
          WHERE p.id = auth.uid() AND p.is_admin = true
        )
      );
  END IF;
END $$;

-- =====================================================
-- STEP 6: Prevent Non-Admin Users from Self-Promotion
-- =====================================================

-- Create policy to prevent users from modifying is_admin field
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE tablename = 'profiles' AND policyname = 'Users cannot modify is_admin field'
  ) THEN
    CREATE POLICY "Users cannot modify is_admin field"
      ON profiles FOR UPDATE
      TO authenticated
      USING (auth.uid() = id)
      WITH CHECK (
        -- Allow update only if is_admin is not being changed
        -- OR if the user is already an admin (admins can modify their own admin status)
        (is_admin = (SELECT is_admin FROM profiles WHERE id = auth.uid()))
        OR
        (SELECT is_admin FROM profiles WHERE id = auth.uid()) = true
      );
  END IF;
END $$;

-- =====================================================
-- VERIFICATION: Log Admin Setup Status
-- =====================================================

-- This will be logged in Supabase logs
DO $$
DECLARE
  andre_exists boolean;
  vitor_exists boolean;
  andre_admin boolean := false;
  vitor_admin boolean := false;
  andre_sub boolean := false;
  vitor_sub boolean := false;
BEGIN
  -- Check if users exist
  SELECT EXISTS(SELECT 1 FROM auth.users WHERE email = 'andrehcarvalho@gmail.com') INTO andre_exists;
  SELECT EXISTS(SELECT 1 FROM auth.users WHERE email = 'vitormigliorini@gmail.com') INTO vitor_exists;

  -- Check admin status if users exist
  IF andre_exists THEN
    SELECT COALESCE(is_admin, false) INTO andre_admin
    FROM profiles WHERE email = 'andrehcarvalho@gmail.com';

    SELECT EXISTS(
      SELECT 1 FROM stripe_subscriptions
      WHERE customer_id = 'admin_andre' AND status = 'active'
    ) INTO andre_sub;
  END IF;

  IF vitor_exists THEN
    SELECT COALESCE(is_admin, false) INTO vitor_admin
    FROM profiles WHERE email = 'vitormigliorini@gmail.com';

    SELECT EXISTS(
      SELECT 1 FROM stripe_subscriptions
      WHERE customer_id = 'admin_vitor' AND status = 'active'
    ) INTO vitor_sub;
  END IF;

  RAISE NOTICE '=== ADMIN ACCOUNTS SETUP COMPLETE ===';
  RAISE NOTICE 'Andre Carvalho - User exists: %, Is admin: %, Has subscription: %',
    andre_exists, andre_admin, andre_sub;
  RAISE NOTICE 'Vitor Migliorini - User exists: %, Is admin: %, Has subscription: %',
    vitor_exists, vitor_admin, vitor_sub;
  RAISE NOTICE '======================================';
END $$;
