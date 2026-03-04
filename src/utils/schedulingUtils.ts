/**
 * Scheduling utilities for salon hours, staff shifts, and availability
 */
import { supabase } from '../lib/supabase'

export interface SalonHours {
  user_id: string
  weekday: number // 0-6 (Sunday-Saturday)
  is_open: boolean
  open_time: string | null
  close_time: string | null
}

export interface SalonException {
  id: string
  user_id: string
  date: string
  is_closed: boolean
  open_time: string | null
  close_time: string | null
  note: string | null
}

export interface StaffShift {
  id: string
  user_id: string
  staff_id: string
  weekday: number // 0-6 (Sunday-Saturday)
  start_time: string
  end_time: string
}

export interface StaffTimeOff {
  id: string
  user_id: string
  staff_id: string
  starts_at: string // ISO string (timestamptz)
  ends_at: string // ISO string (timestamptz)
  reason: string | null
}

/**
 * Get weekday number from date (0 = Sunday, 6 = Saturday)
 */
export const getWeekday = (date: Date): number => {
  return date.getDay()
}

/**
 * Format time for database storage (HH:MM format)
 */
export const formatTimeForDB = (time: string): string => {
  // Ensure HH:MM format
  return time.slice(0, 5)
}

/**
 * Convert local datetime to UTC for timestamptz storage
 */
export const toUTCTimestamp = (localDateTime: string): string => {
  return new Date(localDateTime).toISOString()
}

/**
 * Convert UTC timestamp to local datetime for display
 */
export const fromUTCTimestamp = (utcTimestamp: string): string => {
  const date = new Date(utcTimestamp)
  // Return in YYYY-MM-DDTHH:MM format for datetime-local input
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')
  return `${year}-${month}-${day}T${hours}:${minutes}`
}

/**
 * Fetch salon hours for a user
 */
export const fetchSalonHours = async (userId: string): Promise<SalonHours[]> => {
  const { data, error } = await supabase
    .from('salon_hours')
    .select('*')
    .eq('user_id', userId)
    .order('weekday', { ascending: true })

  if (error) throw error
  return data || []
}

/**
 * Update salon hours for a specific weekday
 */
export const updateSalonHours = async (
  userId: string,
  weekday: number,
  isOpen: boolean,
  openTime: string | null,
  closeTime: string | null
): Promise<void> => {
  const { error } = await supabase
    .from('salon_hours')
    .upsert({
      user_id: userId,
      weekday,
      is_open: isOpen,
      open_time: isOpen ? formatTimeForDB(openTime!) : null,
      close_time: isOpen ? formatTimeForDB(closeTime!) : null
    })

  if (error) throw error
}

/**
 * Fetch salon exceptions for a user
 */
export const fetchSalonExceptions = async (userId: string): Promise<SalonException[]> => {
  const { data, error } = await supabase
    .from('salon_exceptions')
    .select('*')
    .eq('user_id', userId)
    .order('date', { ascending: false })

  if (error) throw error
  return data || []
}

/**
 * Create a new salon exception
 */
export const createSalonException = async (
  userId: string,
  date: string,
  isClosed: boolean,
  openTime: string | null,
  closeTime: string | null,
  note: string | null
): Promise<void> => {
  const { error } = await supabase
    .from('salon_exceptions')
    .insert({
      user_id: userId,
      date,
      is_closed: isClosed,
      open_time: !isClosed ? formatTimeForDB(openTime!) : null,
      close_time: !isClosed ? formatTimeForDB(closeTime!) : null,
      note
    })

  if (error) throw error
}

/**
 * Update a salon exception
 */
export const updateSalonException = async (
  id: string,
  isClosed: boolean,
  openTime: string | null,
  closeTime: string | null,
  note: string | null
): Promise<void> => {
  const { error } = await supabase
    .from('salon_exceptions')
    .update({
      is_closed: isClosed,
      open_time: !isClosed ? formatTimeForDB(openTime!) : null,
      close_time: !isClosed ? formatTimeForDB(closeTime!) : null,
      note
    })
    .eq('id', id)

  if (error) throw error
}

/**
 * Delete a salon exception
 */
export const deleteSalonException = async (id: string): Promise<void> => {
  const { error } = await supabase
    .from('salon_exceptions')
    .delete()
    .eq('id', id)

  if (error) throw error
}

/**
 * Fetch staff shifts for a user
 */
export const fetchStaffShifts = async (userId: string, staffId?: string): Promise<StaffShift[]> => {
  let query = supabase
    .from('staff_shifts')
    .select('*')
    .eq('user_id', userId)

  if (staffId) {
    query = query.eq('staff_id', staffId)
  }

  const { data, error } = await query.order('weekday', { ascending: true })

  if (error) throw error
  return data || []
}

/**
 * Create a new staff shift
 */
export const createStaffShift = async (
  userId: string,
  staffId: string,
  weekday: number,
  startTime: string,
  endTime: string
): Promise<void> => {
  const { error } = await supabase
    .from('staff_shifts')
    .insert({
      user_id: userId,
      staff_id: staffId,
      weekday,
      start_time: formatTimeForDB(startTime),
      end_time: formatTimeForDB(endTime)
    })

  if (error) throw error
}

/**
 * Update a staff shift
 */
export const updateStaffShift = async (
  id: string,
  startTime: string,
  endTime: string
): Promise<void> => {
  const { error } = await supabase
    .from('staff_shifts')
    .update({
      start_time: formatTimeForDB(startTime),
      end_time: formatTimeForDB(endTime)
    })
    .eq('id', id)

  if (error) throw error
}

/**
 * Delete a staff shift
 */
export const deleteStaffShift = async (id: string): Promise<void> => {
  const { error } = await supabase
    .from('staff_shifts')
    .delete()
    .eq('id', id)

  if (error) throw error
}

/**
 * Delete all staff shifts for a professional on a specific weekday
 */
export const clearStaffShifts = async (
  userId: string,
  staffId: string,
  weekday: number
): Promise<void> => {
  const { error } = await supabase
    .from('staff_shifts')
    .delete()
    .eq('user_id', userId)
    .eq('staff_id', staffId)
    .eq('weekday', weekday)

  if (error) throw error
}

/**
 * Fetch staff time off for a user
 */
export const fetchStaffTimeOff = async (
  userId: string,
  staffId?: string,
  dateFrom?: string,
  dateTo?: string
): Promise<StaffTimeOff[]> => {
  let query = supabase
    .from('staff_time_off')
    .select('*')
    .eq('user_id', userId)

  if (staffId) {
    query = query.eq('staff_id', staffId)
  }

  if (dateFrom) {
    query = query.gte('starts_at', dateFrom)
  }

  if (dateTo) {
    query = query.lte('ends_at', dateTo)
  }

  const { data, error } = await query.order('starts_at', { ascending: true })

  if (error) throw error
  return data || []
}

/**
 * Create a new staff time off entry
 */
export const createStaffTimeOff = async (
  userId: string,
  staffId: string,
  startsAt: string, // Local datetime string
  endsAt: string, // Local datetime string
  reason: string | null
): Promise<void> => {
  const { error } = await supabase
    .from('staff_time_off')
    .insert({
      user_id: userId,
      staff_id: staffId,
      starts_at: toUTCTimestamp(startsAt),
      ends_at: toUTCTimestamp(endsAt),
      reason
    })

  if (error) throw error
}

/**
 * Update a staff time off entry
 */
export const updateStaffTimeOff = async (
  id: string,
  startsAt: string, // Local datetime string
  endsAt: string, // Local datetime string
  reason: string | null
): Promise<void> => {
  const { error } = await supabase
    .from('staff_time_off')
    .update({
      starts_at: toUTCTimestamp(startsAt),
      ends_at: toUTCTimestamp(endsAt),
      reason
    })
    .eq('id', id)

  if (error) throw error
}

/**
 * Delete a staff time off entry
 */
export const deleteStaffTimeOff = async (id: string): Promise<void> => {
  const { error } = await supabase
    .from('staff_time_off')
    .delete()
    .eq('id', id)

  if (error) throw error
}

/**
 * Get weekday names in Portuguese
 */
export const getWeekdayNames = (): string[] => {
  return ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
}

/**
 * Get weekday name for a specific weekday number
 */
export const getWeekdayName = (weekday: number): string => {
  const names = getWeekdayNames()
  return names[weekday] || 'Desconhecido'
}

/**
 * Validate time range
 */
export const validateTimeRange = (startTime: string, endTime: string): boolean => {
  if (!startTime || !endTime) return false
  return startTime < endTime
}

/**
 * Check if a date has a salon exception
 */
export const getSalonExceptionForDate = async (
  userId: string,
  date: string
): Promise<SalonException | null> => {
  const { data, error } = await supabase
    .from('salon_exceptions')
    .select('*')
    .eq('user_id', userId)
    .eq('date', date)
    .maybeSingle()

  if (error) throw error
  return data
}

/**
 * Check if salon is open on a specific date and time
 * This is a client-side helper - the authoritative check is in the Edge Function
 */
export const isSalonOpenClientSide = async (
  userId: string,
  date: Date,
  time: string
): Promise<boolean> => {
  const dateStr = date.toISOString().split('T')[0]
  const weekday = getWeekday(date)

  // Check for exceptions first
  const exception = await getSalonExceptionForDate(userId, dateStr)
  if (exception) {
    if (exception.is_closed) return false
    if (exception.open_time && exception.close_time) {
      return time >= exception.open_time && time <= exception.close_time
    }
    return false
  }

  // Check regular salon hours
  const { data: salonHours, error } = await supabase
    .from('salon_hours')
    .select('*')
    .eq('user_id', userId)
    .eq('weekday', weekday)
    .maybeSingle()

  if (error) throw error
  if (!salonHours || !salonHours.is_open) return false
  if (!salonHours.open_time || !salonHours.close_time) return false

  return time >= salonHours.open_time && time <= salonHours.close_time
}