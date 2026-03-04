import React from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useStripeSubscription } from '../../hooks/useStripeSubscription'
import { getSubscriptionStatus } from '../../utils/subscriptionStatus'

export const TrialGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()
  const { subscription, loading } = useStripeSubscription()
  const location = useLocation()

  if (!user) return <>{children}</>

  // Show loading spinner while checking subscription
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-gray-900"></div>
      </div>
    )
  }

  // Get subscription status and determine if access should be blocked
  const { shouldBlock, redirectPath } = getSubscriptionStatus(
    subscription,
    user.created_at ?? null
  )

  // If should block and not already on the redirect page, redirect
  if (shouldBlock && redirectPath && location.pathname !== redirectPath) {
    return <Navigate to={redirectPath} replace />
  }

  return <>{children}</>
}
