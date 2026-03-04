/*
  ============================================================
  VALIDATE ACCESS AFTER ADMIN POLICIES
  ============================================================

  This script validates that:
  1. Normal users still see ONLY their own data
  2. Admin users can see ALL data
  3. No policies were broken

  INSTRUCTIONS:
  Execute this script after running 02_CREATE_ADMIN_POLICIES.sql

  IMPORTANT:
  - Run these tests as NORMAL USER first
  - Then run as ADMIN USER
  - Compare results
*/

-- ============================================================
-- SECTION 1: Identify your current user
-- ============================================================

SELECT
  'SECTION 1: Current User Information' as section,
  auth.uid() as your_user_id,
  (SELECT is_admin FROM profiles WHERE id = auth.uid()) as your_admin_status,
  CASE
    WHEN (SELECT is_admin FROM profiles WHERE id = auth.uid()) = true
      THEN '✓ You are ADMIN - should see all data'
    ELSE '✓ You are NORMAL USER - should see only your data'
  END as expected_behavior;

-- ============================================================
-- SECTION 2: Test READ access to main tables
-- ============================================================

SELECT '
============================================================
SECTION 2: Testing READ Access
============================================================
' as section;

-- Test profiles
SELECT
  'profiles' as table_name,
  COUNT(*) as rows_you_can_see,
  COUNT(DISTINCT user_id) as distinct_users,
  CASE
    WHEN COUNT(*) = 1 AND COUNT(DISTINCT id) = 1
      THEN '✓ Normal user - seeing only own profile'
    WHEN COUNT(*) > 1
      THEN '✓ Admin - seeing multiple profiles'
    ELSE '⚠ Unexpected result'
  END as interpretation
FROM profiles;

-- Test staff
SELECT
  'staff' as table_name,
  COUNT(*) as rows_you_can_see,
  COUNT(DISTINCT user_id) as distinct_users,
  CASE
    WHEN COUNT(DISTINCT user_id) = 1
      THEN '✓ Normal user - seeing only own staff'
    WHEN COUNT(DISTINCT user_id) > 1
      THEN '✓ Admin - seeing staff from multiple users'
    ELSE '⚠ Unexpected result'
  END as interpretation
FROM staff;

-- Test clients
SELECT
  'clients' as table_name,
  COUNT(*) as rows_you_can_see,
  COUNT(DISTINCT user_id) as distinct_users,
  CASE
    WHEN COUNT(DISTINCT user_id) = 1
      THEN '✓ Normal user - seeing only own clients'
    WHEN COUNT(DISTINCT user_id) > 1
      THEN '✓ Admin - seeing clients from multiple users'
    WHEN COUNT(*) = 0
      THEN '✓ No clients yet'
    ELSE '⚠ Unexpected result'
  END as interpretation
FROM clients;

-- Test appointments
SELECT
  'appointments' as table_name,
  COUNT(*) as rows_you_can_see,
  COUNT(DISTINCT user_id) as distinct_users,
  CASE
    WHEN COUNT(DISTINCT user_id) = 1
      THEN '✓ Normal user - seeing only own appointments'
    WHEN COUNT(DISTINCT user_id) > 1
      THEN '✓ Admin - seeing appointments from multiple users'
    WHEN COUNT(*) = 0
      THEN '✓ No appointments yet'
    ELSE '⚠ Unexpected result'
  END as interpretation
FROM appointments;

-- Test services
SELECT
  'services' as table_name,
  COUNT(*) as rows_you_can_see,
  COUNT(DISTINCT user_id) as distinct_users,
  CASE
    WHEN COUNT(DISTINCT user_id) = 1
      THEN '✓ Normal user - seeing only own services'
    WHEN COUNT(DISTINCT user_id) > 1
      THEN '✓ Admin - seeing services from multiple users'
    WHEN COUNT(*) = 0
      THEN '✓ No services yet'
    ELSE '⚠ Unexpected result'
  END as interpretation
FROM services;

-- Test products
SELECT
  'products' as table_name,
  COUNT(*) as rows_you_can_see,
  COUNT(DISTINCT user_id) as distinct_users,
  CASE
    WHEN COUNT(DISTINCT user_id) = 1
      THEN '✓ Normal user - seeing only own products'
    WHEN COUNT(DISTINCT user_id) > 1
      THEN '✓ Admin - seeing products from multiple users'
    WHEN COUNT(*) = 0
      THEN '✓ No products yet'
    ELSE '⚠ Unexpected result'
  END as interpretation
FROM products;

-- ============================================================
-- SECTION 3: Test that normal users DON'T see other users' data
-- ============================================================

SELECT '
============================================================
SECTION 3: Privacy Check (Normal Users Only)
============================================================
' as section;

-- This should return 0 rows for normal users
SELECT
  'Checking if you can see OTHER users data' as check_name,
  COUNT(*) as other_users_staff_visible,
  CASE
    WHEN COUNT(*) = 0
      THEN '✓ PASS - Cannot see other users data (correct for normal user)'
    WHEN COUNT(*) > 0 AND (SELECT is_admin FROM profiles WHERE id = auth.uid()) = true
      THEN '✓ PASS - Can see other users data (correct for admin)'
    ELSE '✗ FAIL - Normal user can see other users data (SECURITY ISSUE!)'
  END as result
FROM staff
WHERE user_id != auth.uid();

-- ============================================================
-- SECTION 4: Policy count verification
-- ============================================================

SELECT '
============================================================
SECTION 4: Policy Count Verification
============================================================
' as section;

SELECT
  COUNT(*) as total_policies,
  CASE
    WHEN COUNT(*) = 109 THEN '✓ Correct - 90 original + 19 admin = 109 total'
    WHEN COUNT(*) = 90 THEN '⚠ Admin policies not created yet or were removed'
    ELSE '⚠ Unexpected number of policies'
  END as status
FROM pg_policies
WHERE schemaname = 'public';

-- List admin policies
SELECT
  tablename,
  policyname
FROM pg_policies
WHERE schemaname = 'public'
  AND policyname LIKE 'Admin read%'
ORDER BY tablename;

-- ============================================================
-- SECTION 5: Summary and Next Steps
-- ============================================================

SELECT '
============================================================
VALIDATION SUMMARY
============================================================

If you are a NORMAL USER and ran these tests:
✓ You should see ONLY your own data
✓ "other_users_staff_visible" should be 0
✓ All interpretations should say "Normal user"

If you are an ADMIN and ran these tests:
✓ You should see data from MULTIPLE users
✓ "distinct_users" should be > 1
✓ All interpretations should say "Admin"

If any test failed or showed unexpected results:
1. Run 03_ROLLBACK_ADMIN_POLICIES.sql immediately
2. Review the error
3. Check if is_admin column is set correctly

If all tests passed:
1. ✓ Admin policies are working correctly
2. ✓ Normal user privacy is maintained
3. ✓ Ready to mark users as admin
4. Proceed to 05_SETUP_ADMIN_ACCOUNTS.sql

============================================================
' as summary;
