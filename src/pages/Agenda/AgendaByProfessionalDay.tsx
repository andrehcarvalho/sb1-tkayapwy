import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react'
import { Calendar, Plus, ChevronLeft, ChevronRight, Clock, User, Tag, AlertCircle, Ban, Lock, Trash2, Edit, CheckCircle2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { DatePickerCalendar } from '../../components/ui/DatePickerCalendar'
import { AppointmentModal } from '../../components/Agenda/AppointmentModal'
import { StaffTimeOffModal } from '../../components/Agenda/StaffTimeOffModal'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { useAgendaNotificationsContext } from '../../contexts/AgendaNotificationsContext'
import { useFullscreen } from '../../contexts/FullscreenContext'
import { formatLocalDate, formatDateForDisplay, formatDateCompact } from '../../utils/timeUtils'
import { safeNumber, formatCurrency, safeFormatCurrency } from '../../utils/numberUtils'
import { hasTimeConflict, addMinutesToTime } from '../../utils/timeUtils'
import { capitalizeWords } from '../../utils/stringUtils'
import { HOURS, generateHours, timeToMinutes, getAppointmentsForSlot, getAppointmentPosition, computeOverlapLayoutForDay, OverlapInfo } from '../../utils/scheduleGrid'
import { darkenColor } from '../../utils/colorPalette_updated'

// Helper function to build payload with only valid appointments table columns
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
  // Já veio array de serviços? usa direto
  if (appointmentData.appointment_services?.length) {
    console.log('[normalizeServicesForInsert] Using appointment_services from form data')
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
      commission_amount:  s.commission_amount ?? null,
      products_used: s.products_used || []
    }))
  }
}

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
  professional_color?: string // Add professional color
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
    
    products_used?: Array<{
    product_id: string
    product_name: string
    unit_of_measure: string
    quantity_used: number
    cost_per_unit: number
    total_cost: number
    control_type: 'per_attendance' | 'monthly'
    }>
  }>
}

interface StaffMember {
  id: string
  nome: string
  ativo: boolean
}

interface StaffTimeOffBlock {
  id: string
  staff_id: string
  starts_at: string
  ends_at: string
  reason: string | null
}

export const AgendaByProfessionalDay: React.FC = () => {
  console.log('[DayView][HOOKS] mounted')

  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation('common')
  const { isFullscreen } = useFullscreen()
  const { invalidateNotifications } = useAgendaNotificationsContext()

  // All useState hooks
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date())
  const country = profile?.country || 'BR'
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [appointmentsByProfessional, setAppointmentsByProfessional] = useState<Record<string, Appointment[]>>({})
  const [timeOffBlocks, setTimeOffBlocks] = useState<StaffTimeOffBlock[]>([])
  const [loading, setLoading] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null)
  const [modalDate, setModalDate] = useState<string>('')
  const [modalTime, setModalTime] = useState<string>('')
  const [modalProfessionalId, setModalProfessionalId] = useState<string>('')
  const [isTimeOffModalOpen, setIsTimeOffModalOpen] = useState(false)
  const [editingTimeOff, setEditingTimeOff] = useState<StaffTimeOffBlock | null>(null)
  const [timeOffModalDefaults, setTimeOffModalDefaults] = useState<{
    date?: string
    time?: string
    professionalId?: string
  }>({})
  const [error, setError] = useState<string>('')
  const [displayHours, setDisplayHours] = useState<string[]>(HOURS)

  // All useMemo hooks - always called unconditionally
  const memoizedInitialValues = useMemo(() => {
    console.log('[DayView][MEMO] memoizedInitialValues computed')
    if (!selectedAppointment && (modalDate || modalTime || modalProfessionalId)) {
      const professionalName = modalProfessionalId
        ? staffMembers.find(s => s.id === modalProfessionalId)?.nome || ''
        : ''

      return {
        date: modalDate || undefined,
        startTime: modalTime || undefined,
        professionalId: modalProfessionalId || undefined,
        professionalName: professionalName || undefined
      }
    }
    return undefined
  }, [selectedAppointment, modalDate, modalTime, modalProfessionalId, staffMembers])

  // Compute overlap layouts per professional
  const computedOverlapByProfessional = useMemo(() => {
    console.log('[DayView][MEMO] Computing overlap layouts per professional')
    const map = new Map<string, Map<string, OverlapInfo>>()

    // For each professional, compute overlap layout for their appointments
    Object.entries(appointmentsByProfessional).forEach(([professionalId, professionalAppointments]) => {
      const overlapLayout = computeOverlapLayoutForDay(professionalAppointments)
      map.set(professionalId, overlapLayout)
    })

    return map
  }, [appointmentsByProfessional])

  // All useCallback hooks for stable references
  const fetchData = useCallback(async () => {
    if (!user) {
      console.log('[DayView][DATA] no user, skipping fetch')
      return
    }

    console.log('[DayView][DATA] fetching data for date:', formatLocalDate(selectedDate))
    setLoading(true)
    setError('')

    try {
      const dateStr = formatLocalDate(selectedDate)

      // Fetch active staff members
      const { data: staffData, error: staffError } = await supabase
        .from('staff')
        .select('id, nome, ativo')
        .eq('user_id', user.id)
        .eq('ativo', true)
        .order('nome', { ascending: true })

      if (staffError) throw staffError

      // Use agenda view hours from profile settings
      const earliestHour = profile?.agenda_view_start_hour || 8
      const latestHour = profile?.agenda_view_end_hour || 20

      // Generate dynamic hours based on profile agenda view settings
      const dynamicHours = generateHours(earliestHour, latestHour)
      setDisplayHours(dynamicHours)

      // Fetch appointments for the selected date
      console.log('[DEBUG Day] Querying with user.id:', user.id)
      console.log('[DEBUG Day] Date:', dateStr)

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
        .eq('date', dateStr)
        .order('start_time', { ascending: true })

      console.log('[DEBUG Day] Appointments query error:', appointmentsError)
      console.log('[DEBUG Day] Appointments data received:', appointmentsData)

      if (appointmentsError) throw appointmentsError

      // Fetch staff time off blocks for the selected date
      const dayStart = new Date(dateStr + 'T00:00:00')
      const dayEnd = new Date(dateStr + 'T23:59:59')
      const { data: timeOffData, error: timeOffError } = await supabase
        .from('staff_time_off')
        .select('id, staff_id, starts_at, ends_at, reason')
        .eq('user_id', user.id)
        .lte('starts_at', dayEnd.toISOString())
        .gte('ends_at', dayStart.toISOString())

      if (timeOffError) throw timeOffError

      // Second query: fetch appointment services separately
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

      // Map data and set default discount_value to 0
      const appointmentsWithDefaults = (appointmentsData || []).map(apt => ({
        ...apt,
        discount_value: apt.discount_value || 0,
        appointment_services: servicesByApt[apt.id] || [],
        professional_color: apt.staff?.color || '#9333ea' // Default to purple if no color found
      }))

      console.log('[DayView][DATA] appointments loaded:', appointmentsWithDefaults.length)
      console.log('[DEBUG Day] Raw appointments data:', appointmentsData)
      console.log('[DEBUG Day] Appointments with defaults:', appointmentsWithDefaults)
      console.log('[DEBUG Day] Services by appointment:', servicesByApt)

      // Group appointments by professional_id
      const groupedAppointments: Record<string, Appointment[]> = {}
      appointmentsWithDefaults.forEach(appointment => {
        const professionalId = appointment.professional_id || 'unassigned'
        console.log('[DEBUG Day] Grouping appointment:', appointment.id, 'for professional:', professionalId, 'client:', appointment.client_name)
        if (!groupedAppointments[professionalId]) {
          groupedAppointments[professionalId] = []
        }
        groupedAppointments[professionalId].push(appointment)
      })

      console.log('[DEBUG Day] Grouped appointments:', groupedAppointments)

      setStaffMembers((staffData || []).map(s => ({ ...s, nome: capitalizeWords(s.nome) })))
      setAppointments(appointmentsWithDefaults)
      setAppointmentsByProfessional(groupedAppointments)
      setTimeOffBlocks(timeOffData || [])

    } catch (error: any) {
      console.error('Erro ao buscar dados da agenda:', error)
      setError('Erro ao carregar dados da agenda: ' + error.message)
    } finally {
      setLoading(false)
    }
  }, [selectedDate, user])

  const handleSaveAppointment = useCallback(async (appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>) => {
    console.log('[SAVE][ByProfessionalDay] appointmentData received:', appointmentData)
    if (!user) throw new Error('Usuário não autenticado')

    const newId = crypto.randomUUID() // Generate ID on client

    const insertData = {
      ...buildAppointmentsPayload(appointmentData, { id: newId, user_id: user.id }),
      products_used: appointmentData.products_used || []   // <- garante persistência
    };
    
    console.log('[SAVE][ByProfessionalDay] insertData payload:', insertData)

    const { error: insertErr } = await supabase
      .from('appointments')
      .insert(insertData, { returning: 'minimal' })

    if (insertErr) throw insertErr

    // Insert appointment services if provided
    if (appointmentData.appointment_services && appointmentData.appointment_services.length > 0) {
      const appointmentServicesData = appointmentData.appointment_services.map(service => ({
        appointment_id: newId,
        service_id: service.service_id,
        service_name: service.service_name,
        category: service.category,
        unit_price: service.unit_price,
        duration_minutes: service.duration_minutes,
        professional_id: appointmentData.professional_id || null,
        position: service.position,
        products_used: service.products_used ?? []
      }))

      if (appointmentServicesData.length) {
        console.log('[SAVE][ByProfessionalDay] appointmentServicesData to insert:', appointmentServicesData)
        
        const { error: servicesError } = await supabase
          .from('appointment_services')
          .insert(appointmentServicesData)

        if (servicesError) {
          console.error('Error inserting appointment services:', servicesError)
          // Clean up appointment if services insertion fails
          await supabase.from('appointments').delete().eq('id', newId)
          throw new Error('Erro ao salvar serviços do agendamento: ' + servicesError.message)
        }
      }
    }

    // Process stock deduction only if status is 'finalizado' and stock hasn't been updated yet
    // This ensures we only deduct stock once, even if the appointment is edited later
    const shouldDeductStock = appointmentData.status === 'finalizado' &&
                              !appointmentData.stock_updated &&
                              appointmentData.products_used &&
                              appointmentData.products_used.length > 0

    if (shouldDeductStock) {
      console.log('[AgendaByProfessionalDay] Deducting stock for new appointment:', newId)

      for (const product of appointmentData.products_used) {
        // Only deduct stock for products with per_attendance control
        if (product.control_type === 'per_attendance' && safeNumber(product.quantity_used) > 0) {
          try {
            const { error: stockError } = await supabase.rpc('deduct_stock', {
              p_appointment_id: newId,
              p_product_id: product.product_id,
              p_quantity_base: safeNumber(product.quantity_used),
              p_user_id: user.id
            })
            if (stockError) {
              throw new Error(`Erro na baixa de estoque do produto ${product.product_name}: ${stockError.message}`)
            }
            console.log(`[AgendaByProfessionalDay] Stock deducted for product: ${product.product_name}, quantity: ${product.quantity_used}`)
          } catch (stockError: any) {
            throw stockError
          }
        }
      }

      // Mark stock as updated to prevent duplicate deductions
      const { error: updateError } = await supabase
        .from('appointments')
        .update({ stock_updated: true }, { returning: 'minimal' })
        .eq('id', newId)

      if (updateError) {
        throw new Error('Erro ao finalizar baixa de estoque: ' + updateError.message)
      }

      console.log('[AgendaByProfessionalDay] Stock update flag set to true for appointment:', newId)
    }

    await fetchData()
    invalidateNotifications()
  }, [user, fetchData, invalidateNotifications])

  const handleUpdateAppointment = useCallback(async (id: string, appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>) => {
    console.log('[UPDATE][ByProfessionalDay] appointmentData received:', appointmentData)
    if (!user) throw new Error('Usuário não autenticado')

    // ---- services: SEMPRE na tabela appointment_services ----
    if (appointmentData.appointment_services) {
      const { error: deleteError } = await supabase
        .from('appointment_services')
        .delete()
        .eq('appointment_id', id)
      if (deleteError) {
        console.error('Error deleting existing appointment services:', deleteError)
        throw new Error('Erro ao atualizar serviços: ' + deleteError.message)
      }

      const appointmentServicesData = await normalizeServicesForInsert(
        appointmentData,
        id,
        user.id
      )

      if (appointmentServicesData.length) {
        console.log('[UPDATE][ByProfessionalDay] appointmentServicesData to insert:', appointmentServicesData)
        
        const { error: servicesError } = await supabase
          .from('appointment_services')
          .insert(appointmentServicesData)
        if (servicesError) {
          console.error('Error inserting updated appointment services:', servicesError)
          throw new Error('Erro ao atualizar serviços: ' + servicesError.message)
        }
      }
    }

    // Only deduct stock if:
    // 1. Appointment is being changed to 'finalizado' status
    // 2. Stock has not been updated before
    // 3. Previous status was not 'finalizado'
    const shouldProcessStock = selectedAppointment &&
                              !selectedAppointment.stock_updated &&
                              appointmentData.products_used &&
                              appointmentData.products_used.length > 0 &&
                              appointmentData.status === 'finalizado' &&
                              selectedAppointment.status !== 'finalizado'

    if (shouldProcessStock) {
      console.log('[AgendaByProfessionalDay] Deducting stock for updated appointment:', id)

      for (const product of appointmentData.products_used) {
        // Only deduct stock for products with per_attendance control
        if (product.control_type === 'per_attendance' && safeNumber(product.quantity_used) > 0) {
          try {
            const { error: stockError } = await supabase.rpc('deduct_stock', {
              p_appointment_id: id,
              p_product_id: product.product_id,
              p_quantity_base: safeNumber(product.quantity_used),
              p_user_id: user.id
            })
            if (stockError) {
              throw new Error(`Erro na baixa de estoque do produto ${product.product_name}: ${stockError.message}`)
            }
            console.log(`[AgendaByProfessionalDay] Stock deducted for product: ${product.product_name}, quantity: ${product.quantity_used}`)
          } catch (stockError: any) {
            throw stockError
          }
        }
      }

      console.log('[AgendaByProfessionalDay] Stock deduction completed for appointment:', id)
    }
    
    const core = shouldProcessStock
      ? buildAppointmentsPayload(appointmentData, { stock_updated: true })
      : buildAppointmentsPayload(appointmentData);
    
    const updateData = {
      ...core,
      products_used: appointmentData.products_used || []   // <- garante persistência
    };
    
    console.log('[UPDATE][ByProfessionalDay] Payload to Supabase:', updateData)
    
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

  const handleApproveAppointment = useCallback(async (appointmentId: string) => {
    if (!user) return

    try {
      const appointment = appointments.find(apt => apt.id === appointmentId)
      if (!appointment) {
        setError('Agendamento não encontrado')
        return
      }

      // Check if professional is assigned
      if (!appointment.professional_id) {
        setError('Este agendamento não possui profissional atribuído. Vá para "Aguardando Aprovação" para atribuir um profissional primeiro.')
        return
      }

      // Calculate total duration and end time
      const totalDuration = appointment.appointment_services && appointment.appointment_services.length > 0
        ? appointment.appointment_services.reduce((total, service) => total + safeNumber(service.duration_minutes), 0)
        : 30 // Default duration if no services
      
      const calculatedEndTime = addMinutesToTime(appointment.start_time, totalDuration)

      // Check for time conflicts (warning only, don't block approval)
      // Allow overlaps for internal staff approvals
      const hasConflict = await hasTimeConflict({
        userId: user.id,
        professionalId: appointment.professional_id,
        date: appointment.date,
        startTime: appointment.start_time,
        endTime: calculatedEndTime,
        ignoreAppointmentId: appointmentId,
        allowOverlap: true
      })

      if (hasConflict) {
        // Show warning but don't block approval
        setError(`⚠️ Aviso: Este agendamento conflita com outro horário para ${appointment.professional_name}. Agendamento aprovado mesmo assim.`)
      }

      const { error } = await supabase
        .from('appointments')
        .update({ requires_confirmation: false, status: 'pendente' })
        .eq('id', appointmentId)

      if (error) throw error

      await fetchData()
    } catch (error: any) {
      console.error('Erro ao aprovar agendamento:', error)
      setError('Erro ao aprovar agendamento: ' + error.message)
    }
  }, [user, appointments, fetchData])

  const handleRejectAppointment = useCallback(async (appointmentId: string) => {
    if (!user) return

    try {
      const { error } = await supabase
        .from('appointments')
        .delete()
        .eq('id', appointmentId)

      if (error) throw error

      await fetchData()
    } catch (error: any) {
      console.error('Erro ao recusar agendamento:', error)
      setError('Erro ao recusar agendamento: ' + error.message)
    }
  }, [fetchData])

  // Navigation functions - useCallback for stability
  const goToYesterday = useCallback(() => {
    const yesterday = new Date(selectedDate)
    yesterday.setDate(selectedDate.getDate() - 1)
    setSelectedDate(yesterday)
  }, [selectedDate])

  const goToToday = useCallback(() => {
    setSelectedDate(new Date())
  }, [])

  const goToTomorrow = useCallback(() => {
    const tomorrow = new Date(selectedDate)
    tomorrow.setDate(selectedDate.getDate() + 1)
    setSelectedDate(tomorrow)
  }, [selectedDate])

  const handleDateChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const newDate = new Date(e.target.value + 'T00:00:00')
    setSelectedDate(newDate)
  }, [])

  // Modal functions - useCallback for stability
  const openModal = useCallback((appointment?: Appointment, date?: string, time?: string, professionalId?: string) => {
    setSelectedAppointment(appointment || null)
    if (date) setModalDate(date)
    if (time) setModalTime(time)
    if (professionalId) setModalProfessionalId(professionalId)
    setIsModalOpen(true)
  }, [])

  const openTimeOffModal = useCallback((date?: string, time?: string, professionalId?: string, timeOffBlock?: StaffTimeOffBlock) => {
    if (timeOffBlock) {
      setEditingTimeOff(timeOffBlock)
      setTimeOffModalDefaults({})
    } else {
      setEditingTimeOff(null)
      setTimeOffModalDefaults({
        date: date || formatLocalDate(selectedDate),
        time,
        professionalId
      })
    }
    setIsTimeOffModalOpen(true)
  }, [selectedDate])

  const closeTimeOffModal = useCallback(() => {
    setIsTimeOffModalOpen(false)
    setEditingTimeOff(null)
    setTimeOffModalDefaults({})
    fetchData()
  }, [fetchData])

  const handleDeleteTimeOffBlock = useCallback(async (blockId: string) => {
    if (!window.confirm('Tem certeza que deseja excluir este bloqueio?')) return

    try {
      const { error } = await supabase
        .from('staff_time_off')
        .delete()
        .eq('id', blockId)

      if (error) throw error
      fetchData()
    } catch (error: any) {
      console.error('Error deleting time off block:', error)
      alert('Erro ao excluir bloqueio: ' + error.message)
    }
  }, [fetchData])
  const closeModal = useCallback(() => {
    setIsModalOpen(false)
    setSelectedAppointment(null)
    setModalDate('')
    setModalTime('')
    setModalProfessionalId('')
    fetchData()
  }, [fetchData])

  // All useEffect hooks
  useEffect(() => {
    fetchData()
  }, [fetchData])

  const getServiceLabel = (appointment: Appointment) => {
    // Use appointment_services if available, fallback to legacy fields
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

  // Check if a specific time slot is blocked for a staff member
  const isTimeSlotBlocked = (staffId: string, hour: string): { blocked: boolean; reason: string | null } => {
    const [hourNum, minuteNum] = hour.split(':').map(Number)
    const slotStart = new Date(selectedDate)
    slotStart.setHours(hourNum, minuteNum, 0, 0)
    const slotEnd = new Date(slotStart)
    slotEnd.setHours(hourNum + 1, 0, 0, 0)

    for (const block of timeOffBlocks) {
      if (block.staff_id !== staffId) continue

      const blockStart = new Date(block.starts_at)
      const blockEnd = new Date(block.ends_at)

      // Check if slot overlaps with block
      if (slotStart < blockEnd && slotEnd > blockStart) {
        return { blocked: true, reason: block.reason }
      }
    }

    return { blocked: false, reason: null }
  }

  // Conditional rendering handled in JSX, not with early returns
  if (!user) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <h3 className="text-lg font-medium text-gray-900 mb-2">Usuário não autenticado</h3>
          <p className="text-gray-500">Faça login para acessar a agenda.</p>
        </div>
      </div>
    )
  }

  return (
    <div className={`${isFullscreen ? 'space-y-2' : 'space-y-4 md:space-y-6'}`}>
      {!isFullscreen && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-gray-900">Agenda por Profissional</h2>
            <p className="mt-1 text-sm md:text-base text-gray-600">Visualização diária organizada por profissional</p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <Button
              onClick={() => openTimeOffModal()}
              variant="outline"
              className="flex items-center space-x-1 sm:space-x-2 text-sm px-3 py-2"
            >
              <Ban className="h-4 w-4" />
              <span className="hidden sm:inline">Bloquear</span>
            </Button>
            <Button
              onClick={() => openModal()}
              className="flex items-center space-x-1 sm:space-x-2 text-sm px-3 py-2"
            >
              <Plus className="h-4 w-4" />
              <span className="hidden xs:inline">Novo</span>
              <span className="hidden sm:inline">Agendamento</span>
            </Button>
          </div>
        </div>
      )}

      <div className={`bg-white rounded-xl shadow-sm border border-gray-200 ${isFullscreen ? 'p-2' : 'p-3 md:p-4'}`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={goToYesterday}
              className="flex items-center space-x-1 text-sm px-3 py-2"
            >
              <ChevronLeft className="h-4 w-4" />
              {!isFullscreen && <span className="hidden sm:inline">Voltar</span>}
            </Button>

            <Button
              variant="outline"
              onClick={goToToday}
              className="text-sm px-3 py-2"
            >
              Hoje
            </Button>

            <DatePickerCalendar
              value={formatLocalDate(selectedDate)}
              onChange={(date) => {
                const newDate = new Date(`${date}T00:00:00`)
                setSelectedDate(newDate)
              }}
              userId={user!.id}
            />

            <Button
              variant="outline"
              onClick={goToTomorrow}
              className="flex items-center space-x-1 text-sm px-3 py-2"
            >
              {!isFullscreen && <span className="hidden sm:inline">Avançar</span>}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="w-full md:w-auto text-center md:text-left">
            <h3 className={`${isFullscreen ? 'text-sm' : 'text-base md:text-lg'} font-semibold text-gray-900`}>
              <span className="md:hidden">
                {formatDateCompact(selectedDate)}
              </span>
              <span className="hidden md:inline">
                {formatDateForDisplay(selectedDate)}
              </span>
            </h3>
          </div>

          {isFullscreen && (
            <div className="flex items-center gap-2">
              <Button
                onClick={() => openTimeOffModal()}
                variant="outline"
                className="flex items-center space-x-1 text-sm px-3 py-2"
              >
                <Ban className="h-4 w-4" />
                <span className="hidden sm:inline">Bloquear</span>
              </Button>
              <Button
                onClick={() => openModal()}
                className="flex items-center space-x-1 text-sm px-3 py-2"
              >
                <Plus className="h-4 w-4" />
                <span className="hidden xs:inline">Novo</span>
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* Professional Day Grid */}
      <div
        className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
      >
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <span className="ml-3 text-gray-600">Carregando agenda...</span>
          </div>
        ) : staffMembers.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-12">
              <User className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum profissional ativo</h3>
              <p className="text-gray-500">
                Cadastre profissionais na seção Equipe para usar a visualização por profissional.
              </p>
            </div>
          </div>
        ) : (
          <div
            className="overflow-x-auto no-scrollbar"
            style={{
              touchAction: 'pan-x pan-y',
              overscrollBehaviorX: 'contain',
              overscrollBehaviorY: 'auto',
              WebkitOverflowScrolling: 'touch'
            }}
          >
            <div className={`w-full ${staffMembers.length === 1 ? 'min-w-full' : 'min-w-[800px] md:min-w-[800px]'}`}>
              {/* Header Row */}
              <div className={`grid border-b border-gray-200 sticky top-0 z-20 bg-gray-50`} style={{ gridTemplateColumns: staffMembers.length === 1 ? '48px 1fr' : `56px repeat(${staffMembers.length}, 1fr)` }}>
                <div className={`p-2 sm:p-3 bg-white border-r border-gray-200 sticky left-0 z-[50] flex items-center justify-center ${staffMembers.length === 1 ? 'w-12' : ''}`}>
                  <span className="text-xs sm:text-sm font-medium text-gray-600">Horário</span>
                </div>
                {staffMembers.map((staff) => (
                  <div key={staff.id} className="p-3 bg-gray-50 border-r border-gray-200 last:border-r-0 text-center">
                    <div className="text-sm font-medium text-gray-900">{capitalizeWords(staff.nome)}</div>
                    <div className="text-xs text-gray-500 mt-1">
                      {(appointmentsByProfessional[staff.id] || []).length} agendamento{(appointmentsByProfessional[staff.id] || []).length !== 1 ? 's' : ''}
                    </div>
                  </div>
                ))}
              </div>

              {/* Time Slots */}
              {displayHours.map((hour) => (
                <div key={hour} className={`grid border-b border-gray-100 last:border-b-0`} style={{ gridTemplateColumns: staffMembers.length === 1 ? '48px 1fr' : `56px repeat(${staffMembers.length}, 1fr)` }}>
                  <div className={`p-2 sm:p-3 bg-white border-r border-gray-200 flex items-center justify-center sticky left-0 z-[40] ${staffMembers.length === 1 ? 'w-12' : ''}`}>
                    <span className="text-xs sm:text-sm text-gray-600">{hour}</span>
                  </div>
                  {staffMembers.map((staff) => {
                    const slotAppointments = getAppointmentsForSlot(appointments, hour, undefined, staff.id)
                    const blockInfo = isTimeSlotBlocked(staff.id, hour)

                    return (
                      <div
                        key={staff.id}
                        className={`border-r border-gray-200 last:border-r-0 min-h-[60px] relative transition-colors ${
                          blockInfo.blocked
                            ? 'bg-gray-100 bg-gradient-to-br from-gray-100 via-gray-50 to-gray-100 cursor-pointer'
                            : 'hover:bg-gray-50 cursor-pointer'
                        }`}
                        style={blockInfo.blocked ? {
                          backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(0,0,0,0.03) 10px, rgba(0,0,0,0.03) 20px)'
                        } : undefined}
                        onClick={(e) => {
                          if (blockInfo.blocked) {
                            return
                          }
                          if (e.shiftKey) {
                            openTimeOffModal(formatLocalDate(selectedDate), hour, staff.id)
                          } else {
                            openModal(undefined, formatLocalDate(selectedDate), hour, staff.id)
                          }
                        }}
                        title={blockInfo.blocked ? `Bloqueado${blockInfo.reason ? `: ${blockInfo.reason}` : ''}` : undefined}
                      >
                        {blockInfo.blocked && slotAppointments.length === 0 && (() => {
                          const block = timeOffBlocks.find(b => b.staff_id === staff.id && (() => {
                            const slotStart = new Date(selectedDate)
                            slotStart.setHours(parseInt(hour.split(':')[0]), 0, 0, 0)
                            const slotEnd = new Date(slotStart)
                            slotEnd.setHours(slotStart.getHours() + 1, 0, 0, 0)
                            const blockStart = new Date(b.starts_at)
                            const blockEnd = new Date(b.ends_at)
                            return slotStart < blockEnd && slotEnd > blockStart
                          })())

                          return (
                            <div className="absolute inset-0 flex flex-col items-center justify-center group">
                              <div className="flex items-center space-x-1 text-gray-500">
                                <Lock className="h-4 w-4" />
                                <span className="text-xs font-medium">Bloqueado</span>
                              </div>
                              {block && (
                                <div className="hidden group-hover:flex items-center space-x-1 mt-2">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      openTimeOffModal(undefined, undefined, undefined, block)
                                    }}
                                    className="p-1 bg-blue-500 hover:bg-blue-600 text-white rounded transition-colors"
                                    title="Editar bloqueio"
                                  >
                                    <Edit className="h-3 w-3" />
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleDeleteTimeOffBlock(block.id)
                                    }}
                                    className="p-1 bg-red-500 hover:bg-red-600 text-white rounded transition-colors"
                                    title="Excluir bloqueio"
                                  >
                                    <Trash2 className="h-3 w-3" />
                                  </button>
                                </div>
                              )}
                            </div>
                          )
                        })()}
                        {slotAppointments.map((appointment) => {
                          const position = getAppointmentPosition(appointment, hour)

                          if (!position.isStart) return null

                          // Get overlap layout info for this professional and appointment
                          const layout = computedOverlapByProfessional.get(staff.id)
                          const info = layout?.get(String(appointment.id))
                          const lanes = info?.lanes ?? 1
                          const lane = info?.lane ?? 0

                          // Calculate width and left position for overlap handling
                          const GAP_PX = 4
                          const widthPct = 100 / lanes
                          const leftPct = widthPct * lane
                          const width = `calc(${widthPct}% - ${(GAP_PX * (lanes - 1)) / lanes}px)`
                          const left = `calc(${leftPct}% + ${GAP_PX * lane}px)`

                          const isConfirmed = appointment.status === 'confirmado'
                          const isPending = appointment.requires_confirmation
                          const isFinalized = appointment.status === 'finalizado'

                          const baseColor = appointment.professional_color || '#E0F7FA'

                          const actualBgColor = isPending
                            ? '#FFF7ED'
                            : isFinalized
                            ? darkenColor(baseColor, 40)
                            : baseColor

                          const actualBorderColor = isPending
                            ? '#FDBA74'
                            : isFinalized
                            ? darkenColor(baseColor, 40)
                            : baseColor

                          const isCompact = position.height <= 60
                          const isUltraCompact = position.height <= 45

                          return (
                            <div
                              key={appointment.id}
                              className={`absolute rounded-lg cursor-pointer transition-all duration-200 border-2 hover:shadow-xl hover:scale-[1.02] ${
                                isUltraCompact ? 'p-1' : isCompact ? 'p-1.5' : 'p-2'
                              }`}
                              style={{
                                backgroundColor: actualBgColor,
                                borderColor: actualBorderColor,
                                height: `${position.height}px`,
                                top: `${position.offsetTop + 4}px`,
                                width,
                                left,
                                zIndex: 10,
                                boxShadow: '0 3px 10px rgba(0,0,0,0.2), 0 1px 3px rgba(0,0,0,0.15)'
                              }}
                              onClick={(e) => {
                                e.stopPropagation()
                                openModal(appointment)
                              }}
                            >
                              {isFinalized && (
                                <CheckCircle2
                                  className={`absolute top-2 right-2 z-20 text-gray-700 opacity-60 ${
                                    isUltraCompact ? 'w-3.5 h-3.5' : isCompact ? 'w-4 h-4' : 'w-[18px] h-[18px]'
                                  }`}
                                  title="Finalizado"
                                  aria-label="Finalizado"
                                />
                              )}
                              {isConfirmed && !isFinalized && (
                                <div className={`absolute top-1 right-1 z-20 inline-flex items-center gap-1 px-1 py-0.5 rounded bg-green-200 ${
                                  isUltraCompact ? 'text-[9px]' : 'text-[10px]'
                                } font-semibold text-green-800`}>
                                  ✓
                                </div>
                              )}
                              {isPending && (
                                <div className={`absolute top-1 right-1 z-20 flex items-center gap-1 ${
                                  isUltraCompact ? 'text-[9px]' : 'text-[10px]'
                                }`}>
                                  <span className="inline-flex px-1 py-0.5 font-semibold rounded bg-orange-200 text-orange-800 whitespace-nowrap">
                                    {appointment.professional_id ? 'Aguard.' : 'Sem prof.'}
                                  </span>
                                  {appointment.professional_id ? (
                                    <div className="flex gap-0.5">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          handleApproveAppointment(appointment.id!)
                                        }}
                                        className="bg-green-500 hover:bg-green-600 text-white px-1 py-0.5 rounded transition-colors"
                                        title="Aprovar agendamento"
                                      >
                                        ✓
                                      </button>
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          handleRejectAppointment(appointment.id!)
                                        }}
                                        className="bg-red-500 hover:bg-red-600 text-white px-1 py-0.5 rounded transition-colors"
                                        title="Recusar agendamento"
                                      >
                                        ✗
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        handleRejectAppointment(appointment.id!)
                                      }}
                                      className="bg-red-500 hover:bg-red-600 text-white px-1 py-0.5 rounded transition-colors"
                                      title="Recusar agendamento"
                                    >
                                      ✗
                                    </button>
                                  )}
                                </div>
                              )}
                              <div className={`${
                                isUltraCompact ? 'text-[11px] leading-tight' : isCompact ? 'text-xs leading-tight' : 'text-sm'
                              } font-medium text-gray-900 truncate ${(isConfirmed || isPending) ? 'pr-12' : ''}`}>
                                {appointment.start_time.slice(0, 5)}
                              </div>
                              <div className={`${
                                isUltraCompact ? 'text-[10px] leading-tight' : isCompact ? 'text-[11px] leading-tight' : 'text-xs'
                              } font-medium text-gray-700 truncate ${(isConfirmed || isPending) ? 'pr-12' : ''}`}>
                                {capitalizeWords(appointment.client_name)}
                              </div>
                              <div className={`${
                                isUltraCompact ? 'text-[10px] leading-tight' : isCompact ? 'text-[11px] leading-tight' : 'text-xs'
                              } truncate ${
                                isPending ? 'text-orange-700' : 'text-purple-600'
                              } ${(isConfirmed || isPending) ? 'pr-12' : ''}`}>
                                {getServiceLabel(appointment)}
                              </div>
                            </div>
                          )
                        })}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Empty State */}
      {!loading && appointments.length === 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <div className="text-center py-12">
            <Calendar className="h-16 w-16 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Nenhum agendamento para este dia
            </h3>
            <p className="text-gray-500 mb-6">
              Clique em qualquer horário no calendário ou use o botão "Novo Agendamento" para começar.
            </p>
            <Button onClick={() => openModal()}>
              Criar Primeiro Agendamento
            </Button>
          </div>
        </div>
      )}

      {/* Appointment Modal */}
      {isModalOpen && (
        <AppointmentModal
          isOpen={isModalOpen}
          onClose={closeModal}
          appointment={selectedAppointment}
          initialValues={memoizedInitialValues}
          onSave={handleSaveAppointment}
          onUpdate={handleUpdateAppointment}
          onDelete={handleDeleteAppointment}
        />
      )}

      {/* Staff Time Off Modal */}
      <StaffTimeOffModal
        isOpen={isTimeOffModalOpen}
        onClose={closeTimeOffModal}
        onSuccess={closeTimeOffModal}
        initialDate={timeOffModalDefaults.date}
        initialTime={timeOffModalDefaults.time}
        initialProfessionalId={timeOffModalDefaults.professionalId}
        editingTimeOff={editingTimeOff}
      />
    </div>
  )
}