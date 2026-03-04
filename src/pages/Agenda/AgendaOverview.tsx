import React, { useState, useEffect, useMemo } from 'react'
import { Calendar, Plus, ChevronLeft, ChevronRight, Clock, User, Tag, AlertCircle, Ban, Lock, CheckCircle2 } from 'lucide-react'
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
import { formatLocalDate, formatDateForDisplay, formatWeekRange, formatWeekRangeFull } from '../../utils/timeUtils'
import { safeNumber, formatCurrency } from '../../utils/numberUtils'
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
      commission_amount: s.commission_amount ?? null,
      products_used: s.products_used || []
    }))
  }
  return []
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
    products_used?: ServiceProductUsed[]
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

interface BlockedSlotInfo {
  professionalId: string
  professionalName: string
  reason: string | null
  startsAt: string
  endsAt: string
}

export const AgendaOverview: React.FC = () => {
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const { t } = useTranslation('common')
  const { isFullscreen } = useFullscreen()
  const { invalidateNotifications } = useAgendaNotificationsContext()
  const country = profile?.country || 'BR'
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date())
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [appointments, setAppointments] = useState<Appointment[]>([])
  const [appointmentsByDate, setAppointmentsByDate] = useState<Map<string, Appointment[]>>(new Map())
  const [timeOffBlocks, setTimeOffBlocks] = useState<StaffTimeOffBlock[]>([])
  const [loading, setLoading] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null)
  const [newAppointmentDefaults, setNewAppointmentDefaults] = useState<{
    date: string | null
    time: string | null
    professionalId: string | null
    professionalName: string | null
  }>({
    date: null,
    time: null,
    professionalId: null,
    professionalName: null
  })
  const [isTimeOffModalOpen, setIsTimeOffModalOpen] = useState(false)
  const [timeOffModalDefaults, setTimeOffModalDefaults] = useState<{
    date?: string
    time?: string
    professionalId?: string
  }>({})
  const [error, setError] = useState<string>('')
  const [displayHours, setDisplayHours] = useState<string[]>(HOURS)

  // Calculate week range
  const weekDays = useMemo(() => {
    const weekStart = new Date(selectedDate)
    weekStart.setDate(selectedDate.getDate() - selectedDate.getDay()) // Go to Sunday
    
    const days = []
    for (let i = 0; i < 7; i++) {
      const day = new Date(weekStart)
      day.setDate(weekStart.getDate() + i)
      days.push(day)
    }
    return days
  }, [selectedDate])

  const overlapByDay = React.useMemo(() => {
    const map = new Map<string, Map<string, OverlapInfo>>()
  
    weekDays.forEach((day) => {
      const iso = formatLocalDate(day)
      const arr = appointmentsByDate.get(iso) || []
      map.set(iso, computeOverlapLayoutForDay(arr))
    })
  
    return map
  }, [appointmentsByDate, weekDays])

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

  // Check if a specific time slot is blocked and return all blocked professionals
  const getBlockedProfessionals = (date: Date, hour: string): BlockedSlotInfo[] => {
    const [hourNum, minuteNum] = hour.split(':').map(Number)
    const slotStart = new Date(date)
    slotStart.setHours(hourNum, minuteNum, 0, 0)
    const slotEnd = new Date(slotStart)
    slotEnd.setHours(hourNum + 1, 0, 0, 0)

    const blockedProfessionals: BlockedSlotInfo[] = []

    for (const block of timeOffBlocks) {
      const blockStart = new Date(block.starts_at)
      const blockEnd = new Date(block.ends_at)

      // Check if slot overlaps with block
      if (slotStart < blockEnd && slotEnd > blockStart) {
        const professional = staffMembers.find(s => s.id === block.staff_id)
        if (professional) {
          blockedProfessionals.push({
            professionalId: block.staff_id,
            professionalName: professional.nome,
            reason: block.reason,
            startsAt: block.starts_at,
            endsAt: block.ends_at
          })
        }
      }
    }

    return blockedProfessionals
  }

  const fetchData = async () => {
    if (!user) return

    setLoading(true)
    setError('')

    try {
      // Calculate week range
      const weekStart = new Date(selectedDate)
      weekStart.setDate(selectedDate.getDate() - selectedDate.getDay()) // Go to Sunday
      const weekEnd = new Date(weekStart)
      weekEnd.setDate(weekStart.getDate() + 6) // Go to Saturday

      const weekStartStr = formatLocalDate(weekStart)
      const weekEndStr = formatLocalDate(weekEnd)

      console.log('[Semana] week range:', { weekStart: weekStartStr, weekEnd: weekEndStr })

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

      // Fetch appointments for the week with explicit column selection
      const appointmentsSelectQuery = `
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
      `

      console.log('[Semana] appointments select query:', appointmentsSelectQuery.replace(/\s+/g, ' ').trim())
      console.log('[DEBUG] Querying with user.id:', user.id)
      console.log('[DEBUG] Date range:', weekStartStr, 'to', weekEndStr)

      const { data: appointmentsData, error: appointmentsError } = await supabase
        .from('appointments')
        .select(appointmentsSelectQuery)
        .eq('user_id', user.id)
        .gte('date', weekStartStr)
        .lte('date', weekEndStr)
        .order('date', { ascending: true })
        .order('start_time', { ascending: true })

      console.log('[DEBUG] Appointments query error:', appointmentsError)
      console.log('[DEBUG] Appointments data received:', appointmentsData)

      if (appointmentsError) throw appointmentsError

      // Fetch staff time off blocks for the week
      const weekStartDate = new Date(weekStartStr + 'T00:00:00')
      const weekEndDate = new Date(weekEndStr + 'T23:59:59')
      const { data: timeOffData, error: timeOffError } = await supabase
        .from('staff_time_off')
        .select('id, staff_id, starts_at, ends_at, reason')
        .eq('user_id', user.id)
        .lte('starts_at', weekEndDate.toISOString())
        .gte('ends_at', weekStartDate.toISOString())

      if (timeOffError) throw timeOffError

      // Fetch appointment services separately with explicit column selection
      const ids = (appointmentsData ?? []).map(r => r.id)
      let servicesByApt: Record<string, any[]> = {}
      
      if (ids.length) {
        const appointmentServicesSelectQuery = `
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
        `

        console.log('[Semana] appointment_services select query:', appointmentServicesSelectQuery.replace(/\s+/g, ' ').trim())

        const { data: svcRows, error: svcErr } = await supabase
          .from('appointment_services')
          .select(appointmentServicesSelectQuery)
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
        professional_color: apt.staff?.color || '#9333ea'
      }))

      console.log('[Semana] total appointments loaded:', appointmentsWithDefaults.length)
      console.log('[Semana] appointments with appointment_services:', appointmentsWithDefaults.filter(apt => apt.appointment_services?.length > 0).length)
      console.log('[DEBUG] Raw appointments data:', appointmentsData)
      console.log('[DEBUG] Appointments with defaults:', appointmentsWithDefaults)
      console.log('[DEBUG] Services by appointment:', servicesByApt)

      // Group appointments by date
      const appointmentsByDateMap = new Map<string, Appointment[]>()
      appointmentsWithDefaults.forEach(appointment => {
        const dateKey = appointment.date
        console.log('[DEBUG] Processing appointment:', appointment.id, 'date:', dateKey, 'client:', appointment.client_name)
        if (!appointmentsByDateMap.has(dateKey)) {
          appointmentsByDateMap.set(dateKey, [])
        }
        appointmentsByDateMap.get(dateKey)!.push(appointment)
      })

      console.log('[DEBUG] Appointments by date map:', Object.fromEntries(appointmentsByDateMap))

      setStaffMembers((staffData || []).map(s => ({ ...s, nome: capitalizeWords(s.nome) })))
      setAppointments(appointmentsWithDefaults)
      setAppointmentsByDate(appointmentsByDateMap)
      setTimeOffBlocks(timeOffData || [])

    } catch (error: any) {
      console.error('Erro ao buscar dados da agenda:', error)
      setError('Erro ao carregar dados da agenda: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [selectedDate, user])

  // ⬇️ Coloque este bloco antes do return
  const memoizedInitialValues = useMemo(() => {
    if (!isModalOpen) return undefined
    if (!selectedAppointment && newAppointmentDefaults.date) {
      return {
        date: newAppointmentDefaults.date,
        startTime: newAppointmentDefaults.time,
        professionalId: newAppointmentDefaults.professionalId,
        professionalName: newAppointmentDefaults.professionalName
      }
    }
    return undefined
  }, [
    isModalOpen,
    selectedAppointment,
    newAppointmentDefaults.date,
    newAppointmentDefaults.time,
    newAppointmentDefaults.professionalId,
    newAppointmentDefaults.professionalName
  ])

  // Navigation functions
  const goToPreviousWeek = () => {
    const previousWeek = new Date(selectedDate)
    previousWeek.setDate(selectedDate.getDate() - 7)
    setSelectedDate(previousWeek)
  }

  const goToToday = () => {
    setSelectedDate(new Date())
  }

  const goToNextWeek = () => {
    const nextWeek = new Date(selectedDate)
    nextWeek.setDate(selectedDate.getDate() + 7)
    setSelectedDate(nextWeek)
  }

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDate = new Date(e.target.value + 'T00:00:00')
    setSelectedDate(newDate)
  }

  // Modal functions
  const openModal = (
    appointment?: Appointment | null, 
    date?: string, 
    time?: string, 
    professionalId?: string | null, 
    professionalName?: string | null
  ) => {
    if (appointment) {
      console.log('[Semana] openModal (edit) -> appointment.id=', appointment.id)
      setSelectedAppointment(appointment)
      setNewAppointmentDefaults({ date: null, time: null, professionalId: null, professionalName: null })
    } else {
      console.log('[Semana] openModal (new) ->', { date, time, professionalId, professionalName })
      setSelectedAppointment(null)
      setNewAppointmentDefaults({
        date: date || null,
        time: time || null,
        professionalId: professionalId || null,
        professionalName: professionalName || null
      })
    }
    setIsModalOpen(true)
  }

  const openTimeOffModal = (date?: string, time?: string, professionalId?: string) => {
    setTimeOffModalDefaults({
      date,
      time,
      professionalId
    })
    setIsTimeOffModalOpen(true)
  }

  const closeTimeOffModal = () => {
    setIsTimeOffModalOpen(false)
    setTimeOffModalDefaults({})
    fetchData()
  }
  const closeModal = () => {
    setIsModalOpen(false)
    setSelectedAppointment(null)
    setNewAppointmentDefaults({ date: null, time: null, professionalId: null, professionalName: null })
    fetchData()
  }

  const handleSaveAppointment = async (appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>) => {
    console.log('[SAVE][Overview] appointmentData received:', appointmentData)
    if (!user) throw new Error('Usuário não autenticado')

    const newId = crypto.randomUUID()

    const insertData = {
      ...buildAppointmentsPayload(appointmentData, { id: newId, user_id: user.id }),
      products_used: appointmentData.products_used || []
    }
    
    console.log('[SAVE][Overview] insertData payload:', insertData)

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
        console.log('[SAVE][Overview] appointmentServicesData to insert:', appointmentServicesData)
        
        const { error: servicesError } = await supabase
          .from('appointment_services')
          .insert(appointmentServicesData)

        if (servicesError) {
          console.error('Error inserting appointment services:', servicesError)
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
      console.log('[AgendaOverview] Deducting stock for new appointment:', newId)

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
            console.log(`[AgendaOverview] Stock deducted for product: ${product.product_name}, quantity: ${product.quantity_used}`)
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

      console.log('[AgendaOverview] Stock update flag set to true for appointment:', newId)
    }

    await fetchData()
    invalidateNotifications()
  }

  const handleUpdateAppointment = async (id: string, appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>) => {
    console.log('[UPDATE][Overview] appointmentData received:', appointmentData)
    if (!user) throw new Error('Usuário não autenticado')

    // Handle appointment services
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
        console.log('[UPDATE][Overview] appointmentServicesData to insert:', appointmentServicesData)
        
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
      console.log('[AgendaOverview] Deducting stock for updated appointment:', id)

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
            console.log(`[AgendaOverview] Stock deducted for product: ${product.product_name}, quantity: ${product.quantity_used}`)
          } catch (stockError: any) {
            throw stockError
          }
        }
      }

      console.log('[AgendaOverview] Stock deduction completed for appointment:', id)
    }
    
    const core = shouldProcessStock
      ? buildAppointmentsPayload(appointmentData, { stock_updated: true })
      : buildAppointmentsPayload(appointmentData)
    
    const updateData = {
      ...core,
      products_used: appointmentData.products_used || []
    }
    
    console.log('[UPDATE][Overview] updateData payload:', updateData)
    
    const { error: upErr } = await supabase
      .from('appointments')
      .update(updateData, { returning: 'minimal' })
      .eq('id', id)

    if (upErr) throw upErr

    await fetchData()
    invalidateNotifications()
  }

  const handleDeleteAppointment = async (id: string) => {
    const { error } = await supabase
      .from('appointments')
      .delete()
      .eq('id', id)

    if (error) throw error

    await fetchData()
    invalidateNotifications()
  }

  const handleApproveAppointment = async (appointmentId: string) => {
    if (!user) return

    try {
      const appointment = appointments.find(apt => apt.id === appointmentId)
      if (!appointment) {
        setError('Agendamento não encontrado')
        return
      }

      if (!appointment.professional_id) {
        setError('Este agendamento não possui profissional atribuído. Vá para "Aguardando Aprovação" para atribuir um profissional primeiro.')
        return
      }

      const totalDuration = appointment.appointment_services && appointment.appointment_services.length > 0
        ? appointment.appointment_services.reduce((total, service) => total + safeNumber(service.duration_minutes), 0)
        : 30
      
      const calculatedEndTime = addMinutesToTime(appointment.start_time, totalDuration)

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
  }

  const handleRejectAppointment = async (appointmentId: string) => {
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
  }

  return (
    <div className={`${isFullscreen ? 'space-y-2' : 'space-y-4 md:space-y-6'}`}>
      {!isFullscreen && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-xl md:text-2xl font-bold text-gray-900">Visão Semanal</h2>
            <p className="mt-1 text-sm md:text-base text-gray-600">Grade semanal dos agendamentos</p>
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
              onClick={goToPreviousWeek}
              className="flex items-center space-x-1 text-sm px-3 py-2"
            >
              <ChevronLeft className="h-4 w-4" />
              {!isFullscreen && <span className="hidden sm:inline">Semana Anterior</span>}
            </Button>

            <Button
              variant="outline"
              onClick={goToToday}
              className="text-sm px-3 py-2"
            >
              {isFullscreen ? 'Hoje' : 'Esta Semana'}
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
              onClick={goToNextWeek}
              className="flex items-center space-x-1 text-sm px-3 py-2"
            >
              {!isFullscreen && <span className="hidden sm:inline">Próxima Semana</span>}
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          <div className="w-full md:w-auto text-center md:text-left">
            <h3 className={`${isFullscreen ? 'text-sm' : 'text-base md:text-lg'} font-semibold text-gray-900`}>
              <span className="md:hidden">
                {formatWeekRange(weekDays[0], weekDays[6])}
              </span>
              <span className="hidden md:inline">
                {formatWeekRangeFull(weekDays[0], weekDays[6])}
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

      {/* Weekly Grid */}
      <div
        className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
      >
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <span className="ml-3 text-gray-600">Carregando agenda...</span>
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
            <div className="min-w-[800px] w-full">
              {/* Header Row - Days of Week */}
              <div className={`grid border-b border-gray-200 sticky top-0 z-20 bg-gray-50`} style={{ gridTemplateColumns: `80px repeat(7, 1fr)` }}>
                <div className="p-3 bg-white border-r border-gray-200 sticky left-0 z-[50] flex items-center justify-center">
                  <span className="text-sm font-medium text-gray-600">Horário</span>
                </div>
                {weekDays.map((day, index) => {
                  const dayAppointments = appointmentsByDate.get(formatLocalDate(day)) || []
                  const dayName = day.toLocaleDateString('pt-BR', { weekday: 'short' })
                  const dayNumber = day.getDate()
                  
                  return (
                    <div key={index} className="p-3 bg-gray-50 border-r border-gray-200 last:border-r-0 text-center">
                      <div className="text-sm font-medium text-gray-900">
                        {dayName} {dayNumber}
                      </div>
                      <div className="text-xs text-gray-500 mt-1">
                        {dayAppointments.length} agendamento{dayAppointments.length !== 1 ? 's' : ''}
                      </div>
                    </div>
                  )
                })}
              </div>

              {/* Time Slots */}
              {displayHours.map((hour) => (
                <div key={hour} className={`grid border-b border-gray-100 last:border-b-0`} style={{ gridTemplateColumns: `80px repeat(7, 1fr)` }}>
                  <div className="p-3 bg-white border-r border-gray-200 flex items-center justify-center sticky left-0 z-[40]">
                    <span className="text-sm text-gray-600">{hour}</span>
                  </div>
                  {weekDays.map((day, dayIndex) => {
                    const dayISO = formatLocalDate(day)
                    const slotAppointments = getAppointmentsForSlot(appointments, hour, dayISO)
                    const blockedProfessionals = getBlockedProfessionals(day, hour)
                    const hasBlocks = blockedProfessionals.length > 0

                    if (slotAppointments.length > 0) {
                      console.log('[DEBUG RENDER] Slot appointments for', dayISO, hour, ':', slotAppointments.length, slotAppointments)
                    }

                    return (
                      <div
                        key={dayIndex}
                        className="border-r border-gray-200 last:border-r-0 min-h-[60px] relative transition-colors hover:bg-gray-50 cursor-pointer group"
                        onClick={(e) => {
                          if (e.shiftKey) {
                            // Shift+click to block time
                            openTimeOffModal(dayISO, hour)
                          } else {
                            // Regular click to create appointment
                            openModal(null, dayISO, hour, null, null)
                          }
                        }}
                      >
                        {/* Left border indicator for blocked professionals */}
                        {hasBlocks && (
                          <div className="absolute left-0 top-0 bottom-0 w-1 bg-gray-400 z-10" />
                        )}

                        {/* Tooltip on hover */}
                        {hasBlocks && (
                          <div className="absolute left-2 top-1/2 -translate-y-1/2 bg-gray-900 text-white text-xs rounded px-2 py-1 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 whitespace-nowrap shadow-lg">
                            <div className="font-semibold mb-1">Bloqueado:</div>
                            {blockedProfessionals.map((block, idx) => (
                              <div key={idx} className="text-xs">
                                {block.professionalName}
                                {block.reason && (
                                  <span className="text-gray-300"> - {block.reason}</span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                        {slotAppointments.map((appointment) => {
                          const position = getAppointmentPosition(appointment, hour)
                          if (!position.isStart) return null
                        
                          // layout calculado para o dia → quantas colunas (lanes) e qual coluna (lane) este apt ocupa
                          const layout = overlapByDay.get(dayISO)
                          const info = layout?.get(String(appointment.id))
                          const lanes = info?.lanes ?? 1
                          const lane = info?.lane ?? 0
                        
                          // largura e deslocamento horizontal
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
                                isUltraCompact ? 'text-[10px] leading-tight' : isCompact ? 'text-[11px] leading-tight' : 'text-xs'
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
                              <div className={`${
                                isUltraCompact ? 'text-[10px] leading-tight' : isCompact ? 'text-[11px] leading-tight' : 'text-xs'
                              } text-gray-600 truncate ${(isConfirmed || isPending) ? 'pr-12' : ''}`}>
                                {appointment.professional_name}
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
              Nenhum agendamento para esta semana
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
      />
    </div>
  )
}