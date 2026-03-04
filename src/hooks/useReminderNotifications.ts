import { useReminderNotificationsContext } from '../contexts/ReminderNotificationsContext'

export type { ReminderNotificationCounts } from '../contexts/ReminderNotificationsContext'

export const useReminderNotifications = () => {
  return useReminderNotificationsContext()
}
