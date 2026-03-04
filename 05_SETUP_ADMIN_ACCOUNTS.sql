/*
  ============================================================
  SETUP ADMIN ACCOUNTS
  ============================================================

  This script:
  1. Marks specific users as admin in profiles table
  2. Creates entries in admin_accounts table
  3. Verifies admin access is working

  ONLY RUN THIS AFTER:
  - 01_TEST_ADMIN_QUERY.sql passed all tests
  - 02_CREATE_ADMIN_POLICIES.sql created policies successfully
  - 04_VALIDATE_ACCESS.sql confirmed everything works

  INSTRUCTIONS:
  1. Replace YOUR_EMAIL_HERE with actual admin email
  2. Execute this script in Supabase SQL Editor
  3. Verify admin can see all data
*/

-- ============================================================
-- STEP 1: List all users (to find the one to make admin)
-- ============================================================

SELECT
  'STEP 1: Current Users' as step,
  id as user_id,
  email,
  COALESCE(is_admin::text, 'NULL') as is_admin_status,
  created_at
FROM profiles
ORDER BY created_at;

-- ============================================================
-- STEP 2: Mark user as admin
-- ============================================================

-- IMPORTANT: Replace 'YOUR_EMAIL_HERE' with the actual email
-- If you want to use user_id directly, uncomment the second UPDATE

-- Option A: Set admin by email
UPDATE profiles
SET is_admin = true
WHERE email = 'YOUR_EMAIL_HERE';

-- Option B: Set admin by user_id (uncomment and replace USER_ID)
-- UPDATE profiles
-- SET is_admin = true
-- WHERE id = 'USER_ID_HERE'::uuid;

-- ============================================================
-- STEP 3: Verify admin was set correctly
-- ============================================================

SELECT
  'STEP 3: Verify Admin Status' as step,
  id,
  email,
  is_admin,
  CASE
    WHEN is_admin = true THEN '✓ Successfully marked as admin'
    WHEN is_admin = false THEN '✗ Still not admin'
    WHEN is_admin IS NULL THEN '✗ is_admin is NULL'
  END as status
FROM profiles
WHERE email = 'YOUR_EMAIL_HERE';  -- Replace with actual email

-- ============================================================
-- STEP 4: Create admin_accounts entry (optional)
-- ============================================================

-- This table exists but you might want to track admin accounts separately
INSERT INTO admin_accounts (user_id, granted_at, granted_by)
SELECT
  id,
  NOW(),
  'system'  -- Or put your user_id here if you want to track who granted it
FROM profiles
WHERE email = 'YOUR_EMAIL_HERE'  -- Replace with actual email
  AND is_admin = true
ON CONFLICT (user_id) DO NOTHING;

-- ============================================================
-- STEP 5: Verify admin can access data from all users
-- ============================================================

SELECT '
============================================================
STEP 5: Admin Access Verification
============================================================
' as step;

-- Check if admin can see multiple users' data
SELECT
  'Admin Access Test' as test_name,
  COUNT(DISTINCT user_id) as users_visible,
  CASE
    WHEN COUNT(DISTINCT user_id) > 1
      THEN '✓ SUCCESS - Admin can see data from multiple users'
    WHEN COUNT(DISTINCT user_id) = 1
      THEN '⚠ WARNING - Only seeing one user (might be only user in system)'
    WHEN COUNT(DISTINCT user_id) = 0
      THEN '⚠ No staff data exists yet'
  END as result
FROM staff;

-- List all users the admin can now see
SELECT
  'Users Admin Can Access' as info,
  user_id,
  COUNT(*) as records_count
FROM staff
GROUP BY user_id
ORDER BY user_id;

-- ============================================================
-- STEP 6: Test admin policy is working
-- ============================================================

-- This query should work for admin and show all profiles
SELECT
  'Testing Admin Policy' as test,
  COUNT(*) as total_profiles_visible,
  CASE
    WHEN COUNT(*) > 1
      THEN '✓ Admin policy working - seeing all profiles'
    WHEN COUNT(*) = 1
      THEN '⚠ Only seeing own profile - admin policy might not be working'
  END as interpretation
FROM profiles;

-- ============================================================
-- STEP 7: Summary
-- ============================================================

SELECT '
============================================================
ADMIN SETUP COMPLETE
============================================================

What was done:
1. ✓ User marked as admin in profiles table
2. ✓ Entry created in admin_accounts table
3. ✓ Admin access verified

Admin can now:
- View all data from all users
- See profiles, staff, clients, appointments, services, products
- Access all 19 tables covered by admin policies

Admin CANNOT:
- Modify other users data (only read access)
- Delete other users data (policies only allow SELECT)

To grant another user admin access:
- Run this script again with different email

To revoke admin access:
UPDATE profiles SET is_admin = false WHERE email = ''user@example.com'';

To see all admins:
SELECT email, created_at FROM profiles WHERE is_admin = true;

============================================================
' as summary;

-- List all current admins
SELECT
  'Current Admins' as list,
  id,
  email,
  is_admin,
  created_at
FROM profiles
WHERE is_admin = true
ORDER BY created_at;
