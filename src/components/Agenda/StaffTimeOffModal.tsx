import React, { useState, useEffect } from 'react'
import { X, Save, Clock, User, AlertCircle } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabase'
import {
  createStaffTimeOff,
  updateStaffTimeOff,
  StaffTimeOff,
  toUTCTimestamp,
  fromUTCTimestamp,
  validateTimeRange
} from '../../utils/schedulingUtils'

interface StaffMember {
  id: string
  nome: string
  ativo: boolean
}

interface StaffTimeOffModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  initialDate?: string
  initialTime?: string
  initialProfessionalId?: string
  editingTimeOff?: StaffTimeOff | null
}

export const StaffTimeOffModal: React.FC<StaffTimeOffModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  initialDate,
  initialTime,
  initialProfessionalId,
  editingTimeOff
}) => {
  const { user } = useAuth()
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [formData, setFormData] = useState({
    staff_id: initialProfessionalId || '',
    start_date: initialDate || '',
    start_time: initialTime || '09:00',
    end_date: initialDate || '',
    end_time: initialTime ? (parseInt(initialTime.split(':')[0]) + 1).toString().padStart(2, '0') + ':00' : '10:00',
    reason: ''
  })
  
  const [loading, setLoading] = useState(false)
  const [loadingStaff, setLoadingStaff] = useState(false)
  const [error, setError] = useState('')

  const fetchStaffMembers = async () => {
    if (!user) return

    setLoadingStaff(true)
    try {
      const { data, error } = await supabase
        .from('staff')
        .select('id, nome, ativo')
        .eq('user_id', user.id)
        .eq('ativo', true)
        .order('nome', { ascending: true })

      if (error) throw error
      setStaffMembers(data || [])
    } catch (error: any) {
      console.error('Error fetching staff members:', error)
      setError('Erro ao carregar profissionais: ' + error.message)
    } finally {
      setLoadingStaff(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      fetchStaffMembers()

      if (editingTimeOff) {
        const startDate = new Date(editingTimeOff.starts_at)
        const endDate = new Date(editingTimeOff.ends_at)
        setFormData({
          staff_id: editingTimeOff.staff_id,
          start_date: startDate.toISOString().split('T')[0],
          start_time: startDate.toTimeString().slice(0, 5),
          end_date: endDate.toISOString().split('T')[0],
          end_time: endDate.toTimeString().slice(0, 5),
          reason: editingTimeOff.reason || ''
        })
      } else {
        setFormData({
          staff_id: initialProfessionalId || '',
          start_date: initialDate || '',
          start_time: initialTime || '09:00',
          end_date: initialDate || '',
          end_time: initialTime ? (parseInt(initialTime.split(':')[0]) + 1).toString().padStart(2, '0') + ':00' : '10:00',
          reason: ''
        })
      }
      setError('')
    }
  }, [isOpen, initialDate, initialTime, initialProfessionalId, editingTimeOff])

  const handleInputChange = (field: keyof typeof formData, value: string) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const validateForm = () => {
    if (!formData.staff_id) return 'Selecione um profissional'
    if (!formData.start_date) return 'Data de início é obrigatória'
    if (!formData.start_time) return 'Horário de início é obrigatório'
    if (!formData.end_date) return 'Data de fim é obrigatória'
    if (!formData.end_time) return 'Horário de fim é obrigatório'

    // Create datetime strings for comparison
    const startDateTime = `${formData.start_date}T${formData.start_time}`
    const endDateTime = `${formData.end_date}T${formData.end_time}`
    
    if (new Date(startDateTime) >= new Date(endDateTime)) {
      return 'Data/horário de fim deve ser posterior ao início'
    }

    if (!editingTimeOff) {
      const now = new Date()
      if (new Date(startDateTime) < now) {
        return 'Data/horário de início não pode ser no passado'
      }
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

    if (!user) return

    setLoading(true)
    setError('')

    try {
      const startDateTime = `${formData.start_date}T${formData.start_time}`
      const endDateTime = `${formData.end_date}T${formData.end_time}`

      if (editingTimeOff) {
        await updateStaffTimeOff(
          editingTimeOff.id,
          startDateTime,
          endDateTime,
          formData.reason || null
        )
      } else {
        await createStaffTimeOff(
          user.id,
          formData.staff_id,
          startDateTime,
          endDateTime,
          formData.reason || null
        )
      }

      onSuccess()
      onClose()
    } catch (err: any) {
      console.error('Error saving staff time off:', err)
      setError(err.message || (editingTimeOff ? 'Erro ao atualizar bloqueio' : 'Erro ao criar bloqueio'))
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    onClose()
    setError('')
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[90%] sm:max-w-md w-full max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <Clock className="h-5 w-5 text-purple-600" />
            <h2 className="text-xl font-semibold text-gray-900">{editingTimeOff ? 'Editar Bloqueio' : 'Bloquear Horário'}</h2>
          </div>
          <button
            onClick={handleClose}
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

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Profissional <span className="text-red-500">*</span>
            </label>
            {loadingStaff ? (
              <div className="flex items-center justify-center py-2">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600"></div>
                <span className="ml-2 text-sm text-gray-600">Carregando...</span>
              </div>
            ) : (
              <select
                value={formData.staff_id}
                onChange={(e) => handleInputChange('staff_id', e.target.value)}
                className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                required
                disabled={!!editingTimeOff}
              >
                <option value="">Selecione um profissional</option>
                {staffMembers.map((staff) => (
                  <option key={staff.id} value={staff.id}>
                    {staff.nome}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Data de Início"
              type="date"
              value={formData.start_date}
              onChange={(e) => handleInputChange('start_date', e.target.value)}
              min={new Date().toISOString().split('T')[0]}
              required
            />
            <Input
              label="Horário de Início"
              type="time"
              value={formData.start_time}
              onChange={(e) => handleInputChange('start_time', e.target.value)}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Data de Fim"
              type="date"
              value={formData.end_date}
              onChange={(e) => handleInputChange('end_date', e.target.value)}
              min={formData.start_date || new Date().toISOString().split('T')[0]}
              required
            />
            <Input
              label="Horário de Fim"
              type="time"
              value={formData.end_time}
              onChange={(e) => handleInputChange('end_time', e.target.value)}
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Motivo (opcional)
            </label>
            <textarea
              value={formData.reason}
              onChange={(e) => handleInputChange('reason', e.target.value)}
              placeholder="Ex: Pausa para almoço, compromisso pessoal, treinamento..."
              className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors resize-none"
              rows={3}
            />
          </div>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-start space-x-3">
              <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="text-sm font-medium text-blue-800">Sobre os bloqueios</h4>
                <p className="text-sm text-blue-700 mt-1">
                  Este bloqueio impedirá novos agendamentos públicos no período especificado. 
                  Agendamentos existentes não serão afetados.
                </p>
              </div>
            </div>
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
              <span>{loading ? (editingTimeOff ? 'Salvando...' : 'Criando...') : (editingTimeOff ? 'Salvar Alterações' : 'Criar Bloqueio')}</span>
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}