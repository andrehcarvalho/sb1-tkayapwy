import React, { useState, useEffect } from 'react'
import { X, Save, Tag } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'

interface ServiceCategory {
  id?: string
  name: string
  show_in_dropdown: boolean
  created_at?: string
  updated_at?: string
}

interface CategoryModalProps {
  isOpen: boolean
  onClose: () => void
  category?: ServiceCategory | null
  onSave: (categoryData: Omit<ServiceCategory, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
  onUpdate: (id: string, categoryData: Omit<ServiceCategory, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
}

export const CategoryModal: React.FC<CategoryModalProps> = ({
  isOpen,
  onClose,
  category,
  onSave,
  onUpdate
}) => {
  const [formData, setFormData] = useState<Omit<ServiceCategory, 'id' | 'created_at' | 'updated_at'>>({
    name: '',
    show_in_dropdown: true
  })
  
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const isEditing = !!category?.id

  useEffect(() => {
    if (category) {
      setFormData({
        name: category.name || '',
        show_in_dropdown: category.show_in_dropdown ?? true
      })
    } else {
      setFormData({
        name: '',
        show_in_dropdown: true
      })
    }
    setError('')
  }, [category, isOpen])

  const handleInputChange = (field: keyof typeof formData, value: string | boolean) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const validateForm = () => {
    if (!formData.name.trim()) return 'Nome da categoria é obrigatório'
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
      if (isEditing && category?.id) {
        await onUpdate(category.id, formData)
      } else {
        await onSave(formData)
      }
      onClose()
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar categoria')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[90%] sm:max-w-md w-full">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <Tag className="h-5 w-5 text-purple-600" />
            <h2 className="text-xl font-semibold text-gray-900">
              {isEditing ? 'Editar Categoria' : 'Nova Categoria'}
            </h2>
          </div>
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
              label="Nome da Categoria"
              value={formData.name}
              onChange={(e) => handleInputChange('name', e.target.value)}
              placeholder="Ex: Cabelo, Unha, Estética"
              required
            />

            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
              <div className="flex items-center space-x-3">
                <span className="text-sm font-medium text-gray-700">Mostrar no dropdown de serviços</span>
              </div>
              <div className="flex items-center space-x-4">
                <span className={`text-sm font-medium ${formData.show_in_dropdown ? 'text-green-600' : 'text-gray-500'}`}>
                  {formData.show_in_dropdown ? 'Ativo' : 'Inativo'}
                </span>
                <button
                  type="button"
                  onClick={() => handleInputChange('show_in_dropdown', !formData.show_in_dropdown)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-purple-500 focus:ring-offset-2 ${
                    formData.show_in_dropdown ? 'bg-green-600' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      formData.show_in_dropdown ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="bg-blue-50 p-4 rounded-lg">
            <p className="text-sm text-blue-600">
              <strong>Dica:</strong> Categorias inativas não aparecerão no dropdown ao criar novos serviços, 
              mas serviços existentes com essas categorias continuarão funcionando normalmente.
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