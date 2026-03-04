import React, { useState, useEffect } from 'react'
import { X, Save, ToggleLeft, ToggleRight, AlertCircle, Package, ShoppingCart, Settings, HelpCircle } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { Tooltip } from '../ui/Tooltip'
import { PACKAGING_TYPES, PURCHASE_PAYMENT_METHODS } from '../../utils/constants'
import { safeNumber, formatCurrency, toNumberOrNull } from '../../utils/numberUtils'
import { getBaseUnitOptions, type BaseUnit, convertToBaseUnit, type ProductInventoryInfo } from '../../utils/unitConversions'
import { useAuth } from '../../contexts/AuthContext'

interface Product {
  id?: string
  name: string
  description: string
  stock_quantity: number // Legacy field
  unit_of_measure: string // Legacy field
  base_unit: BaseUnit
  unit_size_in_base: number | null
  display_unit_label: string | null
  stock_quantity_base: number
  min_stock: number | null
  price: number
  ativo: boolean
  product_type: 'internal' | 'resale'
  created_at?: string
  updated_at?: string
}

interface ProductModalProps {
  isOpen: boolean
  onClose: () => void
  product?: Product | null
  onSave: (productData: Omit<Product, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
  onUpdate: (id: string, productData: Omit<Product, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
}

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  onClose,
  product,
  onSave,
  onUpdate
}) => {
  const { user, profile } = useAuth()
  const isEditing = !!product?.id

  const [lastCostPerSellingUnit, setLastCostPerSellingUnit] = useState<number | null>(null)
  const [loadingCost, setLoadingCost] = useState(false)
  const [customPackagingType, setCustomPackagingType] = useState('')
  const [showCustomPackaging, setShowCustomPackaging] = useState(false)
  const [validationError, setValidationError] = useState<string | null>(null)

  const [formData, setFormData] = useState<Omit<Product, 'id' | 'created_at' | 'updated_at'>>({
    name: '',
    description: '',
    stock_quantity: 0, // Legacy
    unit_of_measure: 'un', // Legacy
    base_unit: 'un',
    unit_size_in_base: null,
    display_unit_label: null,
    stock_quantity_base: 0,
    price: 0,
    ativo: true,
    product_type: 'internal',
    min_stock: null
  })

  // Fetch last purchase cost when editing a product
  const fetchLastPurchaseCost = async (productId: string) => {
    if (!user || !productId) return

    setLoadingCost(true)
    try {
      const { data: lastPurchase, error } = await supabase
        .from('product_purchases')
        .select('unit_cost, purchase_unit')
        .eq('user_id', user.id)
        .eq('product_id', productId)
        .order('purchase_date', { ascending: false })
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (error) {
        console.error('Error fetching last purchase cost:', error)
        setLastCostPerSellingUnit(null)
        return
      }

      if (!lastPurchase || !product) {
        setLastCostPerSellingUnit(null)
        return
      }

      try {
        // Determine selling unit
        let sellingUnit = product.unit_of_measure || product.base_unit
        
        // Check if selling unit matches display_unit_label (case-insensitive)
        if (product.display_unit_label && 
            sellingUnit.toLowerCase() === product.display_unit_label.toLowerCase()) {
          sellingUnit = 'display_unit'
        }

        const productInfo: ProductInventoryInfo = {
          base_unit: product.base_unit,
          unit_size_in_base: product.unit_size_in_base,
          display_unit_label: product.display_unit_label,
          stock_quantity_base: product.stock_quantity_base
        }

        // Convert purchase cost to base unit
        const purchaseFactorInBase = convertToBaseUnit(1, lastPurchase.purchase_unit as any, productInfo)
        const costPerBase = lastPurchase.unit_cost / purchaseFactorInBase

        // Convert to selling unit
        let sellingFactorInBase: number
        if (sellingUnit === 'display_unit') {
          if (!product.unit_size_in_base || product.unit_size_in_base <= 0) {
            throw new Error('Display unit not properly configured')
          }
          sellingFactorInBase = product.unit_size_in_base
        } else if (sellingUnit === 'kg' && product.base_unit === 'g') {
          sellingFactorInBase = 1000
        } else if (sellingUnit === 'l' && product.base_unit === 'ml') {
          sellingFactorInBase = 1000
        } else {
          sellingFactorInBase = 1 // Same as base unit
        }

        const costPerSellingUnit = costPerBase * sellingFactorInBase
        setLastCostPerSellingUnit(costPerSellingUnit)

      } catch (conversionError) {
        console.warn('Could not convert last purchase cost to selling unit:', conversionError)
        setLastCostPerSellingUnit(null)
      }

    } catch (error: any) {
      console.error('Error processing last purchase cost:', error)
      setLastCostPerSellingUnit(null)
    } finally {
      setLoadingCost(false)
    }
  }

  useEffect(() => {
    if (!isOpen) return
    if (product) {
      // EDITAR
      const existingLabel = product.display_unit_label || ''
      const isStandardPackaging = PACKAGING_TYPES.includes(existingLabel as any)

      setFormData({
        name: product.name || '',
        description: product.description || '',
        stock_quantity: safeNumber(product.stock_quantity), // Legacy
        unit_of_measure: product.unit_of_measure || 'un', // Legacy
        base_unit: product.base_unit || 'un',
        unit_size_in_base: product.unit_size_in_base,
        display_unit_label: product.display_unit_label,
        stock_quantity_base: safeNumber(product.stock_quantity_base),
        price: safeNumber(product.price),
        ativo: !!product.ativo,
        product_type: (product as any).product_type || 'internal',
        min_stock: product.min_stock
      })

      if (!isStandardPackaging && existingLabel) {
        setShowCustomPackaging(true)
        setCustomPackagingType(existingLabel)
      } else {
        setShowCustomPackaging(false)
        setCustomPackagingType('')
      }

      // Fetch last purchase cost for editing mode
      fetchLastPurchaseCost(product.id!)
    } else {
      // NOVO
      setFormData({
        name: '',
        description: '',
        stock_quantity: 0, // Legacy
        unit_of_measure: 'un', // Legacy
        base_unit: 'un',
        unit_size_in_base: null,
        display_unit_label: null,
        stock_quantity_base: 0,
        price: 0,
        ativo: true,
        product_type: 'internal',
        min_stock: null
      })

      setShowCustomPackaging(false)
      setCustomPackagingType('')

      // Clear cost for new product
      setLastCostPerSellingUnit(null)
    }
  }, [isOpen, product])


  const handleInputChange = (field: keyof typeof formData, value: any) => {
    const numericFields: Array<keyof typeof formData> = [
      'price','stock_quantity','unit_size_in_base','min_stock'
    ]
    if (numericFields.includes(field)) {
      setFormData(prev => ({ ...prev, [field]: toNumberOrNull(value) }))
    } else {
      setFormData(prev => ({ ...prev, [field]: value }))
    }
  }

  const unitPrice = safeNumber(formData.price)
  const effectiveCost = isEditing && lastCostPerSellingUnit !== null ? lastCostPerSellingUnit : 0
  const unitProfit = Math.max(0, unitPrice - effectiveCost)
  const marginPct = unitPrice > 0 ? (unitProfit / unitPrice) * 100 : 0
  const shouldShowCostCalculations = isEditing ? lastCostPerSellingUnit !== null : false

  const validateForm = () => {
    if (!formData.name.trim()) return 'Nome do produto é obrigatório'
    if (!formData.base_unit) return 'Unidade base é obrigatória'
    if (safeNumber(formData.price) < 0) return 'Preço não pode ser negativo'

    if (formData.display_unit_label && (!formData.unit_size_in_base || formData.unit_size_in_base <= 0)) {
      return 'Tamanho por unidade de exibição deve ser maior que zero quando rótulo de exibição é fornecido'
    }

    if (formData.min_stock !== null && safeNumber(formData.min_stock) < 0) {
      return 'Estoque mínimo não pode ser negativo'
    }

    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const err = validateForm()
    if (err) {
      setValidationError(err)
      setTimeout(() => setValidationError(null), 5000)
      return
    }
    setValidationError(null)

    const payload = {
      ...formData,
      stock_quantity: safeNumber(formData.stock_quantity), // Legacy
      stock_quantity_base: safeNumber(formData.stock_quantity_base),
      unit_size_in_base: formData.unit_size_in_base,
      price: formData.product_type === 'resale' ? safeNumber(formData.price) : 0,
      min_stock: formData.min_stock == null ? null : safeNumber(formData.min_stock),
    }

    if (isEditing && product?.id) {
      await onUpdate(product.id, payload)
    } else {
      await onSave(payload)
    }
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[95%] sm:max-w-xl md:max-w-2xl lg:max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            {isEditing ? 'Editar Produto' : 'Novo Produto'}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {validationError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 animate-shake">
              <div className="flex items-start space-x-3">
                <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
                <p className="text-sm text-red-800">{validationError}</p>
              </div>
            </div>
          )}

          {/* Campos principais */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Tipo de Produto <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.product_type}
                onChange={(e) => handleInputChange('product_type', e.target.value as 'internal' | 'resale')}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                required
              >
                <option value="internal">Uso interno</option>
                <option value="resale">Revenda</option>
              </select>
            </div>

            <Input
              label="Nome do Produto"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Ex.: Shampoo Hidratante"
              required
              className="md:col-span-2"
            />

            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Descrição</label>
              <textarea
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Descrição detalhada do produto..."
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-colors resize-none"
                rows={3}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <div className="flex items-center gap-1">
                  Unidade Base <span className="text-red-500">*</span>
                  <Tooltip content="Escolha como você quer controlar este produto internamente. Por exemplo: se você mede em mililitros (shampoo, óleo), escolha 'ml'. Se pesa em gramas (creme, pomada), escolha 'g'. Se conta por unidades (tesoura, escova), escolha 'un'." />
                </div>
              </label>
              <select
                value={formData.base_unit}
                onChange={(e) => handleInputChange('base_unit', e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                disabled={isEditing}
                required
              >
                {getBaseUnitOptions().map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label} - {opt.description}
                  </option>
                ))}
              </select>
              {isEditing && (
                <p className="mt-1 text-xs text-gray-500">
                  A unidade base não pode ser alterada em produtos existentes
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <div className="flex items-center gap-1">
                  Tipo de Embalagem (opcional)
                  <Tooltip content="Se você compra ou controla este produto por embalagens específicas (ex: frasco de 500ml, pote de 1kg), escolha o tipo aqui. Isso facilita saber quantas embalagens completas você tem em estoque." />
                </div>
              </label>
              <select
                value={showCustomPackaging ? 'Personalizado' : (formData.display_unit_label || '')}
                onChange={(e) => {
                  const value = e.target.value
                  if (value === 'Personalizado') {
                    setShowCustomPackaging(true)
                    handleInputChange('display_unit_label', customPackagingType || null)
                  } else {
                    setShowCustomPackaging(false)
                    handleInputChange('display_unit_label', value || null)
                  }
                }}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="">Selecione...</option>
                {PACKAGING_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              {showCustomPackaging && (
                <Input
                  label=""
                  value={customPackagingType}
                  onChange={(e) => {
                    setCustomPackagingType(e.target.value)
                    handleInputChange('display_unit_label', e.target.value || null)
                  }}
                  placeholder="Digite o tipo de embalagem personalizado"
                  className="mt-2"
                />
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <div className="flex items-center gap-1">
                  Quantidade por Embalagem
                  <Tooltip content={`Quantos ${formData.base_unit} existem em 1 ${formData.display_unit_label || 'embalagem'}? Exemplo: Se você escolheu 'Frasco' e sua unidade base é 'ml', informe quantos ml tem cada frasco (ex: 500).`} />
                </div>
              </label>
              <Input
                label=""
                type="number"
                min="0.01"
                step="0.01"
                placeholder={`Ex.: 500 (para ${formData.display_unit_label || 'embalagem'} de 500${formData.base_unit})`}
                value={formData.unit_size_in_base ?? ''}
                onChange={(e) => handleInputChange('unit_size_in_base', e.target.value || null)}
                disabled={!formData.display_unit_label}
              />
            </div>

            {/* Estoque - Somente Leitura */}
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Estoque Atual</label>
              {isEditing ? (
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center space-x-2">
                      <Package className="h-5 w-5 text-blue-600" />
                      <span className="text-sm font-medium text-blue-900">
                        {(() => {
                          const productInfo = {
                            base_unit: formData.base_unit,
                            unit_size_in_base: formData.unit_size_in_base,
                            display_unit_label: formData.display_unit_label,
                            stock_quantity_base: formData.stock_quantity_base
                          }

                          if (!formData.display_unit_label || !formData.unit_size_in_base || formData.unit_size_in_base <= 0) {
                            return `${formData.stock_quantity_base.toLocaleString('pt-BR')} ${formData.base_unit}`
                          }

                          const fullUnits = Math.floor(formData.stock_quantity_base / formData.unit_size_in_base)
                          const remainder = formData.stock_quantity_base % formData.unit_size_in_base
                          const labelText = fullUnits === 1 ? formData.display_unit_label : `${formData.display_unit_label}s`
                          const completeText = fullUnits === 1 ? 'completo' : 'completos'

                          let display = `${fullUnits} ${labelText} ${completeText}`
                          if (remainder > 0) {
                            display += ` mais ${remainder.toFixed(2)}${formData.base_unit}`
                          }

                          return display
                        })()}
                      </span>
                    </div>
                  </div>
                  <div className="bg-white border border-blue-100 rounded-lg p-3 text-sm text-gray-700">
                    <p className="flex items-start space-x-2">
                      <AlertCircle className="h-4 w-4 text-blue-500 flex-shrink-0 mt-0.5" />
                      <span>
                        <strong>O estoque não pode ser editado aqui.</strong> Para alterar o estoque, use:
                      </span>
                    </p>
                    <div className="mt-3 space-y-2 ml-6">
                      <div className="flex items-center space-x-2 text-xs">
                        <ShoppingCart className="h-3 w-3 text-green-600" />
                        <span><strong>Registrar Compra:</strong> adiciona produtos ao estoque com rastreamento FIFO</span>
                      </div>
                      <div className="flex items-center space-x-2 text-xs">
                        <Settings className="h-3 w-3 text-orange-600" />
                        <span><strong>Ajustar Estoque:</strong> para correções manuais com auditoria completa</span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-gray-50 px-3 py-2 rounded-lg text-gray-600 border border-gray-300">
                  Será definido pela primeira compra registrada
                </div>
              )}
            </div>

            <Input
              label="Estoque Mínimo (opcional)"
              type="number"
              min="0"
              step="1"
              placeholder="Ex.: 10"
              value={formData.min_stock ?? ''}
              onChange={(e) => handleInputChange('min_stock', e.target.value)}
            />

          </div>

          {/* Real-time Preview */}
          {formData.display_unit_label && formData.unit_size_in_base && formData.unit_size_in_base > 0 && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
              <h4 className="text-sm font-medium text-blue-900 mb-2">Visualização das Configurações</h4>
              <div className="space-y-2 text-sm text-blue-800">
                <div className="flex items-center justify-between">
                  <span>Configuração:</span>
                  <strong>1 {formData.display_unit_label} = {formData.unit_size_in_base}{formData.base_unit}</strong>
                </div>
                {isEditing && formData.stock_quantity_base > 0 && (
                  <div className="flex items-center justify-between">
                    <span>Estoque atual:</span>
                    <strong>
                      {formData.stock_quantity_base}{formData.base_unit} = {(formData.stock_quantity_base / formData.unit_size_in_base).toFixed(2)} {formData.display_unit_label}(s)
                    </strong>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Preço de venda */}
          {formData.product_type === 'resale' ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-medium text-gray-900">Preço de Venda</h3>
              </div>
              <div>
                <div className="flex items-center gap-1 mb-1">
                  <label className="block text-sm font-medium text-gray-700">
                    Preço de Revenda por Unidade (R$) <span className="text-red-500">*</span>
                  </label>
                  <Tooltip content="Este é o valor que você cobra do cliente ao vender este produto, diferente do custo de aquisição do fornecedor.">
                    <HelpCircle className="h-4 w-4 text-gray-400" />
                  </Tooltip>
                </div>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.price ?? ''}
                  onChange={(e) => handleInputChange('price', e.target.value)}
                  required
                />
              </div>
              {isEditing && shouldShowCostCalculations && (
                <div className="bg-purple-50 border border-purple-200 rounded-lg p-3 text-sm">
                  {loadingCost ? (
                    <div className="flex items-center justify-center py-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600"></div>
                      <span className="ml-2 text-xs">Carregando custo...</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center justify-between">
                        <span>Custo de Aquisição:</span>
                        <strong>{formatCurrency(effectiveCost, profile?.country || 'BR')}</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Lucro por Unidade:</span>
                        <strong>{formatCurrency(unitProfit, profile?.country || 'BR')}</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Margem:</span>
                        <strong>{marginPct.toFixed(1)}%</strong>
                      </div>
                      <div className="text-xs text-gray-600 mt-1">
                        Baseado na última compra
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <h3 className="text-lg font-medium text-gray-900">Preço de Venda</h3>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm text-gray-600">
                Produto de <strong>uso interno</strong>: preço de venda não se aplica.
              </div>
            </div>
          )}


          {/* Status */}
          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center gap-2">
              {formData.ativo ? (
                <ToggleRight className="h-6 w-6 text-green-600" />
              ) : (
                <ToggleLeft className="h-6 w-6 text-gray-400" />
              )}
              <span className="text-sm font-medium text-gray-700">Status</span>
            </div>
            <div className="flex items-center gap-4">
              <span className={`text-sm font-medium ${formData.ativo ? 'text-green-600' : 'text-gray-500'}`}>
                {formData.ativo ? 'Ativo' : 'Inativo'}
              </span>
              <button
                type="button"
                onClick={() => handleInputChange('ativo', !formData.ativo)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 ${formData.ativo ? 'bg-green-600' : 'bg-gray-200'}`}
              >
                <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${formData.ativo ? 'translate-x-6' : 'translate-x-1'}`} />
              </button>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" className="flex items-center gap-2">
              <Save className="h-4 w-4" />
              <span>Salvar</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}