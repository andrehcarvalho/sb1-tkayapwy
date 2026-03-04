import React, { useState, useEffect } from 'react'
import { X, Save, User, CheckCircle, Loader2 } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { supabase } from '../../lib/supabase'

interface Client {
  id: string
  name: string
  phone: string
  email: string | null
  phone_country: string
}

interface StaffClientCreateModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: (client: Client) => void
  token: string
  pin: string
  initialName?: string
}

export const StaffClientCreateModal: React.FC<StaffClientCreateModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  token,
  pin,
  initialName
}) => {
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    email: ''
  })

  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isOpen) {
      setFormData({
        name: initialName || '',
        phone: '',
        email: ''
      })
      setError('')
      setSuccess(false)
    }
  }, [isOpen, initialName])

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const formatPhoneNumber = (value: string) => {
    const numbers = value.replace(/\D/g, '')

    if (numbers.length <= 10) {
      return numbers.replace(/(\d{2})(\d{4})(\d{0,4})/, (_, ddd, prefix, suffix) => {
        if (suffix) return `(${ddd}) ${prefix}-${suffix}`
        if (prefix) return `(${ddd}) ${prefix}`
        return `(${ddd}`
      })
    } else {
      return numbers.replace(/(\d{2})(\d{5})(\d{0,4})/, (_, ddd, prefix, suffix) => {
        if (suffix) return `(${ddd}) ${prefix}-${suffix}`
        if (prefix) return `(${ddd}) ${prefix}`
        return `(${ddd}`
      })
    }
  }

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhoneNumber(e.target.value)
    handleInputChange('phone', formatted)
  }

  const validateForm = () => {
    if (!formData.name.trim()) return 'Nome é obrigatório'
    if (formData.name.trim().length < 2) return 'Nome deve ter pelo menos 2 caracteres'
    if (!formData.phone.trim()) return 'Telefone é obrigatório'

    const phoneNumbers = formData.phone.replace(/\D/g, '')
    if (phoneNumbers.length < 10) return 'Telefone inválido. Mínimo 10 dígitos'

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
      const { data, error: rpcError } = await supabase.rpc('staff_portal_client_create', {
        p_token: token,
        p_pin: pin,
        p_name: formData.name.trim(),
        p_phone: formData.phone,
        p_email: formData.email.trim() || null
      })

      if (rpcError) throw rpcError

      setSuccess(true)

      setTimeout(() => {
        onSuccess(data as Client)
        onClose()
      }, 3000)

    } catch (err: any) {
      console.error('Error creating client:', err)
      setError(err.message || 'Erro ao criar cliente')
      setLoading(false)
    }
  }

  const handleClose = () => {
    if (!loading && !success) {
      onClose()
      setError('')
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[10000] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[90%] sm:max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <User className="h-5 w-5 text-blue-600" />
            <h2 className="text-xl font-semibold text-gray-900">Cadastrar Cliente</h2>
          </div>
          {!success && (
            <button
              onClick={handleClose}
              disabled={loading}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          )}
        </div>

        {success ? (
          <div className="p-12 flex flex-col items-center justify-center space-y-4">
            <div className="relative">
              <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center animate-pulse">
                <CheckCircle className="h-12 w-12 text-green-600" />
              </div>
              <div className="absolute inset-0 w-20 h-20 bg-green-200 rounded-full animate-ping opacity-20"></div>
            </div>
            <div className="text-center">
              <h3 className="text-xl font-semibold text-gray-900 mb-1">Cliente cadastrado!</h3>
              <p className="text-sm text-gray-600">Fechando automaticamente...</p>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            <Input
              label="Nome"
              type="text"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Nome completo do cliente"
              required
              autoFocus
              disabled={loading}
            />

            <Input
              label="Telefone"
              type="tel"
              value={formData.phone}
              onChange={handlePhoneChange}
              placeholder="(11) 99999-9999"
              required
              disabled={loading}
            />

            <Input
              label="Email (opcional)"
              type="email"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              placeholder="email@exemplo.com"
              disabled={loading}
            />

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
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Criando...</span>
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4" />
                    <span>Criar Cliente</span>
                  </>
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
