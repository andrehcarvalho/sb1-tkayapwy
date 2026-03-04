import React, { createContext, useContext, useCallback, useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

export interface AgendaNotificationCounts {
  todayPending: number
  awaitingApproval: number
  pastPending: number
  total: number
}

interface AgendaNotificationsContextType {
  counts: AgendaNotificationCounts
  loading: boolean
  refresh: () => void
  invalidateNotifications: () => void
}

const AgendaNotificationsContext = createContext<AgendaNotificationsContextType | undefined>(undefined)

let notificationCache: {
  data: AgendaNotificationCounts | null
  timestamp: number
} = {
  data: null,
  timestamp: 0
}

const CACHE_DURATION = 30000

export const AgendaNotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()
  const [counts, setCounts] = useState<AgendaNotificationCounts>({
    todayPending: 0,
    awaitingApproval: 0,
    pastPending: 0,
    total: 0
  })
  const [loading, setLoading] = useState(true)

  const fetchCounts = useCallback(async () => {
    if (!user) {
      setCounts({ todayPending: 0, awaitingApproval: 0, pastPending: 0, total: 0 })
      setLoading(false)
      return
    }

    const now = Date.now()
    if (notificationCache.data && (now - notificationCache.timestamp) < CACHE_DURATION) {
      setCounts(notificationCache.data)
      setLoading(false)
      return
    }

    try {
      const today = new Date().toISOString().split('T')[0]

      const { data, error } = await supabase.rpc('get_agenda_notification_counts', {
        p_user_id: user.id,
        p_today: today
      })

      if (error) throw error

      const result = data && data.length > 0 ? data[0] : {
        today_pending: 0,
        awaiting_approval: 0,
        past_pending: 0
      }

      const newCounts: AgendaNotificationCounts = {
        todayPending: result.today_pending || 0,
        awaitingApproval: result.awaiting_approval || 0,
        pastPending: result.past_pending || 0,
        total: (result.today_pending || 0) + (result.awaiting_approval || 0) + (result.past_pending || 0)
      }

      notificationCache = {
        data: newCounts,
        timestamp: now
      }

      setCounts(newCounts)
    } catch (error) {
      console.error('Error fetching agenda notification counts:', error)
      setCounts({ todayPending: 0, awaitingApproval: 0, pastPending: 0, total: 0 })
    } finally {
      setLoading(false)
    }
  }, [user])

  const invalidateCache = useCallback(() => {
    notificationCache.timestamp = 0
    fetchCounts()
  }, [fetchCounts])

  useEffect(() => {
    fetchCounts()

    // Setup Supabase Realtime subscription for appointments table - ONLY ONE SUBSCRIPTION
    let appointmentsSubscription: ReturnType<typeof supabase.channel> | null = null

    if (user) {
      console.log('[Realtime Context] Initializing SINGLE appointments subscription for user:', user.id)

      const handleAppointmentChange = () => {
        console.log('[Realtime Context] ✅ Appointment change received')
        notificationCache.timestamp = 0
        fetchCounts()
      }

      appointmentsSubscription = supabase
        .channel(`appointments-notifications-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'appointments',
            filter: `user_id=eq.${user.id}`
          },
          handleAppointmentChange
        )
        .subscribe((status, err) => {
          console.log('[Realtime Context] Subscription status changed:', status)
          if (err) {
            console.error('[Realtime Context] ❌ Subscription error:', err)
          }
          if (status === 'SUBSCRIBED') {
            console.log('[Realtime Context] ✅ Successfully subscribed to appointments changes!')
          } else if (status === 'CHANNEL_ERROR') {
            console.error('[Realtime Context] ❌ Channel error - check if Realtime is enabled for appointments table')
          } else if (status === 'TIMED_OUT') {
            console.error('[Realtime Context] ❌ Subscription timed out')
          }
        })

      console.log('[Realtime Context] Subscription setup complete, waiting for SUBSCRIBED status...')
    }

    // Polling as fallback (reduced from 60s to 5min)
    const interval = setInterval(() => {
      fetchCounts()
    }, 300000)

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        notificationCache.timestamp = 0
        fetchCounts()
      }
    }

    const checkMidnight = () => {
      const now = new Date()
      const midnight = new Date(now)
      midnight.setHours(24, 0, 0, 0)
      const msUntilMidnight = midnight.getTime() - now.getTime()

      const midnightTimer = setTimeout(() => {
        notificationCache.timestamp = 0
        fetchCounts()
        setInterval(() => {
          notificationCache.timestamp = 0
          fetchCounts()
        }, 86400000)
      }, msUntilMidnight)

      return midnightTimer
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    const midnightTimer = checkMidnight()

    return () => {
      if (appointmentsSubscription) {
        console.log('[Realtime Context] Cleaning up SINGLE appointments subscription')
        supabase.removeChannel(appointmentsSubscription)
      }
      clearInterval(interval)
      clearTimeout(midnightTimer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [fetchCounts, user])

  const invalidateNotifications = useCallback(() => {
    invalidateCache()
  }, [invalidateCache])

  return (
    <AgendaNotificationsContext.Provider value={{ counts, loading, refresh: invalidateCache, invalidateNotifications }}>
      {children}
    </AgendaNotificationsContext.Provider>
  )
}

export const useAgendaNotificationsContext = () => {
  const context = useContext(AgendaNotificationsContext)
  if (!context) {
    throw new Error('useAgendaNotificationsContext must be used within AgendaNotificationsProvider')
  }
  return context
}
