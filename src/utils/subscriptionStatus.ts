import { getTrialInfo } from './trialUtils'

export type SubscriptionStatus =
  | 'active'
  | 'canceled_paid_user'
  | 'expired_trial'
  | 'active_trial'

interface StripeSubscription {
  subscription_id: string | null
  subscription_status: string
  current_period_end: number | null
  cancel_at_period_end: boolean
}

interface SubscriptionStatusResult {
  status: SubscriptionStatus
  shouldBlock: boolean
  redirectPath: string | null
}

export const getSubscriptionStatus = (
  subscription: StripeSubscription | null,
  userCreatedAt: string | null
): SubscriptionStatusResult => {
  // Check if user has active paid subscription
  const hasActiveSubscription = subscription?.subscription_status === 'active'
  const subscriptionPeriodEnd = subscription?.current_period_end
  const isSubscriptionValid = hasActiveSubscription && subscriptionPeriodEnd &&
    (new Date(subscriptionPeriodEnd * 1000) > new Date())

  if (isSubscriptionValid) {
    return {
      status: 'active',
      shouldBlock: false,
      redirectPath: null
    }
  }

  // Check if user ever had a subscription (paid customer)
  const hadSubscription = !!subscription?.subscription_id

  if (hadSubscription) {
    // User was a paying customer but subscription expired/canceled
    return {
      status: 'canceled_paid_user',
      shouldBlock: true,
      redirectPath: '/subscription-canceled'
    }
  }

  // Check trial status for users who never paid
  const { isExpired } = getTrialInfo(userCreatedAt)

  if (isExpired) {
    return {
      status: 'expired_trial',
      shouldBlock: true,
      redirectPath: '/trial-expired'
    }
  }

  // User is in active trial
  return {
    status: 'active_trial',
    shouldBlock: false,
    redirectPath: null
  }
}
