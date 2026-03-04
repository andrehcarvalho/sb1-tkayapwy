import React, { useState, useEffect } from 'react'
import { X, Save, Package, Plus, Minus, Info } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { supabase } from '../../lib/supabase'
import { safeNumber } from '../../utils/numberUtils'
import { formatStockDisplay, type ProductInventoryInfo } from '../../utils/unitConversions'

interface Product {
  id: string
  name: string
  base_unit: 'g' | 'ml' | 'un'
  unit_size_in_base: number | null
  display_unit_label: string | null
  stock_quantity_base: number
}

interface ProductStockAdjustmentModalProps {
  isOpen: boolean
  onClose: () => void
  product: Product | null
  userId: string
  onSuccess: () => void
}

export const ProductStockAdjustmentModal: React.FC<ProductStockAdjustmentModalProps> = ({
  isOpen,
  onClose,
  product,
  userId,
  onSuccess
}) => {
  const [adjustmentType, setAdjustmentType] = useState<'add' | 'subtract'>('add')
  const [quantityBase, setQuantityBase] = useState<number>(0)
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [productType, setProductType] = useState<'internal' | 'resale' | null>(null)
  const [loadingProductType, setLoadingProductType] = useState(false)

  // Fetch product type when modal opens or product changes
  useEffect(() => {
    const fetchProductType = async () => {
      if (!product?.id || !isOpen) {
        setProductType(null)
        return
      }

      setLoadingProductType(true)
      try {
        const { data, error } = await supabase
          .from('products')
          .select('product_type')
          .eq('id', product.id)
          .single()

        if (error) {
          console.error('Erro ao buscar tipo do produto:', error)
          setProductType(null)
          return
        }

        setProductType(data?.product_type || 'internal')
      } catch (error) {
        console.error('Erro ao buscar tipo do produto:', error)
        setProductType(null)
      } finally {
        setLoadingProductType(false)
      }
    }

    fetchProductType()
  }, [product?.id, isOpen])

  if (!isOpen || !product) return null

  const productInfo: ProductInventoryInfo = {
    base_unit: product.base_unit,
    unit_size_in_base: product.unit_size_in_base,
    display_unit_label: product.display_unit_label,
    stock_quantity_base: product.stock_quantity_base
  }

  const currentStockDisplay = formatStockDisplay(productInfo)

  // Show virtual batch warning for resale products with positive adjustment
  const showVirtualBatchWarning = productType === 'resale' && adjustmentType === 'add' && quantityBase > 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage('')

    if (quantityBase <= 0) {
      setErrorMessage('Quantidade deve ser maior que zero')
      return
    }

    if (!reason.trim()) {
      setErrorMessage('Motivo do ajuste é obrigatório')
      return
    }

    const finalQuantity = adjustmentType === 'add' ? quantityBase : -quantityBase

    if (adjustmentType === 'subtract' && Math.abs(finalQuantity) > product.stock_quantity_base) {
      setErrorMessage('Quantidade a remover é maior que o estoque disponível')
      return
    }

    setLoading(true)

    try {
      const { data, error } = await supabase.rpc('adjust_stock_manual', {
        p_user_id: userId,
        p_product_id: product.id,
        p_quantity_changed: finalQuantity,
        p_movement_type: 'adjustment',
        p_notes: reason.trim()
      })

      if (error) {
        console.error('Erro ao ajustar estoque:', error)
        setErrorMessage('Erro ao ajustar estoque: ' + error.message)
        return
      }

      if (data && !data.ok) {
        setErrorMessage('Erro ao ajustar estoque: ' + (data.error || 'Erro desconhecido'))
        return
      }

      // Log if virtual batch was created
      if (data && data.virtual_batch_created) {
        console.log('✅ Lote virtual criado com sucesso:', {
          purchase_id: data.purchase_id,
          product_id: data.product_id,
          quantity: data.adjustment,
          message: data.message
        })
      }

      onSuccess()
      handleClose()
    } catch (error: any) {
      console.error('Erro ao ajustar estoque:', error)
      setErrorMessage('Erro ao ajustar estoque: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    setAdjustmentType('add')
    setQuantityBase(0)
    setReason('')
    setErrorMessage('')
    onClose()
  }

  const newStockBase = adjustmentType === 'add'
    ? product.stock_quantity_base + quantityBase
    : product.stock_quantity_base - quantityBase

  const newStockDisplay = formatStockDisplay({
    ...productInfo,
    stock_quantity_base: newStockBase
  })

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[90%] sm:max-w-md md:max-w-lg w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 sticky top-0 bg-white z-10">
          <div className="flex items-center gap-3">
            <Package className="h-6 w-6 text-blue-600" />
            <h2 className="text-xl font-semibold text-gray-900">
              Ajustar Estoque Manualmente
            </h2>
          </div>
          <button onClick={handleClose} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {errorMessage && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
              {errorMessage}
            </div>
          )}

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="text-sm font-medium text-gray-700 mb-1">Produto</div>
            <div className="text-lg font-semibold text-gray-900">{product.name}</div>
            <div className="text-sm text-gray-600 mt-2">
              <span className="font-medium">Estoque atual: </span>
              <span className="text-gray-900">
                {currentStockDisplay.primary}
                {currentStockDisplay.remainder && ` + ${currentStockDisplay.remainder}`}
              </span>
            </div>
            {loadingProductType ? (
              <div className="text-xs text-gray-500 mt-1">Carregando informações...</div>
            ) : productType && (
              <div className="text-xs text-gray-500 mt-1">
                Tipo: {productType === 'resale' ? 'Revenda' : 'Interno'}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              Tipo de Ajuste <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setAdjustmentType('add')}
                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg border-2 transition-all ${
                  adjustmentType === 'add'
                    ? 'border-green-500 bg-green-50 text-green-700'
                    : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                }`}
              >
                <Plus className="h-5 w-5" />
                <span className="font-medium">Adicionar</span>
              </button>
              <button
                type="button"
                onClick={() => setAdjustmentType('subtract')}
                className={`flex items-center justify-center gap-2 px-4 py-3 rounded-lg border-2 transition-all ${
                  adjustmentType === 'subtract'
                    ? 'border-red-500 bg-red-50 text-red-700'
                    : 'border-gray-300 bg-white text-gray-700 hover:border-gray-400'
                }`}
              >
                <Minus className="h-5 w-5" />
                <span className="font-medium">Remover</span>
              </button>
            </div>
          </div>

          <Input
            label={`Quantidade (em ${product.base_unit})`}
            type="number"
            min="0.01"
            step="0.01"
            value={quantityBase || ''}
            onChange={(e) => setQuantityBase(safeNumber(e.target.value))}
            required
            placeholder="0.00"
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Motivo do Ajuste <span className="text-red-500">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ex.: Correção de inventário, bônus recebido, produto vencido, quebra, etc."
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors resize-none"
              rows={3}
              required
            />
          </div>

          {/* Virtual Batch Warning for Resale Products */}
          {showVirtualBatchWarning && (
            <div className="bg-blue-50 border-l-4 border-blue-500 rounded-lg p-4">
              <div className="flex items-start gap-3">
                <Info className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <h4 className="text-sm font-semibold text-blue-900 mb-1">
                    Entrada sem Custo
                  </h4>
                  <p className="text-sm text-blue-700 leading-relaxed">
                    Este ajuste criará uma entrada de estoque com <strong>custo zero</strong>. 
                    Ao vender este produto, o lucro será de <strong>100%</strong> sobre o preço de venda.
                  </p>
                  <div className="mt-3 pt-3 border-t border-blue-200">
                    <p className="text-xs text-blue-600 flex items-start gap-2">
                      <span className="font-medium">💡 Dica:</span>
                      <span>
                        Se este produto teve custo de compra, use a opção <strong>"Compras"</strong> em 
                        vez de ajuste manual para registrar o custo correto.
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {quantityBase > 0 && (
            <div className={`p-4 rounded-lg border-2 ${
              adjustmentType === 'add'
                ? 'bg-green-50 border-green-200'
                : 'bg-orange-50 border-orange-200'
            }`}>
              <div className="text-sm font-medium text-gray-700 mb-2">Novo Estoque:</div>
              <div className="text-2xl font-bold text-gray-900">
                {newStockDisplay.primary}
                {newStockDisplay.remainder && (
                  <span className="text-lg ml-2 text-gray-600">+ {newStockDisplay.remainder}</span>
                )}
              </div>
              {newStockDisplay.secondary && (
                <div className="text-sm text-gray-600 mt-1">{newStockDisplay.secondary}</div>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <Button type="button" variant="outline" onClick={handleClose} disabled={loading}>
              Cancelar
            </Button>
            <Button type="submit" disabled={loading} className="flex items-center gap-2">
              {loading ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                  <span>Processando...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>Confirmar Ajuste</span>
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
