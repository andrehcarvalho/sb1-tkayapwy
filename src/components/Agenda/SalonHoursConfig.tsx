import React, { useState, useEffect } from 'react'
import { Clock, Save, ToggleLeft, ToggleRight } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { useAuth } from '../../contexts/AuthContext'
import { 
  fetchSalonHours, 
  updateSalonHours, 
  getWeekdayNames,
  validateTimeRange 
} from '../../utils/schedulingUtils'

interface SalonHours {
  user_id: string
  weekday: number
  is_open: boolean
  open_time: string | null
  close_time: string | null
}

export const SalonHoursConfig: React.FC = () => {
  const { user } = useAuth()
  const [salonHours, setSalonHours] = useState<SalonHours[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const weekdayNames = getWeekdayNames()

  const fetchData = async () => {
    if (!user) return

    setLoading(true)
    setError('')

    try {
      const hours = await fetchSalonHours(user.id)
      
      // Ensure we have entries for all 7 days
      const completeHours: SalonHours[] = []
      for (let weekday = 0; weekday < 7; weekday++) {
        const existing = hours.find(h => h.weekday === weekday)
        if (existing) {
          completeHours.push(existing)
        } else {
          // Default: Sunday/Monday closed, Tuesday-Saturday open 09:00-19:00
          const isWeekend = weekday === 0 || weekday === 1 // Sunday or Monday
          completeHours.push({
            user_id: user.id,
            weekday,
            is_open: !isWeekend,
            open_time: !isWeekend ? '09:00' : null,
            close_time: !isWeekend ? '19:00' : null
          })
        }
      }
      
      setSalonHours(completeHours)
    } catch (error: any) {
      console.error('Error fetching salon hours:', error)
      setError('Erro ao carregar horários: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchData()
  }, [user])

  const handleToggleDay = (weekday: number, isOpen: boolean) => {
    setSalonHours(prev => prev.map(hour => 
      hour.weekday === weekday 
        ? { 
            ...hour, 
            is_open: isOpen,
            open_time: isOpen ? (hour.open_time || '09:00') : null,
            close_time: isOpen ? (hour.close_time || '19:00') : null
          }
        : hour
    ))
  }

  const handleTimeChange = (weekday: number, field: 'open_time' | 'close_time', value: string) => {
    setSalonHours(prev => prev.map(hour => 
      hour.weekday === weekday 
        ? { ...hour, [field]: value }
        : hour
    ))
  }

  const handleSave = async () => {
    if (!user) return

    setSaving(true)
    setError('')
    setSuccessMessage('')

    try {
      // Validate all entries
      for (const hour of salonHours) {
        if (hour.is_open) {
          if (!hour.open_time || !hour.close_time) {
            throw new Error(`Horário de abertura e fechamento são obrigatórios para ${weekdayNames[hour.weekday]}`)
          }
          if (!validateTimeRange(hour.open_time, hour.close_time)) {
            throw new Error(`Horário inválido para ${weekdayNames[hour.weekday]}: abertura deve ser antes do fechamento`)
          }
        }
      }

      // Save all entries
      for (const hour of salonHours) {
        await updateSalonHours(
          user.id,
          hour.weekday,
          hour.is_open,
          hour.open_time,
          hour.close_time
        )
      }

      setSuccessMessage('Horários salvos com sucesso!')
      setTimeout(() => setSuccessMessage(''), 3000)
    } catch (error: any) {
      console.error('Error saving salon hours:', error)
      setError(error.message || 'Erro ao salvar horários')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
        <span className="ml-3 text-gray-600">Carregando horários...</span>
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

      {/* Hours Table */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Dia da Semana
              </th>
              <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                Status
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Horário de Abertura
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Horário de Fechamento
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {salonHours.map((hour) => (
              <tr key={hour.weekday} className="hover:bg-gray-50">
                <td className="px-6 py-4 whitespace-nowrap">
                  <div className="flex items-center space-x-2">
                    <Clock className="h-4 w-4 text-gray-400" />
                    <span className="text-sm font-medium text-gray-900">
                      {weekdayNames[hour.weekday]}
                    </span>
                  </div>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-center">
                  <button
                    onClick={() => handleToggleDay(hour.weekday, !hour.is_open)}
                    className="flex items-center space-x-2 mx-auto"
                  >
                    {hour.is_open ? (
                      <>
                        <ToggleRight className="h-6 w-6 text-green-600" />
                        <span className="text-sm font-medium text-green-600">Aberto</span>
                      </>
                    ) : (
                      <>
                        <ToggleLeft className="h-6 w-6 text-gray-400" />
                        <span className="text-sm font-medium text-gray-500">Fechado</span>
                      </>
                    )}
                  </button>
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <Input
                    type="time"
                    value={hour.open_time || ''}
                    onChange={(e) => handleTimeChange(hour.weekday, 'open_time', e.target.value)}
                    disabled={!hour.is_open}
                    className="w-32"
                  />
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <Input
                    type="time"
                    value={hour.close_time || ''}
                    onChange={(e) => handleTimeChange(hour.weekday, 'close_time', e.target.value)}
                    disabled={!hour.is_open}
                    className="w-32"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Save Button */}
      <div className="flex justify-end">
        <Button
          onClick={handleSave}
          disabled={saving}
          className="flex items-center space-x-2"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'Salvando...' : 'Salvar Horários'}</span>
        </Button>
      </div>

      {/* Help Text */}
      <div className="bg-gray-50 rounded-lg p-4">
        <h4 className="text-sm font-medium text-gray-900 mb-2">💡 Dicas:</h4>
        <ul className="text-sm text-gray-600 space-y-1">
          <li>• Estes são os horários padrão do seu salão</li>
          <li>• Profissionais herdam estes horários, exceto se tiverem turnos específicos</li>
          <li>• Use "Exceções" para definir horários especiais em datas específicas</li>
          <li>• Clientes só podem agendar dentro destes horários</li>
        </ul>
      </div>
    </div>
  )
}