import React, { useState, useEffect } from 'react'
import { Tag, Plus, Edit, ToggleLeft, ToggleRight, Trash2 } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { CategoryModal } from '../../components/Servicos/CategoryModal'
import { PasswordConfirmModal } from '../../components/Common/PasswordConfirmModal'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { toDate } from '../../utils/timeUtils'

interface ServiceCategory {
  id: string
  name: string
  show_in_dropdown: boolean
  created_at: string
  updated_at: string
}

const DEFAULT_CATEGORIES = [
  'Cabelo',
  'Depilação',
  'Unha',
  'Sobrancelha',
  'Maquiagem',
  'Estética Facial',
  'Massagem',
  'Limpeza de Pele'
]

export const Categorias: React.FC = () => {
  const { user } = useAuth()
  const [categories, setCategories] = useState<ServiceCategory[]>([])
  const [loading, setLoading] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState<ServiceCategory | null>(null)
  const [showPasswordConfirmModal, setShowPasswordConfirmModal] = useState(false)
  const [categoryToDelete, setCategoryToDelete] = useState<{ id: string; name: string } | null>(null)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const fetchCategories = async () => {
    if (!user) return

    setLoading(true)
    try {
      const { data, error } = await supabase
        .from('service_categories')
        .select('*')
        .eq('user_id', user.id)
        .order('name', { ascending: true })

      if (error) throw error

      const categoriesData = data || []
      setCategories(categoriesData)

      // If no categories exist, create default ones
      if (categoriesData.length === 0) {
        await createDefaultCategories()
      }
    } catch (error: any) {
      console.error('Erro ao buscar categorias:', error)
      setErrorMessage('Erro ao carregar categorias: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const createDefaultCategories = async () => {
    if (!user) return

    try {
      // Check which categories already exist
      const { data: existingCategories, error: fetchError } = await supabase
        .from('service_categories')
        .select('name')
        .eq('user_id', user.id)

      if (fetchError) throw fetchError

      const existingCategoryNames = existingCategories?.map(cat => cat.name) || []
      
      // Filter out categories that already exist
      const categoriesToCreate = DEFAULT_CATEGORIES.filter(name => 
        !existingCategoryNames.includes(name)
      )

      // Only insert categories that don't exist yet
      if (categoriesToCreate.length > 0) {
        const defaultCategoriesData = categoriesToCreate.map(name => ({
          user_id: user.id,
          name,
          show_in_dropdown: true
        }))

        const { error } = await supabase
          .from('service_categories')
          .insert(defaultCategoriesData)

        if (error) throw error

        // Refresh categories list
        await fetchCategories()
        showSuccessMessage('Categorias padrão criadas com sucesso!')
      }
    } catch (error: any) {
      // Handle unique constraint violation gracefully
      if (error.code === '23505') {
        console.warn('Some default categories already exist, skipping creation')
        return
      }

      console.error('Erro ao criar categorias padrão:', error)
      setErrorMessage('Erro ao criar categorias padrão: ' + error.message)
    }
  }

  useEffect(() => {
    fetchCategories()
  }, [user])

  const openModal = (category?: ServiceCategory) => {
    setSelectedCategory(category || null)
    setIsModalOpen(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setSelectedCategory(null)
    setErrorMessage('')
    setSuccessMessage('')
  }

  const showSuccessMessage = (message: string) => {
    setSuccessMessage(message)
    setTimeout(() => setSuccessMessage(''), 3000)
  }

  const handleSaveCategory = async (categoryData: Omit<ServiceCategory, 'id' | 'created_at' | 'updated_at'>) => {
    if (!user) throw new Error('Usuário não autenticado')

    const { error } = await supabase
      .from('service_categories')
      .insert({
        ...categoryData,
        user_id: user.id
      })

    if (error) throw error

    await fetchCategories()
    showSuccessMessage('Categoria criada com sucesso!')
  }

  const handleUpdateCategory = async (id: string, categoryData: Omit<ServiceCategory, 'id' | 'created_at' | 'updated_at'>) => {
    const { error } = await supabase
      .from('service_categories')
      .update(categoryData)
      .eq('id', id)

    if (error) throw error

    await fetchCategories()
    showSuccessMessage('Categoria atualizada com sucesso!')
  }

  const handleToggleCategoryStatus = async (id: string, currentStatus: boolean) => {
    const newStatus = !currentStatus
    const { error } = await supabase
      .from('service_categories')
      .update({ show_in_dropdown: newStatus })
      .eq('id', id)

    if (error) {
      setErrorMessage('Erro ao alterar status: ' + error.message)
      return
    }

    await fetchCategories()
    showSuccessMessage(`Categoria ${newStatus ? 'ativada' : 'desativada'} com sucesso!`)
  }

  const handleDeleteCategory = async (id: string, categoryName: string) => {
    setCategoryToDelete({ id, name: categoryName })
    setShowPasswordConfirmModal(true)
  }

  const handleConfirmDeleteCategory = async (password: string): Promise<boolean> => {
    if (!user?.email || !categoryToDelete) return false

    try {
      // Verify password with Supabase Auth
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: password
      })

      if (authError) {
        console.error('Erro de autenticação:', authError)
        return false
      }

      // Password is correct, proceed with deletion
      const { error } = await supabase
        .from('service_categories')
        .delete()
        .eq('id', categoryToDelete.id)

      if (error) throw error

      await fetchCategories()
      showSuccessMessage('Categoria excluída com sucesso!')
      setCategoryToDelete(null)
      return true
    } catch (error: any) {
      setErrorMessage('Erro ao excluir categoria: ' + error.message)
      return false
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Categorias de Serviços</h2>
          <p className="mt-1 text-gray-600">Gerencie as categorias utilizadas nos seus serviços</p>
        </div>
        <Button 
          onClick={() => openModal()}
          className="flex items-center space-x-2"
        >
          <Plus className="h-4 w-4" />
          <span>Nova Categoria</span>
        </Button>
      </div>

      {/* Messages */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded-lg">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {errorMessage}
        </div>
      )}

      {/* Categories Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <span className="ml-3 text-gray-600">Carregando categorias...</span>
          </div>
        ) : categories.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-12">
              <Tag className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhuma categoria encontrada</h3>
              <p className="text-gray-500 mb-6">
                Comece criando categorias para organizar melhor seus serviços.
              </p>
              <Button onClick={() => openModal()}>
                Criar Primeira Categoria
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Categoria
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Criada em
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {categories.map((category) => (
                  <tr key={category.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10">
                          <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center">
                            <Tag className="h-5 w-5 text-purple-600" />
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900 notranslate" translate="no">{category.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        category.show_in_dropdown 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {category.show_in_dropdown ? 'Ativa' : 'Inativa'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {toDate(category.created_at).toLocaleDateString('pt-BR')}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openModal(category)}
                          className="flex items-center space-x-1"
                        >
                          <Edit className="h-3 w-3" />
                          <span>Editar</span>
                        </Button>
                        <Button
                          variant={category.show_in_dropdown ? "secondary" : "primary"}
                          size="sm"
                          onClick={() => handleToggleCategoryStatus(category.id, category.show_in_dropdown)}
                          className="flex items-center space-x-1"
                        >
                          {category.show_in_dropdown ? (
                            <ToggleLeft className="h-3 w-3" />
                          ) : (
                            <ToggleRight className="h-3 w-3" />
                          )}
                          <span>{category.show_in_dropdown ? 'Desativar' : 'Ativar'}</span>
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleDeleteCategory(category.id, category.name)}
                          className="flex items-center space-x-1"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Excluir</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Category Modal */}
      <CategoryModal
        isOpen={isModalOpen}
        onClose={closeModal}
        category={selectedCategory}
        onSave={handleSaveCategory}
        onUpdate={handleUpdateCategory}
      />

      {/* Password Confirmation Modal */}
      <PasswordConfirmModal
        isOpen={showPasswordConfirmModal}
        onClose={() => {
          setShowPasswordConfirmModal(false)
          setCategoryToDelete(null)
        }}
        onConfirm={handleConfirmDeleteCategory}
        title="Confirmar Exclusão de Categoria"
        message="Esta ação removerá permanentemente a categoria. Serviços existentes com esta categoria continuarão funcionando."
        itemName={categoryToDelete ? `a categoria "${categoryToDelete.name}"` : 'esta categoria'}
        actionDescription="excluir"
        confirmButtonText="Confirmar Exclusão"
        passwordLabel="Digite sua senha para confirmar a exclusão"
        variant="danger"
      />
    </div>
  )
}