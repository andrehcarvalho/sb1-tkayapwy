import React, { useState, useEffect, useRef } from 'react'
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { formatLocalDate } from '../../utils/timeUtils'

interface DatePickerCalendarProps {
  value: string
  onChange: (date: string) => void
  userId?: string
  staffId?: string
  token?: string
  pin?: string
  className?: string
}

interface AppointmentCounts {
  [date: string]: number
}

const cache: {
  [key: string]: { counts: AppointmentCounts; timestamp: number }
} = {}

const CACHE_DURATION = 5 * 60 * 1000

export const DatePickerCalendar: React.FC<DatePickerCalendarProps> = ({
  value,
  onChange,
  userId,
  staffId,
  token,
  pin,
  className = ''
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const [currentMonth, setCurrentMonth] = useState(() => {
    const date = value ? new Date(`${value}T00:00:00`) : new Date()
    return new Date(date.getFullYear(), date.getMonth(), 1)
  })
  const [counts, setCounts] = useState<AppointmentCounts>({})
  const [loading, setLoading] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const selectedDate = value ? new Date(`${value}T00:00:00`) : new Date()

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const fetchAppointmentCounts = async (year: number, month: number) => {
    const cacheKey = token
      ? `portal-${token}-${year}-${month}`
      : `${userId}-${staffId || 'all'}-${year}-${month}`
    const cached = cache[cacheKey]

    if (cached && Date.now() - cached.timestamp < CACHE_DURATION) {
      setCounts(cached.counts)
      return
    }

    setLoading(true)
    try {
      const startDate = `${year}-${String(month + 1).padStart(2, '0')}-01`
      const lastDay = new Date(year, month + 1, 0).getDate()
      const endDate = `${year}-${String(month + 1).padStart(2, '0')}-${lastDay}`

      let data: any[] = []

      if (token && pin) {
        const { data: portalData, error } = await supabase.rpc('staff_portal_appointments_list', {
          p_token: token,
          p_pin: pin,
          p_start: startDate,
          p_end: endDate
        })
        if (error) throw error
        data = Array.isArray(portalData) ? portalData : []
      } else if (userId) {
        let query = supabase
          .from('appointments')
          .select('date')
          .eq('user_id', userId)
          .gte('date', startDate)
          .lte('date', endDate)
          .neq('status', 'cancelado')

        if (staffId) {
          query = query.eq('professional_id', staffId)
        }

        const { data: appointmentData, error } = await query
        if (error) throw error
        data = appointmentData || []
      }

      const countMap: AppointmentCounts = {}
      data?.forEach((apt: any) => {
        countMap[apt.date] = (countMap[apt.date] || 0) + 1
      })

      cache[cacheKey] = { counts: countMap, timestamp: Date.now() }
      setCounts(countMap)
    } catch (error) {
      console.error('Error fetching appointment counts:', error)
      setCounts({})
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      fetchAppointmentCounts(currentMonth.getFullYear(), currentMonth.getMonth())
    }
  }, [isOpen, currentMonth, userId, staffId, token, pin])

  const getDaysInMonth = () => {
    const year = currentMonth.getFullYear()
    const month = currentMonth.getMonth()
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    const startingDayOfWeek = firstDay.getDay()

    const days: (number | null)[] = []

    for (let i = 0; i < startingDayOfWeek; i++) {
      days.push(null)
    }

    for (let day = 1; day <= daysInMonth; day++) {
      days.push(day)
    }

    return days
  }

  const handleDateClick = (day: number) => {
    const year = currentMonth.getFullYear()
    const month = currentMonth.getMonth()
    const dateStr = formatLocalDate(new Date(year, month, day))
    onChange(dateStr)
    setIsOpen(false)
  }

  const goToPreviousMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1))
  }

  const goToNextMonth = () => {
    setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1))
  }

  const goToToday = () => {
    const today = new Date()
    setCurrentMonth(new Date(today.getFullYear(), today.getMonth(), 1))
    onChange(formatLocalDate(today))
    setIsOpen(false)
  }

  const getCountColor = (count: number) => {
    if (count === 0) return ''
    return 'bg-green-500'
  }

  const isToday = (day: number) => {
    const today = new Date()
    return (
      day === today.getDate() &&
      currentMonth.getMonth() === today.getMonth() &&
      currentMonth.getFullYear() === today.getFullYear()
    )
  }

  const isSelected = (day: number) => {
    return (
      day === selectedDate.getDate() &&
      currentMonth.getMonth() === selectedDate.getMonth() &&
      currentMonth.getFullYear() === selectedDate.getFullYear()
    )
  }

  const days = getDaysInMonth()
  const monthName = currentMonth.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  return (
    <div className={`relative ${className}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="px-3 py-2 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent bg-white hover:bg-gray-50 transition-colors flex items-center space-x-2 min-w-[140px]"
      >
        <Calendar className="h-4 w-4 text-gray-500" />
        <span>{value ? new Date(`${value}T00:00:00`).toLocaleDateString('pt-BR') : 'Selecionar'}</span>
      </button>

      {isOpen && (
        <div className="fixed sm:absolute top-20 sm:top-full left-1/2 -translate-x-1/2 mt-2 bg-white border border-gray-200 rounded-lg shadow-lg p-2 sm:p-4 z-50 w-[calc(100vw-2rem)] sm:w-auto sm:min-w-[320px] max-w-[360px]">
          <div className="flex items-center justify-between mb-2 sm:mb-4">
            <button
              type="button"
              onClick={goToPreviousMonth}
              className="p-0.5 sm:p-1 hover:bg-gray-100 rounded transition-colors"
            >
              <ChevronLeft className="h-4 w-4 sm:h-5 sm:w-5 text-gray-600" />
            </button>

            <div className="flex items-center space-x-1 sm:space-x-2">
              <h3 className="text-xs sm:text-sm font-semibold text-gray-900 capitalize">{monthName}</h3>
              <button
                type="button"
                onClick={goToToday}
                className="text-[10px] sm:text-xs px-1.5 sm:px-2 py-0.5 sm:py-1 bg-purple-100 text-purple-700 rounded hover:bg-purple-200 transition-colors"
              >
                Hoje
              </button>
            </div>

            <button
              type="button"
              onClick={goToNextMonth}
              className="p-0.5 sm:p-1 hover:bg-gray-100 rounded transition-colors"
            >
              <ChevronRight className="h-4 w-4 sm:h-5 sm:w-5 text-gray-600" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0.5 sm:gap-1 mb-1 sm:mb-2">
            {['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].map((day) => (
              <div key={day} className="text-center text-[10px] sm:text-xs font-medium text-gray-500 py-0.5 sm:py-1">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
            {days.map((day, index) => {
              if (day === null) {
                return <div key={`empty-${index}`} className="h-12 sm:h-14" />
              }

              const dateStr = formatLocalDate(new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day))
              const count = counts[dateStr] || 0
              const countColor = getCountColor(count)

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleDateClick(day)}
                  className={`
                    h-12 sm:h-14 flex flex-col items-center justify-between py-1 sm:py-1.5 rounded-lg text-xs sm:text-sm transition-all relative
                    ${isSelected(day) ? 'bg-purple-600 text-white font-semibold' : ''}
                    ${isToday(day) && !isSelected(day) ? 'bg-purple-100 text-purple-700 font-medium' : ''}
                    ${!isSelected(day) && !isToday(day) ? 'hover:bg-gray-100 text-gray-700' : ''}
                  `}
                >
                  <span className="text-xs sm:text-sm leading-none">{day}</span>
                  {count > 0 && (
                    <div
                      className={`
                        w-4 h-4 sm:w-5 sm:h-5 rounded-full flex items-center justify-center
                        ${countColor} text-white text-[9px] sm:text-[10px] font-bold shadow-sm
                      `}
                    >
                      {count > 9 ? '9+' : count}
                    </div>
                  )}
                </button>
              )
            })}
          </div>

          {loading && (
            <div className="text-center text-xs text-gray-500 mt-2">
              Carregando...
            </div>
          )}
        </div>
      )}
    </div>
  )
}
