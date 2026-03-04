/*
  ============================================================
  ROLLBACK: REMOVE ADMIN POLICIES
  ============================================================

  EMERGENCY ROLLBACK SCRIPT

  Use this script if:
  - Admin policies break normal user access
  - Something goes wrong after creating policies
  - You need to return to previous state quickly

  This script removes ONLY the 19 admin policies created by
  02_CREATE_ADMIN_POLICIES.sql

  EXISTING POLICIES ARE NOT TOUCHED - they remain intact.

  INSTRUCTIONS:
  1. Copy this entire script
  2. Paste in Supabase SQL Editor
  3. Execute
  4. All admin policies will be removed
  5. System returns to previous state
*/

-- ============================================================
-- DROP ALL ADMIN POLICIES
-- ============================================================

-- Main tables (15 policies)
DROP POLICY IF EXISTS "Admin read all profiles" ON profiles;
DROP POLICY IF EXISTS "Admin read all staff" ON staff;
DROP POLICY IF EXISTS "Admin read all clients" ON clients;
DROP POLICY IF EXISTS "Admin read all appointments" ON appointments;
DROP POLICY IF EXISTS "Admin read all services" ON services;
DROP POLICY IF EXISTS "Admin read all service categories" ON service_categories;
DROP POLICY IF EXISTS "Admin read all products" ON products;
DROP POLICY IF EXISTS "Admin read all fixed costs" ON monthly_fixed_costs;
DROP POLICY IF EXISTS "Admin read all commission advances" ON commission_advances;
DROP POLICY IF EXISTS "Admin read all commission periods" ON commission_periods;
DROP POLICY IF EXISTS "Admin read all business goals" ON business_goals;
DROP POLICY IF EXISTS "Admin read all salon hours" ON salon_hours;
DROP POLICY IF EXISTS "Admin read all salon exceptions" ON salon_exceptions;
DROP POLICY IF EXISTS "Admin read all staff shifts" ON staff_shifts;
DROP POLICY IF EXISTS "Admin read all staff time off" ON staff_time_off;

-- Related tables (4 policies)
DROP POLICY IF EXISTS "Admin read all appointment services" ON appointment_services;
DROP POLICY IF EXISTS "Admin read all commission items" ON commission_period_items;
DROP POLICY IF EXISTS "Admin read all service products" ON service_products;
DROP POLICY IF EXISTS "Admin read all stock movements" ON stock_movements;

-- ============================================================
-- VERIFICATION: Confirm all admin policies are removed
-- ============================================================

SELECT
  '
  ============================================================
  ROLLBACK COMPLETED
  ============================================================

  All 19 admin policies have been removed.

  The following policies should return NO RESULTS:
  ' as status;

-- This should return 0 rows if rollback was successful
SELECT
  tablename,
  policyname,
  'WARNING: This policy still exists!' as warning
FROM pg_policies
WHERE schemaname = 'public'
  AND policyname LIKE 'Admin read%';

-- Count remaining policies (should be 90, same as before)
SELECT
  '
  ============================================================
  POLICY COUNT VERIFICATION
  ============================================================
  ' as verification;

SELECT
  COUNT(*) as total_policies,
  CASE
    WHEN COUNT(*) = 90 THEN '✓ Correct - back to original 90 policies'
    WHEN COUNT(*) > 90 THEN '⚠ WARNING: More policies than expected'
    WHEN COUNT(*) < 90 THEN '✗ ERROR: Fewer policies than expected - something went wrong!'
  END as status
FROM pg_policies
WHERE schemaname = 'public';

-- Show policies per table
SELECT
  tablename,
  COUNT(*) as policy_count
FROM pg_policies
WHERE schemaname = 'public'
GROUP BY tablename
ORDER BY tablename;

SELECT
  '
  ============================================================
  ROLLBACK SUMMARY
  ============================================================

  ✓ All admin policies removed
  ✓ Original policies intact
  ✓ System restored to previous state

  You can now:
  - Investigate what went wrong
  - Fix the issue
  - Try again with modified approach

  ============================================================
  ' as summary;
