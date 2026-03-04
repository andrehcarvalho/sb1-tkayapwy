import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { X, Save, ShoppingCart, DollarSign, HelpCircle, Info, Lightbulb } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Tooltip } from '../ui/Tooltip'
import { PURCHASE_PAYMENT_METHODS } from '../../utils/constants'
import { toNumberOrNull, safeNumber, formatCurrency } from '../../utils/numberUtils'
import { 
  getAvailablePurchaseUnits, 
  convertToBaseUnit, 
  getConversionHelperText,
  validateUnitConversion,
  type ProductInventoryInfo,
  type PurchaseUnit 
} from '../../utils/unitConversions'
import { useAuth } from '../../contexts/AuthContext'

interface Product {
  id: string
  name: string
  unit_of_measure: string // Legacy
  stock_quantity: number // Legacy
  base_unit: 'g' | 'ml' | 'un'
  unit_size_in_base: number | null
  display_unit_label: string | null
  stock_quantity_base: number
  min_stock: number | null
  price?: number
}

interface ProductPurchaseFormData {
  product_id: string
  purchase_date: string
  quantity_purchased: number
  unit_cost: number
  payment_method: string
  payment_date: string | null
  payment_status: 'Pendente' | 'Pago'
  supplier: string
  purchase_unit: PurchaseUnit
  due_date: string | null
}

interface ProductPurchaseModalProps {
  isOpen: boolean
  onClose: () => void
  product: Product | null
  onSave: (purchaseData: ProductPurchaseFormData) => Promise<void>
}

export const ProductPurchaseModal: React.FC<ProductPurchaseModalProps> = ({
  isOpen,
  onClose,
  product,
  onSave
}) => {
  const { t } = useTranslation('common')
  const { profile } = useAuth()
  const [formData, setFormData] = useState<ProductPurchaseFormData>({
    product_id: product?.id || '',
    purchase_date: new Date().toISOString().split('T')[0],
    quantity_purchased: 1,
    unit_cost: 0,
    payment_method: PURCHASE_PAYMENT_METHODS[0],
    payment_date: null,
    payment_status: 'Pendente',
    supplier: '',
    purchase_unit: 'un',
    due_date: null
  })
  
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [conversionError, setConversionError] = useState('')

  useEffect(() => {
    if (isOpen && product) {
      const hasDisplay =
        !!product.display_unit_label &&
        !!product.unit_size_in_base &&
        product.unit_size_in_base > 0

      const defaultPurchaseUnit: PurchaseUnit = hasDisplay
        ? 'display_unit'
        : product.base_unit === 'g'
          ? 'kg'
          : product.base_unit === 'ml'
            ? 'l'
            : 'un'
      
      setFormData({
        product_id: product.id,
        purchase_date: new Date().toISOString().split('T')[0],
        quantity_purchased: 1,
        unit_cost: 0,
        payment_method: PURCHASE_PAYMENT_METHODS[0],
        payment_date: null,
        payment_status: 'Pendente',
        supplier: '',
        purchase_unit: defaultPurchaseUnit,
        due_date: null
      })
      setError('')
      setConversionError('')
    }
  }, [isOpen, product])

  const handleInputChange = (field: keyof ProductPurchaseFormData, value: string | number | null) => {
    if (field === 'quantity_purchased' || field === 'unit_cost') {
      setFormData(prev => ({
        ...prev,
        [field]: toNumberOrNull(value)
      }))
    } else if (field === 'purchase_unit') {
      setFormData(prev => ({
        ...prev,
        [field]: value as PurchaseUnit
      }))
      
      // Validate the new purchase unit
      if (product) {
        const productInfo: ProductInventoryInfo = {
          base_unit: product.base_unit,
          unit_size_in_base: product.unit_size_in_base,
          display_unit_label: product.display_unit_label,
          stock_quantity_base: product.stock_quantity_base
        }
        
        const validation = validateUnitConversion(value as PurchaseUnit, productInfo)
        setConversionError(validation.isValid ? '' : validation.error || '')
      }
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value
      }))
    }
  }

  // Get step and min values based on purchase unit
  const getQuantityInputProps = () => {
    if (formData.purchase_unit === 'display_unit' || formData.purchase_unit === 'un') {
      return { step: 1, min: 1 }
    }
    return { step: 0.01, min: 0.01 }
  }

  const handlePaymentStatusChange = (status: 'Pendente' | 'Pago') => {
    setFormData(prev => ({
      ...prev,
      payment_status: status,
      payment_date: status === 'Pago' ? prev.payment_date : null
    }))
  }

  const calculateTotalValue = () => {
    // Total = quantity × unit cost (in purchase units, no conversion)
    return safeNumber(formData.quantity_purchased) * safeNumber(formData.unit_cost)
  }

  const validateForm = () => {
    if (!formData.product_id) return 'Produto é obrigatório'
    if (!formData.purchase_date) return 'Data da compra é obrigatória'
    if (safeNumber(formData.quantity_purchased) <= 0) return 'Quantidade comprada deve ser maior que zero'
    if (safeNumber(formData.unit_cost) < 0) return 'Custo unitário não pode ser negativo'
    if (!formData.payment_method) return 'Forma de pagamento é obrigatória'
    if (formData.payment_status === 'Pago' && !formData.payment_date) {
      return 'Data de pagamento é obrigatória quando status é "Pago"'
    }
    if (formData.due_date && formData.purchase_date && formData.due_date < formData.purchase_date) {
      return 'Data de vencimento não pode ser anterior à data da compra'
    }
    if (conversionError) {
      return conversionError
    }
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    const validationError = validateForm()
    if (validationError) {
      setError(validationError)
      return
    }

    setLoading(true)
    setError('')

    if (!product) return

    try {
      // Send data in purchase units - backend will handle conversion
      const processedFormData = {
        ...formData,
        quantity_purchased: safeNumber(formData.quantity_purchased), // Keep in purchase units
        unit_cost: safeNumber(formData.unit_cost),
        payment_date: formData.payment_status === 'Pago' && !formData.payment_date 
          ? new Date().toISOString().split('T')[0] 
          : formData.payment_date
      }
      
      await onSave(processedFormData)
      onClose()
    } catch (err: any) {
      setError(err.message || 'Erro ao registrar compra')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen || !product) return null

  // Calculate unit label for the cost input
  const unitLabel = formData.purchase_unit === 'display_unit'
    ? (product?.display_unit_label || t('products.unit'))
    : formData.purchase_unit
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[95%] sm:max-w-xl md:max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <ShoppingCart className="h-5 w-5 text-purple-600" />
            <h2 className="text-xl font-semibold text-gray-900">Registrar Compra de Produto</h2>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <Lightbulb className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <div className="text-sm font-semibold text-blue-900 mb-1">Dica Importante</div>
                <div className="text-sm text-blue-800">
                  Cadastre o <strong>custo de aquisição</strong> (quanto você pagou) e não o preço de revenda (quanto você cobra). O sistema calcula automaticamente sua margem de lucro.
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Input
                label="Produto"
                value={`${product.name} (${product.unit_of_measure})`}
                readOnly
                disabled
              />
            </div>

            <Input
              label="Data da Compra"
              type="date"
              value={formData.purchase_date}
              onChange={(e) => handleInputChange('purchase_date', e.target.value)}
              required
            />

            <div>
              <Input
                label="Fornecedor"
                value={formData.supplier}
                onChange={(e) => handleInputChange('supplier', e.target.value)}
                placeholder="Ex: Distribuidora ABC (recomendado)"
              />
              <p className="mt-1 text-xs text-blue-600">Recomendado para melhor controle de compras</p>
            </div>

            <div>
              <Input
                label="Quantidade Comprada"
                type="number"
                step={getQuantityInputProps().step}
                min={getQuantityInputProps().min}
                placeholder="1"
                value={formData.quantity_purchased ?? ''}
                onChange={(e) => handleInputChange('quantity_purchased', e.target.value)}
                required
              />
              <p className="mt-1 text-xs text-gray-500">Quantidade recebida do fornecedor nesta compra</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Unidade da Compra <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.purchase_unit}
                onChange={(e) => handleInputChange('purchase_unit', e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                required
              >
                {product && getAvailablePurchaseUnits({
                  base_unit: product.base_unit,
                  unit_size_in_base: product.unit_size_in_base,
                  display_unit_label: product.display_unit_label,
                  stock_quantity_base: product.stock_quantity_base
                }).map((unit) => (
                  <option key={unit.value} value={unit.value}>
                    {unit.label}
                  </option>
                ))}
              </select>
              {product && (() => {
                const helperText = getConversionHelperText(formData.purchase_unit, {
                  base_unit: product.base_unit,
                  unit_size_in_base: product.unit_size_in_base,
                  display_unit_label: product.display_unit_label,
                  stock_quantity_base: product.stock_quantity_base
                })
                return helperText ? (
                  <p className="mt-1 text-xs text-blue-600">{helperText}</p>
                ) : null
              })()}
              {conversionError && (
                <p className="mt-1 text-xs text-red-600">{conversionError}</p>
              )}
            </div>

            <div>
              <div className="flex items-center gap-1 mb-1">
                <label className="block text-sm font-medium text-gray-700">
                  Custo de Aquisição por {unitLabel} <span className="text-red-500">*</span>
                </label>
                <Tooltip content="Este é o valor que você PAGOU ao fornecedor por unidade, não o preço de revenda ao cliente.">
                  <HelpCircle className="h-4 w-4 text-gray-400" />
                </Tooltip>
              </div>
              <Input
                type="number"
                min="0"
                step="0.01"
                placeholder="Ex: 25.00"
                value={formData.unit_cost ?? ''}
                onChange={(e) => handleInputChange('unit_cost', e.target.value)}
                required
              />
            </div>

            {product && product.price && product.price > 0 && formData.unit_cost > 0 && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <div className="flex items-start gap-2">
                  <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1 text-sm">
                    <div className="font-medium text-blue-900 mb-1">Comparação com Preço de Revenda</div>
                    <div className="space-y-1 text-blue-800">
                      <div>Preço de Revenda Cadastrado: <span className="font-semibold">{formatCurrency(product.price, profile?.country || 'BR')}</span></div>
                      <div>Custo de Aquisição: <span className="font-semibold">{formatCurrency(formData.unit_cost, profile?.country || 'BR')}</span></div>
                      <div className="flex items-center gap-2">
                        <span>Margem de Lucro:</span>
                        <span className={`font-semibold ${
                          ((product.price - formData.unit_cost) / product.price * 100) > 20
                            ? 'text-green-700'
                            : ((product.price - formData.unit_cost) / product.price * 100) > 10
                              ? 'text-yellow-700'
                              : 'text-red-700'
                        }`}>
                          {((product.price - formData.unit_cost) / product.price * 100).toFixed(1)}%
                        </span>
                      </div>
                      <div className="text-xs text-blue-600 mt-1">Margem calculada sobre o preço de venda</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Forma de Pagamento <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.payment_method}
                onChange={(e) => handleInputChange('payment_method', e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                required
              >
                {PURCHASE_PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Status do Pagamento <span className="text-red-500">*</span>
              </label>
              <div className="flex space-x-4">
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="payment_status"
                    value="Pendente"
                    checked={formData.payment_status === 'Pendente'}
                    onChange={(e) => handlePaymentStatusChange(e.target.value as 'Pendente' | 'Pago')}
                    className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300"
                  />
                  <span className="ml-2 text-sm text-gray-700">Pendente</span>
                </label>
                <label className="flex items-center">
                  <input
                    type="radio"
                    name="payment_status"
                    value="Pago"
                    checked={formData.payment_status === 'Pago'}
                    onChange={(e) => handlePaymentStatusChange(e.target.value as 'Pendente' | 'Pago')}
                    className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300"
                  />
                  <span className="ml-2 text-sm text-gray-700">Pago</span>
                </label>
              </div>
            </div>

            {formData.payment_status === 'Pendente' && (
              <Input
                label={t('forms.dueDate')}
                type="date"
                value={formData.due_date || ''}
                onChange={(e) => handleInputChange('due_date', e.target.value || null)}
                min={formData.purchase_date}
              />
            )}

            {formData.payment_status === 'Pago' && (
              <Input
                label="Data do Pagamento"
                type="date"
                value={formData.payment_date || ''}
                onChange={(e) => handleInputChange('payment_date', e.target.value || null)}
              />
            )}
          </div>

          {/* Total Value Display */}
          <div className="bg-gray-50 p-4 rounded-lg">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <DollarSign className="h-5 w-5 text-gray-600" />
                <span className="text-sm font-medium text-gray-700">Valor Total da Compra:</span>
              </div>
              <span className="text-lg font-bold text-purple-600">
                {formatCurrency(calculateTotalValue(), profile?.country || 'BR')}
              </span>
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {(() => {
                if (!product) return ''
                try {
                  const productInfo: ProductInventoryInfo = {
                    base_unit: product.base_unit,
                    unit_size_in_base: product.unit_size_in_base,
                    display_unit_label: product.display_unit_label,
                    stock_quantity_base: product.stock_quantity_base
                  }
                  const baseQuantity = convertToBaseUnit(
                    safeNumber(formData.quantity_purchased),
                    formData.purchase_unit,
                    productInfo
                  )
                  return `${safeNumber(formData.quantity_purchased)} ${formData.purchase_unit} = ${baseQuantity} ${product.base_unit} × ${formatCurrency(safeNumber(formData.unit_cost), profile?.country || 'BR')}`
                } catch {
                  return `${safeNumber(formData.quantity_purchased)} × ${formatCurrency(safeNumber(formData.unit_cost), profile?.country || 'BR')}`
                }
              })()}
            </p>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-blue-600">
              <strong>Importante:</strong> O estoque será atualizado automaticamente em {product?.base_unit}.
              Se comprar em outra unidade (ex: kg), o sistema converte automaticamente.
            </p>
          </div>

          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button
              type="submit"
              disabled={loading}
              className="flex items-center space-x-2"
            >
              <Save className="h-4 w-4" />
              <span>{loading ? 'Registrando...' : 'Registrar Compra'}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}