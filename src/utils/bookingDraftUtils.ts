/**
 * Utilities for managing booking draft state in sessionStorage
 */
import { formatLocalDate } from './timeUtils'
import { safeNumber } from './numberUtils'

export interface BookingDraft {
  salonId: string
  selectedServices: Array<{
    id: string
    name: string
    duration_minutes: number
    price: number
    preco_variavel: boolean
    category: string
  }>
  totalDuration: number
  totalPrice: number | null
  discountValue: number
  selectedProfessionalId?: string | null
  selectedProfessionalName?: string | null
  selectedDate?: string | null
  selectedTime?: string | null
  clientName?: string
  clientPhone?: string
}

const BOOKING_DRAFT_KEY = 'bookingDraft'

/**
 * Get the current booking draft from sessionStorage
 */
export const getBookingDraft = (): BookingDraft | null => {
  try {
    const draft = sessionStorage.getItem(BOOKING_DRAFT_KEY)
    if (!draft) return null
    
    const parsed = JSON.parse(draft) as BookingDraft
    
    // Validate required fields
    if (!parsed.salonId || !Array.isArray(parsed.selectedServices)) {
      return null
    }
    
    return parsed
  } catch (error) {
    console.error('Error parsing booking draft:', error)
    return null
  }
}

/**
 * Update booking draft in sessionStorage
 */
export const updateBookingDraft = (partialDraft: Partial<BookingDraft>): void => {
  try {
    const currentDraft = getBookingDraft()
    const updatedDraft = { ...currentDraft, ...partialDraft } as BookingDraft
    
    sessionStorage.setItem(BOOKING_DRAFT_KEY, JSON.stringify(updatedDraft))
  } catch (error) {
    console.error('Error updating booking draft:', error)
  }
}

/**
 * Clear booking draft from sessionStorage
 */
export const clearBookingDraft = (): void => {
  try {
    sessionStorage.removeItem(BOOKING_DRAFT_KEY)
  } catch (error) {
    console.error('Error clearing booking draft:', error)
  }
}

/**
 * Initialize booking draft with salon ID and empty services
 */
export const initializeBookingDraft = (salonId: string): BookingDraft => {
  const draft: BookingDraft = {
    salonId,
    selectedServices: [],
    totalDuration: 0,
    totalPrice: 0,
    discountValue: 0,
    selectedProfessionalId: null
  }
  
  updateBookingDraft(draft)
  return draft
}

/**
 * Calculate totals from selected services
 */
export const calculateTotals = (selectedServices: BookingDraft['selectedServices']) => {
  const totalDuration = selectedServices.reduce((total, service) => total + safeNumber(service.duration_minutes), 0)
  
  const hasVariablePrice = selectedServices.some(s => s.preco_variavel)
  const totalPrice = hasVariablePrice 
    ? null 
    : selectedServices.reduce((total, service) => total + safeNumber(service.price), 0)
  
  return { totalDuration, totalPrice }
}