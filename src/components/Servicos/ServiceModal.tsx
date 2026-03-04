import React, { useState, useEffect } from 'react'
import { X, Save, Plus, Minus, Tag } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { toNumberOrNull, safeNumber, formatForInput } from '../../utils/numberUtils'

interface Product {
  id: string
  name: string
  unit_of_measure: string
  stock_quantity: number
}

interface ServiceCategory {
  id: string
  name: string
  show_in_dropdown: boolean
}

interface ServiceProduct {
  product_id: string
  product_name?: string
}

interface Service {
  id?: string
  name: string
  description: string
  category: string
  duration_minutes: number
  price: number
  preco_variavel: boolean
  products?: ServiceProduct[]
  created_at?: string
  updated_at?: string
}

interface ServiceModalProps {
  isOpen: boolean
  onClose: () => void
  service?: Service | null
  onSave: (serviceData: Omit<Service, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
  onUpdate: (id: string, serviceData: Omit<Service, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
}

export const ServiceModal: React.FC<ServiceModalProps> = ({
  isOpen,
  onClose,
  service,
  onSave,
  onUpdate
}) => {
  const { user } = useAuth()
  const [formData, setFormData] = useState<Omit<Service, 'id' | 'created_at' | 'updated_at'>>({
    name: '',
    description: '',
    category: '',
    duration_minutes: 30,
    price: 0,
    preco_variavel: false,
    products: []
  })
  
  const [availableProducts, setAvailableProducts] = useState<Product[]>([])
  const [serviceCategories, setServiceCategories] = useState<ServiceCategory[]>([])
  const [showNewCategoryModal, setShowNewCategoryModal] = useState(false)
  const [newCategoryName, setNewCategoryName] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [loadingCategories, setLoadingCategories] = useState(false)
  const [savingNewCategory, setSavingNewCategory] = useState(false)
  const [error, setError] = useState('')

  const isEditing = !!service?.id

  useEffect(() => {
    if (isOpen) {
      fetchProducts()
      fetchServiceCategories()
    }
  }, [isOpen, user])

  useEffect(() => {
    if (service) {
      setFormData({
        name: service.name || '',
        description: service.description || '',
        category: service.category || '',
        duration_minutes: service.duration_minutes || 30,
        price: service.price || 0,
        preco_variavel: service.preco_variavel || false,
        products: service.products || []
      })
    } else {
      setFormData({
        name: '',
        description: '',
        category: '',
        duration_minutes: 30,
        price: 0,
        preco_variavel: false,
        products: []
      })
    }
    setError('')
  }, [service, isOpen])

  const fetchProducts = async () => {
    if (!user) return

    setLoadingProducts(true)
    try {
      const { data, error } = await supabase
        .from('products')
        .select('id, name, unit_of_measure, stock_quantity')
        .eq('user_id', user.id)
        .order('name', { ascending: true })

      if (error) throw error

      setAvailableProducts(data || [])
    } catch (error: any) {
      console.error('Erro ao buscar produtos:', error)
      setError('Erro ao carregar produtos: ' + error.message)
    } finally {
      setLoadingProducts(false)
    }
  }

  const fetchServiceCategories = async () => {
    if (!user) return

    setLoadingCategories(true)
    try {
      const { data, error } = await supabase
        .from('service_categories')
        .select('id, name, show_in_dropdown')
        .eq('user_id', user.id)
        .eq('show_in_dropdown', true)
        .order('name', { ascending: true })

      if (error) throw error

      setServiceCategories(data || [])
    } catch (error: any) {
      console.error('Erro ao buscar categorias de serviços:', error)
      setError('Erro ao carregar categorias: ' + error.message)
    } finally {
      setLoadingCategories(false)
    }
  }

  const handleCreateNewCategory = async () => {
    if (!newCategoryName.trim() || !user) return

    setSavingNewCategory(true)
    try {
      const { data: newCategory, error } = await supabase
        .from('service_categories')
        .insert({
          user_id: user.id,
          name: newCategoryName.trim(),
          show_in_dropdown: true
        })
        .select()
        .single()

      if (error) throw error

      // Update categories list
      await fetchServiceCategories()
      
      // Select the new category
      handleInputChange('category', newCategory.name)
      
      // Close modal and reset
      setShowNewCategoryModal(false)
      setNewCategoryName('')
      
    } catch (error: any) {
      setError('Erro ao criar categoria: ' + error.message)
    } finally {
      setSavingNewCategory(false)
    }
  }

  const handleInputChange = (field: keyof typeof formData, value: string | number) => {
    if (field === 'duration_minutes' || field === 'price') {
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

  const addProduct = () => {
    if (availableProducts.length === 0) {
      setError('Nenhum produto disponível. Cadastre produtos primeiro.')
      return
    }

    const newProduct: ServiceProduct = {
      product_id: availableProducts[0].id,
    }

    setFormData(prev => ({
      ...prev,
      products: [...(prev.products || []), newProduct]
    }))
  }

  const removeProduct = (index: number) => {
    setFormData(prev => ({
      ...prev,
      products: prev.products?.filter((_, i) => i !== index) || []
    }))
  }

  const updateProduct = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      products: prev.products?.map((p, i) => i === index ? { ...p, product_id: value } : p) || []
    }))
  }

  const validateForm = () => {
    if (!formData.name.trim()) return 'Nome do serviço é obrigatório'
    if (!formData.category) return 'Categoria é obrigatória'
    if (safeNumber(formData.duration_minutes) <= 0) return 'Duração deve ser maior que zero'
    if (safeNumber(formData.price) < 0) return 'Preço não pode ser negativo'
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    console.log('3. ServiceModal.tsx: handleSubmit chamado');
    e.preventDefault()
    
    const validationError = validateForm()
    if (validationError) {
      setError(validationError)
      return
    }

    setLoading(true)
    setError('')

  console.log('Dados do formulário antes de enviar:', formData); // Adicione esta linha
    
    try {
      if (isEditing && service?.id) {
        await onUpdate(service.id, formData)
      } else {
        await onSave(formData)
      }
      onClose()
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar serviço')
    } finally {
      setLoading(false)
    }
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[95%] sm:max-w-2xl md:max-w-3xl lg:max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">
            {isEditing ? 'Editar Serviço' : 'Novo Serviço'}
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

          {/* Informações Básicas */}
          <div className="space-y-4">
            <h3 className="text-lg font-medium text-gray-900">Informações Básicas</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2">
                <Input
                  label="Nome do Serviço"
                  value={formData.name}
                  onChange={(e) => handleInputChange('name', e.target.value)}
                  placeholder="Ex: Corte Feminino, Manicure Completa"
                  disableAutocorrect={true}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Categoria <span className="text-red-500">*</span>
                </label>
                <select
                  value={formData.category}
                  onChange={(e) => {
                    if (e.target.value === '__new_category__') {
                      setShowNewCategoryModal(true)
                    } else {
                      handleInputChange('category', e.target.value)
                    }
                  }}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                  required
                >
                  {loadingCategories ? (
                    <option value="">Carregando categorias...</option>
                  ) : (
                    <>
                    <option value="">Selecione uma categoria</option>
                    {serviceCategories.map((category) => (
                      <option key={category.id} value={category.name} className="notranslate" translate="no">
                        {category.name}
                      </option>
                    ))}
                    <option value="__new_category__" className="font-medium text-purple-600">
                      + Nova categoria
                    </option>
                    </>
                  )}
                </select>
              </div>

              <Input
                label="Duração (minutos)"
                type="number"
                min="1"
                step="1"
                placeholder="30"
                value={formatForInput(formData.duration_minutes)}
                onChange={(e) => handleInputChange('duration_minutes', e.target.value)}
                required
              />

              <Input
                label="Preço (R$)"
                type="number"
                min="0"
                step="0.01"
                placeholder="0,00"
                value={formatForInput(formData.price)}
                onChange={(e) => handleInputChange('price', e.target.value)}
                disabled={formData.preco_variavel}
                required
              />

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Tipo de Preço
                </label>
                <select
                  value={formData.preco_variavel ? 'variavel' : 'fixo'}
                  onChange={(e) => handleInputChange('preco_variavel', e.target.value === 'variavel')}
                  className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                >
                  <option value="fixo">Preço Fixo</option>
                  <option value="variavel">Preço Variável</option>
                </select>
                {formData.preco_variavel && (
                  <p className="mt-1 text-sm text-gray-500">
                    O valor será definido manualmente no momento do agendamento
                  </p>
                )}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Descrição
              </label>
              <textarea
                value={formData.description}
                onChange={(e) => handleInputChange('description', e.target.value)}
                placeholder="Descreva o serviço oferecido..."
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors resize-none capitalize"
                rows={3}
              />
            </div>
          </div>

          {/* Produtos Utilizados */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-medium text-gray-900">Produtos Sugeridos</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addProduct}
                disabled={loadingProducts || availableProducts.length === 0}
                className="flex items-center space-x-2"
              >
                <Plus className="h-4 w-4" />
                <span>Adicionar Produto</span>
              </Button>
            </div>

            {loadingProducts && (
              <div className="text-center py-4">
                <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600 mx-auto"></div>
                <span className="text-sm text-gray-600 mt-2">Carregando produtos...</span>
              </div>
            )}
            {!loadingProducts && availableProducts.length === 0 && (
              <div className="bg-yellow-50 border border-yellow-200 text-yellow-700 px-4 py-3 rounded-lg text-sm">
                Nenhum produto cadastrado. Cadastre produtos primeiro para associá-los aos serviços.
              </div>
            )}

            {formData.products && formData.products.length > 0 && (
              <div className="space-y-3">
                {formData.products.map((serviceProduct, index) => (
                  <div key={index} className="bg-gray-50 p-4 rounded-lg">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">
                          Produto
                        </label>
                        <select
                          value={serviceProduct.product_id}
                          onChange={(e) => updateProduct(index, e.target.value)}
                          className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                        >
                          {availableProducts.map((product) => (
                            <option key={product.id} value={product.id} className="notranslate" translate="no">
                              {product.name} ({product.unit_of_measure})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => removeProduct(index)}
                          className="flex items-center space-x-1"
                        >
                          <Minus className="h-4 w-4" />
                          <span>Remover</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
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

      {/* New Category Modal */}
      {showNewCategoryModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[130] p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-[90%] sm:max-w-md w-full">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <div className="flex items-center space-x-2">
                <Tag className="h-5 w-5 text-purple-600" />
                <h2 className="text-xl font-semibold text-gray-900">Nova Categoria</h2>
              </div>
              <button
                onClick={() => {
                  setShowNewCategoryModal(false)
                  setNewCategoryName('')
                }}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="h-5 w-5 text-gray-500" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <Input
                label="Nome da Categoria"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Ex: Cabelo, Unha, Estética"
                required
                autoFocus
              />

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setShowNewCategoryModal(false)
                    setNewCategoryName('')
                  }}
                  disabled={savingNewCategory}
                >
                  Cancelar
                </Button>
                <Button
                  onClick={handleCreateNewCategory}
                  disabled={savingNewCategory || !newCategoryName.trim()}
                  className="flex items-center space-x-2"
                >
                  <Save className="h-4 w-4" />
                  <span>{savingNewCategory ? 'Criando...' : 'Criar e Selecionar'}</span>
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}