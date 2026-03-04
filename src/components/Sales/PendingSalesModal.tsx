import React, { useState } from 'react'
import { X, Check, DollarSign, Calendar, Package, AlertCircle } from 'lucide-react'
import { Button } from '../ui/Button'
import { supabase } from '../../lib/supabase'
import { formatCurrency } from '../../utils/numberUtils'
import { useAuth } from '../../contexts/AuthContext'

interface PendingSale {
  id: string
  closed_at: string
  total: number
  subtotal: number
  discount: number
  payment_method: string
  payment_status: string
  items: {
    product_name: string
    quantity: number
    unit_price: number
    sold_unit: string
  }[]
}

interface PendingSalesModalProps {
  sale: PendingSale
  onClose: () => void
  onSuccess: () => void
}

export const PendingSalesModal: React.FC<PendingSalesModalProps> = ({
  sale,
  onClose,
  onSuccess
}) => {
  const { profile } = useAuth()
  const [isUpdating, setIsUpdating] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showPaymentMethodModal, setShowPaymentMethodModal] = useState(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('')

  const handleOpenPaymentMethodModal = () => {
    setSelectedPaymentMethod(sale.payment_method || '')
    setShowPaymentMethodModal(true)
  }

  const handleConfirmPayment = async () => {
    if (!selectedPaymentMethod) return

    setIsUpdating(true)
    setError(null)

    try {
      const { error: updateError } = await supabase
        .from('sales')
        .update({
          payment_status: 'Pago',
          payment_method: selectedPaymentMethod,
          updated_at: new Date().toISOString()
        })
        .eq('id', sale.id)

      if (updateError) throw updateError

      setShowPaymentMethodModal(false)
      onSuccess()
      onClose()
    } catch (err: any) {
      console.error('Error updating payment status:', err)
      setError(err.message || 'Erro ao atualizar status de pagamento')
    } finally {
      setIsUpdating(false)
    }
  }

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr)
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[95%] sm:max-w-xl md:max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Detalhes da Venda</h2>
            <p className="text-sm text-gray-600 mt-1">
              Status: <span className="font-semibold text-orange-600">{sale.payment_status}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Sale Info */}
          <div className="bg-gray-50 rounded-lg p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-gray-700">
                <Calendar className="h-4 w-4" />
                <span className="text-sm font-medium">Data:</span>
              </div>
              <span className="text-sm text-gray-900">{formatDate(sale.closed_at)}</span>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2 text-gray-700">
                <DollarSign className="h-4 w-4" />
                <span className="text-sm font-medium">Método de Pagamento:</span>
              </div>
              <span className="text-sm text-gray-900">{sale.payment_method}</span>
            </div>
          </div>

          {/* Items */}
          <div>
            <h3 className="text-sm font-semibold text-gray-900 mb-3 flex items-center">
              <Package className="h-4 w-4 mr-2" />
              Produtos Vendidos
            </h3>
            <div className="border border-gray-200 rounded-lg overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                      Produto
                    </th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                      Qtd
                    </th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                      Valor Unit.
                    </th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">
                      Total
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {sale.items.map((item, index) => (
                    <tr key={index}>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {item.product_name}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right">
                        {item.quantity} {item.sold_unit}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 text-right">
                        {formatCurrency(item.unit_price, profile?.country || 'BR')}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900 text-right">
                        {formatCurrency(item.quantity * item.unit_price, profile?.country || 'BR')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Summary */}
          <div className="bg-blue-50 rounded-lg p-4 space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="text-gray-700">Subtotal:</span>
              <span className="text-gray-900 font-medium">
                {formatCurrency(sale.subtotal, profile?.country || 'BR')}
              </span>
            </div>
            {sale.discount > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-gray-700">Desconto:</span>
                <span className="text-red-600 font-medium">
                  - {formatCurrency(sale.discount, profile?.country || 'BR')}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between text-base border-t border-blue-200 pt-2">
              <span className="text-gray-900 font-bold">Total:</span>
              <span className="text-green-600 font-bold text-xl">
                {formatCurrency(sale.total, profile?.country || 'BR')}
              </span>
            </div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg flex items-start space-x-2">
              <AlertCircle className="h-5 w-5 flex-shrink-0 mt-0.5" />
              <span className="text-sm">{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-gray-200 bg-gray-50 flex items-center justify-end space-x-3">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isUpdating}
          >
            Fechar
          </Button>
          {sale.payment_status === 'Pendente' && (
            <Button
              onClick={handleOpenPaymentMethodModal}
              disabled={isUpdating}
              className="flex items-center space-x-2 bg-green-600 hover:bg-green-700"
            >
              <Check className="h-4 w-4" />
              <span>Marcar como Pago</span>
            </Button>
          )}
        </div>
      </div>

      {/* Payment Method Selection Modal */}
      {showPaymentMethodModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[130] p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-[90%] sm:max-w-md w-full">
            {/* Modal Header */}
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Selecionar Método de Pagamento</h2>
              <p className="text-sm text-gray-500 mt-1">
                Escolha como o pagamento foi recebido
              </p>
            </div>

            {/* Modal Body */}
            <div className="p-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Método de Pagamento <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedPaymentMethod}
                onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              >
                <option value="">Selecione...</option>
                <option value="Dinheiro">Dinheiro</option>
                <option value="PIX">PIX</option>
                <option value="Cartão de Débito">Cartão de Débito</option>
                <option value="Cartão de Crédito">Cartão de Crédito</option>
                <option value="Transferência Bancária">Transferência Bancária</option>
                <option value="Outro">Outro</option>
              </select>
              {!selectedPaymentMethod && (
                <p className="mt-1 text-xs text-red-600">Selecione um método de pagamento</p>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-6 border-t border-gray-200 bg-gray-50 flex items-center justify-end space-x-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowPaymentMethodModal(false)
                  setSelectedPaymentMethod('')
                }}
                disabled={isUpdating}
              >
                Cancelar
              </Button>
              <Button
                onClick={handleConfirmPayment}
                disabled={isUpdating || !selectedPaymentMethod}
                className="bg-green-600 hover:bg-green-700"
              >
                {isUpdating ? 'Confirmando...' : 'Confirmar Pagamento'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
