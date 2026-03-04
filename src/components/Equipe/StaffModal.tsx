import React, { useState, useEffect } from 'react'
import { X, Save, User, Mail, Phone, Briefcase, Percent, ToggleLeft, ToggleRight, Clipboard } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { getAvailableProfessionalColor, getRandomProfessionalColor } from '../../utils/colorPalette'
import { toNumberOrNull, safeNumber, formatForInput } from '../../utils/numberUtils'
import { useStaffServices } from '../../hooks/useStaffServices'
import { CategoryAccordion } from './CategoryAccordion'

interface StaffMember {
  id?: string
  nome: string
  email: string
  telefone: string
  funcao: string
  comissao_percentual: number | null
  ativo: boolean
  color?: string
  created_at?: string
  updated_at?: string
}

interface StaffModalProps {
  isOpen: boolean
  onClose: () => void
  staffMember?: StaffMember | null
  onSave: (staffData: Omit<StaffMember, 'id' | 'created_at' | 'updated_at'>, selectedServiceIds: string[]) => Promise<void>
  onUpdate: (id: string, staffData: Omit<StaffMember, 'id' | 'created_at' | 'updated_at'>, selectedServiceIds: string[]) => Promise<void>
  usedColors?: string[] // Lista de cores já usadas por outros profissionais
}

export const StaffModal: React.FC<StaffModalProps> = ({
  isOpen,
  onClose,
  staffMember,
  onSave,
  onUpdate,
  usedColors = []
}) => {
  const [formData, setFormData] = useState<Omit<StaffMember, 'id' | 'created_at' | 'updated_at'>>({
    nome: '',
    email: '',
    telefone: '',
    funcao: '',
    comissao_percentual: null,
    ativo: true,
    color: getAvailableProfessionalColor(usedColors)
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set())

  const isEditing = !!staffMember?.id

  // Use the staff services hook
  const {
    categorizedServices,
    selectedServiceIds,
    loading: servicesLoading,
    error: servicesError,
    toggleService,
    toggleCategory,
    getCategoryState
  } = useStaffServices(staffMember?.id)

  useEffect(() => {
    if (staffMember) {
      setFormData({
        nome: staffMember.nome || '',
        email: staffMember.email || '',
        telefone: staffMember.telefone || '',
        funcao: staffMember.funcao || '',
        comissao_percentual: staffMember.comissao_percentual,
        ativo: staffMember.ativo ?? true,
        color: staffMember.color || getRandomProfessionalColor()
      })
    } else {
      // Reset form for new staff member - use available color
      setFormData({
        nome: '',
        email: '',
        telefone: '',
        funcao: '',
        comissao_percentual: null,
        ativo: true,
        color: getAvailableProfessionalColor(usedColors)
      })
    }
    setError('')
  }, [staffMember, isOpen, usedColors])

  const handleInputChange = (field: keyof typeof formData, value: string | number | boolean) => {
    if (field === 'comissao_percentual') {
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
    if (!formData.nome.trim()) return 'Nome é obrigatório'
    if (!formData.funcao.trim()) return 'Função é obrigatória'
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      return 'Email deve ter um formato válido'
    }
    const commission = safeNumber(formData.comissao_percentual)
    if (formData.comissao_percentual !== null && (commission < 0 || commission > 100)) {
      return 'Comissão deve estar entre 0% e 100%'
    }
    if (selectedServiceIds.size === 0) {
      return 'Selecione pelo menos um serviço para o profissional'
    }
    return null
  }

  const toggleCategoryExpansion = (categoryName: string) => {
    setExpandedCategories(prev => {
      const newSet = new Set(prev)
      if (newSet.has(categoryName)) {
        newSet.delete(categoryName)
      } else {
        newSet.add(categoryName)
      }
      return newSet
    })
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
      const selectedServices = Array.from(selectedServiceIds)

      if (isEditing && staffMember?.id) {
        await onUpdate(staffMember.id, formData, selectedServices)
      } else {
        await onSave(formData, selectedServices)
      }
      onClose()
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar profissional')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[95%] sm:max-w-xl md:max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            {isEditing ? 'Editar Profissional' : 'Novo Profissional'}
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

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <Input
                label="Nome Completo"
                value={formData.nome}
                onChange={(e) => handleInputChange('nome', e.target.value)}
                placeholder="Digite o nome completo"
                required
              />
            </div>

            <Input
              label="Email"
              type="email"
              value={formData.email}
              onChange={(e) => handleInputChange('email', e.target.value)}
              placeholder="email@exemplo.com"
            />

            <Input
              label="Telefone"
              value={formData.telefone}
              onChange={(e) => handleInputChange('telefone', e.target.value)}
              placeholder="(11) 99999-9999"
            />

            <Input
              label="Função"
              value={formData.funcao}
              onChange={(e) => handleInputChange('funcao', e.target.value)}
              placeholder="Ex: Cabeleireiro, Manicure, Esteticista"
              required
            />

            <Input
              label="Comissão (%)"
              type="number"
              min="0"
              max="100"
              step="0.01"
              value={formatForInput(formData.comissao_percentual)}
              onChange={(e) => handleInputChange('comissao_percentual', e.target.value)}
              placeholder="Ex: 30.00"
            />
          </div>

          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <User className="h-5 w-5 text-gray-500" />
              <div>
                <p className="text-sm font-medium text-gray-900">Status</p>
                <p className="text-xs text-gray-500">
                  {formData.ativo ? 'Profissional ativo' : 'Profissional inativo'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleInputChange('ativo', !formData.ativo)}
              className="flex items-center space-x-2"
            >
              {formData.ativo ? (
                <ToggleRight className="h-8 w-8 text-green-600" />
              ) : (
                <ToggleLeft className="h-8 w-8 text-gray-400" />
              )}
            </button>
          </div>

          <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex items-center space-x-3">
              <div
                className="h-10 w-10 rounded-lg border-2 border-gray-300"
                style={{ backgroundColor: formData.color }}
              />
              <div>
                <p className="text-sm font-medium text-gray-900">Cor na Agenda</p>
                <p className="text-xs text-gray-500">
                  Esta cor será usada para identificar o profissional na agenda
                </p>
              </div>
            </div>
          </div>

          {/* Services Authorization Section */}
          <div className="space-y-4">
            <div className="flex items-center space-x-3">
              <Clipboard className="h-5 w-5 text-gray-500" />
              <div>
                <p className="text-sm font-medium text-gray-900">Serviços Autorizados</p>
                <p className="text-xs text-gray-500">
                  Selecione quais serviços este profissional pode realizar
                </p>
              </div>
            </div>

            {servicesLoading ? (
              <div className="text-center py-8">
                <p className="text-sm text-gray-500">Carregando serviços...</p>
              </div>
            ) : servicesError ? (
              <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                {servicesError}
              </div>
            ) : categorizedServices.length === 0 ? (
              <div className="text-center py-8 bg-gray-50 rounded-lg">
                <p className="text-sm text-gray-500">
                  Nenhum serviço cadastrado. Adicione serviços primeiro para autorizar profissionais.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-96 overflow-y-auto">
                {categorizedServices.map(category => (
                  <CategoryAccordion
                    key={category.categoryName}
                    categoryName={category.categoryName}
                    services={category.services}
                    selectedServiceIds={selectedServiceIds}
                    isExpanded={expandedCategories.has(category.categoryName)}
                    categoryState={getCategoryState(category.categoryName)}
                    onToggleExpand={() => toggleCategoryExpansion(category.categoryName)}
                    onToggleCategory={() => toggleCategory(category.categoryName)}
                    onToggleService={toggleService}
                  />
                ))}
              </div>
            )}

            <div className="text-xs text-gray-500 text-center">
              {selectedServiceIds.size} {selectedServiceIds.size === 1 ? 'serviço selecionado' : 'serviços selecionados'}
            </div>
          </div>

          <div className="flex justify-end space-x-3 pt-4 border-t border-gray-200">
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
            >
              {loading ? 'Salvando...' : isEditing ? 'Atualizar' : 'Adicionar'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
