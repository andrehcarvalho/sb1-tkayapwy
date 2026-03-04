import React, { useState } from 'react'
import { X, Save, CreditCard } from 'lucide-react'
import { Button } from '../ui/Button'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { formatCurrency } from '../../utils/numberUtils'
import { toDate } from '../../utils/timeUtils'

interface ChangePaymentModalProps {
  isOpen: boolean
  onClose: () => void
  appointmentId: string
  currentValue: number
  serviceName: string
  appointmentDate: string
  onSuccess: () => void
}

const PAYMENT_OPTIONS = [
  'Dinheiro',
  'PIX', 
  'Cartão de Débito',
  'Cartão de Crédito',
  'Transferência Bancária',
  'Outro'
]

export const ChangePaymentModal: React.FC<ChangePaymentModalProps> = ({
  isOpen,
  onClose,
  appointmentId,
  currentValue,
  serviceName,
  appointmentDate,
  onSuccess
}) => {
  const { profile } = useAuth()
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!selectedPaymentMethod) {
      setError('Selecione uma forma de pagamento')
      return
    }

    setLoading(true)
    setError('')

    try {
      const { error: updateError } = await supabase
        .from('appointments')
        .update({ payment_method: selectedPaymentMethod })
        .eq('id', appointmentId)

      if (updateError) throw updateError

      onSuccess()
      onClose()
      setSelectedPaymentMethod('')
    } catch (err: any) {
      setError(err.message || 'Erro ao alterar forma de pagamento')
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    onClose()
    setSelectedPaymentMethod('')
    setError('')
  }

  const formatDate = (dateString: string) => {
    return toDate(dateString).toLocaleDateString('pt-BR')
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[90%] sm:max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Alterar Forma de Pagamento</h2>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Appointment Details */}
          <div className="bg-gray-50 p-4 rounded-lg space-y-2">
            <div className="flex items-center space-x-2">
              <CreditCard className="h-4 w-4 text-gray-400" />
              <span className="text-sm font-medium text-gray-700">Detalhes do Agendamento</span>
            </div>
            <div className="text-sm text-gray-600">
              <p><strong>Data:</strong> {formatDate(appointmentDate)}</p>
              <p><strong>Serviço:</strong> {serviceName}</p>
              <p><strong>Valor:</strong> {formatCurrency(currentValue, profile?.country || 'BR')}</p>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Nova Forma de Pagamento <span className="text-red-500">*</span>
            </label>
            <select
              value={selectedPaymentMethod}
              onChange={(e) => setSelectedPaymentMethod(e.target.value)}
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
              required
            >
              <option value="">Selecione uma forma de pagamento</option>
              {PAYMENT_OPTIONS.map((method) => (
                <option key={method} value={method}>
                  {method}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-blue-600">
              <strong>Atenção:</strong> Ao alterar a forma de pagamento, este valor será 
              considerado como recebido e não aparecerá mais na lista de valores pendentes.
            </p>
          </div>

          <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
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
              <span>{loading ? 'Salvando...' : 'Alterar Pagamento'}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}