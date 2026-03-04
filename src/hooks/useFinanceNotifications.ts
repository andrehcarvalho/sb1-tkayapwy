import { useFinanceNotificationsContext } from '../contexts/FinanceNotificationsContext'
import type { FinanceNotificationCounts } from '../contexts/FinanceNotificationsContext'

export type { FinanceNotificationCounts }

export const useFinanceNotifications = () => {
  const { counts, loading, refresh, invalidateNotifications } = useFinanceNotificationsContext()

  return {
    counts,
    loading,
    refresh,
    invalidateNotifications
  }
}
