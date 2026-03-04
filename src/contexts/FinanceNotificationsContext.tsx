import React, { createContext, useContext, useCallback, useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './AuthContext'

export interface FinanceNotificationCounts {
  expensesThisWeek: number
  expensesOverdue: number
  fixedCostsThisWeek: number
  fixedCostsOverdue: number
  totalExpenses: number
  totalFixedCosts: number
  totalFinance: number
}

interface FinanceNotificationsContextType {
  counts: FinanceNotificationCounts
  loading: boolean
  refresh: () => void
  invalidateNotifications: () => void
}

const FinanceNotificationsContext = createContext<FinanceNotificationsContextType | undefined>(undefined)

let notificationCache: {
  data: FinanceNotificationCounts | null
  timestamp: number
} = {
  data: null,
  timestamp: 0
}

const CACHE_DURATION = 30000

export const FinanceNotificationsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth()
  const [counts, setCounts] = useState<FinanceNotificationCounts>({
    expensesThisWeek: 0,
    expensesOverdue: 0,
    fixedCostsThisWeek: 0,
    fixedCostsOverdue: 0,
    totalExpenses: 0,
    totalFixedCosts: 0,
    totalFinance: 0
  })
  const [loading, setLoading] = useState(true)

  const fetchCounts = useCallback(async () => {
    if (!user) {
      setCounts({
        expensesThisWeek: 0,
        expensesOverdue: 0,
        fixedCostsThisWeek: 0,
        fixedCostsOverdue: 0,
        totalExpenses: 0,
        totalFixedCosts: 0,
        totalFinance: 0
      })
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

      const { data, error } = await supabase.rpc('get_finance_notification_counts', {
        p_user_id: user.id,
        p_today: today
      })

      if (error) throw error

      const result = data && data.length > 0 ? data[0] : {
        expenses_this_week: 0,
        expenses_overdue: 0,
        fixed_costs_this_week: 0,
        fixed_costs_overdue: 0
      }

      const totalExpenses = (result.expenses_this_week || 0) + (result.expenses_overdue || 0)
      const totalFixedCosts = (result.fixed_costs_this_week || 0) + (result.fixed_costs_overdue || 0)
      const totalFinance = totalExpenses + totalFixedCosts

      const newCounts: FinanceNotificationCounts = {
        expensesThisWeek: result.expenses_this_week || 0,
        expensesOverdue: result.expenses_overdue || 0,
        fixedCostsThisWeek: result.fixed_costs_this_week || 0,
        fixedCostsOverdue: result.fixed_costs_overdue || 0,
        totalExpenses,
        totalFixedCosts,
        totalFinance
      }

      notificationCache = {
        data: newCounts,
        timestamp: now
      }

      setCounts(newCounts)
    } catch (error) {
      console.error('Error fetching finance notification counts:', error)
      setCounts({
        expensesThisWeek: 0,
        expensesOverdue: 0,
        fixedCostsThisWeek: 0,
        fixedCostsOverdue: 0,
        totalExpenses: 0,
        totalFixedCosts: 0,
        totalFinance: 0
      })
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

    let purchasesSubscription: ReturnType<typeof supabase.channel> | null = null
    let fixedCostsSubscription: ReturnType<typeof supabase.channel> | null = null

    if (user) {
      console.log('[Finance Realtime Context] Initializing subscriptions for user:', user.id)

      const handlePurchaseChange = () => {
        console.log('[Finance Realtime Context] Purchase change received')
        notificationCache.timestamp = 0
        fetchCounts()
      }

      const handleFixedCostChange = () => {
        console.log('[Finance Realtime Context] Fixed cost change received')
        notificationCache.timestamp = 0
        fetchCounts()
      }

      purchasesSubscription = supabase
        .channel(`product-purchases-notifications-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'product_purchases',
            filter: `user_id=eq.${user.id}`
          },
          handlePurchaseChange
        )
        .subscribe((status, err) => {
          console.log('[Finance Realtime Context] Product purchases subscription status:', status)
          if (err) {
            console.error('[Finance Realtime Context] Product purchases subscription error:', err)
          }
        })

      fixedCostsSubscription = supabase
        .channel(`monthly-fixed-costs-notifications-${user.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'monthly_fixed_costs',
            filter: `user_id=eq.${user.id}`
          },
          handleFixedCostChange
        )
        .subscribe((status, err) => {
          console.log('[Finance Realtime Context] Fixed costs subscription status:', status)
          if (err) {
            console.error('[Finance Realtime Context] Fixed costs subscription error:', err)
          }
        })

      console.log('[Finance Realtime Context] Subscriptions setup complete')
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
      if (purchasesSubscription) {
        console.log('[Finance Realtime Context] Cleaning up purchases subscription')
        supabase.removeChannel(purchasesSubscription)
      }
      if (fixedCostsSubscription) {
        console.log('[Finance Realtime Context] Cleaning up fixed costs subscription')
        supabase.removeChannel(fixedCostsSubscription)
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
    <FinanceNotificationsContext.Provider value={{ counts, loading, refresh: invalidateCache, invalidateNotifications }}>
      {children}
    </FinanceNotificationsContext.Provider>
  )
}

export const useFinanceNotificationsContext = () => {
  const context = useContext(FinanceNotificationsContext)
  if (!context) {
    throw new Error('useFinanceNotificationsContext must be used within FinanceNotificationsProvider')
  }
  return context
}
