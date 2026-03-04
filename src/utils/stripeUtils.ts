/**
 * Stripe utilities for handling subscription pricing and formatting
 */
import { formatCurrency } from './numberUtils'

/**
 * Formats a Stripe price (stored in cents) to a localized currency string
 *
 * Stripe stores prices in the smallest currency unit (cents for USD/BRL, etc.)
 * This function converts to the main unit and formats with the appropriate currency symbol.
 *
 * @param unitAmount - The price in cents (e.g., 9700 for R$ 97.00)
 * @param currency - The ISO currency code (e.g., 'brl', 'usd', 'eur')
 * @param countryCode - Optional country code for regional formatting (default: 'BR')
 * @returns Formatted currency string (e.g., "R$ 97,00")
 *
 * @example
 * formatStripePrice(9700, 'brl') // Returns "R$ 97,00"
 * formatStripePrice(5000, 'usd', 'US') // Returns "$50.00"
 */
export const formatStripePrice = (
  unitAmount: number | null | undefined,
  currency: string | null | undefined,
  countryCode?: string
): string | null => {
  if (!unitAmount || !currency) {
    return null
  }

  // Convert from cents to main currency unit (divide by 100)
  const priceInMainUnit = unitAmount / 100

  // Map currency codes to country codes for proper formatting
  const currencyToCountry: Record<string, string> = {
    brl: 'BR',
    usd: 'US',
    eur: 'IE', // Default to Ireland for EUR
    gbp: 'GB',
    ars: 'AR',
    mxn: 'MX',
    cop: 'CO',
    clp: 'CL',
    pen: 'PE',
  }

  const effectiveCountryCode = countryCode || currencyToCountry[currency.toLowerCase()] || 'BR'

  return formatCurrency(priceInMainUnit, effectiveCountryCode)
}

/**
 * Formats a Stripe price with a frequency suffix
 *
 * @param unitAmount - The price in cents
 * @param currency - The ISO currency code
 * @param frequency - The billing frequency (e.g., 'month', 'year')
 * @param countryCode - Optional country code for regional formatting
 * @returns Formatted string with frequency (e.g., "R$ 97,00/mês")
 */
export const formatStripePriceWithFrequency = (
  unitAmount: number | null | undefined,
  currency: string | null | undefined,
  frequency: 'month' | 'year' = 'month',
  countryCode?: string
): string | null => {
  const formattedPrice = formatStripePrice(unitAmount, currency, countryCode)

  if (!formattedPrice) {
    return null
  }

  const frequencySuffix = frequency === 'month' ? '/mês' : '/ano'

  return `${formattedPrice}${frequencySuffix}`
}
