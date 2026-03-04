import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { 
  ArrowLeft, 
  TrendingUp, 
  DollarSign, 
  Filter, 
  ChevronDown, 
  Download,
  Clock,
  Target,
  AlertCircle,
  Zap,
  TrendingDown,
  Award,
  Info,
  Users
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { safeNumber, formatCurrency as formatCurrencyUtil } from '../../utils/numberUtils'
import { formatLocalDate } from '../../utils/timeUtils'

interface ServiceProfitabilityInsight {
  user_id: string
  month: string
  service_id: string | null
  service_name: string
  professional_id: string | null
  revenue_total: number
  discount_total: number
  commission_total: number
  product_cost_total: number
  fixed_cost_allocated: number
  profit_total: number
  appointments_count: number
  profit_per_appointment: number
  service_duration_minutes: number
  total_minutes: number
  total_hours: number
  avg_minutes_per_appointment: number
  profit_per_hour: number
  efficiency_ratio: number
}

interface ProfitabilitySummary {
  totalProfit: number
  totalHours: number
  avgProfitPerHour: number
  mostProfitableService: ServiceProfitabilityInsight | null
  mostEfficientService: ServiceProfitabilityInsight | null
  services: ServiceProfitabilityInsight[]
}

interface Staff {
  id: string
  name: string
}

export const ServiceProfitabilityHourly: React.FC = () => {
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return now.getMonth() + 1
  })
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear())
  const [selectedProfessional, setSelectedProfessional] = useState<string>('all')
  const [staffList, setStaffList] = useState<Staff[]>([])
  const [report, setReport] = useState<ProfitabilitySummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [sortBy, setSortBy] = useState<'profitPerHour' | 'profit' | 'name' | 'hours' | 'efficiency'>('profitPerHour')
  const [minAppointments, setMinAppointments] = useState(1)

  // Fetch staff list
  useEffect(() => {
    const fetchStaff = async () => {
      if (!user) return
      
      try {
        const { data, error } = await supabase
          .from('staff')
          .select('id, name')
          .eq('user_id', user.id)
          .eq('active', true)
          .order('name')

        if (error) throw error
        setStaffList(data || [])
      } catch (error) {
        console.error('Error fetching staff:', error)
      }
    }

    fetchStaff()
  }, [user])

  const fetchProfitabilityData = async (month: number, year: number, professionalId: string): Promise<ProfitabilitySummary> => {
    if (!user) throw new Error('Usuário não autenticado')

    const monthDate = formatLocalDate(new Date(year, month - 1, 1))

    try {
      let query = supabase
        .from('insights_service_profitability_hourly')
        .select('*')
        .eq('user_id', user.id)
        .eq('month', monthDate)

      // Se um profissional específico foi selecionado, filtrar por ele
      if (professionalId !== 'all') {
        query = query.eq('professional_id', professionalId)
      }

      const { data, error } = await query

      if (error) throw error

      const rawServices = (data || []).map(item => ({
        user_id: item.user_id,
        month: item.month,
        service_id: item.service_id,
        service_name: item.service_name,
        professional_id: item.professional_id,
        revenue_total: safeNumber(item.revenue_total),
        discount_total: safeNumber(item.discount_total),
        commission_total: safeNumber(item.commission_total),
        product_cost_total: safeNumber(item.product_cost_total),
        fixed_cost_allocated: safeNumber(item.fixed_cost_allocated),
        profit_total: safeNumber(item.profit_total),
        appointments_count: safeNumber(item.appointments_count),
        profit_per_appointment: safeNumber(item.profit_per_appointment),
        service_duration_minutes: safeNumber(item.service_duration_minutes),
        total_minutes: safeNumber(item.total_minutes),
        total_hours: safeNumber(item.total_hours),
        avg_minutes_per_appointment: safeNumber(item.avg_minutes_per_appointment),
        profit_per_hour: safeNumber(item.profit_per_hour),
        efficiency_ratio: safeNumber(item.efficiency_ratio)
      }))

      // Se "Todos" está selecionado, agrupar por serviço
      let services: ServiceProfitabilityInsight[] = []
      
      if (professionalId === 'all') {
        // Agrupar dados por service_id
        const serviceMap = new Map<string, ServiceProfitabilityInsight>()
        
        rawServices.forEach(service => {
          const key = service.service_id || 'unknown'
          
          if (serviceMap.has(key)) {
            const existing = serviceMap.get(key)!
            existing.revenue_total += service.revenue_total
            existing.discount_total += service.discount_total
            existing.commission_total += service.commission_total
            existing.product_cost_total += service.product_cost_total
            existing.fixed_cost_allocated += service.fixed_cost_allocated
            existing.profit_total += service.profit_total
            existing.appointments_count += service.appointments_count
            existing.total_minutes += service.total_minutes
            existing.total_hours += service.total_hours
            
            // Recalcular médias e derivados
            existing.profit_per_appointment = existing.appointments_count > 0 
              ? existing.profit_total / existing.appointments_count 
              : 0
            existing.profit_per_hour = existing.total_hours > 0 
              ? existing.profit_total / existing.total_hours 
              : 0
            existing.avg_minutes_per_appointment = existing.appointments_count > 0
              ? existing.total_minutes / existing.appointments_count
              : 0
          } else {
            serviceMap.set(key, { ...service, professional_id: null })
          }
        })
        
        services = Array.from(serviceMap.values())
      } else {
        // Usar dados filtrados diretamente
        services = rawServices
      }

      // Filtrar por mínimo de atendimentos
      services = services.filter(s => s.appointments_count >= minAppointments)

      const totalProfit = services.reduce((sum, s) => sum + s.profit_total, 0)
      const totalHours = services.reduce((sum, s) => sum + s.total_hours, 0)
      const avgProfitPerHour = totalHours > 0 ? totalProfit / totalHours : 0

      const mostProfitableService = services.length > 0
        ? services.reduce((max, s) => s.profit_total > max.profit_total ? s : max, services[0])
        : null

      const mostEfficientService = services.length > 0
        ? services.reduce((max, s) => s.profit_per_hour > max.profit_per_hour ? s : max, services[0])
        : null

      const summary: ProfitabilitySummary = {
        totalProfit,
        totalHours,
        avgProfitPerHour,
        mostProfitableService,
        mostEfficientService,
        services
      }

      return summary
    } catch (error: any) {
      console.error('Error fetching profitability data:', error)
      throw new Error('Erro ao buscar dados: ' + error.message)
    }
  }

  const fetchReport = async () => {
    if (!user) return

    setLoading(true)
    setErrorMessage('')
    setReport(null)

    try {
      const data = await fetchProfitabilityData(selectedMonth, selectedYear, selectedProfessional)
      setReport(data)
    } catch (error: any) {
      console.error('Erro ao buscar relatório:', error)
      const errorMsg = error?.message || error?.toString() || 'Erro desconhecido'
      setErrorMessage('Erro ao carregar relatório: ' + errorMsg + '. Por favor, tente novamente.')
      setReport(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchReport()
  }, [selectedMonth, selectedYear, selectedProfessional, user, minAppointments])

  const getSortedServices = () => {
    if (!report) return []
    
    const services = [...report.services]
    
    switch (sortBy) {
      case 'profitPerHour':
        return services.sort((a, b) => b.profit_per_hour - a.profit_per_hour)
      case 'profit':
        return services.sort((a, b) => b.profit_total - a.profit_total)
      case 'name':
        return services.sort((a, b) => a.service_name.localeCompare(b.service_name))
      case 'hours':
        return services.sort((a, b) => b.total_hours - a.total_hours)
      case 'efficiency':
        return services.sort((a, b) => b.efficiency_ratio - a.efficiency_ratio)
      default:
        return services
    }
  }

  const getMonthName = (month: number) => {
    const months = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ]
    return months[month - 1]
  }

  const formatTime = (hours: number) => {
    const h = Math.floor(hours)
    const m = Math.round((hours - h) * 60)
    if (h === 0) return `${m}min`
    if (m === 0) return `${h}h`
    return `${h}h ${m}min`
  }

  const getEfficiencyColor = (profitPerHour: number) => {
    if (!report || report.avgProfitPerHour === 0) return 'text-gray-600'
    const ratio = profitPerHour / report.avgProfitPerHour
    if (ratio >= 1.5) return 'text-green-600'
    if (ratio >= 1.0) return 'text-blue-600'
    if (ratio >= 0.7) return 'text-orange-600'
    return 'text-red-600'
  }

  const getEfficiencyBadge = (profitPerHour: number) => {
    if (!report || report.avgProfitPerHour === 0) return null
    const ratio = profitPerHour / report.avgProfitPerHour
    if (ratio >= 1.5) {
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">Alta Eficiência</span>
    }
    if (ratio >= 1.0) {
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">Boa Eficiência</span>
    }
    if (ratio >= 0.7) {
      return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-800">Média Eficiência</span>
    }
    return <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-red-100 text-red-800">Baixa Eficiência</span>
  }

  const exportToCSV = () => {
    if (!report) return

    const sortedServices = getSortedServices()

    const csvData = [
      ['Serviço', 'Lucro Total', 'Tempo Total (h)', 'Lucro/Hora', 'Atendimentos', 'Tempo Médio (min)', 'Lucro/Atendimento'],
      ...sortedServices.map(item => [
        item.service_name,
        item.profit_total.toFixed(2),
        item.total_hours.toFixed(2),
        item.profit_per_hour.toFixed(2),
        item.appointments_count.toString(),
        item.avg_minutes_per_appointment.toFixed(0),
        item.profit_per_appointment.toFixed(2)
      ]),
      [],
      ['TOTAIS', report.totalProfit.toFixed(2), report.totalHours.toFixed(2), report.avgProfitPerHour.toFixed(2), '', '', '']
    ]

    const csvContent = '\uFEFF' + csvData.map(row => 
      row.map(field => '"' + field + '"').join(',')
    ).join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    
    const professionalName = selectedProfessional === 'all' 
      ? 'todos' 
      : staffList.find(s => s.id === selectedProfessional)?.name.replace(/\s+/g, '-').toLowerCase() || 'profissional'
    
    link.setAttribute('download', `rentabilidade-horaria-${professionalName}-${getMonthName(selectedMonth)}-${selectedYear}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const currentYear = new Date().getFullYear()
  const yearOptions = Array.from({ length: 3 }, (_, i) => currentYear - i)

  const getProfessionalName = () => {
    if (selectedProfessional === 'all') return 'Todos os Profissionais'
    const staff = staffList.find(s => s.id === selectedProfessional)
    return staff ? staff.name : 'Profissional'
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <Button
            variant="outline"
            onClick={() => navigate('/app/relatorios')}
            className="flex items-center space-x-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar</span>
          </Button>
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Rentabilidade por Hora</h1>
            <p className="mt-2 text-gray-600">Descubra quais serviços geram mais lucro pelo tempo investido</p>
          </div>
        </div>
        {report && report.services.length > 0 && (
          <Button 
            onClick={exportToCSV}
            className="flex items-center space-x-2"
          >
            <Download className="h-4 w-4" />
            <span>Exportar CSV</span>
          </Button>
        )}
      </div>

      {/* Educational Card */}
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-start space-x-3">
          <Info className="h-5 w-5 text-blue-600 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-blue-900 mb-1">Por que isso importa?</h3>
            <p className="text-sm text-blue-800">
              Este relatório mostra o <strong>lucro por hora</strong> de cada serviço. Exemplo: um serviço de R$ 300 que leva 5h rende R$ 60/h, 
              enquanto um de R$ 200 em 2h rende R$ 100/h. Use esses dados para focar nos serviços mais rentáveis e ajustar preços estrategicamente.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2">
            <Filter className="h-5 w-5 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">Filtros:</span>
          </div>
          
          {/* Professional Filter */}
          <div className="flex items-center space-x-2">
            <Users className="h-4 w-4 text-gray-500" />
            <div className="relative">
              <select
                value={selectedProfessional}
                onChange={(e) => setSelectedProfessional(e.target.value)}
                className="appearance-none bg-white border border-gray-300 rounded-lg px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">Todos os Profissionais</option>
                {staffList.map(staff => (
                  <option key={staff.id} value={staff.id}>
                    {staff.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          {/* Month/Year Filters */}
          <div className="flex items-center space-x-2">
            <div className="relative">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                className="appearance-none bg-white border border-gray-300 rounded-lg px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {getMonthName(i + 1)}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>

            <div className="relative">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className="appearance-none bg-white border border-gray-300 rounded-lg px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {yearOptions.map(year => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          <div className="text-sm text-gray-500">
            {getProfessionalName()} • {getMonthName(selectedMonth)} {selectedYear}
          </div>

          <div className="ml-auto flex items-center space-x-2">
            <span className="text-sm text-gray-600">Mínimo:</span>
            <select
              value={minAppointments}
              onChange={(e) => setMinAppointments(parseInt(e.target.value))}
              className="appearance-none bg-white border border-gray-300 rounded-lg px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="1">1+ atend.</option>
              <option value="3">3+ atend.</option>
              <option value="5">5+ atend.</option>
              <option value="10">10+ atend.</option>
            </select>
          </div>
        </div>
      </div>

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {errorMessage}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600">Carregando relatório...</span>
        </div>
      ) : report ? (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Lucro Total</p>
                  <p className="text-lg font-bold text-green-600 mt-1">
                    {formatCurrencyUtil(report.totalProfit, profile?.country || 'BR')}
                  </p>
                </div>
                <div className="bg-green-50 p-2 rounded-lg">
                  <DollarSign className="h-5 w-5 text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Tempo Total</p>
                  <p className="text-lg font-bold text-blue-600 mt-1">
                    {formatTime(report.totalHours)}
                  </p>
                </div>
                <div className="bg-blue-50 p-2 rounded-lg">
                  <Clock className="h-5 w-5 text-blue-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Média Lucro/Hora</p>
                  <p className="text-lg font-bold text-purple-600 mt-1">
                    {formatCurrencyUtil(report.avgProfitPerHour, profile?.country || 'BR')}/h
                  </p>
                </div>
                <div className="bg-purple-50 p-2 rounded-lg">
                  <Target className="h-5 w-5 text-purple-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Serviços Analisados</p>
                  <p className="text-lg font-bold text-gray-900 mt-1">
                    {report.services.length}
                  </p>
                </div>
                <div className="bg-gray-50 p-2 rounded-lg">
                  <Zap className="h-5 w-5 text-gray-600" />
                </div>
              </div>
            </div>
          </div>

          {/* Highlights */}
          {report.mostEfficientService && report.mostProfitableService && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="bg-gradient-to-br from-green-50 to-emerald-50 border border-green-200 rounded-xl p-6">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <Award className="h-5 w-5 text-green-600" />
                    <h3 className="text-sm font-semibold text-green-900">Mais Rentável por Hora</h3>
                  </div>
                  <Zap className="h-5 w-5 text-green-600" />
                </div>
                <p className="text-2xl font-bold text-green-900 mb-1">{report.mostEfficientService.service_name}</p>
                <div className="flex items-baseline space-x-2">
                  <span className="text-3xl font-bold text-green-600">
                    {formatCurrencyUtil(report.mostEfficientService.profit_per_hour, profile?.country || 'BR')}
                  </span>
                  <span className="text-sm text-green-700">/hora</span>
                </div>
                <p className="text-xs text-green-700 mt-2">
                  {report.mostEfficientService.appointments_count} atendimentos • {formatTime(report.mostEfficientService.total_hours)} total
                </p>
              </div>

              <div className="bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-200 rounded-xl p-6">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <TrendingUp className="h-5 w-5 text-blue-600" />
                    <h3 className="text-sm font-semibold text-blue-900">Maior Lucro Absoluto</h3>
                  </div>
                  <DollarSign className="h-5 w-5 text-blue-600" />
                </div>
                <p className="text-2xl font-bold text-blue-900 mb-1">{report.mostProfitableService.service_name}</p>
                <div className="flex items-baseline space-x-2">
                  <span className="text-3xl font-bold text-blue-600">
                    {formatCurrencyUtil(report.mostProfitableService.profit_total, profile?.country || 'BR')}
                  </span>
                  <span className="text-sm text-blue-700">total</span>
                </div>
                <p className="text-xs text-blue-700 mt-2">
                  {formatCurrencyUtil(report.mostProfitableService.profit_per_hour, profile?.country || 'BR')}/h • {report.mostProfitableService.appointments_count} atendimentos
                </p>
              </div>
            </div>
          )}

          {/* Alert for low efficiency high profit services */}
          {report.mostProfitableService && report.mostEfficientService && 
           report.mostProfitableService.service_id !== report.mostEfficientService.service_id &&
           report.mostProfitableService.profit_per_hour < report.avgProfitPerHour * 0.8 && (
            <div className="bg-orange-50 border border-orange-200 rounded-xl p-4">
              <div className="flex items-start space-x-3">
                <AlertCircle className="h-5 w-5 text-orange-600 flex-shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-semibold text-orange-900 mb-1">Oportunidade de Otimização</h3>
                  <p className="text-sm text-orange-800">
                    O serviço <strong>{report.mostProfitableService.service_name}</strong> gera o maior lucro total, 
                    mas tem rentabilidade/hora abaixo da média. Considere ajustar o preço ou reduzir o tempo de execução.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Services Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">
                  Rentabilidade por Serviço - {getProfessionalName()}
                </h3>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-600">Ordenar por:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="text-sm border border-gray-300 rounded-lg px-3 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="profitPerHour">Lucro/Hora</option>
                    <option value="profit">Lucro Total</option>
                    <option value="hours">Tempo Total</option>
                    <option value="name">Nome</option>
                    <option value="efficiency">Eficiência</option>
                  </select>
                </div>
              </div>
            </div>

            {report.services.length === 0 ? (
              <div className="p-8">
                <div className="text-center py-8">
                  <Clock className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum dado encontrado</h3>
                  <p className="text-gray-500">
                    Não há serviços finalizados para {getProfessionalName()} em {getMonthName(selectedMonth)} de {selectedYear}.
                  </p>
                  <p className="text-sm text-gray-400 mt-2">
                    Certifique-se de que os serviços têm duração configurada e há atendimentos finalizados.
                  </p>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Serviço
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Lucro/Hora
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Lucro Total
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Tempo Total
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Atendimentos
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Tempo Médio
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Eficiência
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {getSortedServices().map((service, index) => (
                      <tr key={service.service_id + '-' + index} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900">{service.service_name}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className={'text-base font-bold ' + getEfficiencyColor(service.profit_per_hour)}>
                            {formatCurrencyUtil(service.profit_per_hour, profile?.country || 'BR')}/h
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className={'text-sm font-semibold ' + (service.profit_total >= 0 ? 'text-green-600' : 'text-red-600')}>
                            {formatCurrencyUtil(service.profit_total, profile?.country || 'BR')}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className="text-sm text-gray-900">
                            {formatTime(service.total_hours)}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          <span className="text-sm text-gray-900">
                            {service.appointments_count}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className="text-sm text-gray-600">
                            {Math.round(service.avg_minutes_per_appointment)}min
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          {getEfficiencyBadge(service.profit_per_hour)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  
                  <tfoot className="bg-gray-100">
                    <tr>
                      <td className="px-6 py-4 text-sm font-bold text-gray-900">
                        MÉDIA / TOTAL
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="text-sm font-bold text-purple-600">
                          {formatCurrencyUtil(report.avgProfitPerHour, profile?.country || 'BR')}/h
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className={'text-sm font-bold ' + (report.totalProfit >= 0 ? 'text-green-600' : 'text-red-600')}>
                          {formatCurrencyUtil(report.totalProfit, profile?.country || 'BR')}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="text-sm font-bold text-gray-900">
                          {formatTime(report.totalHours)}
                        </span>
                      </td>
                      <td colSpan={3}></td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </div>
  )
}
