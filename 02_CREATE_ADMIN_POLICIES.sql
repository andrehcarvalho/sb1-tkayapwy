/*
  ============================================================
  CREATE ADMIN READ POLICIES
  ============================================================

  This script creates 19 NEW admin policies for SELECT (read) access.

  CRITICAL:
  - Does NOT modify or remove any existing policies
  - Only ADDS new policies that work IN PARALLEL
  - Uses OR logic: existing policies continue to work
  - Only allows READ access (SELECT), no modifications

  BEFORE EXECUTING:
  1. Ensure 01_TEST_ADMIN_QUERY.sql passed all tests
  2. Have 03_ROLLBACK_ADMIN_POLICIES.sql ready
  3. Execute this script in Supabase SQL Editor

  AFTER EXECUTING:
  - Test with normal user (should still see only own data)
  - Test with admin user (should see all data)
  - If anything breaks, run 03_ROLLBACK_ADMIN_POLICIES.sql
*/

-- ============================================================
-- SECTION 1: Main Tables (15 policies)
-- ============================================================

-- 1. profiles
CREATE POLICY "Admin read all profiles"
  ON profiles FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 2. staff
CREATE POLICY "Admin read all staff"
  ON staff FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 3. clients
CREATE POLICY "Admin read all clients"
  ON clients FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 4. appointments
CREATE POLICY "Admin read all appointments"
  ON appointments FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 5. services
CREATE POLICY "Admin read all services"
  ON services FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 6. service_categories
CREATE POLICY "Admin read all service categories"
  ON service_categories FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 7. products
CREATE POLICY "Admin read all products"
  ON products FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 8. monthly_fixed_costs
CREATE POLICY "Admin read all fixed costs"
  ON monthly_fixed_costs FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 9. commission_advances
CREATE POLICY "Admin read all commission advances"
  ON commission_advances FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 10. commission_periods
CREATE POLICY "Admin read all commission periods"
  ON commission_periods FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 11. business_goals
CREATE POLICY "Admin read all business goals"
  ON business_goals FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 12. salon_hours
CREATE POLICY "Admin read all salon hours"
  ON salon_hours FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 13. salon_exceptions
CREATE POLICY "Admin read all salon exceptions"
  ON salon_exceptions FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 14. staff_shifts
CREATE POLICY "Admin read all staff shifts"
  ON staff_shifts FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 15. staff_time_off
CREATE POLICY "Admin read all staff time off"
  ON staff_time_off FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- ============================================================
-- SECTION 2: Related Tables (4 policies)
-- ============================================================

-- 16. appointment_services
CREATE POLICY "Admin read all appointment services"
  ON appointment_services FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 17. commission_period_items
CREATE POLICY "Admin read all commission items"
  ON commission_period_items FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 18. service_products
CREATE POLICY "Admin read all service products"
  ON service_products FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- 19. stock_movements
CREATE POLICY "Admin read all stock movements"
  ON stock_movements FOR SELECT
  TO authenticated
  USING ((SELECT is_admin FROM profiles WHERE id = auth.uid()) = true);

-- ============================================================
-- VERIFICATION: List all policies that were created
-- ============================================================

SELECT
  '
  ============================================================
  ADMIN POLICIES CREATED SUCCESSFULLY
  ============================================================

  Total policies created: 19

  Main tables (15):
  ✓ profiles
  ✓ staff
  ✓ clients
  ✓ appointments
  ✓ services
  ✓ service_categories
  ✓ products
  ✓ monthly_fixed_costs
  ✓ commission_advances
  ✓ commission_periods
  ✓ business_goals
  ✓ salon_hours
  ✓ salon_exceptions
  ✓ staff_shifts
  ✓ staff_time_off

  Related tables (4):
  ✓ appointment_services
  ✓ commission_period_items
  ✓ service_products
  ✓ stock_movements

  ============================================================
  NEXT STEPS:
  ============================================================

  1. Run 04_VALIDATE_ACCESS.sql to test:
     - Normal users still see only their data
     - Admin users see all data

  2. If anything is wrong:
     - Run 03_ROLLBACK_ADMIN_POLICIES.sql immediately
     - All new policies will be removed
     - System will return to previous state

  3. If everything works:
     - Mark users as admin in profiles table
     - Create admin_accounts entries if needed

  ============================================================
  ' as summary;

-- Verify policies exist
SELECT
  tablename,
  policyname,
  cmd
FROM pg_policies
WHERE schemaname = 'public'
  AND policyname LIKE 'Admin read%'
ORDER BY tablename;
