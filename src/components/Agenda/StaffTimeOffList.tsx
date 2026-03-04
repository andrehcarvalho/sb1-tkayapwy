import React, { useState, useEffect } from 'react'
import { Clock, Trash2, Edit, AlertCircle, Calendar, User } from 'lucide-react'
import { Button } from '../ui/Button'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabase'
import { fetchStaffTimeOff, deleteStaffTimeOff, StaffTimeOff } from '../../utils/schedulingUtils'
import { format } from 'date-fns'
import { capitalizeWords } from '../../utils/stringUtils'

interface StaffMember {
  id: string
  nome: string
}

interface TimeOffWithStaff extends StaffTimeOff {
  staff_name?: string
}

interface StaffTimeOffListProps {
  onEdit?: (timeOff: StaffTimeOff) => void
  onRefresh?: () => void
}

export const StaffTimeOffList: React.FC<StaffTimeOffListProps> = ({ onEdit, onRefresh }) => {
  const { user } = useAuth()
  const [timeOffBlocks, setTimeOffBlocks] = useState<TimeOffWithStaff[]>([])
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [loading, setLoading] = useState(false)
  const [selectedStaffId, setSelectedStaffId] = useState<string>('all')
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null)
  const [error, setError] = useState('')

  const fetchData = async () => {
    if (!user) return

    setLoading(true)
    setError('')
    try {
      const [timeOffData, staffData] = await Promise.all([
        fetchStaffTimeOff(user.id, selectedStaffId === 'all' ? undefined : selectedStaffId),
        supabase
          .from('staff')
          .select('id, nome')
          .eq('user_id', user.id)
          .eq('ativo', true)
          .order('nome', { ascending: true })
      ])

      if (staffData.error) throw staffData.error

      const staffMap = new Map(staffData.data?.map(s => [s.id, s.nome]) || [])

      const enrichedTimeOff = timeOffData.map(block => ({
        ...block,
        staff_name: staffMap.get(block.staff_id) || 'Desconhecido'
      }))

      const now = new Date()
      const futureAndActive = enrichedTimeOff.filter(block =>
        new Date(block.ends_at) >= now
      )

      setTimeOffBlocks(futureAndActive)
      setStaffMembers(staffData.data || [])
    } catch (error: any) {
      console.error('Error fetching time off blocks:', error)
      setError('Erro ao carregar bloqueios: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [user, selectedStaffId])

  const handleDelete = async (id: string) => {
    if (!user) return

    setLoading(true)
    setError('')
    try {
      await deleteStaffTimeOff(id)
      setDeleteConfirmId(null)
      await fetchData()
      if (onRefresh) onRefresh()
    } catch (error: any) {
      console.error('Error deleting time off block:', error)
      setError('Erro ao excluir bloqueio: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const formatDateTime = (isoString: string) => {
    try {
      const date = new Date(isoString)
      return format(date, "dd/MM/yyyy 'às' HH:mm")
    } catch {
      return isoString
    }
  }

  const isBlockActive = (block: StaffTimeOff) => {
    const now = new Date()
    const start = new Date(block.starts_at)
    const end = new Date(block.ends_at)
    return start <= now && end >= now
  }

  if (loading && timeOffBlocks.length === 0) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
        <span className="ml-3 text-gray-600">Carregando bloqueios...</span>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <label className="text-sm font-medium text-gray-700">Filtrar por profissional:</label>
          <select
            value={selectedStaffId}
            onChange={(e) => setSelectedStaffId(e.target.value)}
            className="px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
          >
            <option value="all">Todos</option>
            {staffMembers.map((staff) => (
              <option key={staff.id} value={staff.id}>
                {capitalizeWords(staff.nome)}
              </option>
            ))}
          </select>
        </div>
        <Button onClick={fetchData} variant="outline" disabled={loading}>
          Atualizar
        </Button>
      </div>

      {timeOffBlocks.length === 0 ? (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-8">
          <div className="text-center">
            <Clock className="h-12 w-12 mx-auto mb-3 text-gray-300" />
            <h3 className="text-sm font-medium text-gray-900 mb-1">Nenhum bloqueio ativo</h3>
            <p className="text-sm text-gray-500">
              {selectedStaffId === 'all'
                ? 'Não há bloqueios de horário ativos ou futuros.'
                : 'Este profissional não possui bloqueios ativos ou futuros.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {timeOffBlocks.map((block) => (
            <div
              key={block.id}
              className={`bg-white border rounded-lg p-4 transition-all ${
                isBlockActive(block)
                  ? 'border-orange-300 bg-orange-50'
                  : 'border-gray-200 hover:border-gray-300'
              }`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <User className="h-4 w-4 text-gray-500" />
                    <span className="font-medium text-gray-900">
                      {capitalizeWords(block.staff_name || 'Desconhecido')}
                    </span>
                    {isBlockActive(block) && (
                      <span className="inline-flex px-2 py-0.5 text-xs font-semibold rounded bg-orange-200 text-orange-800">
                        Em andamento
                      </span>
                    )}
                  </div>

                  <div className="flex items-center space-x-2 text-sm text-gray-600 mb-1">
                    <Calendar className="h-4 w-4" />
                    <span>Início: {formatDateTime(block.starts_at)}</span>
                  </div>

                  <div className="flex items-center space-x-2 text-sm text-gray-600 mb-2">
                    <Calendar className="h-4 w-4" />
                    <span>Fim: {formatDateTime(block.ends_at)}</span>
                  </div>

                  {block.reason && (
                    <div className="flex items-start space-x-2 text-sm text-gray-600 mt-2 bg-gray-50 p-2 rounded">
                      <AlertCircle className="h-4 w-4 mt-0.5 flex-shrink-0" />
                      <span>{block.reason}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center space-x-2 ml-4">
                  {onEdit && (
                    <button
                      onClick={() => onEdit(block)}
                      className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                      title="Editar bloqueio"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                  )}

                  {deleteConfirmId === block.id ? (
                    <div className="flex items-center space-x-2">
                      <button
                        onClick={() => handleDelete(block.id)}
                        disabled={loading}
                        className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-sm rounded transition-colors disabled:opacity-50"
                      >
                        Confirmar
                      </button>
                      <button
                        onClick={() => setDeleteConfirmId(null)}
                        disabled={loading}
                        className="px-3 py-1 bg-gray-200 hover:bg-gray-300 text-gray-700 text-sm rounded transition-colors"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setDeleteConfirmId(block.id)}
                      className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Excluir bloqueio"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
