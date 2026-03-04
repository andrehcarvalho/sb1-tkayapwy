import React, { useState, useEffect } from 'react'
import { Users, Plus, Copy, Trash2, Save, Clock, AlertCircle } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabase'
import { 
  fetchStaffShifts, 
  createStaffShift, 
  updateStaffShift, 
  deleteStaffShift,
  clearStaffShifts,
  getWeekdayNames,
  validateTimeRange,
  type StaffShift 
} from '../../utils/schedulingUtils'

interface StaffMember {
  id: string
  nome: string
  ativo: boolean
}

interface ShiftFormData {
  weekday: number
  start_time: string
  end_time: string
}

export const StaffShiftsConfig: React.FC = () => {
  const { user } = useAuth()
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [selectedStaffId, setSelectedStaffId] = useState<string>('')
  const [staffShifts, setStaffShifts] = useState<StaffShift[]>([])
  const [loading, setLoading] = useState(true)
  const [loadingShifts, setLoadingShifts] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const [newShift, setNewShift] = useState<ShiftFormData>({
    weekday: 1, // Monday
    start_time: '09:00',
    end_time: '19:00'
  })

  const weekdayNames = getWeekdayNames()

  const fetchStaffMembers = async () => {
    if (!user?.id) {
      // Sem usuário autenticado → não dá pra carregar equipe
      setStaffMembers([])
      setLoading(false)      // ✅ encerra o spinner
      return
    }
  
    setLoading(true)         // ✅ inicia o spinner
    setError('')
    try {
      const { data, error } = await supabase
        .from('staff')
        .select('id, nome, ativo')
        .eq('user_id', user.id)
        .eq('ativo', true)
        .order('nome', { ascending: true })
  
      if (error) throw error
  
      setStaffMembers(data || [])
  
      // auto-select do primeiro profissional, se nenhum selecionado
      if ((data?.length ?? 0) > 0 && !selectedStaffId) {
        setSelectedStaffId(data![0].id)
      }
    } catch (err: any) {
      console.error('Error fetching staff members:', err)
      setStaffMembers([])
      setError('Erro ao carregar equipe: ' + (err?.message || 'desconhecido'))
    } finally {
      setLoading(false)      // ✅ encerra o spinner mesmo em erro
    }
  }

  const fetchShiftsForStaff = async (staffId: string) => {
    if (!user || !staffId) return

    setLoadingShifts(true)
    try {
      const shifts = await fetchStaffShifts(user.id, staffId)
      setStaffShifts(shifts)
    } catch (error: any) {
      console.error('Error fetching staff shifts:', error)
      setError('Erro ao carregar turnos: ' + error.message)
    } finally {
      setLoadingShifts(false)
    }
  }

  useEffect(() => {
    if (!user?.id) {
      // Sem user disponível → não trava no loading
      setLoading(false)
      setStaffMembers([])
      return
    }
    fetchStaffMembers()
  }, [user?.id])

  useEffect(() => {
    if (selectedStaffId) {
      fetchShiftsForStaff(selectedStaffId)
    }
  }, [selectedStaffId, user])

  const handleAddShift = async () => {
    if (!user || !selectedStaffId) return

    if (!validateTimeRange(newShift.start_time, newShift.end_time)) {
      setError('Horário de início deve ser antes do fim')
      return
    }

    // Check if shift already exists for this weekday
    const existingShift = staffShifts.find(s => s.weekday === newShift.weekday)
    if (existingShift) {
      const dayName = weekdayNames[newShift.weekday]
      setError(
        `Já existe um turno configurado para ${dayName} (${existingShift.start_time} - ${existingShift.end_time}). ` +
        `Exclua o turno atual antes de adicionar um novo.`
      )
      return
    }

    setSaving(true)
    setError('')

    try {
      await createStaffShift(
        user.id,
        selectedStaffId,
        newShift.weekday,
        newShift.start_time,
        newShift.end_time
      )

      setSuccessMessage('Turno adicionado com sucesso!')
      fetchShiftsForStaff(selectedStaffId)
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      console.error('Error creating staff shift:', error)

      // Handle unique constraint violation from database
      if (error.code === '23505' || error.message.includes('duplicate') || error.message.includes('unique')) {
        const dayName = weekdayNames[newShift.weekday]
        setError(`Já existe um turno configurado para ${dayName}. Exclua o turno atual antes de adicionar um novo.`)
      } else {
        setError('Erro ao adicionar turno: ' + error.message)
      }
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteShift = async (shiftId: string) => {
    if (!window.confirm('Tem certeza que deseja excluir este turno?')) return

    try {
      await deleteStaffShift(shiftId)
      setSuccessMessage('Turno excluído com sucesso!')
      fetchShiftsForStaff(selectedStaffId)
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      console.error('Error deleting staff shift:', error)
      setError('Erro ao excluir turno: ' + error.message)
    }
  }

  const handleClearShifts = async (weekday: number) => {
    const weekdayName = weekdayNames[weekday]
    if (!window.confirm(`Tem certeza que deseja limpar todos os turnos de ${weekdayName}? O profissional voltará a herdar o horário do salão.`)) return

    if (!user || !selectedStaffId) return

    try {
      await clearStaffShifts(user.id, selectedStaffId, weekday)
      setSuccessMessage(`Turnos de ${weekdayName} limpos com sucesso!`)
      fetchShiftsForStaff(selectedStaffId)
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      console.error('Error clearing staff shifts:', error)
      setError('Erro ao limpar turnos: ' + error.message)
    }
  }

  const getShiftsForWeekday = (weekday: number) => {
    return staffShifts.filter(shift => shift.weekday === weekday)
  }

  const selectedStaffName = staffMembers.find(s => s.id === selectedStaffId)?.nome || ''

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
        <span className="ml-3 text-gray-600">Carregando equipe...</span>
      </div>
    )
  }

  if (staffMembers.length === 0) {
    return (
      <div className="text-center py-8">
        <Users className="h-12 w-12 mx-auto mb-4 text-gray-300" />
        <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum profissional ativo</h3>
        <p className="text-gray-500">
          Cadastre profissionais na seção Equipe para configurar turnos específicos
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Info Banner - Optional Configuration */}
      <div className="bg-lime-50 border border-lime-200 rounded-lg p-4">
        <div className="flex items-start space-x-3">
          <AlertCircle className="h-5 w-5 text-lime-600 mt-0.5 flex-shrink-0" />
          <div>
            <h4 className="text-sm font-medium text-lime-800 mb-1">Configuração Opcional</h4>
            <p className="text-sm text-lime-700">
              Por padrão, todos os profissionais <strong>herdam automaticamente</strong> o horário de funcionamento do salão.
              Configure turnos específicos apenas se algum profissional tiver horário diferenciado.
            </p>
          </div>
        </div>
      </div>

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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Staff Selection */}
        <div className="bg-gray-50 rounded-lg p-4">
          <h4 className="text-sm font-medium text-gray-900 mb-3">Selecionar Profissional</h4>
          <div className="space-y-2">
            {staffMembers.map((staff) => (
              <button
                key={staff.id}
                onClick={() => setSelectedStaffId(staff.id)}
                className={`w-full text-left p-3 rounded-lg transition-colors ${
                  selectedStaffId === staff.id
                    ? 'bg-purple-100 text-purple-700 border border-purple-200'
                    : 'bg-white text-gray-700 border border-gray-200 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center space-x-2">
                  <Users className="h-4 w-4" />
                  <span className="text-sm font-medium">{staff.nome}</span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Shifts Editor */}
        <div className="lg:col-span-2">
          {selectedStaffId ? (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h4 className="text-lg font-medium text-gray-900">
                  Turnos de {selectedStaffName}
                </h4>
              </div>

              {/* Add New Shift */}
              <div className="bg-gray-50 rounded-lg p-4">
                <h5 className="text-sm font-medium text-gray-900 mb-3">Adicionar Novo Turno</h5>
                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Dia</label>
                    <select
                      value={newShift.weekday}
                      onChange={(e) => setNewShift(prev => ({ ...prev, weekday: parseInt(e.target.value) }))}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 text-sm"
                    >
                      {weekdayNames.map((name, index) => {
                        const hasShift = staffShifts.some(s => s.weekday === index)
                        return (
                          <option key={index} value={index}>
                            {name}{hasShift ? ' (já configurado)' : ''}
                          </option>
                        )
                      })}
                    </select>
                  </div>
                  <Input
                    label="Início"
                    type="time"
                    value={newShift.start_time}
                    onChange={(e) => setNewShift(prev => ({ ...prev, start_time: e.target.value }))}
                    className="text-sm"
                  />
                  <Input
                    label="Fim"
                    type="time"
                    value={newShift.end_time}
                    onChange={(e) => setNewShift(prev => ({ ...prev, end_time: e.target.value }))}
                    className="text-sm"
                  />
                  <div className="flex items-end">
                    <Button
                      onClick={handleAddShift}
                      disabled={saving || staffShifts.some(s => s.weekday === newShift.weekday)}
                      size="sm"
                      className="w-full flex items-center justify-center space-x-1"
                      title={staffShifts.some(s => s.weekday === newShift.weekday) ? 'Este dia já possui turno configurado' : ''}
                    >
                      <Plus className="h-3 w-3" />
                      <span>Adicionar</span>
                    </Button>
                  </div>
                </div>
                {staffShifts.some(s => s.weekday === newShift.weekday) && (
                  <div className="mt-2 text-sm text-amber-600 flex items-center space-x-1">
                    <AlertCircle className="h-4 w-4" />
                    <span>Este dia já possui turno configurado. Exclua o turno existente para adicionar um novo.</span>
                  </div>
                )}
              </div>

              {/* Current Shifts */}
              {loadingShifts ? (
                <div className="flex items-center justify-center py-8">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
                  <span className="ml-3 text-gray-600">Carregando turnos...</span>
                </div>
              ) : (
                <div className="space-y-4">
                  {weekdayNames.map((dayName, weekday) => {
                    const dayShifts = getShiftsForWeekday(weekday)
                    
                    return (
                      <div key={weekday} className="border border-gray-200 rounded-lg p-4">
                        <div className="flex items-center justify-between mb-3">
                          <h5 className="text-sm font-medium text-gray-900">{dayName}</h5>
                          {dayShifts.length > 0 && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleClearShifts(weekday)}
                              className="flex items-center space-x-1"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Limpar</span>
                            </Button>
                          )}
                        </div>
                        
                        {dayShifts.length === 0 ? (
                          <div className="text-center py-4">
                            <Clock className="h-8 w-8 mx-auto mb-2 text-gray-300" />
                            <p className="text-sm text-gray-500">
                              Herda horário do salão
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {dayShifts.map((shift) => (
                              <div key={shift.id} className="flex items-center justify-between bg-white p-3 rounded border border-gray-200">
                                <div className="flex items-center space-x-2">
                                  <Clock className="h-4 w-4 text-gray-400" />
                                  <span className="text-sm text-gray-900">
                                    {shift.start_time} - {shift.end_time}
                                  </span>
                                </div>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleDeleteShift(shift.id)}
                                  className="flex items-center space-x-1"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Help Text */}
              <div className="bg-blue-50 rounded-lg p-4">
                <div className="flex items-start space-x-3">
                  <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
                  <div>
                    <h4 className="text-sm font-medium text-blue-800 mb-1">Como funcionam os turnos</h4>
                    <ul className="text-sm text-blue-700 space-y-1">
                      <li>• Se não há turnos definidos, o profissional herda o horário do salão</li>
                      <li>• Cada profissional pode ter apenas um turno por dia da semana</li>
                      <li>• Para intervalos de almoço, use horários bloqueados na agenda</li>
                      <li>• Turnos específicos sobrepõem o horário do salão</li>
                      <li>• Use "Limpar" para voltar a herdar o horário do salão</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center py-12">
              <Users className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Selecione um profissional</h3>
              <p className="text-gray-500">
                Escolha um profissional na lista ao lado para configurar seus turnos
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}