import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Calendar, Users, DollarSign, TrendingUp, Plus, UserPlus, Scissors, ShoppingCart, AlertCircle, CheckCircle, Info } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { formatLocalDate, toDate } from '../../utils/timeUtils'
import { safeNumber, formatCurrency, calculateNetValue, formatMoneyBRL } from '../../utils/numberUtils'
import { capitalizeWords } from '../../utils/stringUtils'
import { useStripeSubscription } from '../../hooks/useStripeSubscription'
import CancelledSubscriptionBanner from '../../components/Subscription/CancelledSubscriptionBanner'

interface DashboardStats {
  todayAppointments: number
  activeClients: number
  monthlyRevenue: number
  topService: string
  topServiceCount: number
  topServicePercentage: number
}

interface UpcomingAppointment {
  id: string
  client_name: string
  date: string
  start_time: string
  service_name: string | null
  category: string
  appointment_services?: Array<{
    service_name: string
    category: string
    unit_price: number
    duration_minutes: number
  }>
}

interface RecentActivity {
  id: string
  client_name: string
  date: string
  start_time: string
  service_revenue_price: number | null
  discount_value: number
  payment_method: string | null
  service_name: string | null
  category: string
  appointment_services?: Array<{
    service_name: string
    category: string
    unit_price: number
    duration_minutes: number
  }>
}

interface Suggestions {
  noServices: boolean
  noClients: boolean
  noStaff: boolean
}

export const Inicio: React.FC = () => {
  const { t } = useTranslation('common')
  const { user, profile } = useAuth()
  const { subscription } = useStripeSubscription()
  const navigate = useNavigate()
  const [stats, setStats] = useState<DashboardStats>({
    todayAppointments: 0,
    activeClients: 0,
    monthlyRevenue: 0,
    topService: '',
    topServiceCount: 0,
    topServicePercentage: 0
  })
  const [suggestions, setSuggestions] = useState<Suggestions>({
    noServices: false,
    noClients: false,
    noStaff: false
  })
  const [upcomingAppointments, setUpcomingAppointments] = useState<UpcomingAppointment[]>([])
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([])
  const [loading, setLoading] = useState(true)

  const fetchDashboardData = async () => {
    if (!user) return

    setLoading(true)
    try {
      const today = formatLocalDate(new Date())
      const now = new Date()
      const currentTime = now.toTimeString().slice(0, 5) // HH:MM format
      const currentMonth = new Date().getMonth() + 1
      const currentYear = new Date().getFullYear()

      // Fetch today's appointments
      const { data: todayAppointments, error: appointmentsError } = await supabase
        .from('appointments')
        .select('id')
        .eq('user_id', user.id)
        .eq('date', today)

      if (appointmentsError) throw appointmentsError

      // Fetch active clients (clients with at least one appointment)
      const { data: activeClients, error: clientsError } = await supabase
        .from('clients')
        .select('id')
        .eq('user_id', user.id)

      if (clientsError) throw clientsError

      // Fetch monthly revenue (finalized appointments)
      const startDate = formatLocalDate(new Date(currentYear, currentMonth - 1, 1))
      const endDate = formatLocalDate(new Date(currentYear, currentMonth, 0))

      const { data: monthlyAppointments, error: revenueError } = await supabase
        .from('appointments')
        .select('service_revenue_price, discount_value')
        .eq('user_id', user.id)
        .eq('status', 'finalizado')
        .gte('date', startDate)
        .lte('date', endDate)

      if (revenueError) throw revenueError

      const monthlyRevenue = monthlyAppointments?.reduce((sum, apt) =>
        sum + calculateNetValue(apt.service_revenue_price, apt.discount_value), 0) || 0

      // Fetch top service of the month
      const { data: topServiceData, error: topServiceError } = await supabase
        .from('appointment_services')
        .select(`
          service_name,
          appointment_id,
          appointments!inner(user_id, status, date)
        `)
        .eq('appointments.user_id', user.id)
        .eq('appointments.status', 'finalizado')
        .gte('appointments.date', startDate)
        .lte('appointments.date', endDate)

      let topService = ''
      let topServiceCount = 0
      let topServicePercentage = 0

      if (!topServiceError && topServiceData && topServiceData.length > 0) {
        // Count occurrences of each service
        const serviceCounts: Record<string, number> = {}
        topServiceData.forEach(item => {
          const name = item.service_name || 'Sem nome'
          serviceCounts[name] = (serviceCounts[name] || 0) + 1
        })

        // Find the most sold service
        const sortedServices = Object.entries(serviceCounts).sort((a, b) => b[1] - a[1])
        if (sortedServices.length > 0) {
          topService = sortedServices[0][0]
          topServiceCount = sortedServices[0][1]
          const totalServices = topServiceData.length
          topServicePercentage = totalServices > 0 ? (topServiceCount / totalServices) * 100 : 0
        }
      }

      // Fetch upcoming appointments (not cancelled or finalized, future date/time)
      const { data: upcomingData, error: upcomingError } = await supabase
        .from('appointments')
        .select(`
          id,
          client_name,
          date,
          start_time,
          category,
          service_id,
          services:service_id (
            name
          ),
          appointment_services(
            id,
            service_id,
            service_name,
            category,
            unit_price,
            duration_minutes,
            professional_id,
            position
          )
        `)
        .eq('user_id', user.id)
        .not('status', 'in', '(cancelado,finalizado)')
        .gte('date', today)
        .order('date', { ascending: true })
        .order('start_time', { ascending: true })
        .limit(10) // Get more to filter on client side

      if (upcomingError) throw upcomingError

      // Filter upcoming appointments to only include future ones
      const filteredUpcoming = (upcomingData || []).filter(apt => {
        if (apt.date > today) return true
        if (apt.date === today && apt.start_time > currentTime) return true
        return false
      }).slice(0, 3) // Take only first 3 after filtering

      const upcomingAppointments: UpcomingAppointment[] = filteredUpcoming.map(apt => ({
        id: apt.id,
        client_name: apt.client_name,
        date: apt.date,
        start_time: apt.start_time,
        service_name: apt.services?.name || null,
        category: apt.category,
        appointment_services: apt.appointment_services || []
      }))

      // Fetch recent activity (finalized appointments)
      const { data: recentData, error: recentError } = await supabase
        .from('appointments')
        .select(`
          id,
          client_name,
          date,
          start_time,
          service_revenue_price,
          payment_method,
          category,
          service_id,
          services:service_id (
            name
          ),
          appointment_services(
            id,
            service_id,
            service_name,
            category,
            unit_price,
            duration_minutes,
            professional_id,
            position
          )
        `)
        .eq('user_id', user.id)
        .eq('status', 'finalizado')
        .eq('date', today) // Filter for today's date
        .order('date', { ascending: false })
        .order('start_time', { ascending: false })
        .limit(3)

      if (recentError) throw recentError

      const recentActivity: RecentActivity[] = (recentData || []).map(apt => ({
        id: apt.id,
        client_name: apt.client_name,
        date: apt.date,
        start_time: apt.start_time,
        service_revenue_price: apt.service_revenue_price,
        discount_value: 0,
        payment_method: apt.payment_method,
        service_name: apt.services?.name || null,
        category: apt.category,
        appointment_services: apt.appointment_services || []
      }))

      // Check for suggestions
      const [servicesResult, clientsResult, staffResult] = await Promise.all([
        supabase.from('services').select('id').eq('user_id', user.id).limit(1),
        supabase.from('clients').select('id').eq('user_id', user.id).limit(1),
        supabase.from('staff').select('id').eq('user_id', user.id).limit(1)
      ])

      setStats({
        todayAppointments: todayAppointments?.length || 0,
        activeClients: activeClients?.length || 0,
        monthlyRevenue: monthlyRevenue,
        topService: topService,
        topServiceCount: topServiceCount,
        topServicePercentage: topServicePercentage
      })

      setSuggestions({
        noServices: !servicesResult.data || servicesResult.data.length === 0,
        noClients: !clientsResult.data || clientsResult.data.length === 0,
        noStaff: !staffResult.data || staffResult.data.length === 0
      })

      setUpcomingAppointments(upcomingAppointments)
      setRecentActivity(recentActivity)

    } catch (error: any) {
      console.error('Erro ao carregar dados do dashboard:', error)
      
      // Set default values to prevent UI from breaking
      setStats({
        todayAppointments: 0,
        activeClients: 0,
        monthlyRevenue: 0,
        topService: '',
        topServiceCount: 0,
        topServicePercentage: 0
      })
      
      setSuggestions({
        noServices: true,
        noClients: true,
        noStaff: true
      })
      
      setUpcomingAppointments([])
      setRecentActivity([])
      
      // Show user-friendly error message
      if (error.message === 'Failed to fetch' || error.name === 'TypeError') {
        console.warn('⚠️ Problema de conexão detectado. Verifique se o Supabase está configurado corretamente.')
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) {
      fetchDashboardData()
    }
  }, [user])

  const formatDate = (dateString: string) => {
    return toDate(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  const formatTime = (timeString: string) => {
    return timeString.slice(0, 5) // Remove seconds if present
  }

  const formatDateTime = (dateString: string, timeString: string) => {
    const date = toDate(dateString)
    const today = new Date()
    const todayStr = formatLocalDate(today)
    const tomorrow = new Date(today)
    tomorrow.setDate(today.getDate() + 1)
    const tomorrowStr = formatLocalDate(tomorrow)
    
    if (dateString === todayStr) {
      return `Hoje às ${formatTime(timeString)}`
    } else if (dateString === tomorrowStr) {
      return `Amanhã às ${formatTime(timeString)}`
    } else {
      return `${formatDate(dateString)} às ${formatTime(timeString)}`
    }
  }

  const getServiceDisplayName = (appointment: UpcomingAppointment | RecentActivity) => {
    // Use appointment_services if available, fallback to legacy fields
    if (appointment.appointment_services && appointment.appointment_services.length > 0) {
      if (appointment.appointment_services.length === 1) {
        return appointment.appointment_services[0].service_name
      } else {
        return `${appointment.appointment_services[0].service_name} +${appointment.appointment_services.length - 1}`
      }
    } else if (appointment.service_name) {
      return appointment.service_name
    }
    return appointment.category
  }
  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return t('dashboard.greeting.morning')
    if (hour < 18) return t('dashboard.greeting.afternoon')
    return t('dashboard.greeting.evening')
  }

  const businessName = capitalizeWords(profile?.business_name || 'Seu negócio')

  const quickActions = [
    {
      title: t('agenda.newAppointment'),
      icon: Calendar,
      color: 'bg-blue-500 hover:bg-blue-600',
      action: () => navigate('/app/agenda')
    },
    {
      title: t('clients.newClient'),
      icon: UserPlus,
      color: 'bg-green-500 hover:bg-green-600',
      action: () => navigate('/app/clientes')
    },
    {
      title: t('services.newService'),
      icon: Scissors,
      color: 'bg-purple-500 hover:bg-purple-600',
      action: () => navigate('/app/servicos')
    },
    {
      title: t('cashier.newSale'),
      icon: ShoppingCart,
      color: 'bg-orange-500 hover:bg-orange-600',
      action: () => navigate('/app/financeiro/receitas/venda')
    }
  ]

  const statsCards = [
    {
      name: t('dashboard.stats.todayAppointments'),
      value: loading ? '...' : stats.todayAppointments.toString(),
      icon: Calendar,
      color: 'bg-blue-500',
      bgColor: 'bg-blue-50',
      textColor: 'text-blue-600'
    },
    {
      name: t('dashboard.stats.activeClients'),
      value: loading ? '...' : stats.activeClients.toString(),
      icon: Users,
      color: 'bg-purple-500',
      bgColor: 'bg-purple-50',
      textColor: 'text-purple-600'
    },
    {
      name: t('dashboard.stats.monthlyRevenue'),
      value: loading ? '...' : formatCurrency(stats.monthlyRevenue, profile?.country || 'BR'),
      icon: DollarSign,
      color: 'bg-green-500',
      bgColor: 'bg-green-50',
      textColor: 'text-green-600'
    },
    {
      name: 'Serviço Mais Vendido',
      value: loading ? '...' : (stats.topService || 'Nenhum'),
      subValue: loading ? '' : stats.topService ? `${stats.topServiceCount} vendas (${stats.topServicePercentage.toFixed(1)}%)` : '',
      icon: Scissors,
      color: 'bg-orange-500',
      bgColor: 'bg-orange-50',
      textColor: 'text-orange-600'
    }
  ]

  const activeSuggestions = [
    suggestions.noServices && {
      icon: Scissors,
      color: 'bg-purple-50 border-purple-200 text-purple-700',
      message: 'Nenhum serviço cadastrado ainda. Que tal adicionar seu primeiro?',
      action: () => navigate('/app/servicos'),
      actionText: 'Cadastrar Serviço'
    },
    suggestions.noClients && {
      icon: Users,
      color: 'bg-blue-50 border-blue-200 text-blue-700',
      message: 'Você ainda não cadastrou nenhum cliente.',
      action: () => navigate('/app/clientes'),
      actionText: 'Adicionar Cliente'
    },
    suggestions.noStaff && {
      icon: UserPlus,
      color: 'bg-orange-50 border-orange-200 text-orange-700',
      message: 'Você ainda não adicionou sua equipe.',
      action: () => navigate('/app/equipe'),
      actionText: 'Gerenciar Equipe'
    }
  ].filter(Boolean)

  return (
    <div className="space-y-6">
      {/* Greeting Section */}
      <div className="bg-gradient-to-r from-purple-600 to-blue-600 rounded-xl shadow-sm p-6 text-white">
        <h1 className="text-2xl font-bold mb-2">
          {getGreeting()}, {businessName}! 👋
        </h1>
        <p className="text-purple-100">
          {t('dashboard.summary')}
        </p>
      </div>

      {/* Cancelled Subscription Banner */}
      {subscription?.cancel_at_period_end && subscription?.current_period_end && (
        <CancelledSubscriptionBanner currentPeriodEnd={subscription.current_period_end} />
      )}

      {/* Quick Actions */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6">
        <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-4">{t('dashboard.quickActions')}</h2>
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
          {quickActions.map((action, index) => (
            <Button
              key={index}
              onClick={action.action}
              className={`${action.color} text-white flex flex-col items-center gap-2 p-3 sm:p-4 h-auto transition-all duration-200 transform hover:scale-105 min-w-0`}
            >
              <action.icon className="h-5 w-5 sm:h-6 sm:w-6 flex-shrink-0" />
              <span className="text-xs sm:text-sm font-medium text-center leading-tight">{action.title}</span>
            </Button>
          ))}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-6 stats-grid">
        {statsCards.map((stat) => (
          <div key={stat.name} className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 min-w-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1 min-w-0">
                <p className="text-xs sm:text-sm font-medium text-gray-600 truncate" title={stat.name}>
                  {stat.name}
                </p>
                <p className="text-xl sm:text-2xl font-bold text-gray-900 mt-2 truncate" title={String(stat.value)}>
                  {stat.value}
                </p>
                {'subValue' in stat && stat.subValue && (
                  <p className="text-xs text-gray-500 mt-1 truncate-2-lines" title={stat.subValue}>
                    {stat.subValue}
                  </p>
                )}
              </div>
              <div className={`${stat.bgColor} p-2 sm:p-3 rounded-lg flex-shrink-0`}>
                <stat.icon className={`h-5 w-5 sm:h-6 sm:w-6 ${stat.textColor}`} />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Smart Suggestions */}
      {!loading && activeSuggestions.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-semibold text-gray-900">{t('dashboard.suggestions')}</h2>
          {activeSuggestions.map((suggestion, index) => (
            <div key={index} className={`${suggestion.color} border rounded-lg p-4`}>
              <div className="flex items-start space-x-3">
                <suggestion.icon className="h-5 w-5 mt-0.5 flex-shrink-0" />
                <div className="flex-1">
                  <p className="text-sm font-medium">{suggestion.message}</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={suggestion.action}
                    className="mt-2 text-xs"
                  >
                    {suggestion.actionText}
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Existing Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 min-w-0">
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-4">{t('dashboard.upcomingAppointments')}</h3>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
              <span className="ml-3 text-gray-600">Carregando agendamentos...</span>
            </div>
          ) : upcomingAppointments.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <Calendar className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>Nenhum agendamento próximo</p>
              <p className="text-sm">Todos os agendamentos estão em dia!</p>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {upcomingAppointments.map((appointment) => (
                <div key={appointment.id} className="flex items-center gap-3 sm:gap-4 p-3 bg-gray-50 rounded-lg min-w-0">
                  <div className="flex-shrink-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 bg-blue-100 rounded-full flex items-center justify-center">
                      <Calendar className="h-4 w-4 sm:h-5 sm:w-5 text-blue-600" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate" title={appointment.client_name}>
                      {appointment.client_name}
                    </p>
                    <p className="text-xs sm:text-sm text-gray-500 truncate" title={getServiceDisplayName(appointment)}>
                      {getServiceDisplayName(appointment)}
                    </p>
                    <p className="text-xs text-gray-400 truncate">
                      {formatDateTime(appointment.date, appointment.start_time)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 sm:p-6 min-w-0">
          <h3 className="text-base sm:text-lg font-semibold text-gray-900 mb-4">{t('dashboard.recentActivity')}</h3>
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
              <span className="ml-3 text-gray-600">Carregando atividades...</span>
            </div>
          ) : recentActivity.length === 0 ? (
            <div className="text-center py-8 text-gray-500">
              <TrendingUp className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <p>Nenhuma atividade recente</p>
              <p className="text-sm">Finalize alguns agendamentos para ver o histórico</p>
            </div>
          ) : (
            <div className="space-y-3 sm:space-y-4">
              {recentActivity.map((activity) => (
                <div key={activity.id} className="flex items-center gap-3 sm:gap-4 p-3 bg-gray-50 rounded-lg min-w-0">
                  <div className="flex-shrink-0">
                    <div className="w-9 h-9 sm:w-10 sm:h-10 bg-green-100 rounded-full flex items-center justify-center">
                      <CheckCircle className="h-4 w-4 sm:h-5 sm:w-5 text-green-600" />
                    </div>
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate" title={activity.client_name}>
                      {activity.client_name}
                    </p>
                    <p className="text-xs sm:text-sm text-gray-500 truncate" title={getServiceDisplayName(activity)}>
                      {getServiceDisplayName(activity)}
                    </p>
                    <div className="flex items-center justify-between gap-2 mt-1">
                      <p className="text-xs text-gray-400 truncate">
                        {formatDate(activity.date)}
                      </p>
                      <div className="text-right flex-shrink-0">
                        <p className="text-xs sm:text-sm font-medium text-green-600">
                          {(() => {
                            const grossRevenue = safeNumber(activity.service_revenue_price)
                            if (grossRevenue === 0) return 'N/A'
                            
                            const discount = safeNumber(activity.discount_value)
                            const netRevenue = calculateNetValue(grossRevenue, discount)
                            
                            if (discount > 0) {
                              return (
                                <span>
                                  <span className="line-through text-gray-400 text-xs">
                                    {formatMoneyBRL(grossRevenue)}
                                  </span>
                                  {' '}
                                  {formatMoneyBRL(netRevenue)}
                                </span>
                              )
                            }
                            return formatMoneyBRL(netRevenue)
                          })()}
                        </p>
                        <p className="text-xs text-gray-400">
                          {activity.payment_method || 'N/A'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}