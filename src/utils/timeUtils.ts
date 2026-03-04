/**
 * Time utilities for appointment scheduling
 */
import { format } from 'date-fns'
import { pt, enUS, es } from 'date-fns/locale'
import i18n from '../i18n'

const isISODateOnly = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

/**
 * Converts Date|string|number to Date safely.
 * - If "YYYY-MM-DD" string, creates as local "YYYY-MM-DDT00:00:00" (no 'Z') to avoid timezone shifts.
 */
export function toDate(value: Date | string | number): Date {
  if (value instanceof Date) return value;
  if (typeof value === 'number') return new Date(value);
  if (typeof value === 'string') {
    if (isISODateOnly(value)) return new Date(`${value}T00:00:00`);
    return new Date(value); // fallback for other valid strings
  }
  // @ts-expect-error last resort
  return new Date(value);
}

interface TimeSlot {
  time: string
  available: boolean
}

interface ExistingAppointment {
  start_time: string
  end_time: string
}

/**
 * Format date to YYYY-MM-DD string using local timezone (no UTC conversion)
 */
export const formatLocalDate = (value: Date | string | number): string => {
  // If it's already a YYYY-MM-DD string, return as is
  if (typeof value === 'string' && isISODateOnly(value)) {
    return value
  }
  const d = toDate(value)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/**
 * Get date-fns locale based on current i18n language
 */
const getDateFnsLocale = () => {
  const currentLanguage = i18n.language || 'pt'
  switch (currentLanguage) {
    case 'en':
      return enUS
    case 'es':
      return es
    case 'pt':
    default:
      return pt
  }
}

/**
 * Format date with current locale from i18n
 */
export const formatDateWithLocale = (date: Date | string, formatString: string): string => {
  const d = toDate(date);
  return format(d, formatString, { locale: getDateFnsLocale() })
}

/**
 * Convert time string (HH:MM) to minutes since midnight
 */
export const timeToMinutes = (time: string): number => {
  const [hours, minutes] = time.split(':').map(Number)
  return hours * 60 + minutes
}

/**
 * Convert minutes since midnight to time string (HH:MM)
 */
export const minutesToTime = (minutes: number): string => {
  const hours = Math.floor(minutes / 60)
  const mins = minutes % 60
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`
}

/**
 * Add minutes to a time string
 */
export const addMinutesToTime = (time: string, minutesToAdd: number): string => {
  const totalMinutes = timeToMinutes(time) + minutesToAdd
  return minutesToTime(totalMinutes)
}

/**
 * Add minutes to a time string in HH:MM format with proper overflow handling
 */
export const addMinutesToHHMM = (hhmm: string, minutes: number): string => {
  if (!hhmm || !hhmm.includes(':')) {
    console.warn('Invalid time format provided to addMinutesToHHMM:', hhmm)
    return '09:00' // Default fallback
  }
  
  const [hours, mins] = hhmm.split(':').map(Number)
  
  // Validate input
  if (isNaN(hours) || isNaN(mins) || hours < 0 || hours > 23 || mins < 0 || mins > 59) {
    console.warn('Invalid time values in addMinutesToHHMM:', { hours, mins })
    return '09:00' // Default fallback
  }
  
  const totalMinutes = (hours * 60) + mins + minutes
  
  // Handle overflow (next day) and underflow (previous day)
  const finalMinutes = Math.max(0, totalMinutes % (24 * 60))
  
  const finalHours = Math.floor(finalMinutes / 60)
  const finalMins = finalMinutes % 60
  
  return `${finalHours.toString().padStart(2, '0')}:${finalMins.toString().padStart(2, '0')}`
}

/**
 * Check if two time ranges overlap
 */
const timeRangesOverlap = (
  start1: string,
  end1: string,
  start2: string,
  end2: string
): boolean => {
  const start1Minutes = timeToMinutes(start1)
  const end1Minutes = timeToMinutes(end1)
  const start2Minutes = timeToMinutes(start2)
  const end2Minutes = timeToMinutes(end2)

  // Two ranges overlap if one starts before the other ends
  return start1Minutes < end2Minutes && start2Minutes < end1Minutes
}

/**
 * Generate available time slots for a given date
 */
export const getAvailableTimeSlots = (
  existingAppointments: ExistingAppointment[],
  serviceDurationMinutes: number,
  workingHours: { start: string; end: string } = { start: '08:00', end: '18:00' },
  slotInterval: number = 10 // Generate slots every 10 minutes for better granularity
): string[] => {
  const availableSlots: string[] = []
  
  const workStartMinutes = timeToMinutes(workingHours.start)
  const workEndMinutes = timeToMinutes(workingHours.end)
  
  // Generate potential start times every slotInterval minutes
  for (let minutes = workStartMinutes; minutes <= workEndMinutes - serviceDurationMinutes; minutes += slotInterval) {
    const startTime = minutesToTime(minutes)
    const endTime = addMinutesToTime(startTime, serviceDurationMinutes)
    
    // Check if this slot conflicts with any existing appointment
    const hasConflict = existingAppointments.some(appointment => 
      timeRangesOverlap(startTime, endTime, appointment.start_time, appointment.end_time)
    )
    
    if (!hasConflict) {
      availableSlots.push(startTime)
    }
  }
  
  return availableSlots
}

/**
 * Generate available time slots when "Any Professional" is selected
 * Returns slots where at least one active professional is available
 */
export const getAvailableTimeSlotsForAnyProfessional = async (
  userId: string,
  date: string,
  serviceDurationMinutes: number,
  workingHours: { start: string; end: string } = { start: '08:00', end: '18:00' },
  slotInterval: number = 10
): Promise<string[]> => {
  const { supabase } = await import('../lib/supabase')
  
  try {
    // Fetch all active staff members
    const { data: staffMembers, error: staffError } = await supabase
      .from('staff')
      .select('id')
      .eq('user_id', userId)
      .eq('ativo', true)

    if (staffError) throw staffError
    
    if (!staffMembers || staffMembers.length === 0) {
      return [] // No active staff, no available slots
    }

    // Fetch all appointments for the date
    const { data: appointments, error: appointmentsError } = await supabase
      .from('appointments')
      .select('professional_id, start_time, end_time')
      .eq('user_id', userId)
      .eq('date', date)
      .in('status', ['pendente', 'finalizado'])
      .not('professional_id', 'is', null) // Only appointments with assigned professionals

    if (appointmentsError) throw appointmentsError

    const existingAppointments = appointments || []
    const availableSlots: string[] = []
    
    const workStartMinutes = timeToMinutes(workingHours.start)
    const workEndMinutes = timeToMinutes(workingHours.end)
    
    // Generate potential start times every slotInterval minutes
    for (let minutes = workStartMinutes; minutes <= workEndMinutes - serviceDurationMinutes; minutes += slotInterval) {
      const startTime = minutesToTime(minutes)
      const endTime = addMinutesToTime(startTime, serviceDurationMinutes)
      
      // Check if at least one professional is available for this slot
      const hasAvailableProfessional = staffMembers.some(staff => {
        // Get appointments for this specific professional
        const professionalAppointments = existingAppointments.filter(apt => 
          apt.professional_id === staff.id
        )
        
        // Check if this professional has no conflicts with the proposed slot
        const hasConflict = professionalAppointments.some(appointment => 
          timeRangesOverlap(startTime, endTime, appointment.start_time, appointment.end_time)
        )
        
        return !hasConflict // This professional is available if no conflicts
      })
      
      if (hasAvailableProfessional) {
        availableSlots.push(startTime)
      }
    }
    
    return availableSlots
  } catch (error) {
    console.error('Error calculating available slots for any professional:', error)
    return []
  }
}

/**
 * Format duration in minutes to human readable string
 */
export const formatDuration = (minutes: number): string => {
  if (minutes < 60) {
    return `${minutes} min`
  }
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}min` : `${hours}h`
}

/**
 * Check if a date is in the past
 */
export const isDateInPast = (date: Date): boolean => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return date < today
}

/**
 * Format date to YYYY-MM-DD string
 */
export const formatDateForDB = (date: Date): string => {
  return formatLocalDate(date)
}

/**
 * Format date for display
 */
export const formatDateForDisplay = (date: Date | string): string => {
  const d = toDate(date);
  const currentLanguage = i18n.language || 'pt'
  const localeMap: Record<string, string> = {
    'pt': 'pt-BR',
    'en': 'en-US',
    'es': 'es-ES'
  }

  return d.toLocaleDateString(localeMap[currentLanguage] || 'pt-BR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })
}

/**
 * Format date for display in short format (for mobile/compact views)
 */
export const formatDateShort = (date: Date | string): string => {
  const d = toDate(date);
  const currentLanguage = i18n.language || 'pt'
  const localeMap: Record<string, string> = {
    'pt': 'pt-BR',
    'en': 'en-US',
    'es': 'es-ES'
  }

  return d.toLocaleDateString(localeMap[currentLanguage] || 'pt-BR', {
    day: '2-digit',
    month: '2-digit'
  })
}

/**
 * Format date range for weekly view
 */
export const formatWeekRange = (startDate: Date | string, endDate: Date | string): string => {
  const start = toDate(startDate);
  const end = toDate(endDate);
  const currentLanguage = i18n.language || 'pt'
  const localeMap: Record<string, string> = {
    'pt': 'pt-BR',
    'en': 'en-US',
    'es': 'es-ES'
  }

  const startStr = start.toLocaleDateString(localeMap[currentLanguage] || 'pt-BR', {
    day: '2-digit',
    month: '2-digit'
  })

  const endStr = end.toLocaleDateString(localeMap[currentLanguage] || 'pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })

  return `${startStr} - ${endStr}`
}

/**
 * Format date in compact form for mobile views
 * Returns format like: "Ter, 06/01/2026"
 */
export const formatDateCompact = (date: Date | string): string => {
  const d = toDate(date);
  const currentLanguage = i18n.language || 'pt'
  const localeMap: Record<string, string> = {
    'pt': 'pt-BR',
    'en': 'en-US',
    'es': 'es-ES'
  }

  const weekday = d.toLocaleDateString(localeMap[currentLanguage] || 'pt-BR', {
    weekday: 'short'
  })

  const dateStr = d.toLocaleDateString(localeMap[currentLanguage] || 'pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  })

  return `${weekday}, ${dateStr}`
}

/**
 * Format week range with full weekday names and abbreviated month for desktop
 * Returns format like: "terça-feira, 6 de jan - segunda-feira, 12 de jan de 2026"
 */
export const formatWeekRangeFull = (startDate: Date | string, endDate: Date | string): string => {
  const start = toDate(startDate);
  const end = toDate(endDate);
  const currentLanguage = i18n.language || 'pt'
  const localeMap: Record<string, string> = {
    'pt': 'pt-BR',
    'en': 'en-US',
    'es': 'es-ES'
  }

  const startWeekday = start.toLocaleDateString(localeMap[currentLanguage] || 'pt-BR', {
    weekday: 'long'
  })
  const startDay = start.getDate()
  const startMonth = start.toLocaleDateString(localeMap[currentLanguage] || 'pt-BR', {
    month: 'short'
  })

  const endWeekday = end.toLocaleDateString(localeMap[currentLanguage] || 'pt-BR', {
    weekday: 'long'
  })
  const endDay = end.getDate()
  const endMonth = end.toLocaleDateString(localeMap[currentLanguage] || 'pt-BR', {
    month: 'short'
  })
  const endYear = end.getFullYear()

  return `${startWeekday}, ${startDay} de ${startMonth} - ${endWeekday}, ${endDay} de ${endMonth} de ${endYear}`
}

/**
 * Check for time conflicts between appointments
 */
export async function hasTimeConflict({
  userId,
  professionalId,
  date,
  startTime,
  endTime,
  ignoreAppointmentId,
  allowOverlap = false
}: {
  userId: string
  professionalId: string | null
  date: string
  startTime: string
  endTime: string
  ignoreAppointmentId?: string
  allowOverlap?: boolean
}): Promise<boolean> {
  const { supabase } = await import('../lib/supabase')

  if (professionalId === null) {
    return false
  }

  if (allowOverlap) {
    return false
  }

  try {
    const query = supabase
      .from('appointments')
      .select('start_time, end_time')
      .eq('user_id', userId)
      .eq('professional_id', professionalId)
      .eq('date', date)
      .neq('status', 'cancelado')

    if (ignoreAppointmentId) {
      query.neq('id', ignoreAppointmentId)
    }

    const { data: existingAppointments, error } = await query

    if (error) {
      console.error('Error checking time conflicts:', error)
      return false
    }

    const hasConflict = (existingAppointments || []).some(appointment =>
      timeRangesOverlap(startTime, endTime, appointment.start_time, appointment.end_time)
    )

    return hasConflict
  } catch (error) {
    console.error('Unexpected error checking time conflicts:', error)
    return false
  }
}