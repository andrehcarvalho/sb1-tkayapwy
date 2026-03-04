/*
  # Fix Admin View Total Steps to Always Show 31

  ## Problem
  The admin_users_view is showing onboarding_total_steps as the number of records
  in the database for a user, not the total possible steps (31).
  
  For example, a user with 7 completed steps shows "7 de 7" instead of "7 de 31".

  ## Solution
  Update the view so that:
  - onboarding_completed_steps = count of completed valid steps (0-31)
  - onboarding_total_steps = always 31 (total available steps)
  - onboarding_progress_percent = (completed / 31) * 100

  ## Changes
  1. Change onboarding_total_steps to always return 31
  2. Update progress percentage calculation to use 31 as denominator
*/

-- Drop existing view
DROP VIEW IF EXISTS admin_users_view;

-- Recreate admin_users_view with correct total steps calculation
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
  -- Onboarding progress (count only VALID completed step_ids)
  COALESCE(
    (SELECT COUNT(*)
     FROM onboarding_progress op
     WHERE op.user_id = p.id
       AND op.completed = true
       AND op.step_id IN (
         'complete-profile', 'add-team-member', 'review-categories', 'add-services', 'set-hours',
         'add-staff-shift', 'add-clients', 'add-client-birthdays', 'add-products', 'register-purchase',
         'create-appointments', 'view-agenda', 'block-staff-time', 'send-reminder',
         'create-sale', 'finalize-sale-with-appointment', 'add-expense', 'create-fixed-costs', 'view-finance-report',
         'view-income-vs-expenses', 'check-monthly-clients', 'setup-commissions', 'view-birthdays',
         'generate-staff-portal', 'test-public-booking', 'set-business-goal', 'explore-dashboard',
         'view-service-profit', 'view-hourly-profitability', 'analyze-staff-performance', 'review-goal-progress'
       )
    ),
    0
  ) as onboarding_completed_steps,
  -- Total valid steps is ALWAYS 31 (the total number of onboarding steps available)
  31 as onboarding_total_steps,
  -- Progress percentage based on 31 total steps
  ROUND(
    (COALESCE(
      (SELECT COUNT(*)
       FROM onboarding_progress op
       WHERE op.user_id = p.id
         AND op.completed = true
         AND op.step_id IN (
           'complete-profile', 'add-team-member', 'review-categories', 'add-services', 'set-hours',
           'add-staff-shift', 'add-clients', 'add-client-birthdays', 'add-products', 'register-purchase',
           'create-appointments', 'view-agenda', 'block-staff-time', 'send-reminder',
           'create-sale', 'finalize-sale-with-appointment', 'add-expense', 'create-fixed-costs', 'view-finance-report',
           'view-income-vs-expenses', 'check-monthly-clients', 'setup-commissions', 'view-birthdays',
           'generate-staff-portal', 'test-public-booking', 'set-business-goal', 'explore-dashboard',
           'view-service-profit', 'view-hourly-profitability', 'analyze-staff-performance', 'review-goal-progress'
         )
      ),
      0
    )::numeric / 31::numeric) * 100
  ) as onboarding_progress_percent,
  (SELECT MAX(updated_at)
   FROM onboarding_progress op
   WHERE op.user_id = p.id
     AND op.step_id IN (
       'complete-profile', 'add-team-member', 'review-categories', 'add-services', 'set-hours',
       'add-staff-shift', 'add-clients', 'add-client-birthdays', 'add-products', 'register-purchase',
       'create-appointments', 'view-agenda', 'block-staff-time', 'send-reminder',
       'create-sale', 'finalize-sale-with-appointment', 'add-expense', 'create-fixed-costs', 'view-finance-report',
       'view-income-vs-expenses', 'check-monthly-clients', 'setup-commissions', 'view-birthdays',
       'generate-staff-portal', 'test-public-booking', 'set-business-goal', 'explore-dashboard',
       'view-service-profit', 'view-hourly-profitability', 'analyze-staff-performance', 'review-goal-progress'
     )
  ) as onboarding_last_updated
FROM profiles p
LEFT JOIN auth.users au ON p.id = au.id
LEFT JOIN stripe_customers sc ON p.id = sc.user_id AND sc.deleted_at IS NULL
LEFT JOIN stripe_subscriptions ss ON sc.customer_id = ss.customer_id AND ss.deleted_at IS NULL;

-- Add comment explaining view purpose
COMMENT ON VIEW admin_users_view IS 'Admin view showing all users with subscription and onboarding data. Always shows 31 as total steps (the complete onboarding checklist). Only accessible by admin users via application logic.';
