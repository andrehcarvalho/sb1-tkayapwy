import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

export interface BirthdayMessage {
  id: string
  user_id: string
  client_id: string
  sent_at: string
  sent_year: number
  notes?: string
  created_at: string
}

export interface ClientWithBirthdayStatus {
  id: string
  name: string
  phone?: string
  email?: string
  birthday_day: number
  birthday_month: number
  message_sent: boolean
  sent_at?: string
  sent_notes?: string
  days_until_birthday: number
}

export const useBirthdayMessages = (lookbackDays: number = 7) => {
  const { user } = useAuth()
  const [clients, setClients] = useState<ClientWithBirthdayStatus[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchClientsWithStatus = useCallback(async () => {
    if (!user?.id) return

    try {
      setLoading(true)
      setError(null)

      const { data, error: fetchError } = await supabase.rpc(
        'get_clients_with_birthday_status',
        {
          p_user_id: user.id,
          p_lookback_days: lookbackDays
        }
      )

      if (fetchError) throw fetchError

      setClients(data || [])
    } catch (err) {
      console.error('Error fetching clients with birthday status:', err)
      setError(err instanceof Error ? err.message : 'Failed to fetch clients')
    } finally {
      setLoading(false)
    }
  }, [user?.id, lookbackDays])

  useEffect(() => {
    fetchClientsWithStatus()
  }, [fetchClientsWithStatus])

  const markAsSent = useCallback(
    async (clientId: string, notes?: string) => {
      if (!user?.id) return { success: false, error: 'User not authenticated' }

      try {
        const currentYear = new Date().getFullYear()

        const { error: insertError } = await supabase
          .from('birthday_messages')
          .insert({
            user_id: user.id,
            client_id: clientId,
            sent_year: currentYear,
            notes: notes || null,
            sent_at: new Date().toISOString()
          })

        if (insertError) throw insertError

        await fetchClientsWithStatus()
        return { success: true }
      } catch (err) {
        console.error('Error marking message as sent:', err)
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Failed to mark as sent'
        }
      }
    },
    [user?.id, fetchClientsWithStatus]
  )

  const unmarkAsSent = useCallback(
    async (clientId: string) => {
      if (!user?.id) return { success: false, error: 'User not authenticated' }

      try {
        const currentYear = new Date().getFullYear()

        const { error: deleteError } = await supabase
          .from('birthday_messages')
          .delete()
          .eq('user_id', user.id)
          .eq('client_id', clientId)
          .eq('sent_year', currentYear)

        if (deleteError) throw deleteError

        await fetchClientsWithStatus()
        return { success: true }
      } catch (err) {
        console.error('Error unmarking message:', err)
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Failed to unmark'
        }
      }
    },
    [user?.id, fetchClientsWithStatus]
  )

  const getHistory = useCallback(
    async (limit: number = 50, offset: number = 0) => {
      if (!user?.id) return { data: [], error: 'User not authenticated' }

      try {
        const currentYear = new Date().getFullYear()

        const { data, error: fetchError } = await supabase
          .from('birthday_messages')
          .select(
            `
            id,
            sent_at,
            sent_year,
            notes,
            clients (
              id,
              name
            )
          `
          )
          .eq('user_id', user.id)
          .eq('sent_year', currentYear)
          .order('sent_at', { ascending: false })
          .range(offset, offset + limit - 1)

        if (fetchError) throw fetchError

        return { data: data || [], error: null }
      } catch (err) {
        console.error('Error fetching history:', err)
        return {
          data: [],
          error: err instanceof Error ? err.message : 'Failed to fetch history'
        }
      }
    },
    [user?.id]
  )

  const deleteHistoryEntry = useCallback(
    async (messageId: string) => {
      if (!user?.id) return { success: false, error: 'User not authenticated' }

      try {
        const { error: deleteError } = await supabase
          .from('birthday_messages')
          .delete()
          .eq('id', messageId)
          .eq('user_id', user.id)

        if (deleteError) throw deleteError

        await fetchClientsWithStatus()
        return { success: true }
      } catch (err) {
        console.error('Error deleting history entry:', err)
        return {
          success: false,
          error: err instanceof Error ? err.message : 'Failed to delete entry'
        }
      }
    },
    [user?.id, fetchClientsWithStatus]
  )

  const getCounts = useCallback(() => {
    const today = clients.filter(c => c.days_until_birthday === 0)
    const lookback = clients.filter(
      c => c.days_until_birthday < 0 && c.days_until_birthday >= -lookbackDays
    )
    const thisWeek = clients.filter(c => c.days_until_birthday > 0 && c.days_until_birthday <= 7)
    const thisMonth = clients.filter(
      c => {
        const birthdayDate = new Date()
        birthdayDate.setMonth(c.birthday_month - 1)
        return birthdayDate.getMonth() === new Date().getMonth()
      }
    )

    return {
      today: {
        total: today.length,
        sent: today.filter(c => c.message_sent).length,
        pending: today.filter(c => !c.message_sent).length
      },
      lookback: {
        total: lookback.length,
        sent: lookback.filter(c => c.message_sent).length,
        pending: lookback.filter(c => !c.message_sent).length
      },
      thisWeek: {
        total: thisWeek.length,
        sent: thisWeek.filter(c => c.message_sent).length,
        pending: thisWeek.filter(c => !c.message_sent).length
      },
      thisMonth: {
        total: thisMonth.length,
        sent: thisMonth.filter(c => c.message_sent).length,
        pending: thisMonth.filter(c => !c.message_sent).length
      },
      allPending: clients.filter(c => !c.message_sent).length,
      allSent: clients.filter(c => c.message_sent).length
    }
  }, [clients, lookbackDays])

  return {
    clients,
    loading,
    error,
    markAsSent,
    unmarkAsSent,
    getHistory,
    deleteHistoryEntry,
    refresh: fetchClientsWithStatus,
    counts: getCounts()
  }
}
