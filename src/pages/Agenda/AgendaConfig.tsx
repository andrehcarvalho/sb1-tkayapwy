import React, { useState, useEffect } from 'react'
import { Settings, Clock, Calendar, Users, AlertCircle, Ban, Save, X } from 'lucide-react'
import { SalonHoursConfig } from '../../components/Agenda/SalonHoursConfig'
import { SalonExceptionsConfig } from '../../components/Agenda/SalonExceptionsConfig'
import { StaffShiftsConfig } from '../../components/Agenda/StaffShiftsConfig'
import { StaffTimeOffList } from '../../components/Agenda/StaffTimeOffList'
import { StaffTimeOffModal } from '../../components/Agenda/StaffTimeOffModal'
import { Button } from '../../components/ui/Button'
import { StaffTimeOff } from '../../utils/schedulingUtils'
import { useAuth } from '../../contexts/AuthContext'

export const AgendaConfig: React.FC = () => {
  const { profile, updateAgendaViewHours } = useAuth()
  const [isTimeOffModalOpen, setIsTimeOffModalOpen] = useState(false)
  const [editingTimeOff, setEditingTimeOff] = useState<StaffTimeOff | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [isEditingAgendaHours, setIsEditingAgendaHours] = useState(false)
  const [agendaStartHour, setAgendaStartHour] = useState(profile?.agenda_view_start_hour ?? 8)
  const [agendaEndHour, setAgendaEndHour] = useState(profile?.agenda_view_end_hour ?? 20)
  const [loadingAgendaHours, setLoadingAgendaHours] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  const handleEditTimeOff = (timeOff: StaffTimeOff) => {
    setEditingTimeOff(timeOff)
    setIsTimeOffModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsTimeOffModalOpen(false)
    setEditingTimeOff(null)
    setRefreshKey(prev => prev + 1)
  }

  const handleOpenNewTimeOff = () => {
    setEditingTimeOff(null)
    setIsTimeOffModalOpen(true)
  }

  const handleUpdateAgendaHours = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoadingAgendaHours(true)
    setErrorMessage('')
    setSuccessMessage('')

    if (agendaEndHour <= agendaStartHour) {
      setErrorMessage('O horário final deve ser maior que o horário inicial')
      setLoadingAgendaHours(false)
      return
    }

    try {
      await updateAgendaViewHours(agendaStartHour, agendaEndHour)
      setSuccessMessage('Horários de visualização atualizados com sucesso!')
      setIsEditingAgendaHours(false)
      setErrorMessage('')
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      console.error('❌ Erro ao atualizar horários:', error)
      setErrorMessage(error.message || 'Erro ao atualizar horários')
    } finally {
      setLoadingAgendaHours(false)
    }
  }

  const handleCancel = () => {
    setIsEditingAgendaHours(false)
    setAgendaStartHour(profile?.agenda_view_start_hour ?? 8)
    setAgendaEndHour(profile?.agenda_view_end_hour ?? 20)
    setErrorMessage('')
    setSuccessMessage('')
  }

  // Sync local state with profile from AuthContext
  useEffect(() => {
    if (profile) {
      setAgendaStartHour(profile.agenda_view_start_hour ?? 8)
      setAgendaEndHour(profile.agenda_view_end_hour ?? 20)
      console.log('🔧 Debug - Sincronizando estado local com profile:', {
        agendaStartHour: profile.agenda_view_start_hour,
        agendaEndHour: profile.agenda_view_end_hour
      })
    }
  }, [profile])

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Configurações da Agenda</h2>
        <p className="mt-1 text-gray-600">
          Configure horários de funcionamento, turnos da equipe e exceções especiais
        </p>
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

      {/* Agenda View Hours Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="flex items-center space-x-2">
                <Clock className="h-5 w-5 text-purple-600" />
                <h3 className="text-lg font-semibold text-gray-900">Horários de Visualização da Agenda</h3>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                Define o intervalo de horários exibido nas visualizações Dia e Semana da agenda
              </p>
            </div>
            {!isEditingAgendaHours && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsEditingAgendaHours(true)}
                className="flex items-center space-x-2"
              >
                <Clock className="h-4 w-4" />
                <span>Editar</span>
              </Button>
            )}
          </div>
        </div>
        <div className="p-6">
          {isEditingAgendaHours ? (
            <form onSubmit={handleUpdateAgendaHours} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Hora Inicial
                  </label>
                  <select
                    value={agendaStartHour}
                    onChange={(e) => setAgendaStartHour(parseInt(e.target.value))}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                    required
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={i}>
                        {String(i).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Hora Final
                  </label>
                  <select
                    value={agendaEndHour}
                    onChange={(e) => setAgendaEndHour(parseInt(e.target.value))}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                    required
                  >
                    {Array.from({ length: 24 }, (_, i) => (
                      <option key={i} value={i}>
                        {String(i).padStart(2, '0')}:00
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <p className="mt-1 text-sm text-gray-500">
                Define o intervalo de horários exibido nas visualizações Dia e Semana da agenda.
              </p>
              <div className="flex space-x-3">
                <Button
                  type="submit"
                  disabled={loadingAgendaHours || (agendaStartHour === profile?.agenda_view_start_hour && agendaEndHour === profile?.agenda_view_end_hour)}
                  className="flex items-center space-x-2"
                >
                  <Save className="h-4 w-4" />
                  <span>{loadingAgendaHours ? 'Salvando...' : 'Salvar'}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={loadingAgendaHours}
                  onClick={handleCancel}
                  className="flex items-center space-x-2"
                >
                  <X className="h-4 w-4" />
                  <span>Cancelar</span>
                </Button>
              </div>
            </form>
          ) : (
            <div>
              <div className="bg-gray-50 px-3 py-2 rounded-lg text-gray-600 flex items-center space-x-2">
                <Clock className="h-4 w-4" />
                <span>
                  {String(profile?.agenda_view_start_hour ?? 8).padStart(2, '0')}:00 - {String(profile?.agenda_view_end_hour ?? 20).padStart(2, '0')}:00
                </span>
              </div>
              <p className="mt-1 text-sm text-gray-500">
                Intervalo de horários exibido nas visualizações da agenda.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Info Banner */}
      <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
        <div className="flex items-start space-x-3">
          <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
          <div>
            <h3 className="text-sm font-medium text-blue-800">
              Como funciona a disponibilidade pública
            </h3>
            <p className="text-sm text-blue-700 mt-1">
              Os clientes só podem agendar quando: <strong>(1)</strong> o salão está aberto, 
              <strong>(2)</strong> o profissional tem turno definido ou herda o horário do salão, 
              <strong>(3)</strong> não há bloqueios pontuais, e <strong>(4)</strong> não há conflito com outros agendamentos.
            </p>
          </div>
        </div>
      </div>

      {/* Salon Hours Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <Clock className="h-5 w-5 text-purple-600" />
            <h3 className="text-lg font-semibold text-gray-900">Horário de Funcionamento</h3>
          </div>
          <p className="text-sm text-gray-600 mt-1">
            Defina os horários padrão de funcionamento do seu salão para cada dia da semana
          </p>
        </div>
        <div className="p-6">
          <SalonHoursConfig />
        </div>
      </div>

      {/* Salon Exceptions Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <Calendar className="h-5 w-5 text-purple-600" />
            <h3 className="text-lg font-semibold text-gray-900">Exceções e Feriados</h3>
          </div>
          <p className="text-sm text-gray-600 mt-1">
            Configure datas especiais com horários diferentes ou fechamento
          </p>
        </div>
        <div className="p-6">
          <SalonExceptionsConfig />
        </div>
      </div>

      {/* Staff Shifts Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center space-x-2">
            <Users className="h-5 w-5 text-purple-600" />
            <h3 className="text-lg font-semibold text-gray-900">Turnos da Equipe</h3>
          </div>
          <p className="text-sm text-gray-600 mt-1">
            Revise e configure horários específicos apenas para profissionais com horário diferenciado. Por padrão, todos herdam o horário do salão
          </p>
        </div>
        <div className="p-6">
          <StaffShiftsConfig />
        </div>
      </div>

      {/* Staff Time Off Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center space-x-2">
                <Ban className="h-5 w-5 text-purple-600" />
                <h3 className="text-lg font-semibold text-gray-900">Bloqueios de Horário</h3>
              </div>
              <p className="text-sm text-gray-600 mt-1">
                Gerencie bloqueios pontuais de horário para cada profissional
              </p>
            </div>
            <Button onClick={handleOpenNewTimeOff} className="flex items-center space-x-2">
              <Ban className="h-4 w-4" />
              <span>Novo Bloqueio</span>
            </Button>
          </div>
        </div>
        <div className="p-6">
          <StaffTimeOffList key={refreshKey} onEdit={handleEditTimeOff} onRefresh={() => setRefreshKey(prev => prev + 1)} />
        </div>
      </div>

      {/* Staff Time Off Modal */}
      <StaffTimeOffModal
        isOpen={isTimeOffModalOpen}
        onClose={handleCloseModal}
        onSuccess={handleCloseModal}
        editingTimeOff={editingTimeOff}
      />
    </div>
  )
}