/**
 * Unit conversion utilities for the new inventory system
 */

export type BaseUnit = 'g' | 'ml' | 'un'
export type PurchaseUnit = 'g' | 'kg' | 'ml' | 'l' | 'un' | 'display_unit'

export interface ProductInventoryInfo {
  base_unit: BaseUnit
  unit_size_in_base?: number | null
  display_unit_label?: string | null
  stock_quantity_base: number
}

/**
 * Convert quantity from one unit to base unit
 */
export const convertToBaseUnit = (
  quantity: number,
  fromUnit: PurchaseUnit,
  productInfo: ProductInventoryInfo
): number => {
  if (quantity <= 0) return 0

  switch (fromUnit) {
    case 'kg':
      if (productInfo.base_unit !== 'g') {
        throw new Error(`Cannot convert kg to ${productInfo.base_unit}. Product base unit must be 'g'.`)
      }
      return quantity * 1000

    case 'l':
      if (productInfo.base_unit !== 'ml') {
        throw new Error(`Cannot convert liters to ${productInfo.base_unit}. Product base unit must be 'ml'.`)
      }
      return quantity * 1000

    case 'display_unit':
      if (!productInfo.unit_size_in_base || productInfo.unit_size_in_base <= 0) {
        throw new Error('Cannot convert display units: product has no valid unit size configured.')
      }
      return quantity * productInfo.unit_size_in_base

    case 'g':
    case 'ml':
    case 'un':
      if (fromUnit !== productInfo.base_unit) {
        throw new Error(`Purchase unit '${fromUnit}' does not match product base unit '${productInfo.base_unit}'.`)
      }
      return quantity

    default:
      throw new Error(`Unsupported purchase unit: ${fromUnit}`)
  }
}

/**
 * Get available purchase units for a product
 */
export const getAvailablePurchaseUnits = (productInfo: ProductInventoryInfo): Array<{
  value: PurchaseUnit
  label: string
  description?: string
}> => {
  const units: Array<{ value: PurchaseUnit; label: string; description?: string }> = []

  // Always include the base unit
  switch (productInfo.base_unit) {
    case 'g':
      units.push(
        { value: 'g', label: 'Gramas (g)' },
        { value: 'kg', label: 'Quilogramas (kg)', description: '1 kg = 1.000 g' }
      )
      break
    case 'ml':
      units.push(
        { value: 'ml', label: 'Mililitros (ml)' },
        { value: 'l', label: 'Litros (l)', description: '1 l = 1.000 ml' }
      )
      break
    case 'un':
      units.push({ value: 'un', label: 'Unidades (un)' })
      break
  }

  // Add display unit if configured
  if (productInfo.display_unit_label && productInfo.unit_size_in_base && productInfo.unit_size_in_base > 0) {
    units.push({
      value: 'display_unit',
      label: `${productInfo.display_unit_label} (${productInfo.unit_size_in_base} ${productInfo.base_unit})`,
      description: `1 ${productInfo.display_unit_label} = ${productInfo.unit_size_in_base} ${productInfo.base_unit}`
    })
  }

  return units
}

/**
 * Format stock display with base and display units
 */
export const formatStockDisplay = (productInfo: ProductInventoryInfo): {
  primary: string
  secondary?: string
  remainder?: string
} => {
  const {
    stock_quantity_base,
    base_unit,
    unit_size_in_base,
    display_unit_label
  } = productInfo

  // Sanitiza estoque
  const stock = Number.isFinite(stock_quantity_base) && stock_quantity_base > 0
    ? stock_quantity_base
    : 0

  const hasDisplay =
    !!display_unit_label &&
    !!unit_size_in_base &&
    Number(unit_size_in_base) > 0

  // Sem display configurado → só base
  if (!hasDisplay) {
    return { primary: `${stock.toLocaleString('pt-BR')} ${base_unit}` }
  }

  const size = Number(unit_size_in_base)
  const displayCount = Math.floor(stock / size)
  const remainderBase = stock % size

  // Nunca mostrar "0 <display>"
  if (displayCount <= 0) {
    return { primary: `${stock.toLocaleString('pt-BR')} ${base_unit}` }
  }

  // Pluralização simples mantendo o case original do label informado
  const label = display_unit_label!
  const labelText = displayCount === 1 ? label : `${label}s`
  const completeText = displayCount === 1 ? 'completo' : 'completos'

  // Formato: "5 potes completos mais 200ml" ou "1 pote completo" (sem resto)
  let primary = `${displayCount.toLocaleString('pt-BR')} ${labelText} ${completeText}`

  if (remainderBase > 0) {
    primary += ` mais ${remainderBase.toLocaleString('pt-BR')}${base_unit}`
  }

  return {
    primary,
    remainder: undefined,
    secondary: undefined
  }
}

/**
 * Get base unit options for product creation
 */
export const getBaseUnitOptions = (): Array<{ value: BaseUnit; label: string; description: string }> => [
  { 
    value: 'g', 
    label: 'Gramas (g)', 
    description: 'Para produtos sólidos medidos por peso' 
  },
  { 
    value: 'ml', 
    label: 'Mililitros (ml)', 
    description: 'Para produtos líquidos medidos por volume' 
  },
  { 
    value: 'un', 
    label: 'Unidades (un)', 
    description: 'Para produtos contáveis (peças, itens individuais)' 
  }
]

/**
 * Validate unit conversion
 */
export const validateUnitConversion = (
  fromUnit: PurchaseUnit,
  productInfo: ProductInventoryInfo
): { isValid: boolean; error?: string } => {
  try {
    // Test conversion with a dummy quantity
    convertToBaseUnit(1, fromUnit, productInfo)
    return { isValid: true }
  } catch (error: any) {
    return { isValid: false, error: error.message }
  }
}

/**
 * Get conversion helper text for UI
 */
export const getConversionHelperText = (
  fromUnit: PurchaseUnit,
  productInfo: ProductInventoryInfo
): string | null => {
  switch (fromUnit) {
    case 'kg':
      return productInfo.base_unit === 'g' ? '1 kg = 1.000 g' : null
    case 'l':
      return productInfo.base_unit === 'ml' ? '1 l = 1.000 ml' : null
    case 'display_unit':
      if (productInfo.display_unit_label && productInfo.unit_size_in_base) {
        return `1 ${productInfo.display_unit_label} = ${productInfo.unit_size_in_base} ${productInfo.base_unit}`
      }
      return null
    default:
      return null
  }
}