/**
 * Utility functions for handling client birthdays
 */

export interface BirthdayInfo {
  day: number
  month: number
}

export const MONTH_NAMES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro'
]

export const MONTH_NAMES_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez'
]

/**
 * Get days in a specific month (considering leap year for February)
 */
export const getDaysInMonth = (month: number, year?: number): number => {
  if (month === 2) {
    const currentYear = year || new Date().getFullYear()
    return (currentYear % 4 === 0 && currentYear % 100 !== 0) || currentYear % 400 === 0 ? 29 : 28
  }
  
  const daysInMonth: { [key: number]: number } = {
    1: 31, 3: 31, 4: 30, 5: 31, 6: 30,
    7: 31, 8: 31, 9: 30, 10: 31, 11: 30, 12: 31
  }
  
  return daysInMonth[month] || 31
}

/**
 * Format birthday as DD/MM
 */
export const formatBirthday = (day?: number | null, month?: number | null): string => {
  if (!day || !month) return ''
  const dayStr = day < 10 ? '0' + day : day.toString()
  const monthStr = month < 10 ? '0' + month : month.toString()
  return dayStr + '/' + monthStr
}

/**
 * Format birthday as "DD de Mês"
 */
export const formatBirthdayLong = (day?: number | null, month?: number | null): string => {
  if (!day || !month) return ''
  return day + ' de ' + MONTH_NAMES[month - 1]
}

/**
 * Calculate days until next birthday from today
 */
export const daysUntilBirthday = (day: number, month: number): number => {
  const today = new Date()
  const currentYear = today.getFullYear()
  
  let birthdayThisYear = new Date(currentYear, month - 1, day)
  
  if (birthdayThisYear < today) {
    birthdayThisYear = new Date(currentYear + 1, month - 1, day)
  }
  
  const diffTime = birthdayThisYear.getTime() - today.getTime()
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
  
  return diffDays
}

/**
 * Check if birthday is today
 */
export const isBirthdayToday = (day?: number | null, month?: number | null): boolean => {
  if (!day || !month) return false
  
  const today = new Date()
  return today.getDate() === day && today.getMonth() + 1 === month
}

/**
 * Check if birthday is this week (next 7 days)
 */
export const isBirthdayThisWeek = (day?: number | null, month?: number | null): boolean => {
  if (!day || !month) return false
  
  const days = daysUntilBirthday(day, month)
  return days >= 0 && days <= 7
}

/**
 * Check if birthday is this month
 */
export const isBirthdayThisMonth = (day?: number | null, month?: number | null): boolean => {
  if (!day || !month) return false
  
  const today = new Date()
  return today.getMonth() + 1 === month
}

/**
 * Group clients by birthday month
 */
export const groupClientsByMonth = <T extends { birthday_day?: number | null; birthday_month?: number | null }>(
  clients: T[]
): { [month: number]: T[] } => {
  const grouped: { [month: number]: T[] } = {}
  
  clients.forEach(client => {
    if (client.birthday_month) {
      if (!grouped[client.birthday_month]) {
        grouped[client.birthday_month] = []
      }
      grouped[client.birthday_month].push(client)
    }
  })
  
  Object.keys(grouped).forEach(month => {
    grouped[parseInt(month)].sort((a, b) => {
      const dayA = a.birthday_day || 0
      const dayB = b.birthday_day || 0
      return dayA - dayB
    })
  })
  
  return grouped
}

/**
 * Sort clients by proximity to next birthday
 */
export const sortClientsByNextBirthday = <T extends { birthday_day?: number | null; birthday_month?: number | null }>(
  clients: T[]
): T[] => {
  return [...clients]
    .filter(client => client.birthday_day && client.birthday_month)
    .sort((a, b) => {
      const daysA = daysUntilBirthday(a.birthday_day!, a.birthday_month!)
      const daysB = daysUntilBirthday(b.birthday_day!, b.birthday_month!)
      return daysA - daysB
    })
}

/**
 * Get birthday status for display
 */
export const getBirthdayStatus = (day?: number | null, month?: number | null): {
  label: string
  color: string
  days: number
} | null => {
  if (!day || !month) return null
  
  const days = daysUntilBirthday(day, month)
  
  if (days === 0) {
    return {
      label: 'Hoje',
      color: 'bg-pink-100 text-pink-800 border-pink-300',
      days
    }
  } else if (days === 1) {
    return {
      label: 'Amanhã',
      color: 'bg-orange-100 text-orange-800 border-orange-300',
      days
    }
  } else if (days <= 7) {
    return {
      label: 'Em ' + days + ' dias',
      color: 'bg-yellow-100 text-yellow-800 border-yellow-300',
      days
    }
  } else if (days <= 30) {
    return {
      label: 'Em ' + days + ' dias',
      color: 'bg-blue-100 text-blue-800 border-blue-300',
      days
    }
  } else {
    return {
      label: formatBirthday(day, month),
      color: 'bg-gray-100 text-gray-800 border-gray-300',
      days
    }
  }
}

/**
 * Validate birthday day for given month
 */
export const isValidBirthdayDay = (day: number, month: number): boolean => {
  if (day < 1) return false
  const maxDays = getDaysInMonth(month)
  return day <= maxDays
}

/**
 * Calculate days since birthday (returns negative for past birthdays)
 */
export const daysSinceBirthday = (day: number, month: number): number => {
  const today = new Date()
  const currentYear = today.getFullYear()

  const birthdayThisYear = new Date(currentYear, month - 1, day)

  if (birthdayThisYear <= today) {
    const diffTime = today.getTime() - birthdayThisYear.getTime()
    return Math.floor(diffTime / (1000 * 60 * 60 * 24))
  }

  return -daysUntilBirthday(day, month)
}

/**
 * Check if birthday is within lookback window (past X days until today)
 */
export const isBirthdayInLookbackWindow = (
  day: number,
  month: number,
  lookbackDays: number = 7
): boolean => {
  const daysSince = daysSinceBirthday(day, month)
  return daysSince >= 0 && daysSince <= lookbackDays
}

/**
 * Get birthday date for current year
 */
export const getBirthdayDateForYear = (day: number, month: number, year?: number): Date => {
  const targetYear = year || new Date().getFullYear()
  return new Date(targetYear, month - 1, day)
}

/**
 * Get current year
 */
export const getCurrentYear = (): number => {
  return new Date().getFullYear()
}

/**
 * Calculate days until/since birthday (negative if past, positive if future)
 */
export const daysFromBirthday = (day: number, month: number): number => {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const currentYear = today.getFullYear()
  const birthdayThisYear = new Date(currentYear, month - 1, day)
  birthdayThisYear.setHours(0, 0, 0, 0)

  const diffTime = birthdayThisYear.getTime() - today.getTime()
  const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24))

  return diffDays
}
