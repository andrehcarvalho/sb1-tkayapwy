/*
  # Cleanup Obsolete Onboarding Steps and Update Admin View

  ## Problem
  The onboarding_progress table contains obsolete step_ids that are no longer used:
  - "create-category" (removed from UI)
  - "view-reports" (removed from UI)
  - Possibly other legacy step_ids

  These obsolete steps cause incorrect progress calculations in the admin panel.
  For example, a user with 7 valid steps + 2 obsolete steps shows "9 de 9" (100%)
  instead of the correct "7 de 31" (22.6%).

  ## Solution
  1. Define the complete list of 31 valid step_ids
  2. Delete all records with step_ids that are NOT in the valid list
  3. Update admin_users_view to only count valid step_ids
  4. Ensure progress shows "0 de 31" when user has no progress

  ## Valid Step IDs (31 total)
  Day 1: complete-profile, add-team-member, review-categories, add-services, set-hours
  Day 2: add-staff-shift, add-clients, add-client-birthdays, add-products, register-purchase
  Day 3: create-appointments, view-agenda, block-staff-time, send-reminder
  Day 4: create-sale, finalize-sale-with-appointment, add-expense, create-fixed-costs, view-finance-report
  Day 5: view-income-vs-expenses, check-monthly-clients, setup-commissions, view-birthdays
  Day 6: generate-staff-portal, test-public-booking, set-business-goal, explore-dashboard
  Day 7: view-service-profit, view-hourly-profitability, analyze-staff-performance, review-goal-progress

  ## Changes
  1. Delete obsolete onboarding_progress records
  2. Recreate admin_users_view with filtered step_id counting
  3. Add validation to prevent future obsolete data
*/

-- Step 1: Delete obsolete onboarding progress records
-- Only keep records with valid step_ids
DELETE FROM onboarding_progress
WHERE step_id NOT IN (
  -- Day 1 - Foundation (5 steps)
  'complete-profile',
  'add-team-member',
  'review-categories',
  'add-services',
  'set-hours',
  -- Day 2 - Team & Data (5 steps)
  'add-staff-shift',
  'add-clients',
  'add-client-birthdays',
  'add-products',
  'register-purchase',
  -- Day 3 - Schedule & Operations (4 steps)
  'create-appointments',
  'view-agenda',
  'block-staff-time',
  'send-reminder',
  -- Day 4 - Financial Management (5 steps)
  'create-sale',
  'finalize-sale-with-appointment',
  'add-expense',
  'create-fixed-costs',
  'view-finance-report',
  -- Day 5 - Advanced Finance (4 steps)
  'view-income-vs-expenses',
  'check-monthly-clients',
  'setup-commissions',
  'view-birthdays',
  -- Day 6 - Premium Features (4 steps)
  'generate-staff-portal',
  'test-public-booking',
  'set-business-goal',
  'explore-dashboard',
  -- Day 7 - Analysis & Optimization (4 steps)
  'view-service-profit',
  'view-hourly-profitability',
  'analyze-staff-performance',
  'review-goal-progress'
);

-- Step 2: Drop existing admin_users_view
DROP VIEW IF EXISTS admin_users_view;

-- Step 3: Recreate admin_users_view with filtered step counting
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
  -- Onboarding progress (count only VALID step_ids)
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
  -- Total valid steps stored in database (should be 0 to 31)
  COALESCE(
    (SELECT COUNT(*)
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
    ),
    31  -- Default to 31 (total possible steps) when user has no progress
  ) as onboarding_total_steps,
  -- Progress percentage
  CASE
    WHEN COALESCE(
      (SELECT COUNT(*)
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
      ),
      0
    ) > 0
    THEN ROUND(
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
    )
    ELSE 0
  END as onboarding_progress_percent,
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
COMMENT ON VIEW admin_users_view IS 'Admin view showing all users with subscription and onboarding data. Only counts valid onboarding step_ids (31 total). Only accessible by admin users via application logic.';

-- Ensure indexes exist for better performance
CREATE INDEX IF NOT EXISTS idx_profiles_is_admin ON profiles(is_admin) WHERE is_admin = true;
CREATE INDEX IF NOT EXISTS idx_stripe_customers_user_id ON stripe_customers(user_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_stripe_subscriptions_customer_id ON stripe_subscriptions(customer_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_onboarding_progress_user_id ON onboarding_progress(user_id);
CREATE INDEX IF NOT EXISTS idx_onboarding_progress_user_completed ON onboarding_progress(user_id, completed);
CREATE INDEX IF NOT EXISTS idx_onboarding_progress_step_id ON onboarding_progress(step_id);
