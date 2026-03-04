import React, { useState, useEffect } from 'react'
import { MessageCircle, Send, CheckCircle, AlertCircle, Phone, Calendar, User, RefreshCw, Eye, EyeOff } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { useReminderNotifications } from '../../hooks/useReminderNotifications'
import { formatPhoneNumberForDisplay } from '../../utils/phoneUtils'
import { formatDateForDisplay, toDate } from '../../utils/timeUtils'
import { openWhatsApp } from '../../utils/linkUtils'

interface EligibleAppointment {
  appointment_id: string
  client_id: string | null
  client_name: string
  client_phone: string
  client_phone_country: string
  appointment_date: string
  appointment_time: string
  professional_name: string
  services_summary: string
  requires_confirmation: boolean
  status: string
  has_reminder: boolean
  reminder_status: string | null
  reminder_sent_at: string | null
}

interface Reminder {
  id: string
  appointment_id: string
  client_phone: string
  client_phone_country: string
  status: string
  sent_at: string | null
  confirmed_at: string | null
  message_text: string
  created_at: string
}

export const Lembretes: React.FC = () => {
  const { user } = useAuth()
  const { invalidateNotifications } = useReminderNotifications()
  const [appointments, setAppointments] = useState<EligibleAppointment[]>([])
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedAppointment, setSelectedAppointment] = useState<EligibleAppointment | null>(null)
  const [previewMessage, setPreviewMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [activeTab, setActiveTab] = useState<'eligible' | 'history'>('eligible')
  const [showConfirmed, setShowConfirmed] = useState(false)

  useEffect(() => {
    fetchData()
  }, [user])

  const fetchData = async () => {
    if (!user) return

    setLoading(true)
    try {
      const dateFrom = new Date().toISOString().split('T')[0]
      const dateTo = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]

      const { data: appointmentsData, error: appointmentsError } = await supabase
        .rpc('get_appointments_eligible_for_reminders', {
          p_user_id: user.id,
          p_date_from: dateFrom,
          p_date_to: dateTo
        })

      if (appointmentsError) throw appointmentsError
      setAppointments(appointmentsData || [])

      const { data: remindersData, error: remindersError } = await supabase
        .from('reminder_notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })
        .limit(100)

      if (remindersError) throw remindersError
      setReminders(remindersData || [])
    } catch (error: any) {
      console.error('Erro ao buscar dados:', error)
      setErrorMessage('Erro ao carregar dados: ' + error.message)
    } finally {
      setLoading(false)
      invalidateNotifications()
    }
  }

  const generateMessage = (appointment: EligibleAppointment): string => {
    return `Olá ${appointment.client_name}! Lembrando do seu agendamento em ${formatDateForDisplay(appointment.appointment_date)} às ${appointment.appointment_time} com ${appointment.professional_name}. Por favor, confirme sua presença respondendo SIM.`
  }

  const handleOpenCreateModal = (appointment: EligibleAppointment) => {
    setSelectedAppointment(appointment)
    setPreviewMessage(generateMessage(appointment))
  }

  const handleSendViaWhatsApp = async (appointment: EligibleAppointment) => {
    if (!user) return

    try {
      setSuccessMessage('')
      setErrorMessage('')

      if (!appointment.client_phone) {
        setErrorMessage('Cliente não possui telefone cadastrado.')
        return
      }

      const { data, error } = await supabase
        .rpc('create_reminder_for_appointment', {
          p_user_id: user.id,
          p_appointment_id: appointment.appointment_id
        })

      if (error) throw error

      const result = data?.[0]
      if (!result?.success) {
        setErrorMessage(result?.error_message || 'Erro ao criar lembrete')
        return
      }

      const reminderId = result.reminder_id
      const message = generateMessage(appointment)

      // Usa a função openWhatsApp que detecta automaticamente iOS PWA e usa deep link quando necessário
      openWhatsApp(appointment.client_phone, message)

      await supabase.rpc('mark_reminder_as_sent', {
        p_reminder_id: reminderId,
        p_user_id: user.id
      })

      setSuccessMessage('Lembrete criado e WhatsApp aberto!')
      setSelectedAppointment(null)
      fetchData()
    } catch (error: any) {
      console.error('Erro ao criar lembrete:', error)
      setErrorMessage('Erro ao criar lembrete: ' + error.message)
    }
  }

  const handleMarkAsConfirmed = async (reminderId: string) => {
    if (!user) return

    try {
      setSuccessMessage('')
      setErrorMessage('')

      const { error } = await supabase.rpc('mark_reminder_as_confirmed', {
        p_reminder_id: reminderId,
        p_user_id: user.id
      })

      if (error) throw error

      setSuccessMessage('Lembrete marcado como confirmado!')
      fetchData()
    } catch (error: any) {
      console.error('Erro ao marcar como confirmado:', error)
      setErrorMessage('Erro ao marcar como confirmado: ' + error.message)
    }
  }

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'pending':
        return <AlertCircle className="h-5 w-5 text-yellow-500" />
      case 'sent':
        return <Send className="h-5 w-5 text-blue-500" />
      case 'confirmed':
        return <CheckCircle className="h-5 w-5 text-green-500" />
      default:
        return <AlertCircle className="h-5 w-5 text-gray-500" />
    }
  }

  const getStatusText = (status: string) => {
    switch (status) {
      case 'pending':
        return 'Pendente'
      case 'sent':
        return 'Enviado'
      case 'confirmed':
        return 'Confirmado'
      default:
        return status
    }
  }

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800'
      case 'sent':
        return 'bg-blue-100 text-blue-800'
      case 'confirmed':
        return 'bg-green-100 text-green-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const appointmentsWithoutPhone = appointments.filter(a => !a.client_phone)
  const appointmentsWithPhone = appointments.filter(a => a.client_phone)
  const filteredReminders = showConfirmed
    ? reminders
    : reminders.filter(r => r.status !== 'confirmed')

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6" style={{ touchAction: 'pan-x pan-y' }}>
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-gray-900">Lembretes via WhatsApp</h1>
          <p className="mt-2 text-sm md:text-base text-gray-600">Envie lembretes manuais para seus agendamentos (próximos 7 dias)</p>
        </div>
        <Button onClick={fetchData} variant="outline" className="w-full md:w-auto">
          <RefreshCw className="h-4 w-4 mr-2" />
          Atualizar
        </Button>
      </div>

      {successMessage && (
        <div className="bg-green-50 border border-green-200 rounded-lg p-4 flex items-start gap-3">
          <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
          <p className="text-green-800">{successMessage}</p>
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
          <p className="text-red-800">{errorMessage}</p>
        </div>
      )}

      <div className="border-b border-gray-200">
        <nav className="flex gap-8">
          <button
            onClick={() => setActiveTab('eligible')}
            className={`pb-4 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'eligible'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Agendamentos ({appointmentsWithPhone.length})
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`pb-4 px-1 border-b-2 font-medium text-sm transition-colors ${
              activeTab === 'history'
                ? 'border-blue-500 text-blue-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            Histórico ({filteredReminders.length})
          </button>
        </nav>
      </div>

      {activeTab === 'eligible' && (
        <div className="space-y-6">
          {appointmentsWithoutPhone.length > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-yellow-600 flex-shrink-0 mt-0.5" />
                <div className="flex-1">
                  <h3 className="font-semibold text-yellow-900 mb-2">
                    {appointmentsWithoutPhone.length} agendamento(s) sem telefone
                  </h3>
                  <p className="text-sm text-yellow-800 mb-3">
                    Os seguintes clientes não possuem telefone cadastrado. Edite o cadastro para poder enviar lembretes.
                  </p>
                  <div className="space-y-2">
                    {appointmentsWithoutPhone.map(apt => (
                      <div key={apt.appointment_id} className="text-sm text-yellow-900">
                        {apt.client_name} - {formatDateForDisplay(apt.appointment_date)} às {apt.appointment_time}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {appointmentsWithPhone.length === 0 ? (
            <div className="text-center py-12">
              <MessageCircle className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Nenhum agendamento</h3>
              <p className="text-gray-600">
                Não há agendamentos nos próximos 7 dias.
              </p>
            </div>
          ) : (
            <>
              {/* Mobile view - Cards */}
              <div className="block md:hidden space-y-4">
                {appointmentsWithPhone.map(apt => (
                  <div key={apt.appointment_id} className="bg-white rounded-lg shadow p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <User className="h-5 w-5 text-gray-400 flex-shrink-0" />
                        <div>
                          <div className="font-medium text-gray-900">{apt.client_name}</div>
                          <div className="text-sm text-gray-500 flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {formatPhoneNumberForDisplay(apt.client_phone, apt.client_phone_country)}
                          </div>
                        </div>
                      </div>
                      {apt.has_reminder && (
                        <div className="flex items-center gap-1">
                          {getStatusIcon(apt.reminder_status || 'pending')}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2 text-sm">
                      <div className="flex items-center text-gray-700">
                        <Calendar className="h-4 w-4 mr-2 text-gray-400" />
                        {formatDateForDisplay(apt.appointment_date)} às {apt.appointment_time}
                      </div>
                      <div className="text-gray-700">
                        <span className="font-medium">Profissional:</span> {apt.professional_name}
                      </div>
                      <div className="text-gray-700">
                        <span className="font-medium">Serviços:</span> {apt.services_summary}
                      </div>
                    </div>

                    {apt.has_reminder && (
                      <div>
                        <span className={`inline-block px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadgeColor(apt.reminder_status || 'pending')}`}>
                          {getStatusText(apt.reminder_status || 'pending')}
                        </span>
                      </div>
                    )}

                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => handleOpenCreateModal(apt)}
                      disabled={apt.reminder_status === 'confirmed'}
                      className="w-full"
                    >
                      <MessageCircle className="h-4 w-4 mr-2" />
                      {apt.has_reminder ? 'Reenviar' : 'Enviar'}
                    </Button>
                  </div>
                ))}
              </div>

              {/* Desktop view - Table */}
              <div className="hidden md:block bg-white rounded-lg shadow overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Cliente
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Data/Hora
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Profissional
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Serviços
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Ação
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {appointmentsWithPhone.map(apt => (
                        <tr key={apt.appointment_id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <User className="h-5 w-5 text-gray-400 mr-2" />
                              <div>
                                <div className="text-sm font-medium text-gray-900">{apt.client_name}</div>
                                <div className="text-sm text-gray-500 flex items-center gap-1">
                                  <Phone className="h-3 w-3" />
                                  {formatPhoneNumberForDisplay(apt.client_phone, apt.client_phone_country)}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center text-sm text-gray-900">
                              <Calendar className="h-4 w-4 mr-2 text-gray-400" />
                              {formatDateForDisplay(apt.appointment_date)}
                            </div>
                            <div className="text-sm text-gray-500 ml-6">
                              {apt.appointment_time}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {apt.professional_name}
                          </td>
                          <td className="px-6 py-4 text-sm text-gray-900">
                            <div className="max-w-xs truncate">{apt.services_summary}</div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            {apt.has_reminder ? (
                              <div className="flex items-center gap-2">
                                {getStatusIcon(apt.reminder_status || 'pending')}
                                <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadgeColor(apt.reminder_status || 'pending')}`}>
                                  {getStatusText(apt.reminder_status || 'pending')}
                                </span>
                              </div>
                            ) : (
                              <span className="text-sm text-gray-500">-</span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                            <Button
                              size="sm"
                              variant="primary"
                              onClick={() => handleOpenCreateModal(apt)}
                              disabled={apt.reminder_status === 'confirmed'}
                            >
                              <MessageCircle className="h-4 w-4 mr-2" />
                              {apt.has_reminder ? 'Reenviar' : 'Enviar'}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === 'history' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              onClick={() => setShowConfirmed(!showConfirmed)}
              className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900"
            >
              {showConfirmed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              {showConfirmed ? 'Ocultar Confirmados' : 'Mostrar Confirmados'}
            </button>
          </div>

          {filteredReminders.length === 0 ? (
            <div className="text-center py-12">
              <MessageCircle className="h-16 w-16 text-gray-400 mx-auto mb-4" />
              <h3 className="text-lg font-semibold text-gray-900 mb-2">Nenhum lembrete</h3>
              <p className="text-gray-600">
                {showConfirmed
                  ? 'Você ainda não criou nenhum lembrete.'
                  : 'Não há lembretes pendentes ou enviados. Use o toggle acima para ver confirmados.'}
              </p>
            </div>
          ) : (
            filteredReminders.map(reminder => (
              <div key={reminder.id} className="bg-white rounded-lg shadow p-4 md:p-6">
                <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4 mb-4">
                  <div className="flex items-center gap-3">
                    {getStatusIcon(reminder.status)}
                    <div>
                      <span className={`px-2 py-1 text-xs font-semibold rounded-full ${getStatusBadgeColor(reminder.status)}`}>
                        {getStatusText(reminder.status)}
                      </span>
                      <p className="text-sm text-gray-500 mt-1">
                        Criado em {toDate(reminder.created_at).toLocaleString('pt-BR')}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {reminder.status === 'sent' && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleMarkAsConfirmed(reminder.id)}
                        className="w-full md:w-auto"
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Cliente Confirmou
                      </Button>
                    )}
                  </div>
                </div>
                <div className="bg-gray-50 rounded-lg p-4">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{reminder.message_text}</p>
                </div>
                <div className="mt-3 flex items-center gap-4 text-xs text-gray-500">
                  {reminder.sent_at && (
                    <span>Enviado: {toDate(reminder.sent_at).toLocaleString('pt-BR')}</span>
                  )}
                  {reminder.confirmed_at && (
                    <span className="text-green-600">
                      Confirmado: {toDate(reminder.confirmed_at).toLocaleString('pt-BR')}
                    </span>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {selectedAppointment && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[120]">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-[95%] sm:max-w-xl md:max-w-2xl">
            <div className="p-4 md:p-6 border-b border-gray-200">
              <h2 className="text-xl md:text-2xl font-bold text-gray-900">Enviar Lembrete</h2>
              <p className="text-sm md:text-base text-gray-600 mt-1">
                {selectedAppointment.client_name} - {formatDateForDisplay(selectedAppointment.appointment_date)} às {selectedAppointment.appointment_time}
              </p>
            </div>

            <div className="p-4 md:p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Preview da Mensagem
                </label>
                <div className="bg-gray-50 rounded-lg p-3 md:p-4 border border-gray-200">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap break-words">{previewMessage}</p>
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 md:p-4">
                <div className="flex items-start gap-3">
                  <MessageCircle className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-blue-800">
                    <p className="font-semibold mb-1">Como funciona:</p>
                    <ol className="list-decimal list-inside space-y-1">
                      <li>Clique em "Enviar via WhatsApp"</li>
                      <li>WhatsApp Web abrirá em nova aba com a mensagem pronta</li>
                      <li>Clique em enviar no WhatsApp</li>
                      <li>Use o botão "Cliente Confirmou" no histórico quando receber confirmação</li>
                    </ol>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 md:p-6 border-t border-gray-200 flex flex-col md:flex-row justify-end gap-3">
              <Button
                variant="outline"
                onClick={() => setSelectedAppointment(null)}
                className="w-full md:w-auto"
              >
                Cancelar
              </Button>
              <Button
                variant="primary"
                onClick={() => handleSendViaWhatsApp(selectedAppointment)}
                className="w-full md:w-auto"
              >
                <Send className="h-4 w-4 mr-2" />
                Enviar via WhatsApp
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
