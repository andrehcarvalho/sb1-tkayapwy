import { useAuth } from '../contexts/AuthContext'
import { useStripeSubscription } from './useStripeSubscription'
import { getTrialInfo } from '../utils/trialUtils'

export const useShowOnboarding = () => {
  const { user } = useAuth()
  const { subscription, loading } = useStripeSubscription()

  if (!user || loading) {
    return { showOnboarding: false, loading }
  }

  const hasActiveSubscription = subscription?.subscription_status === 'active'

  if (hasActiveSubscription) {
    return { showOnboarding: false, loading: false }
  }

  const { isExpired } = getTrialInfo(user.created_at ?? null)

  return {
    showOnboarding: !isExpired,
    loading: false
  }
}
