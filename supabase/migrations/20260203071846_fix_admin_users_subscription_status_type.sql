/*
  # Fix Admin Users Function Subscription Status Type

  ## Problem
  The `get_admin_users()` function declares `subscription_status` as `text`, but the 
  `admin_users_view` returns it as ENUM type `stripe_subscription_status`. PostgreSQL 
  requires exact type matching and throws error:
  "Returned type stripe_subscription_status does not match expected type text in column 14"

  ## Solution
  Recreate the function with the correct ENUM type for `subscription_status` column

  ## Changes
  - Change column 14: `subscription_status text` → `subscription_status stripe_subscription_status`
  - Keep all other columns and logic unchanged
  - Maintain SECURITY DEFINER and admin validation

  ## Security
  - No security changes, only type correction
  - Function continues to validate admin status before returning data
*/

-- Drop and recreate the function with correct type
DROP FUNCTION IF EXISTS get_admin_users();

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
  subscription_status stripe_subscription_status,  -- FIXED: Changed from text to stripe_subscription_status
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

-- Restore permissions
GRANT EXECUTE ON FUNCTION get_admin_users() TO authenticated;
GRANT SELECT ON admin_users_view TO postgres;

-- Add helpful comment
COMMENT ON FUNCTION get_admin_users() IS 'Securely returns admin user data. Only accessible by admin users. Validates admin status before returning any data.';
