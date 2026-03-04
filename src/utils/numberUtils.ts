/**
 * Number utilities for handling numeric inputs and conversions
 */
import i18n from '../i18n'

/**
 * Converts a value to number or null, handling empty strings and decimal separators
 * @param v - The value to convert (string, number, null, or undefined)
 * @returns A number or null
 */
export const toNumberOrNull = (v: string | number | null | undefined): number | null => {
  if (v === '' || v === null || v === undefined) return null
  if (typeof v === 'number') return isNaN(v) ? null : v
  if (typeof v === 'string') {
    // Normalize comma to dot and keep decimal point from <input type="number">
    const s = v.trim().replace(',', '.')
    const n = Number(s)
    return Number.isFinite(n) ? n : null
  }
  return isNaN(n) ? null : n
}

/**
 * Converts a value to number with fallback, safe for calculations
 * @param v - The value to convert
 * @param fallback - The fallback value (default: 0)
 * @returns A number (never null)
 */
export const safeNumber = (v: string | number | null | undefined, fallback: number = 0): number => {
  const n = toNumberOrNull(v)
  return n === null ? fallback : n
}

/**
 * Converts a value to number or zero for database fields that don't accept null
 * @param v - The value to convert
 * @returns A number (never null)
 */
export const toNumberOrZero = (v: string | number | null | undefined): number => {
  return safeNumber(v, 0)
}

/**
 * Formats a numeric value for display in input fields
 * @param v - The value to format
 * @returns A string representation for input display
 */
export const formatForInput = (v: number | null | undefined): string => {
  if (v === null || v === undefined) return ''
  return String(v)
}

/**
 * Formats currency in Brazilian Real
 * @param value - The numeric value to format
 * @param countryCode - The country code to determine currency (default: 'BR')
 * @param locale - Optional locale override (uses i18n.language if not provided)
 * @returns Formatted currency string
 */
const CURRENCY_MAP: Record<string, { locale: string; currency: string }> = {
  'BR': { locale: 'pt-BR', currency: 'BRL' },
  'US': { locale: 'en-US', currency: 'USD' },
  'IE': { locale: 'en-IE', currency: 'EUR' },
  'GB': { locale: 'en-GB', currency: 'GBP' },
  'DE': { locale: 'de-DE', currency: 'EUR' },
  'FR': { locale: 'fr-FR', currency: 'EUR' },
  'ES': { locale: 'es-ES', currency: 'EUR' },
  'IT': { locale: 'it-IT', currency: 'EUR' },
  'PT': { locale: 'pt-PT', currency: 'EUR' },
  'AR': { locale: 'es-AR', currency: 'ARS' },
  'MX': { locale: 'es-MX', currency: 'MXN' },
  'CO': { locale: 'es-CO', currency: 'COP' },
  'CL': { locale: 'es-CL', currency: 'CLP' },
  'PE': { locale: 'es-PE', currency: 'PEN' }
}

export const formatCurrency = (value: number, countryCode: string = 'BR', locale?: string): string => {
  const currencyInfo = CURRENCY_MAP[countryCode] || CURRENCY_MAP['BR']
  const effectiveLocale = locale || i18n.language || 'pt'
  
  // Map i18n language codes to locale strings
  const localeMap: Record<string, string> = {
    'pt': 'pt-BR',
    'en': 'en-US',
    'es': 'es-ES'
  }
  
  const formattingLocale = localeMap[effectiveLocale] || currencyInfo.locale
  
  return new Intl.NumberFormat(formattingLocale, {
    style: 'currency',
    currency: currencyInfo.currency
  }).format(value)
}

/**
 * Safe currency formatting that handles null/undefined values
 * @param value - The value to format (can be null/undefined)
 * @param countryCode - The country code to determine currency (default: 'BR')
 * @param locale - Optional locale override (uses i18n.language if not provided)
 * @returns Formatted currency string
 */
export const safeFormatCurrency = (value: number | null | undefined, countryCode: string = 'BR', locale?: string): string => {
  return formatCurrency(safeNumber(value, 0), countryCode, locale)
}

// Legacy function names for backward compatibility
export const formatMoneyBRL = (value: number): string => {
  return formatCurrency(value, 'BR')
}

export const safeFormatMoneyBRL = (value: number | null | undefined): string => {
  return safeFormatCurrency(value, 'BR')
}

/**
 * Calculate net value after discount
 * @param grossValue - The gross value
 * @param discountValue - The discount amount
 * @returns Net value (never negative)
 */
export const calculateNetValue = (grossValue: number | null | undefined, discountValue: number | null | undefined): number => {
  return Math.max(0, safeNumber(grossValue) - safeNumber(discountValue))
}