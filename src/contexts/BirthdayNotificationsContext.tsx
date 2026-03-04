import React, { createContext, useContext, useCallback, useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

export interface BirthdayNotificationCounts {
  pendingNext7Days: number
  pendingPast7Days: number
  total: number
}

interface BirthdayNotificationsContextType {
  counts: BirthdayNotificationCounts
  loading: boolean
  refresh: () => void
  invalidateNotifications: () => void
}

const BirthdayNotificationsContext = createContext<BirthdayNotificationsContextType | undefined>(undefined)

let notificationCache: {
  data: BirthdayNotificationCounts | null
  timestamp: number
} = {
  data: null,
  timestamp: 0
}

const CACHE_DURATION = 30000

export const BirthdayNotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()
  const [counts, setCounts] = useState<BirthdayNotificationCounts>({
    pendingNext7Days: 0,
    pendingPast7Days: 0,
    total: 0
  })
  const [loading, setLoading] = useState(true)

  const fetchCounts = useCallback(async () => {
    if (!user) {
      setCounts({ pendingNext7Days: 0, pendingPast7Days: 0, total: 0 })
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

      const { data, error } = await supabase.rpc('get_birthday_notification_counts', {
        p_user_id: user.id,
        p_today: today
      })

      if (error) throw error

      const result = data && data.length > 0 ? data[0] : {
        pending_next_7_days: 0,
        pending_past_7_days: 0
      }

      const newCounts: BirthdayNotificationCounts = {
        pendingNext7Days: result.pending_next_7_days || 0,
        pendingPast7Days: result.pending_past_7_days || 0,
        total: (result.pending_next_7_days || 0) + (result.pending_past_7_days || 0)
      }

      notificationCache = {
        data: newCounts,
        timestamp: now
      }

      setCounts(newCounts)
    } catch (error) {
      console.error('Error fetching birthday notification counts:', error)
      setCounts({ pendingNext7Days: 0, pendingPast7Days: 0, total: 0 })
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

    let birthdaySubscription: ReturnType<typeof supabase.channel> | null = null

    if (user) {
      const handleBirthdayChange = () => {
        notificationCache.timestamp = 0
        fetchCounts()
      }

      birthdaySubscription = supabase
        .channel(`birthday-notifications-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'birthday_messages',
            filter: `user_id=eq.${user.id}`
          },
          handleBirthdayChange
        )
        .subscribe()
    }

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
      if (birthdaySubscription) {
        supabase.removeChannel(birthdaySubscription)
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
    <BirthdayNotificationsContext.Provider value={{ counts, loading, refresh: invalidateCache, invalidateNotifications }}>
      {children}
    </BirthdayNotificationsContext.Provider>
  )
}

export const useBirthdayNotificationsContext = () => {
  const context = useContext(BirthdayNotificationsContext)
  if (!context) {
    throw new Error('useBirthdayNotificationsContext must be used within BirthdayNotificationsProvider')
  }
  return context
}
