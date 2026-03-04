import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Calendar,
  Clock,
  User,
  Tag,
  Scissors,
  CheckCircle,
  XCircle,
  AlertCircle,
  Info,
  Search,
  UserCheck,
  ArrowLeft,
  MessageCircle,
  Send
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { useAgendaNotificationsContext } from '../../contexts/AgendaNotificationsContext'
import { formatLocalDate, formatDateForDisplay, hasTimeConflict, addMinutesToTime } from '../../utils/timeUtils'
import { safeNumber } from '../../utils/numberUtils'

interface Appointment {
  id: string
  client_name: string
  date: string
  start_time: string
  end_time: string
  category: string
  professional_name: string
  professional_id: string | null
  service_id: string | null
  service_revenue_price: number | null
  discount_value: number
  services?: {
    name: string
  } | null
  requires_confirmation: boolean
  status: string
  appointment_services?: Array<{
    id: string
    service_id: string
    service_name: string
    category: string
    unit_price: number
    duration_minutes: number
    professional_id: string | null
    position: number
  }>
  reminder_status?: string | null
  reminder_sent_at?: string | null
}

export const AgendaPendentes: React.FC = () => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { invalidateNotifications } = useAgendaNotificationsContext()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [filteredAppointments, setFilteredAppointments] = useState<Appointment[]>([])
  const [staffMembers, setStaffMembers] = useState<{ id: string; nome: string }[]>([])
  const [assignedProfessionals, setAssignedProfessionals] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [professionalFilter, setProfessionalFilter] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const fetchPendingAppointments = async () => {
    if (!user) {
      setLoading(false)
      return
    }

    setLoading(true)
    setErrorMessage('')
    try {
      // Fetch active staff members for assignment dropdown
      const { data: staffData, error: staffError } = await supabase
        .from('staff')
        .select('id, nome')
        .eq('user_id', user.id)
        .eq('ativo', true)
        .order('nome', { ascending: true })

      if (staffError) throw staffError
      setStaffMembers(staffData || [])

      // Fetch pending appointments
      const { data, error } = await supabase
        .from('appointments')
        .select(`
          id,
          client_name,
          date,
          start_time,
          end_time,
          category,
          professional_name,
          professional_id,
          service_id,
          service_revenue_price,
          discount_value,
          services (
            name
          ),
          appointment_services(
            id,
            service_id,
            service_name,
            category,
            unit_price,
            duration_minutes,
            professional_id,
            position
          ),
          requires_confirmation,
          status
        `)
        .eq('user_id', user.id)
        .eq('requires_confirmation', true)
        .order('date', { ascending: true })
        .order('start_time', { ascending: true })

      if (error) throw error

      const appointmentIds = (data || []).map(apt => apt.id)

      let remindersMap = new Map<string, { status: string; sent_at: string | null }>()

      if (appointmentIds.length > 0) {
        const { data: remindersData, error: remindersError } = await supabase
          .from('reminder_notifications')
          .select('appointment_id, status, sent_at')
          .eq('user_id', user.id)
          .in('appointment_id', appointmentIds)
          .order('created_at', { ascending: false })

        if (!remindersError && remindersData) {
          remindersData.forEach(reminder => {
            if (!remindersMap.has(reminder.appointment_id)) {
              remindersMap.set(reminder.appointment_id, {
                status: reminder.status,
                sent_at: reminder.sent_at
              })
            }
          })
        }
      }

      const appointmentsWithDefaults = (data || []).map(apt => {
        const reminder = remindersMap.get(apt.id)
        return {
          ...apt,
          appointment_services: apt.appointment_services || [],
          reminder_status: reminder?.status || null,
          reminder_sent_at: reminder?.sent_at || null
        }
      })
      setAppointments(appointmentsWithDefaults)
      setFilteredAppointments(appointmentsWithDefaults)
    } catch (error: any) {
      console.error('Erro ao buscar agendamentos pendentes:', error)
      setErrorMessage('Erro ao carregar agendamentos pendentes: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchPendingAppointments()
  }, [user])

  useEffect(() => {
    let tempAppointments = appointments

    if (searchTerm) {
      tempAppointments = tempAppointments.filter(apt =>
        apt.client_name.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    if (professionalFilter) {
      tempAppointments = tempAppointments.filter(apt =>
        apt.professional_name.toLowerCase().includes(professionalFilter.toLowerCase())
      )
    }

    setFilteredAppointments(tempAppointments)
  }, [searchTerm, professionalFilter, appointments])

  const showSuccessMessage = (message: string) => {
    setSuccessMessage(message)
    setTimeout(() => setSuccessMessage(''), 3000)
  }

  const handleProfessionalAssignment = (appointmentId: string, professionalId: string) => {
    setAssignedProfessionals(prev => ({
      ...prev,
      [appointmentId]: professionalId
    }))
    setErrorMessage('') // Clear any previous errors
  }

  const handleApproveAppointment = async (appointment: Appointment) => {
    setErrorMessage('')
    setSuccessMessage('')
    try {
      // Check if professional is assigned
      let finalProfessionalId = appointment.professional_id
      let finalProfessionalName = appointment.professional_name

      // If no professional assigned, check if one was selected in the dropdown
      if (!finalProfessionalId) {
        const assignedProfessionalId = assignedProfessionals[appointment.id]
        if (!assignedProfessionalId) {
          setErrorMessage('Selecione um profissional para aprovar este agendamento.')
          return
        }
        
        const assignedProfessional = staffMembers.find(s => s.id === assignedProfessionalId)
        if (!assignedProfessional) {
          setErrorMessage('Profissional selecionado não encontrado.')
          return
        }
        
        finalProfessionalId = assignedProfessionalId
        finalProfessionalName = assignedProfessional.nome
      }

      // Calculate total duration and end time
      const totalDuration = appointment.appointment_services && appointment.appointment_services.length > 0
        ? appointment.appointment_services.reduce((total, service) => total + safeNumber(service.duration_minutes), 0)
        : 30 // Default duration if no services
      
      const calculatedEndTime = addMinutesToTime(appointment.start_time, totalDuration)

      // Check for time conflicts (warning only, don't block approval)
      // Allow overlaps for internal staff approvals
      const hasConflict = await hasTimeConflict({
        userId: user!.id,
        professionalId: finalProfessionalId,
        date: appointment.date,
        startTime: appointment.start_time,
        endTime: calculatedEndTime,
        ignoreAppointmentId: appointment.id,
        allowOverlap: true
      })

      if (hasConflict) {
        // Show warning but don't block approval
        setErrorMessage(`⚠️ Aviso: Este agendamento conflita com outro horário para ${finalProfessionalName}. Agendamento aprovado mesmo assim.`)
      }

      // Approve appointment and assign professional if needed
      const updateData: any = { 
        requires_confirmation: false,
        status: 'pendente' // Set status to pendente after approval
      }
      
      if (!appointment.professional_id) {
        updateData.professional_id = finalProfessionalId
        updateData.professional_name = finalProfessionalName
      }

      const { error } = await supabase
        .from('appointments')
        .update(updateData)
        .eq('id', appointment.id)

      if (error) throw error

      // Clear the assigned professional from local state
      setAssignedProfessionals(prev => {
        const updated = { ...prev }
        delete updated[appointment.id]
        return updated
      })

      showSuccessMessage(`Agendamento aprovado${!appointment.professional_id ? ` e atribuído a ${finalProfessionalName}` : ''} com sucesso!`)
      fetchPendingAppointments() // Re-fetch to update the list
      invalidateNotifications()
    } catch (error: any) {
      console.error('Erro ao aprovar agendamento:', error)
      setErrorMessage('Erro ao aprovar agendamento: ' + error.message)
    }
  }

  const handleRejectAppointment = async (appointment: Appointment) => {
    const confirmMessage = `Tem certeza que deseja recusar o agendamento de ${appointment.client_name} em ${formatDateForDisplay(new Date(appointment.date))} às ${appointment.start_time}?`
    if (window.confirm(confirmMessage)) {
      setErrorMessage('')
      setSuccessMessage('')
      try {
        const { error } = await supabase
          .from('appointments')
          .delete()
          .eq('id', appointment.id)

        if (error) throw error

        showSuccessMessage('Agendamento recusado com sucesso!')
        fetchPendingAppointments() // Re-fetch to update the list
        invalidateNotifications()
      } catch (error: any) {
        console.error('Erro ao recusar agendamento:', error)
        setErrorMessage('Erro ao recusar agendamento: ' + error.message)
      }
    }
  }

  const getServiceDisplayName = (apt: Appointment) => {
    // Use appointment_services if available, fallback to legacy fields
    if (apt.appointment_services && apt.appointment_services.length > 0) {
      if (apt.appointment_services.length === 1) {
        return apt.appointment_services[0].service_name
      } else {
        return `${apt.appointment_services[0].service_name} +${apt.appointment_services.length - 1}`
      }
    } else if (apt.service_id && apt.services?.name) {
      return apt.services.name
    }
    // If service_id is null, show category
    return apt.category
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Agendamentos Pendentes</h1>
          <p className="mt-2 text-gray-600">Gerencie agendamentos que aguardam sua aprovação</p>
        </div>
        <Button onClick={() => navigate('/app/agenda')} variant="outline">
          <ArrowLeft className="h-4 w-4 mr-2" /> Voltar para Agenda
        </Button>
      </div>

      {/* Messages */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded-lg">
          {successMessage}
        </div>
      )}
      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {errorMessage}
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          label="Buscar por Cliente"
          type="text"
          placeholder="Nome do cliente..."
          value={searchTerm ?? ''}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <Input
          label="Buscar por Profissional"
          type="text"
          placeholder="Nome do profissional..."
          value={professionalFilter ?? ''}
          onChange={(e) => setProfessionalFilter(e.target.value)}
        />
      </div>

      {/* Appointments List */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <span className="ml-3 text-gray-600">Carregando agendamentos pendentes...</span>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-12">
              <CheckCircle className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum agendamento aguardando aprovação</h3>
              <p className="text-gray-500 mb-6">
                Todos os agendamentos públicos foram aprovados ou não há agendamentos pendentes no momento.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Data
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Horário
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Cliente
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Profissional
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Serviços
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Lembrete
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredAppointments.map((apt) => (
                  <tr key={apt.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {formatDateForDisplay(new Date(apt.date))}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {apt.start_time.slice(0, 5)} - {apt.end_time.slice(0, 5)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <User className="h-4 w-4 text-gray-400 mr-2" />
                        <div className="text-sm font-medium text-gray-900">{apt.client_name}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <UserCheck className="h-4 w-4 text-gray-400 mr-2" />
                        <div className="text-sm text-gray-900">
                          {apt.professional_id ? (
                            apt.professional_name
                          ) : (
                            <div className="flex items-center space-x-2">
                              <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-orange-100 text-orange-800">
                                Sem profissional
                              </span>
                              <select
                                value={assignedProfessionals[apt.id] || ''}
                                onChange={(e) => handleProfessionalAssignment(apt.id, e.target.value)}
                                className="text-xs border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-1 focus:ring-purple-500"
                              >
                                <option value="">Atribuir profissional</option>
                                {staffMembers.map((staff) => (
                                  <option key={staff.id} value={staff.id}>
                                    {staff.nome}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center">
                        <Scissors className="h-4 w-4 text-gray-400 mr-2" />
                        <div className="text-sm text-gray-900">{getServiceDisplayName(apt)}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {apt.reminder_status ? (
                        <div className="flex items-center gap-2">
                          {apt.reminder_status === 'sent' && <Send className="h-4 w-4 text-blue-500" />}
                          {apt.reminder_status === 'confirmed' && <CheckCircle className="h-4 w-4 text-green-500" />}
                          {apt.reminder_status === 'pending' && <Clock className="h-4 w-4 text-yellow-500" />}
                          {apt.reminder_status === 'failed' && <XCircle className="h-4 w-4 text-red-500" />}
                          <span className={`text-xs font-semibold ${
                            apt.reminder_status === 'sent' ? 'text-blue-600' :
                            apt.reminder_status === 'confirmed' ? 'text-green-600' :
                            apt.reminder_status === 'pending' ? 'text-yellow-600' :
                            'text-red-600'
                          }`}>
                            {apt.reminder_status === 'sent' ? 'Enviado' :
                             apt.reminder_status === 'confirmed' ? 'Confirmado' :
                             apt.reminder_status === 'pending' ? 'Pendente' :
                             'Falha'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400 flex items-center gap-1">
                          <MessageCircle className="h-3 w-3" />
                          Sem lembrete
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end space-x-2">
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleApproveAppointment(apt)}
                          className="flex items-center space-x-1"
                        >
                          <CheckCircle className="h-3 w-3" />
                          <span>Aprovar</span>
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleRejectAppointment(apt)}
                          className="flex items-center space-x-1"
                        >
                          <XCircle className="h-3 w-3" />
                          <span>Recusar</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}