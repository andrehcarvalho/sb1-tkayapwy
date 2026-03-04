/*
  ============================================================
  ADMIN ACCOUNTS VERIFICATION SCRIPT
  ============================================================

  This script verifies the status of admin accounts and their
  subscription settings. Run this in your Supabase SQL Editor
  to check if everything is configured correctly.

  AUTHORIZED ADMIN EMAILS:
  - andrehcarvalho@gmail.com
  - vitormigliorini@gmail.com
*/

-- ============================================================
-- PART 1: Check if users exist in auth.users
-- ============================================================
SELECT
  'AUTH USERS CHECK' as check_type,
  email,
  id as user_id,
  created_at,
  CASE
    WHEN email IN ('andrehcarvalho@gmail.com', 'vitormigliorini@gmail.com')
    THEN '✅ Authorized Admin'
    ELSE '❌ Not Authorized'
  END as authorization_status
FROM auth.users
WHERE email IN ('andrehcarvalho@gmail.com', 'vitormigliorini@gmail.com')
ORDER BY email;

-- ============================================================
-- PART 2: Check admin status in profiles table
-- ============================================================
SELECT
  'PROFILES ADMIN STATUS' as check_type,
  email,
  is_admin,
  admin_notes,
  business_name,
  created_at,
  updated_at,
  CASE
    WHEN is_admin = true THEN '✅ Admin Active'
    WHEN is_admin = false THEN '❌ Not Admin'
    ELSE '⚠️ Admin Status Unknown'
  END as status
FROM profiles
WHERE email IN ('andrehcarvalho@gmail.com', 'vitormigliorini@gmail.com')
ORDER BY email;

-- ============================================================
-- PART 3: Check Stripe customer records
-- ============================================================
SELECT
  'STRIPE CUSTOMERS' as check_type,
  sc.customer_id,
  sc.user_id,
  au.email,
  sc.created_at,
  sc.updated_at,
  CASE
    WHEN sc.customer_id LIKE 'admin_%' THEN '✅ Admin Customer ID'
    ELSE '⚠️ Regular Customer ID'
  END as customer_type
FROM stripe_customers sc
JOIN auth.users au ON au.id = sc.user_id
WHERE au.email IN ('andrehcarvalho@gmail.com', 'vitormigliorini@gmail.com')
ORDER BY au.email;

-- ============================================================
-- PART 4: Check Stripe subscription records
-- ============================================================
SELECT
  'STRIPE SUBSCRIPTIONS' as check_type,
  ss.customer_id,
  ss.subscription_id,
  ss.status,
  ss.price_id,
  to_timestamp(ss.current_period_start) as period_start,
  to_timestamp(ss.current_period_end) as period_end,
  ss.cancel_at_period_end,
  CASE
    WHEN ss.status = 'active' AND to_timestamp(ss.current_period_end) > '2099-01-01'::timestamp
    THEN '✅ Permanent Active Subscription'
    WHEN ss.status = 'active'
    THEN '✅ Active Subscription'
    ELSE '❌ Subscription Not Active'
  END as subscription_status_check
FROM stripe_subscriptions ss
WHERE ss.customer_id IN ('admin_andre', 'admin_vitor')
ORDER BY ss.customer_id;

-- ============================================================
-- PART 5: Check subscription view (what users actually see)
-- ============================================================
SELECT
  'USER SUBSCRIPTION VIEW' as check_type,
  suv.customer_id,
  suv.subscription_id,
  suv.subscription_status,
  suv.price_id,
  to_timestamp(suv.current_period_start) as period_start,
  to_timestamp(suv.current_period_end) as period_end,
  suv.cancel_at_period_end,
  CASE
    WHEN suv.subscription_status = 'active'
    THEN '✅ User Has Active Subscription'
    ELSE '❌ Subscription Not Active in View'
  END as view_status
FROM stripe_user_subscriptions suv
WHERE suv.customer_id IN ('admin_andre', 'admin_vitor')
ORDER BY suv.customer_id;

-- ============================================================
-- PART 6: Test admin RLS policies (simulated)
-- ============================================================
SELECT
  'ADMIN RLS POLICIES' as check_type,
  COUNT(*) as total_policies,
  COUNT(CASE WHEN policyname LIKE '%Admins can view all%' THEN 1 END) as admin_view_policies,
  ARRAY_AGG(DISTINCT tablename ORDER BY tablename) as tables_with_admin_policies
FROM pg_policies
WHERE policyname LIKE '%Admins can view all%';

-- ============================================================
-- PART 7: Summary Report
-- ============================================================
WITH admin_status AS (
  SELECT
    au.email,
    au.id as user_id,
    COALESCE(p.is_admin, false) as is_admin,
    CASE WHEN sc.customer_id IS NOT NULL THEN true ELSE false END as has_customer_record,
    CASE WHEN ss.status = 'active' THEN true ELSE false END as has_active_subscription,
    CASE
      WHEN ss.status = 'active' AND to_timestamp(ss.current_period_end) > '2099-01-01'::timestamp
      THEN true
      ELSE false
    END as is_permanent
  FROM auth.users au
  LEFT JOIN profiles p ON p.id = au.id
  LEFT JOIN stripe_customers sc ON sc.user_id = au.id
  LEFT JOIN stripe_subscriptions ss ON ss.customer_id = sc.customer_id
  WHERE au.email IN ('andrehcarvalho@gmail.com', 'vitormigliorini@gmail.com')
)
SELECT
  'SUMMARY REPORT' as report_type,
  email,
  CASE
    WHEN is_admin AND has_customer_record AND has_active_subscription AND is_permanent
    THEN '✅ FULLY CONFIGURED'
    WHEN NOT is_admin
    THEN '❌ NOT MARKED AS ADMIN'
    WHEN NOT has_customer_record
    THEN '❌ MISSING STRIPE CUSTOMER'
    WHEN NOT has_active_subscription
    THEN '❌ MISSING ACTIVE SUBSCRIPTION'
    WHEN NOT is_permanent
    THEN '⚠️ SUBSCRIPTION NOT PERMANENT'
    ELSE '⚠️ PARTIAL CONFIGURATION'
  END as overall_status,
  is_admin,
  has_customer_record,
  has_active_subscription,
  is_permanent
FROM admin_status
ORDER BY email;

-- ============================================================
-- PART 8: Missing Users Check
-- ============================================================
SELECT
  'MISSING USERS CHECK' as check_type,
  email,
  '❌ User does not exist in auth.users - needs to sign up first' as status
FROM (
  VALUES
    ('andrehcarvalho@gmail.com'),
    ('vitormigliorini@gmail.com')
) AS expected_admins(email)
WHERE email NOT IN (
  SELECT email FROM auth.users
);

-- ============================================================
-- INSTRUCTIONS
-- ============================================================
/*
  HOW TO USE THIS SCRIPT:

  1. Copy this entire script
  2. Go to your Supabase project dashboard
  3. Navigate to: SQL Editor
  4. Paste the script
  5. Click "Run" to execute

  INTERPRETING RESULTS:

  ✅ = Everything is working correctly
  ❌ = Issue detected, may need attention
  ⚠️ = Warning, check details

  COMMON ISSUES AND FIXES:

  1. "User does not exist in auth.users"
     → The user needs to sign up first at /signup

  2. "NOT MARKED AS ADMIN"
     → Run the migration: 20251104201216_create_admin_accounts.sql

  3. "MISSING STRIPE CUSTOMER"
     → Check if migration ran successfully

  4. "MISSING ACTIVE SUBSCRIPTION"
     → Check stripe_subscriptions table for errors

  5. "SUBSCRIPTION NOT PERMANENT"
     → Check current_period_end is set to year 2099

  RE-RUNNING THE SETUP:

  If you need to re-run the setup, simply execute the migration again:
  /supabase/migrations/20251104201216_create_admin_accounts.sql

  The migration is idempotent and safe to run multiple times.
*/
