/**
 * Valid Onboarding Step IDs
 *
 * This file serves as the single source of truth for all valid onboarding step IDs.
 * These IDs are used in:
 * - OnboardingTrial component (src/pages/OnboardingTrial/index.tsx)
 * - useOnboardingProgress hook (src/hooks/useOnboardingProgress.ts)
 * - Database migrations for validation and cleanup
 * - Admin view calculations
 *
 * Total: 31 steps across 7 days
 */

export const VALID_ONBOARDING_STEP_IDS = [
  // Day 1 - Foundation (5 steps)
  'complete-profile',
  'add-team-member',
  'review-categories',
  'add-services',
  'set-hours',

  // Day 2 - Team & Data (5 steps)
  'add-staff-shift',
  'add-clients',
  'add-client-birthdays',
  'add-products',
  'register-purchase',

  // Day 3 - Schedule & Operations (4 steps)
  'create-appointments',
  'view-agenda',
  'block-staff-time',
  'send-reminder',

  // Day 4 - Financial Management (5 steps)
  'create-sale',
  'finalize-sale-with-appointment',
  'add-expense',
  'create-fixed-costs',
  'view-finance-report',

  // Day 5 - Advanced Finance (4 steps)
  'view-income-vs-expenses',
  'check-monthly-clients',
  'setup-commissions',
  'view-birthdays',

  // Day 6 - Premium Features (4 steps)
  'generate-staff-portal',
  'test-public-booking',
  'set-business-goal',
  'explore-dashboard',

  // Day 7 - Analysis & Optimization (4 steps)
  'view-service-profit',
  'view-hourly-profitability',
  'analyze-staff-performance',
  'review-goal-progress',
] as const

/**
 * Total number of valid onboarding steps
 */
export const TOTAL_ONBOARDING_STEPS = VALID_ONBOARDING_STEP_IDS.length // 31

/**
 * Type for valid step IDs
 */
export type ValidOnboardingStepId = typeof VALID_ONBOARDING_STEP_IDS[number]

/**
 * Check if a step ID is valid
 */
export function isValidStepId(stepId: string): stepId is ValidOnboardingStepId {
  return VALID_ONBOARDING_STEP_IDS.includes(stepId as ValidOnboardingStepId)
}
