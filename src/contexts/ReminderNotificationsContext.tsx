import React, { createContext, useContext, useCallback, useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

export interface ReminderNotificationCounts {
  count: number
}

interface ReminderNotificationsContextType {
  counts: ReminderNotificationCounts
  loading: boolean
  refresh: () => void
  invalidateNotifications: () => void
}

const ReminderNotificationsContext = createContext<ReminderNotificationsContextType | undefined>(undefined)

let reminderNotificationCache: {
  data: ReminderNotificationCounts | null
  timestamp: number
} = {
  data: null,
  timestamp: 0
}

const CACHE_DURATION = 30000

export const ReminderNotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()
  const [counts, setCounts] = useState<ReminderNotificationCounts>({
    count: 0
  })
  const [loading, setLoading] = useState(true)

  const fetchCounts = useCallback(async () => {
    if (!user) {
      setCounts({ count: 0 })
      setLoading(false)
      return
    }

    const now = Date.now()
    if (reminderNotificationCache.data && (now - reminderNotificationCache.timestamp) < CACHE_DURATION) {
      setCounts(reminderNotificationCache.data)
      setLoading(false)
      return
    }

    try {
      const { data, error } = await supabase.rpc('get_reminder_notification_counts', {
        p_user_id: user.id
      })

      if (error) throw error

      const result = data && data.length > 0 ? data[0] : {
        pending_reminders: 0
      }

      const newCounts: ReminderNotificationCounts = {
        count: result.pending_reminders || 0
      }

      reminderNotificationCache = {
        data: newCounts,
        timestamp: now
      }

      setCounts(newCounts)
    } catch (error) {
      console.error('Error fetching reminder notification counts:', error)
      setCounts({ count: 0 })
    } finally {
      setLoading(false)
    }
  }, [user])

  const invalidateCache = useCallback(() => {
    reminderNotificationCache.timestamp = 0
    fetchCounts()
  }, [fetchCounts])

  useEffect(() => {
    fetchCounts()

    let reminderSubscription: ReturnType<typeof supabase.channel> | null = null

    if (user) {
      console.log('[Reminder Realtime] Initializing reminder_notifications subscription for user:', user.id)

      const handleReminderChange = () => {
        console.log('[Reminder Realtime] Reminder notification change received')
        reminderNotificationCache.timestamp = 0
        fetchCounts()
      }

      reminderSubscription = supabase
        .channel(`reminder-notifications-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'reminder_notifications',
            filter: `user_id=eq.${user.id}`
          },
          handleReminderChange
        )
        .subscribe((status, err) => {
          console.log('[Reminder Realtime] Subscription status changed:', status)
          if (err) {
            console.error('[Reminder Realtime] Subscription error:', err)
          }
          if (status === 'SUBSCRIBED') {
            console.log('[Reminder Realtime] Successfully subscribed to reminder_notifications changes!')
          }
        })
    }

    const interval = setInterval(() => {
      fetchCounts()
    }, 300000)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        reminderNotificationCache.timestamp = 0
        fetchCounts()
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      if (reminderSubscription) {
        console.log('[Reminder Realtime] Cleaning up reminder_notifications subscription')
        supabase.removeChannel(reminderSubscription)
      }
      clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [fetchCounts, user])

  const invalidateNotifications = useCallback(() => {
    invalidateCache()
  }, [invalidateCache])

  return (
    <ReminderNotificationsContext.Provider value={{ counts, loading, refresh: invalidateCache, invalidateNotifications }}>
      {children}
    </ReminderNotificationsContext.Provider>
  )
}

export const useReminderNotificationsContext = () => {
  const context = useContext(ReminderNotificationsContext)
  if (!context) {
    throw new Error('useReminderNotificationsContext must be used within ReminderNotificationsProvider')
  }
  return context
}
