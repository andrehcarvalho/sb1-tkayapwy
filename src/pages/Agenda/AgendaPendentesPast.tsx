import React, { useState, useEffect, useMemo, useCallback } from 'react'
import { Calendar, AlertCircle, CheckCircle } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '../../components/ui/Button'
import { AppointmentModal } from '../../components/Agenda/AppointmentModal'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { useAgendaNotificationsContext } from '../../contexts/AgendaNotificationsContext'
import { formatLocalDate, formatDateForDisplay } from '../../utils/timeUtils'
import { safeNumber } from '../../utils/numberUtils'
import { capitalizeWords } from '../../utils/stringUtils'

interface ServiceProductUsed {
  product_id: string
  product_name: string
  unit_of_measure: string
  quantity_used: number
  cost_per_unit: number
  total_cost: number
  control_type: 'per_attendance' | 'monthly'
}

interface Appointment {
  id?: string
  client_name: string
  category: string
  products_used: ServiceProductUsed[]
  cost: number
  professional_name: string
  professional_id: string | null
  payment_method: string
  start_time: string
  end_time: string
  date: string
  service_id?: string | null
  service_revenue_price?: number | null
  discount_value: number
  stock_updated?: boolean
  status: string
  requires_confirmation?: boolean
  created_at?: string
  professional_color?: string
  updated_at?: string
  services?: {
    name: string
  } | null
  appointment_services?: Array<{
    id: string
    service_id: string
    service_name: string
    category: string
    unit_price: number
    duration_minutes: number
    professional_id: string | null
    position: number
    commission_percent?: number | null
    commission_amount?: number | null
    products_used?: ServiceProductUsed[]
  }>
}

const buildAppointmentsPayload = (
  appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>,
  extras?: Record<string, any>
) => {
  return {
    client_name: appointmentData.client_name,
    client_id: appointmentData.client_id || null,
    category: appointmentData.category,
    products_used: appointmentData.products_used,
    cost: appointmentData.cost,
    professional_name: appointmentData.professional_name,
    professional_id: appointmentData.professional_id,
    payment_method: appointmentData.payment_method,
    start_time: appointmentData.start_time,
    end_time: appointmentData.end_time,
    date: appointmentData.date,
    service_id: appointmentData.service_id,
    service_revenue_price: appointmentData.service_revenue_price,
    discount_value: appointmentData.discount_value,
    stock_updated: appointmentData.stock_updated,
    status: appointmentData.status,
    requires_confirmation: appointmentData.requires_confirmation,
    ...(extras || {})
  }
}

const normalizeServicesForInsert = async (
  appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>,
  targetAppointmentId: string,
  userId: string
) => {
  if (appointmentData.appointment_services?.length) {
    return appointmentData.appointment_services.map(s => ({
      appointment_id: targetAppointmentId,
      service_id: s.service_id,
      service_name: s.service_name,
      category: s.category,
      unit_price: s.unit_price,
      duration_minutes: s.duration_minutes,
      professional_id: appointmentData.professional_id ?? null,
      position: s.position,
      commission_percent: s.commission_percent ?? null,
      commission_amount: s.commission_amount ?? null,
      products_used: s.products_used || []
    }))
  }
  return []
}

const getDaysAgo = (dateStr: string): number => {
  const appointmentDate = new Date(dateStr + 'T00:00:00')
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diffTime = today.getTime() - appointmentDate.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  return diffDays
}

const getUrgencyColor = (daysAgo: number): string => {
  if (daysAgo > 7) return 'bg-red-100 border-red-300 text-red-800'
  if (daysAgo >= 3) return 'bg-orange-100 border-orange-300 text-orange-800'
  return 'bg-yellow-100 border-yellow-300 text-yellow-800'
}

export const AgendaPendentesPast: React.FC = () => {
  const { user } = useAuth()
  const { t } = useTranslation('common')
  const { invalidateNotifications } = useAgendaNotificationsContext()
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>('')
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null)
  const [selectedProfessional, setSelectedProfessional] = useState<string>('all')
  const [searchTerm, setSearchTerm] = useState<string>('')
  const [professionals, setProfessionals] = useState<Array<{ id: string; nome: string }>>([])

  const fetchData = useCallback(async () => {
    if (!user) return

    setLoading(true)
    setError('')

    try {
      const today = formatLocalDate(new Date())

      const { data: staffData, error: staffError } = await supabase
        .from('staff')
        .select('id, nome, ativo')
        .eq('user_id', user.id)
        .eq('ativo', true)
        .order('nome', { ascending: true })

      if (staffError) throw staffError
      setProfessionals(staffData || [])

      const { data: appointmentsData, error: appointmentsError } = await supabase
        .from('appointments')
        .select(`
          id,
          client_name,
          category,
          products_used,
          cost,
          professional_name,
          professional_id,
          payment_method,
          start_time,
          end_time,
          date,
          service_id,
          service_revenue_price,
          discount_value,
          stock_updated,
          status,
          requires_confirmation,
          staff:professional_id(color),
          services:service_id(name)
        `)
        .eq('user_id', user.id)
        .in('status', ['pendente', 'confirmado'])
        .lt('date', today)
        .order('date', { ascending: true })
        .order('start_time', { ascending: true })

      if (appointmentsError) throw appointmentsError

      const ids = (appointmentsData ?? []).map(r => r.id)
      let servicesByApt: Record<string, any[]> = {}

      if (ids.length) {
        const { data: svcRows, error: svcErr } = await supabase
          .from('appointment_services')
          .select(`
            id,
            appointment_id,
            position,
            service_id,
            service_name,
            category,
            unit_price,
            duration_minutes,
            professional_id,
            commission_percent,
            commission_amount,
            products_used
          `)
          .in('appointment_id', ids)

        if (svcErr) throw svcErr

        servicesByApt = (svcRows ?? []).reduce((acc, s) => {
          (acc[s.appointment_id] ||= []).push(s)
          return acc
        }, {} as Record<string, any[]>)
      }

      const appointmentsWithDefaults = (appointmentsData || []).map(apt => ({
        ...apt,
        discount_value: apt.discount_value || 0,
        appointment_services: servicesByApt[apt.id] || [],
        professional_color: apt.staff?.color || '#9333ea'
      }))

      setAppointments(appointmentsWithDefaults)

    } catch (error: any) {
      console.error('Erro ao buscar agendamentos não finalizados do passado:', error)
      setError('Erro ao carregar dados: ' + error.message)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const filteredAppointments = useMemo(() => {
    return appointments.filter(apt => {
      const matchesProfessional = selectedProfessional === 'all' || apt.professional_id === selectedProfessional
      const matchesSearch = searchTerm === '' ||
        apt.client_name.toLowerCase().includes(searchTerm.toLowerCase())
      return matchesProfessional && matchesSearch
    })
  }, [appointments, selectedProfessional, searchTerm])

  const getServiceLabel = (appointment: Appointment) => {
    if (appointment.appointment_services && appointment.appointment_services.length > 0) {
      if (appointment.appointment_services.length === 1) {
        return appointment.appointment_services[0].service_name
      } else {
        return `${appointment.appointment_services[0].service_name} +${appointment.appointment_services.length - 1}`
      }
    } else if (appointment.services?.name) {
      return appointment.services.name
    }
    if (appointment.category === 'Múltiplos Serviços') {
      return 'Múltiplos serviços'
    }
    return appointment.category
  }

  const openModal = useCallback((appointment: Appointment) => {
    setSelectedAppointment(appointment)
    setIsModalOpen(true)
  }, [])

  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setSelectedAppointment(null)
    fetchData()
  }, [fetchData])

  const handleUpdateAppointment = useCallback(async (id: string, appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>) => {
    if (!user) throw new Error('Usuário não autenticado')

    if (appointmentData.appointment_services) {
      const { error: deleteError } = await supabase
        .from('appointment_services')
        .delete()
        .eq('appointment_id', id)
      if (deleteError) {
        throw new Error('Erro ao atualizar serviços: ' + deleteError.message)
      }

      const appointmentServicesData = await normalizeServicesForInsert(
        appointmentData,
        id,
        user.id
      )

      if (appointmentServicesData.length) {
        const { error: servicesError } = await supabase
          .from('appointment_services')
          .insert(appointmentServicesData)
        if (servicesError) {
          throw new Error('Erro ao atualizar serviços: ' + servicesError.message)
        }
      }
    }

    const shouldProcessStock = selectedAppointment &&
                              !selectedAppointment.stock_updated &&
                              appointmentData.products_used &&
                              appointmentData.products_used.length > 0 &&
                              appointmentData.status === 'finalizado' &&
                              selectedAppointment.status !== 'finalizado'

    if (shouldProcessStock) {
      for (const product of appointmentData.products_used) {
        if (product.control_type === 'per_attendance' && safeNumber(product.quantity_used) > 0) {
          const { error: stockError } = await supabase.rpc('deduct_stock', {
            p_appointment_id: id,
            p_product_id: product.product_id,
            p_quantity_base: safeNumber(product.quantity_used),
            p_user_id: user.id
          })
          if (stockError) {
            throw new Error(`Erro na baixa de estoque do produto ${product.product_name}: ${stockError.message}`)
          }
        }
      }
    }

    const core = shouldProcessStock
      ? buildAppointmentsPayload(appointmentData, { stock_updated: true })
      : buildAppointmentsPayload(appointmentData)

    const updateData = {
      ...core,
      products_used: appointmentData.products_used || []
    }

    const { error: upErr } = await supabase
      .from('appointments')
      .update(updateData, { returning: 'minimal' })
      .eq('id', id)

    if (upErr) throw upErr

    await fetchData()
    invalidateNotifications()
  }, [user, fetchData, selectedAppointment, invalidateNotifications])

  const handleDeleteAppointment = useCallback(async (id: string) => {
    const { error } = await supabase
      .from('appointments')
      .delete()
      .eq('id', id)

    if (error) throw error

    await fetchData()
    invalidateNotifications()
  }, [fetchData, invalidateNotifications])

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Agendamentos Não Finalizados</h2>
          <p className="mt-1 text-gray-600">Agendamentos pendentes ou confirmados de datas anteriores que ainda precisam ser finalizados</p>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Buscar Cliente
            </label>
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Nome do cliente..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Filtrar por Profissional
            </label>
            <select
              value={selectedProfessional}
              onChange={(e) => setSelectedProfessional(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
            >
              <option value="all">Todos os Profissionais</option>
              {professionals.map(prof => (
                <option key={prof.id} value={prof.id}>
                  {capitalizeWords(prof.nome)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <span className="ml-3 text-gray-600">Carregando agendamentos...</span>
          </div>
        ) : filteredAppointments.length === 0 ? (
          <div className="text-center py-12">
            <CheckCircle className="h-16 w-16 mx-auto mb-4 text-green-400" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Nenhum agendamento não finalizado
            </h3>
            <p className="text-gray-500">
              Parabéns! Todos os agendamentos de datas anteriores foram finalizados.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {filteredAppointments.map((appointment) => {
              const daysAgo = getDaysAgo(appointment.date)
              const urgencyColor = getUrgencyColor(daysAgo)

              return (
                <div
                  key={appointment.id}
                  onClick={() => openModal(appointment)}
                  className="p-4 hover:bg-gray-50 cursor-pointer transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-medium border ${urgencyColor}`}>
                          <AlertCircle className="h-4 w-4 mr-1" />
                          Há {daysAgo} {daysAgo === 1 ? 'dia' : 'dias'}
                        </span>
                        {appointment.status === 'confirmado' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800 border border-blue-300">
                            Confirmado
                          </span>
                        )}
                        <span className="text-sm text-gray-500">
                          {formatDateForDisplay(new Date(appointment.date + 'T00:00:00'))}
                        </span>
                      </div>

                      <div className="flex items-center gap-4 flex-wrap">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-gray-400" />
                          <span className="text-sm font-medium text-gray-700">
                            {appointment.start_time.slice(0, 5)}
                          </span>
                        </div>

                        <div className="font-medium text-gray-900">
                          {capitalizeWords(appointment.client_name)}
                        </div>

                        <div className="text-sm text-purple-600">
                          {getServiceLabel(appointment)}
                        </div>

                        <div className="text-sm text-gray-600">
                          {appointment.professional_name}
                        </div>
                      </div>
                    </div>

                    <div
                      className="w-4 h-4 rounded-full flex-shrink-0 ml-4"
                      style={{ backgroundColor: appointment.professional_color }}
                      title={appointment.professional_name}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {isModalOpen && selectedAppointment && (
        <AppointmentModal
          isOpen={isModalOpen}
          onClose={closeModal}
          appointment={selectedAppointment}
          onUpdate={handleUpdateAppointment}
          onDelete={handleDeleteAppointment}
        />
      )}
    </div>
  )
}
