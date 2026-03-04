import { useAgendaNotificationsContext } from '../contexts/AgendaNotificationsContext'

export type { AgendaNotificationCounts } from '../contexts/AgendaNotificationsContext'

/**
 * Hook to access agenda notifications.
 * This is a simple wrapper around the Context to maintain backward compatibility.
 * All subscription logic is now centralized in AgendaNotificationsContext to prevent
 * duplicate Realtime subscriptions that cause "mismatch between server and client bindings" errors.
 */
export const useAgendaNotifications = () => {
  return useAgendaNotificationsContext()
}
