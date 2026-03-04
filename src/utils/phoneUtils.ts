/**
 * Phone number utilities with E.164 standardization support
 */
import i18n from '../i18n'

// Country dialing codes mapping
const COUNTRY_DIALING_CODES: Record<string, string> = {
  'BR': '+55', // Brazil
  'IE': '+353', // Ireland
  'US': '+1',  // United States
  'GB': '+44', // United Kingdom
  'DE': '+49', // Germany
  'FR': '+33', // France
  'ES': '+34', // Spain
  'IT': '+39', // Italy
  'PT': '+351', // Portugal
  'AR': '+54', // Argentina
  'MX': '+52', // Mexico
  'CO': '+57', // Colombia
  'CL': '+56', // Chile
  'PE': '+51', // Peru
}

// Country formatting rules
const COUNTRY_FORMATTING_RULES: Record<string, (phone: string) => string> = {
  'BR': (phone: string) => {
    // Remove country code for formatting
    const number = phone.replace('+55', '')
    if (number.length === 11) {
      // Mobile: (+55) 11 98765-4321
      return `(+55) ${number.slice(0, 2)} ${number.slice(2, 7)}-${number.slice(7)}`
    } else if (number.length === 10) {
      // Landline: (+55) 11 8765-4321
      return `(+55) ${number.slice(0, 2)} ${number.slice(2, 6)}-${number.slice(6)}`
    }
    return phone // Return as-is if doesn't match expected format
  },
  'IE': (phone: string) => {
    // Remove country code for formatting
    const number = phone.replace('+353', '')
    if (number.length === 9) {
      // Mobile: (+353) 87 343 8769
      return `(+353) ${number.slice(0, 2)} ${number.slice(2, 5)} ${number.slice(5)}`
    } else if (number.length === 8) {
      // Landline: (+353) 1 234 5678
      return `(+353) ${number.slice(0, 1)} ${number.slice(1, 4)} ${number.slice(4)}`
    }
    return phone // Return as-is if doesn't match expected format
  },
  'US': (phone: string) => {
    // Remove country code for formatting
    const number = phone.replace('+1', '')
    if (number.length === 10) {
      // US format: (+1) 555 123-4567
      return `(+1) ${number.slice(0, 3)} ${number.slice(3, 6)}-${number.slice(6)}`
    }
    return phone
  }
}

/**
 * Normalizes a phone number to E.164 format
 * @param phone - The phone number string to normalize
 * @param userCountry - The user's country code (e.g., 'BR', 'IE')
 * @returns A phone number in E.164 format (e.g., '+5511987654321')
 */
export const normalizePhoneNumber = (phone: string, userCountry: string = 'BR'): string => {
  if (!phone) return ''
  
  // Remove all non-numeric characters except +
  let cleaned = phone.replace(/[^\d+]/g, '')
  
  // If already starts with +, assume it's already in international format
  if (cleaned.startsWith('+')) {
    return cleaned
  }
  
  // If starts with 00, replace with +
  if (cleaned.startsWith('00')) {
    return '+' + cleaned.slice(2)
  }
  
  // Get the country dialing code
  const dialingCode = COUNTRY_DIALING_CODES[userCountry] || COUNTRY_DIALING_CODES['BR']
  
  // For Brazil, handle special cases
  if (userCountry === 'BR') {
    // Remove leading 0 if present (common in Brazil)
    if (cleaned.startsWith('0')) {
      cleaned = cleaned.slice(1)
    }
    
    // If number has 8 or 9 digits, assume it's missing area code
    if (cleaned.length === 8 || cleaned.length === 9) {
      // Default to São Paulo area code (11) - this could be configurable
      cleaned = '11' + cleaned
    }
  }
  
  // For Ireland, handle special cases
  if (userCountry === 'IE') {
    // Remove leading 0 if present (common in Ireland)
    if (cleaned.startsWith('0')) {
      cleaned = cleaned.slice(1)
    }
  }
  
  // Add country dialing code
  return dialingCode + cleaned
}

/**
 * Formats a phone number for display based on country rules
 * @param phone - The phone number in E.164 format
 * @param userCountry - The user's country code for formatting rules
 * @returns A formatted phone number string for display
 */
export const formatPhoneNumberForDisplay = (phone: string, userCountry: string = 'BR'): string => {
  if (!phone) return ''
  
  // Ensure phone is in E.164 format
  const normalizedPhone = phone.startsWith('+') ? phone : normalizePhoneNumber(phone, userCountry)
  
  // Apply country-specific formatting
  const formatter = COUNTRY_FORMATTING_RULES[userCountry]
  if (formatter) {
    return formatter(normalizedPhone)
  }
  
  // Default formatting: just return the E.164 number
  return normalizedPhone
}

/**
 * Validates if a phone number is in valid E.164 format
 * @param phone - The phone number to validate
 * @returns True if the phone number is valid E.164 format
 */
export const isValidPhoneNumber = (phone: string): boolean => {
  if (!phone) return false
  
  // E.164 format: starts with + followed by 1-15 digits
  const e164Regex = /^\+[1-9]\d{1,14}$/
  return e164Regex.test(phone)
}

/**
 * Compares two phone numbers after normalization
 * @param phone1 - First phone number
 * @param phone2 - Second phone number
 * @param userCountry - User's country code for normalization
 * @returns True if the normalized phone numbers are equal
 */
export const comparePhoneNumbers = (phone1: string, phone2: string, userCountry: string = 'BR'): boolean => {
  const normalized1 = normalizePhoneNumber(phone1, userCountry)
  const normalized2 = normalizePhoneNumber(phone2, userCountry)
  return normalized1 === normalized2
}

/**
 * Extracts country code from E.164 phone number
 * @param phone - Phone number in E.164 format
 * @returns Country code or null if not found
 */
export const extractCountryFromPhone = (phone: string): string | null => {
  if (!phone.startsWith('+')) return null
  
  // Check for known country codes
  for (const [country, code] of Object.entries(COUNTRY_DIALING_CODES)) {
    if (phone.startsWith(code)) {
      return country
    }
  }
  
  return null
}

/**
 * Gets country options for phone number selection
 * @returns Array of country options with code, name, flag, and dialing code
 */
export const getPhoneCountryOptions = () => {
  return Object.entries(COUNTRY_DIALING_CODES).map(([code, dialingCode]) => {
    const countryNames: Record<string, { name: string; flag: string }> = {
      'BR': { name: 'Brasil', flag: '🇧🇷' },
      'IE': { name: 'Irlanda', flag: '🇮🇪' },
      'US': { name: 'Estados Unidos', flag: '🇺🇸' }, // Keep for direct mapping
      'GB': { name: 'Reino Unido', flag: '🇬🇧' },
      'DE': { name: 'Alemanha', flag: '🇩🇪' },
      'FR': { name: 'França', flag: '🇫🇷' },
      'ES': { name: 'Espanha', flag: '🇪🇸' },
      'IT': { name: 'Itália', flag: '🇮🇹' },
      'PT': { name: 'Portugal', flag: '🇵🇹' },
      'AR': { name: 'Argentina', flag: '🇦🇷' },
      'MX': { name: 'México', flag: '🇲🇽' },
      'CO': { name: 'Colômbia', flag: '🇨🇴' },
      'CL': { name: 'Chile', flag: '🇨🇱' },
      'PE': { name: 'Peru', flag: '🇵🇪' }
    }
    
    const countryInfo = countryNames[code] || { name: code, flag: '🌍' }
    
    return {
      code,
      name: i18n.t(`countries.${code}`, { defaultValue: countryInfo.name }), // Use i18n for country names
      flag: countryInfo.flag,
      dialingCode,
      displayName: `${countryInfo.flag} ${countryInfo.name} (${dialingCode})`
    }
  }).sort((a, b) => a.name.localeCompare(b.name))
}

/**
 * Formats a phone number for WhatsApp (removes all non-digit characters except +)
 * @param phone - The phone number to format
 * @param userCountry - The user's country code
 * @returns A phone number formatted for WhatsApp (e.g., '5511987654321')
 */
export const formatPhoneForWhatsApp = (phone: string, userCountry: string = 'BR'): string => {
  if (!phone) return ''

  // Normalize to E.164 format first
  const normalized = normalizePhoneNumber(phone, userCountry)

  // Remove the + for WhatsApp
  return normalized.replace('+', '')
}

// Legacy function for backward compatibility
const formatPhoneNumber = formatPhoneNumberForDisplay