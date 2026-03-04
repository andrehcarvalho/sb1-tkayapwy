/*
  # Secure Admin Users View

  ## Problem
  The `admin_users_view` exposes `auth.users` data without proper access control.
  Any authenticated user could potentially access sensitive data from all users.

  ## Solution
  1. Revoke direct access to the view
  2. Create a secure function that validates admin status before returning data
  3. Only allow authenticated users to execute the function
  4. Function validates that the caller is an admin before returning any data

  ## Security
  - Direct access to `admin_users_view` is revoked
  - New function `get_admin_users()` validates admin status
  - Returns empty result set if user is not admin
  - Prevents unauthorized access to sensitive user data

  ## Impact
  - No breaking changes to application code
  - Admin page will continue working normally
  - Non-admin users will be blocked at database level
*/

-- Revoke any existing permissions on the view
REVOKE ALL ON admin_users_view FROM PUBLIC;
REVOKE ALL ON admin_users_view FROM authenticated;
REVOKE ALL ON admin_users_view FROM anon;

-- Create a secure function that validates admin status before returning data
CREATE OR REPLACE FUNCTION get_admin_users()
RETURNS TABLE (
  id uuid,
  email text,
  business_name text,
  country text,
  language text,
  created_at timestamptz,
  updated_at timestamptz,
  is_admin boolean,
  last_sign_in_at timestamptz,
  email_confirmed_at timestamptz,
  auth_created_at timestamptz,
  customer_id text,
  subscription_id text,
  subscription_status text,
  current_period_start bigint,
  current_period_end bigint,
  cancel_at_period_end boolean,
  unit_amount bigint,
  currency text,
  payment_method_brand text,
  payment_method_last4 text,
  onboarding_completed_steps bigint,
  onboarding_total_steps bigint,
  onboarding_progress_percent numeric,
  onboarding_last_updated timestamptz
)
SECURITY DEFINER
SET search_path = public
LANGUAGE plpgsql
AS $$
BEGIN
  -- Validate that the caller is an admin
  IF NOT EXISTS (
    SELECT 1 FROM profiles p
    WHERE p.id = auth.uid() AND p.is_admin = true
  ) THEN
    -- Return empty result set if not admin
    RETURN;
  END IF;

  -- Return all data from the view if user is admin
  RETURN QUERY
  SELECT 
    v.id,
    v.email,
    v.business_name,
    v.country,
    v.language,
    v.created_at,
    v.updated_at,
    v.is_admin,
    v.last_sign_in_at,
    v.email_confirmed_at,
    v.auth_created_at,
    v.customer_id,
    v.subscription_id,
    v.subscription_status,
    v.current_period_start,
    v.current_period_end,
    v.cancel_at_period_end,
    v.unit_amount,
    v.currency,
    v.payment_method_brand,
    v.payment_method_last4,
    v.onboarding_completed_steps,
    v.onboarding_total_steps,
    v.onboarding_progress_percent,
    v.onboarding_last_updated
  FROM admin_users_view v;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION get_admin_users() TO authenticated;

-- Add helpful comment
COMMENT ON FUNCTION get_admin_users() IS 'Securely returns admin user data. Only accessible by admin users. Validates admin status before returning any data.';
