import React, { useState, useEffect } from 'react'
import { X, Save, User, Phone, Mail, Cake, FileText } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { normalizePhoneNumber, formatPhoneNumberForDisplay, isValidPhoneNumber, getPhoneCountryOptions, extractCountryFromPhone } from '../../utils/phoneUtils'
import { useAuth } from '../../contexts/AuthContext'
import { MONTH_NAMES, getDaysInMonth, isValidBirthdayDay } from '../../utils/birthdayUtils'

interface Client {
  id?: string
  name: string
  phone: string
  phone_country?: string
  email: string
  birthday_day?: number | null
  birthday_month?: number | null
  technical_notes?: string | null
  created_at?: string
  updated_at?: string
}

interface ClientModalProps {
  isOpen: boolean
  onClose: () => void
  client?: Client | null
  onSave: (clientData: Omit<Client, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
  onUpdate: (id: string, clientData: Omit<Client, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
}

export const ClientModal: React.FC<ClientModalProps> = ({
  isOpen,
  onClose,
  client,
  onSave,
  onUpdate
}) => {
  const { profile } = useAuth()
  const [formData, setFormData] = useState<Omit<Client, 'id' | 'created_at' | 'updated_at'>>({
    name: '',
    phone: '',
    phone_country: profile?.country || 'BR',
    email: '',
    birthday_day: null,
    birthday_month: null,
    technical_notes: null
  })
  
  const [phoneCountry, setPhoneCountry] = useState(profile?.country || 'BR')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [phoneDisplay, setPhoneDisplay] = useState('')
  const initializedFormDataRef = React.useRef(false)

  const isEditing = !!client?.id

  useEffect(() => {
    if (!isOpen) {
      initializedFormDataRef.current = false
      return
    }

    const clientIdChanged = client?.id !== formData.id
    if (initializedFormDataRef.current && !clientIdChanged) {
      return
    }

    if (client) {
      setFormData({
        id: client.id,
        name: client.name || '',
        phone: client.phone || '',
        phone_country: client.phone_country || profile?.country || 'BR',
        email: client.email || '',
        birthday_day: client.birthday_day || null,
        birthday_month: client.birthday_month || null,
        technical_notes: client.technical_notes || null
      })
      
      const clientPhoneCountry = client.phone_country || extractCountryFromPhone(client.phone || '') || profile?.country || 'BR'
      setPhoneCountry(clientPhoneCountry)
      if (!initializedFormDataRef.current) {
        setPhoneDisplay(formatPhoneNumberForDisplay(client.phone || '', clientPhoneCountry))
      }
    } else {
      const defaultCountry = profile?.country || 'BR'
      setPhoneCountry(defaultCountry)
      setFormData({
        id: undefined,
        name: '',
        phone: '',
        phone_country: defaultCountry,
        email: '',
        birthday_day: null,
        birthday_month: null,
        technical_notes: null
      })
      if (!initializedFormDataRef.current) {
        setPhoneDisplay('')
      }
    }
    
    if (!initializedFormDataRef.current) {
      setError('')
    }
    
    initializedFormDataRef.current = true
  }, [client?.id, isOpen, profile?.country])

  const handleInputChange = (field: keyof typeof formData, value: string | number | null) => {
    if (field === 'phone' && typeof value === 'string') {
      setPhoneDisplay(value)
      const normalizedPhone = normalizePhoneNumber(value, phoneCountry)
      setFormData(prev => ({
        ...prev,
        phone: normalizedPhone,
        phone_country: phoneCountry
      }))
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value
      }))
    }
  }

  const handlePhoneBlur = () => {
    if (formData.phone) {
      setPhoneDisplay(formatPhoneNumberForDisplay(formData.phone, phoneCountry))
    }
  }

  const handlePhoneCountryChange = (newCountry: string) => {
    setPhoneCountry(newCountry)
    
    if (phoneDisplay) {
      const normalizedPhone = normalizePhoneNumber(phoneDisplay, newCountry)
      setFormData(prev => ({
        ...prev,
        phone: normalizedPhone,
        phone_country: newCountry
      }))
      setPhoneDisplay(formatPhoneNumberForDisplay(normalizedPhone, newCountry))
    } else {
      setFormData(prev => ({
        ...prev,
        phone_country: newCountry
      }))
    }
  }

  const validateForm = () => {
    if (!formData.name.trim()) return 'Nome do cliente é obrigatório'
    if (!formData.phone.trim()) return 'Telefone é obrigatório'
    if (!isValidPhoneNumber(formData.phone)) return 'Telefone deve ter um formato válido'
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      return 'Email deve ter um formato válido'
    }
    
    if (formData.birthday_day && formData.birthday_month) {
      if (!isValidBirthdayDay(formData.birthday_day, formData.birthday_month)) {
        return 'Dia inválido para o mês selecionado'
      }
    }
    
    if ((formData.birthday_day && !formData.birthday_month) || (!formData.birthday_day && formData.birthday_month)) {
      return 'Preencha tanto o dia quanto o mês do aniversário, ou deixe ambos vazios'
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

    try {
      if (isEditing && client?.id) {
        await onUpdate(client.id, formData)
      } else {
        await onSave(formData)
      }
      onClose()
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar cliente')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  const phoneCountryOptions = getPhoneCountryOptions()
  
  const availableDays = formData.birthday_month 
    ? Array.from({ length: getDaysInMonth(formData.birthday_month) }, (_, i) => i + 1)
    : Array.from({ length: 31 }, (_, i) => i + 1)

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[95%] sm:max-w-xl md:max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            {isEditing ? 'Editar Cliente' : 'Novo Cliente'}
          </h2>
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

          <div className="space-y-4">
            <div className="flex items-center space-x-2 mb-4">
              <User className="h-5 w-5 text-green-600" />
              <h3 className="text-lg font-medium text-gray-900">Informações do Cliente</h3>
            </div>

            <Input
              label="Nome Completo"
              value={formData.name ?? ''}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Digite o nome completo do cliente"
              required
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Telefone <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                <div>
                  <select
                    value={phoneCountry}
                    onChange={(e) => handlePhoneCountryChange(e.target.value)}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors text-sm"
                  >
                    {phoneCountryOptions.map((option) => (
                      <option key={option.code} value={option.code}>
                        {option.displayName}
                      </option>
                    ))}
                  </select>
                </div>
                
                <div className="md:col-span-2">
                  <div className="relative">
                    <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                    <input
                      type="tel"
                      value={phoneDisplay ?? ''}
                      onChange={(e) => handleInputChange('phone', e.target.value)}
                      onBlur={handlePhoneBlur}
                      placeholder="Digite o número do telefone"
                      className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors"
                      required
                    />
                  </div>
                </div>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Selecione o país e digite o número. O formato será aplicado automaticamente.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <input
                  type="email"
                  value={formData.email ?? ''}
                  onChange={(e) => handleInputChange('email', e.target.value)}
                  placeholder="cliente@email.com"
                  className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500 focus:border-transparent transition-colors"
                />
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Email é opcional, mas ajuda na comunicação com o cliente.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <div className="flex items-center space-x-2">
                  <Cake className="h-4 w-4 text-pink-500" />
                  <span>Data de Aniversário</span>
                </div>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <select
                    value={formData.birthday_day || ''}
                    onChange={(e) => handleInputChange('birthday_day', e.target.value ? parseInt(e.target.value) : null)}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-colors text-sm"
                  >
                    <option value="">Dia</option>
                    {availableDays.map(day => (
                      <option key={day} value={day}>{day}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <select
                    value={formData.birthday_month || ''}
                    onChange={(e) => {
                      const newMonth = e.target.value ? parseInt(e.target.value) : null
                      handleInputChange('birthday_month', newMonth)
                      
                      if (newMonth && formData.birthday_day) {
                        const maxDays = getDaysInMonth(newMonth)
                        if (formData.birthday_day > maxDays) {
                          handleInputChange('birthday_day', null)
                        }
                      }
                    }}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-colors text-sm"
                  >
                    <option value="">Mês</option>
                    {MONTH_NAMES.map((month, index) => (
                      <option key={index + 1} value={index + 1}>{month}</option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="mt-1 text-xs text-gray-500">
                Aniversário é opcional. Será usado para lembretes e campanhas especiais.
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                <div className="flex items-center space-x-2">
                  <FileText className="h-4 w-4 text-blue-500" />
                  <span>Anotações Técnicas</span>
                </div>
              </label>
              <textarea
                value={formData.technical_notes ?? ''}
                onChange={(e) => handleInputChange('technical_notes', e.target.value)}
                placeholder="Ex: Coloração utilizada, preferências de produtos, alergias, observações importantes..."
                maxLength={1000}
                rows={4}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors resize-none"
              />
              <div className="flex items-center justify-between mt-1">
                <p className="text-xs text-gray-500">
                  Informações técnicas sobre o cliente (fórmulas, preferências, alergias, etc.)
                </p>
                <span className="text-xs text-gray-500">
                  {formData.technical_notes?.length || 0}/1000
                </span>
              </div>
            </div>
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
              <span>{loading ? 'Salvando...' : 'Salvar Cliente'}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
