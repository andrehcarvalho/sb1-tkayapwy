// src/utils/trialUtils.ts
export const TRIAL_DAYS = 7

export function getTrialInfo(createdAtISO?: string | null) {
  if (!createdAtISO) {
    return { isExpired: true, daysLeft: 0, start: null, end: null }
  }

  const start = new Date(createdAtISO)
  const end = new Date(start)
  end.setDate(end.getDate() + TRIAL_DAYS)

  const now = new Date()
  const isExpired = now >= end

  // arredonda para cima p/ mostrar “faltam X dias”
  const msLeft = end.getTime() - now.getTime()
  const daysLeft = isExpired ? 0 : Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)))

  return { isExpired, daysLeft, start, end }
}