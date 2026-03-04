/*
  # Create Admin Users View
  
  1. New Views
    - `admin_users_view`
      - Aggregates data from profiles, auth.users, onboarding_progress, stripe_customers, and stripe_subscriptions
      - Shows user registration info, subscription status, onboarding progress
      - Only accessible by admin users
  
  2. Security
    - Only admin users can query this view (enforced by application logic)
    - Read-only view - no data modification
*/

-- Create view that aggregates user data for admin panel
CREATE OR REPLACE VIEW admin_users_view AS
SELECT 
  p.id,
  p.email,
  p.business_name,
  p.country,
  p.language,
  p.created_at,
  p.updated_at,
  p.is_admin,
  -- Auth information
  au.last_sign_in_at,
  au.email_confirmed_at,
  au.created_at as auth_created_at,
  -- Stripe customer information
  sc.customer_id,
  -- Stripe subscription information
  ss.subscription_id,
  ss.status as subscription_status,
  ss.current_period_start,
  ss.current_period_end,
  ss.cancel_at_period_end,
  ss.unit_amount,
  ss.currency,
  ss.payment_method_brand,
  ss.payment_method_last4,
  -- Onboarding progress (count completed vs total steps)
  (SELECT COUNT(*) FROM onboarding_progress WHERE user_id = p.id AND completed = true) as onboarding_completed_steps,
  (SELECT COUNT(*) FROM onboarding_progress WHERE user_id = p.id) as onboarding_total_steps,
  CASE 
    WHEN (SELECT COUNT(*) FROM onboarding_progress WHERE user_id = p.id) > 0 
    THEN ROUND(
      ((SELECT COUNT(*) FROM onboarding_progress WHERE user_id = p.id AND completed = true)::numeric / 
       (SELECT COUNT(*) FROM onboarding_progress WHERE user_id = p.id)::numeric) * 100
    )
    ELSE 0
  END as onboarding_progress_percent,
  (SELECT MAX(updated_at) FROM onboarding_progress WHERE user_id = p.id) as onboarding_last_updated
FROM profiles p
LEFT JOIN auth.users au ON p.id = au.id
LEFT JOIN stripe_customers sc ON p.id = sc.user_id AND sc.deleted_at IS NULL
LEFT JOIN stripe_subscriptions ss ON sc.customer_id = ss.customer_id AND ss.deleted_at IS NULL;

-- Add comment explaining view purpose
COMMENT ON VIEW admin_users_view IS 'Admin view showing all users with subscription and onboarding data. Only accessible by admin users via application logic.';

-- Create indexes for better performance
CREATE INDEX IF NOT EXISTS idx_profiles_is_admin ON profiles(is_admin) WHERE is_admin = true;
CREATE INDEX IF NOT EXISTS idx_stripe_customers_user_id ON stripe_customers(user_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_stripe_subscriptions_customer_id ON stripe_subscriptions(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_onboarding_progress_user_id ON onboarding_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_progress_completed ON onboarding_progress(user_id, completed);