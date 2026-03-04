import React, { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { SaleEditor } from '../../components/Sales/SaleEditor'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { Calendar, User } from 'lucide-react'

const Comanda: React.FC = () => {
  const { t } = useTranslation('common')
  const { appointmentId } = useParams<{ appointmentId: string }>()
  const { user } = useAuth()
  const [appointmentDetails, setAppointmentDetails] = useState<{ client_name: string; date: string; start_time: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchAppointmentDetails = async () => {
      if (!user || !appointmentId) {
        setLoading(false)
        return
      }
      try {
        const { data, error: fetchError } = await supabase
          .from('appointments')
          .select('client_name, date, start_time')
          .eq('id', appointmentId)
          .eq('user_id', user.id)
          .single()

        if (fetchError) throw fetchError
        setAppointmentDetails(data)
      } catch (err: any) {
        console.error('Error fetching appointment details:', err)
        setError(err.message || 'Erro ao carregar detalhes do agendamento.')
      } finally {
        setLoading(false)
      }
    }
    fetchAppointmentDetails()
  }, [user, appointmentId])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
        <span className="ml-3 text-gray-600">{t('actions.loading')}...</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
        {error}
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{t('agenda.ticket')}</h1>
          {appointmentDetails && (
            <p className="mt-2 text-gray-600 flex items-center space-x-2">
              <User className="h-5 w-5" />
              <span>{appointmentDetails.client_name}</span>
              <Calendar className="h-5 w-5 ml-4" />
              <span>{appointmentDetails.date} {appointmentDetails.start_time}</span>
            </p>
          )}
        </div>
      </div>
      {appointmentId && <SaleEditor mode="appointment" appointmentId={appointmentId} />}
    </div>
  )
}

export default Comanda
