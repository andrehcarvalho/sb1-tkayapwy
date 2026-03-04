import React, { useState, useEffect } from 'react'
import { Calendar, Plus, Edit, Trash2, Save, X, AlertCircle } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { useAuth } from '../../contexts/AuthContext'
import {
  fetchSalonExceptions,
  createSalonException,
  updateSalonException,
  deleteSalonException,
  validateTimeRange,
  type SalonException
} from '../../utils/schedulingUtils'
import { toDate } from '../../utils/timeUtils'

export const SalonExceptionsConfig: React.FC = () => {
  const { user } = useAuth()
  const [exceptions, setExceptions] = useState<SalonException[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [editingException, setEditingException] = useState<SalonException | null>(null)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [formData, setFormData] = useState({
    date: '',
    is_closed: true,
    open_time: '09:00',
    close_time: '19:00',
    note: ''
  })

  const fetchData = async () => {
    if (!user) return

    setLoading(true)
    setError('')

    try {
      const data = await fetchSalonExceptions(user.id)
      setExceptions(data)
    } catch (error: any) {
      console.error('Error fetching salon exceptions:', error)
      setError('Erro ao carregar exceções: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [user])

  const openModal = (exception?: SalonException) => {
    if (exception) {
      setEditingException(exception)
      setFormData({
        date: exception.date,
        is_closed: exception.is_closed,
        open_time: exception.open_time || '09:00',
        close_time: exception.close_time || '19:00',
        note: exception.note || ''
      })
    } else {
      setEditingException(null)
      setFormData({
        date: '',
        is_closed: true,
        open_time: '09:00',
        close_time: '19:00',
        note: ''
      })
    }
    setIsModalOpen(true)
    setError('')
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setEditingException(null)
    setError('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!user) return

    // Validation
    if (!formData.date) {
      setError('Data é obrigatória')
      return
    }

    if (!formData.is_closed) {
      if (!formData.open_time || !formData.close_time) {
        setError('Horários de abertura e fechamento são obrigatórios quando não está fechado')
        return
      }
      if (!validateTimeRange(formData.open_time, formData.close_time)) {
        setError('Horário de abertura deve ser antes do fechamento')
        return
      }
    }

    setSaving(true)
    setError('')

    try {
      if (editingException) {
        await updateSalonException(
          editingException.id,
          formData.is_closed,
          formData.is_closed ? null : formData.open_time,
          formData.is_closed ? null : formData.close_time,
          formData.note || null
        )
        setSuccessMessage('Exceção atualizada com sucesso!')
      } else {
        await createSalonException(
          user.id,
          formData.date,
          formData.is_closed,
          formData.is_closed ? null : formData.open_time,
          formData.is_closed ? null : formData.close_time,
          formData.note || null
        )
        setSuccessMessage('Exceção criada com sucesso!')
      }

      closeModal()
      fetchData()
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      console.error('Error saving exception:', error)
      setError(error.message || 'Erro ao salvar exceção')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Tem certeza que deseja excluir esta exceção?')) return

    try {
      await deleteSalonException(id)
      setSuccessMessage('Exceção excluída com sucesso!')
      fetchData()
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      console.error('Error deleting exception:', error)
      setError('Erro ao excluir exceção: ' + error.message)
    }
  }

  const formatDate = (dateString: string) => {
    return toDate(dateString).toLocaleDateString('pt-BR', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    })
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
        <span className="ml-3 text-gray-600">Carregando exceções...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Messages */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded-lg">
          {successMessage}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* Add Exception Button */}
      <div className="flex justify-end">
        <Button
          onClick={() => openModal()}
          className="flex items-center space-x-2"
        >
          <Plus className="h-4 w-4" />
          <span>Adicionar Exceção</span>
        </Button>
      </div>

      {/* Exceptions List */}
      {exceptions.length === 0 ? (
        <div className="text-center py-8">
          <Calendar className="h-12 w-12 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhuma exceção cadastrada</h3>
          <p className="text-gray-500 mb-4">
            Adicione exceções para feriados ou horários especiais
          </p>
          <Button onClick={() => openModal()}>
            Adicionar Primeira Exceção
          </Button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Data
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Horário
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Observação
                </th>
                <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {exceptions.map((exception) => (
                <tr key={exception.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm font-medium text-gray-900">
                      {formatDate(exception.date)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      exception.is_closed 
                        ? 'bg-red-100 text-red-800' 
                        : 'bg-green-100 text-green-800'
                    }`}>
                      {exception.is_closed ? 'Fechado' : 'Horário Especial'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">
                      {exception.is_closed 
                        ? 'Fechado o dia todo'
                        : `${exception.open_time} - ${exception.close_time}`
                      }
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="text-sm text-gray-900 max-w-xs truncate">
                      {exception.note || '-'}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <div className="flex items-center justify-end space-x-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openModal(exception)}
                        className="flex items-center space-x-1"
                      >
                        <Edit className="h-3 w-3" />
                        <span>Editar</span>
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        onClick={() => handleDelete(exception.id)}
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

      {/* Exception Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-[90%] sm:max-w-md w-full">
            <div className="flex items-center justify-between p-6 border-b border-gray-200">
              <h2 className="text-xl font-semibold text-gray-900">
                {editingException ? 'Editar Exceção' : 'Nova Exceção'}
              </h2>
              <button
                onClick={closeModal}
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

              <Input
                label="Data"
                type="date"
                value={formData.date}
                onChange={(e) => setFormData(prev => ({ ...prev, date: e.target.value }))}
                required
              />

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Tipo de Exceção
                </label>
                <div className="space-y-2">
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="exception_type"
                      checked={formData.is_closed}
                      onChange={() => setFormData(prev => ({ ...prev, is_closed: true }))}
                      className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300"
                    />
                    <span className="ml-2 text-sm text-gray-700">Fechado o dia todo</span>
                  </label>
                  <label className="flex items-center">
                    <input
                      type="radio"
                      name="exception_type"
                      checked={!formData.is_closed}
                      onChange={() => setFormData(prev => ({ ...prev, is_closed: false }))}
                      className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300"
                    />
                    <span className="ml-2 text-sm text-gray-700">Horário especial</span>
                  </label>
                </div>
              </div>

              {!formData.is_closed && (
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Abertura"
                    type="time"
                    value={formData.open_time}
                    onChange={(e) => setFormData(prev => ({ ...prev, open_time: e.target.value }))}
                    required
                  />
                  <Input
                    label="Fechamento"
                    type="time"
                    value={formData.close_time}
                    onChange={(e) => setFormData(prev => ({ ...prev, close_time: e.target.value }))}
                    required
                  />
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Observação
                </label>
                <textarea
                  value={formData.note}
                  onChange={(e) => setFormData(prev => ({ ...prev, note: e.target.value }))}
                  placeholder="Ex: Feriado nacional, evento especial..."
                  className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 transition-colors resize-none"
                  rows={3}
                />
              </div>

              <div className="flex items-center justify-end space-x-3 pt-4 border-t border-gray-200">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeModal}
                  disabled={saving}
                >
                  Cancelar
                </Button>
                <Button
                  type="submit"
                  disabled={saving}
                  className="flex items-center space-x-2"
                >
                  <Save className="h-4 w-4" />
                  <span>{saving ? 'Salvando...' : 'Salvar'}</span>
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}