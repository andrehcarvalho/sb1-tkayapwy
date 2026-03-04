import React, { useState, useEffect } from 'react'
import { X, Save } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { toNumberOrZero, toNumberOrNull, safeNumber, formatForInput } from '../../utils/numberUtils'

interface FixedCostType {
  id?: string
  name: string
  category: string
  default_value: number
  default_due_day: number
  default_payment_method: string | null
  created_at?: string
  updated_at?: string
}

interface FixedCostTypeModalProps {
  isOpen: boolean
  onClose: () => void
  onSave: (costTypeData: Omit<FixedCostType, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
}

const CATEGORIES = ['Infraestrutura', 'Funcionário', 'Serviços', 'Outros']
const PAYMENT_METHODS = ['Dinheiro', 'PIX', 'Cartão de Débito', 'Cartão de Crédito', 'Boleto', 'Transferência']

export const FixedCostTypeModal: React.FC<FixedCostTypeModalProps> = ({
  isOpen,
  onClose,
  onSave
}) => {
  const [formData, setFormData] = useState<Omit<FixedCostType, 'id' | 'created_at' | 'updated_at'>>({
    name: '',
    category: 'Infraestrutura',
    default_value: 0,
    default_due_day: 5,
    default_payment_method: null
  })
  
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isOpen) {
      // Reset form when modal opens
      setFormData({
        name: '',
        category: 'Infraestrutura',
        default_value: 0,
        default_due_day: 5,
        default_payment_method: null
      })
      setError('')
    }
  }, [isOpen])

  const handleInputChange = (field: keyof typeof formData, value: string | number | null) => {
    if (field === 'default_value' || field === 'default_due_day') {
      setFormData(prev => ({
        ...prev,
        [field]: toNumberOrNull(value)
      }))
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value
      }))
    }
  }

  const validateForm = () => {
    if (!formData.name.trim()) return 'Nome do custo fixo é obrigatório'
    if (!formData.category) return 'Categoria é obrigatória'
    if (safeNumber(formData.default_value) < 0) return 'Valor inicial não pode ser negativo'
    const dueDay = safeNumber(formData.default_due_day)
    if (dueDay < 1 || dueDay > 31) return 'Dia de vencimento deve estar entre 1 e 31'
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

    try {
      // Convert numeric fields before saving
      const processedFormData = {
        ...formData,
        default_value: safeNumber(formData.default_value),
        default_due_day: safeNumber(formData.default_due_day)
      }
      
      await onSave(processedFormData)
      onClose()
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar tipo de custo fixo')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[90%] sm:max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Novo Custo Fixo</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="h-5 w-5 text-gray-500" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <Input
              label="Nome do Custo Fixo"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Ex: Aluguel, Energia Elétrica, Internet"
              required
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Categoria <span className="text-red-500">*</span>
              </label>
              <select
                value={formData.category}
                onChange={(e) => handleInputChange('category', e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                required
              >
                {CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Valor Inicial (R$)"
              type="number"
              min="0"
              step="0.01"
              placeholder="0,00"
              value={formatForInput(formData.default_value)}
              onChange={(e) => handleInputChange('default_value', e.target.value)}
              required
            />

            <Input
              label="Dia de Vencimento Padrão"
              type="number"
              min="1"
              max="31"
              step="1"
              placeholder="5"
              value={formatForInput(formData.default_due_day)}
              onChange={(e) => handleInputChange('default_due_day', e.target.value)}
              required
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Forma de Pagamento Padrão
              </label>
              <select
                value={formData.default_payment_method || ''}
                onChange={(e) => handleInputChange('default_payment_method', e.target.value || null)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
              >
                <option value="">Selecione uma forma de pagamento</option>
                {PAYMENT_METHODS.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-gray-500">
                Opcional. Será usado como padrão nos registros mensais.
              </p>
            </div>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-blue-600">
              <strong>Dica:</strong> Após criar o tipo de custo fixo, serão gerados automaticamente 
              registros para todos os meses restantes do ano atual com os valores padrão.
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
              <span>{loading ? 'Salvando...' : 'Salvar'}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}