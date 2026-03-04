/*
  # Fix Admin Users View Type Mismatch

  1. Changes
    - Recreate admin_users_view with correct bigint type for onboarding_total_steps
    - Cast the literal value 31 to bigint to match function expectations

  2. Details
    - Fixes PostgreSQL error: "Returned type integer does not match expected type bigint in column 23"
    - Column 23 (onboarding_total_steps) now returns bigint instead of integer
*/

-- Drop the existing view
DROP VIEW IF EXISTS admin_users_view;

-- Recreate the view with the correct type
CREATE VIEW admin_users_view AS
SELECT 
  p.id,
  p.email,
  p.business_name,
  p.country,
  p.language,
  p.created_at,
  p.updated_at,
  p.is_admin,
  au.last_sign_in_at,
  au.email_confirmed_at,
  au.created_at AS auth_created_at,
  sc.customer_id,
  ss.subscription_id,
  ss.status AS subscription_status,
  ss.current_period_start,
  ss.current_period_end,
  ss.cancel_at_period_end,
  ss.unit_amount,
  ss.currency,
  ss.payment_method_brand,
  ss.payment_method_last4,
  COALESCE((
    SELECT COUNT(*)
    FROM onboarding_progress op
    WHERE op.user_id = p.id 
    AND op.completed = true
    AND op.step_id IN (
      'complete-profile',
      'add-team-member',
      'review-categories',
      'add-services',
      'set-hours',
      'add-staff-shift',
      'add-clients',
      'add-client-birthdays',
      'add-products',
      'register-purchase',
      'create-appointments',
      'view-agenda',
      'block-staff-time',
      'send-reminder',
      'create-sale',
      'finalize-sale-with-appointment',
      'add-expense',
      'create-fixed-costs',
      'view-finance-report',
      'view-income-vs-expenses',
      'check-monthly-clients',
      'setup-commissions',
      'view-birthdays',
      'generate-staff-portal',
      'test-public-booking',
      'set-business-goal',
      'explore-dashboard',
      'view-service-profit',
      'view-hourly-profitability',
      'analyze-staff-performance',
      'review-goal-progress'
    )
  ), 0::bigint) AS onboarding_completed_steps,
  31::bigint AS onboarding_total_steps,
  ROUND(
    COALESCE((
      SELECT COUNT(*)
      FROM onboarding_progress op
      WHERE op.user_id = p.id 
      AND op.completed = true
      AND op.step_id IN (
        'complete-profile',
        'add-team-member',
        'review-categories',
        'add-services',
        'set-hours',
        'add-staff-shift',
        'add-clients',
        'add-client-birthdays',
        'add-products',
        'register-purchase',
        'create-appointments',
        'view-agenda',
        'block-staff-time',
        'send-reminder',
        'create-sale',
        'finalize-sale-with-appointment',
        'add-expense',
        'create-fixed-costs',
        'view-finance-report',
        'view-income-vs-expenses',
        'check-monthly-clients',
        'setup-commissions',
        'view-birthdays',
        'generate-staff-portal',
        'test-public-booking',
        'set-business-goal',
        'explore-dashboard',
        'view-service-profit',
        'view-hourly-profitability',
        'analyze-staff-performance',
        'review-goal-progress'
      )
    ), 0::bigint)::numeric / 31::numeric * 100
  ) AS onboarding_progress_percent,
  (
    SELECT MAX(op.updated_at)
    FROM onboarding_progress op
    WHERE op.user_id = p.id
    AND op.step_id IN (
      'complete-profile',
      'add-team-member',
      'review-categories',
      'add-services',
      'set-hours',
      'add-staff-shift',
      'add-clients',
      'add-client-birthdays',
      'add-products',
      'register-purchase',
      'create-appointments',
      'view-agenda',
      'block-staff-time',
      'send-reminder',
      'create-sale',
      'finalize-sale-with-appointment',
      'add-expense',
      'create-fixed-costs',
      'view-finance-report',
      'view-income-vs-expenses',
      'check-monthly-clients',
      'setup-commissions',
      'view-birthdays',
      'generate-staff-portal',
      'test-public-booking',
      'set-business-goal',
      'explore-dashboard',
      'view-service-profit',
      'view-hourly-profitability',
      'analyze-staff-performance',
      'review-goal-progress'
    )
  ) AS onboarding_last_updated
FROM profiles p
LEFT JOIN auth.users au ON p.id = au.id
LEFT JOIN stripe_customers sc ON p.id = sc.user_id AND sc.deleted_at IS NULL
LEFT JOIN stripe_subscriptions ss ON sc.customer_id = ss.customer_id AND ss.deleted_at IS NULL;
