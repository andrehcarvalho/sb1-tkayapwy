import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { 
  ArrowLeft, 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  Filter, 
  ChevronDown, 
  Download,
  BarChart3,
  Package,
  Percent,
  Target,
  ShoppingCart,
  Users
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { safeNumber, formatCurrency as formatCurrencyUtil } from '../../utils/numberUtils'
import { formatLocalDate } from '../../utils/timeUtils'

interface ServiceProfitInsight {
  user_id: string
  month: string
  service_id: string | null
  service_name: string
  professional_id: string | null
  professional_name: string | null
  revenue_total: number
  discount_total: number
  commission_total: number
  product_cost_total: number
  fixed_cost_allocated: number
  profit_total: number
  appointments_count: number
  profit_per_appointment: number
}

interface ServiceProfitSummary {
  totalRevenue: number
  totalDiscount: number
  totalCommission: number
  totalProductCost: number
  totalFixedCost: number
  totalProfit: number
  services: ServiceProfitInsight[]
}

interface Professional {
  id: string
  nome: string
}

export const ServiceProfitMonthly: React.FC = () => {
  const { t } = useTranslation('common')
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return now.getMonth() + 1
  })
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear())
  const [selectedProfessional, setSelectedProfessional] = useState<string>('all')
  const [professionals, setProfessionals] = useState<Professional[]>([])
  const [report, setReport] = useState<ServiceProfitSummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [sortBy, setSortBy] = useState<'profit' | 'revenue' | 'name' | 'count' | 'profitPerAppointment'>('profit')

  useEffect(() => {
    const fetchProfessionals = async () => {
      if (!user) return

      try {
        const { data, error } = await supabase
          .from('staff')
          .select('id, nome')
          .eq('user_id', user.id)
          .eq('ativo', true)
          .order('nome')

        if (error) throw error
        setProfessionals(data || [])
      } catch (error) {
        console.error('Erro ao buscar profissionais:', error)
      }
    }

    fetchProfessionals()
  }, [user])

  const fetchServiceProfitData = async (month: number, year: number, professionalId: string): Promise<ServiceProfitSummary> => {
    if (!user) throw new Error('Usuário não autenticado')

    const monthDate = formatLocalDate(new Date(year, month - 1, 1))

    try {
      let query = supabase
        .from('insights_service_profit_by_professional_monthly')
        .select('*')
        .eq('user_id', user.id)
        .eq('month', monthDate)

      if (professionalId !== 'all') {
        query = query.eq('professional_id', professionalId)
      }

      const { data, error } = await query

      if (error) throw error

      const services = (data || []).map(item => ({
        user_id: item.user_id,
        month: item.month,
        service_id: item.service_id,
        service_name: item.service_name,
        professional_id: item.professional_id,
        professional_name: item.professional_name,
        revenue_total: safeNumber(item.revenue_total),
        discount_total: safeNumber(item.discount_total),
        commission_total: safeNumber(item.commission_total),
        product_cost_total: safeNumber(item.product_cost_total),
        fixed_cost_allocated: safeNumber(item.fixed_cost_allocated),
        profit_total: safeNumber(item.profit_total),
        appointments_count: safeNumber(item.appointments_count),
        profit_per_appointment: safeNumber(item.profit_per_appointment)
      }))

      const summary: ServiceProfitSummary = {
        totalRevenue: services.reduce((sum, s) => sum + s.revenue_total, 0),
        totalDiscount: services.reduce((sum, s) => sum + s.discount_total, 0),
        totalCommission: services.reduce((sum, s) => sum + s.commission_total, 0),
        totalProductCost: services.reduce((sum, s) => sum + s.product_cost_total, 0),
        totalFixedCost: services.reduce((sum, s) => sum + s.fixed_cost_allocated, 0),
        totalProfit: services.reduce((sum, s) => sum + s.profit_total, 0),
        services
      }

      return summary
    } catch (error: any) {
      console.error('Error fetching service profit data:', error)
      throw new Error('Erro ao buscar dados: ' + error.message)
    }
  }

  const fetchReport = async () => {
    if (!user) return

    setLoading(true)
    setErrorMessage('')
    setReport(null)

    try {
      const data = await fetchServiceProfitData(selectedMonth, selectedYear, selectedProfessional)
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
  }, [selectedMonth, selectedYear, selectedProfessional, user])

  const getSortedServices = () => {
    if (!report) return []
    
    const services = [...report.services]
    
    switch (sortBy) {
      case 'profit':
        return services.sort((a, b) => b.profit_total - a.profit_total)
      case 'revenue':
        return services.sort((a, b) => b.revenue_total - a.revenue_total)
      case 'name':
        return services.sort((a, b) => a.service_name.localeCompare(b.service_name))
      case 'count':
        return services.sort((a, b) => b.appointments_count - a.appointments_count)
      case 'profitPerAppointment':
        return services.sort((a, b) => b.profit_per_appointment - a.profit_per_appointment)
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

  const exportToCSV = () => {
    if (!report) return

    const sortedServices = getSortedServices()
    const professionalFilter = selectedProfessional !== 'all' 
      ? professionals.find(p => p.id === selectedProfessional)?.nome || 'Filtrado'
      : 'Todos'

    const csvData = [
      ['Serviço', 'Profissional', 'Receita', 'Desconto', 'Comissão', 'Custo Produtos', 'Custo Fixo Alocado', 'Lucro', 'Atendimentos', 'Lucro/Atendimento'],
      ...sortedServices.map(item => [
        item.service_name,
        item.professional_name || 'N/A',
        item.revenue_total.toFixed(2),
        item.discount_total.toFixed(2),
        item.commission_total.toFixed(2),
        item.product_cost_total.toFixed(2),
        item.fixed_cost_allocated.toFixed(2),
        item.profit_total.toFixed(2),
        item.appointments_count.toString(),
        item.profit_per_appointment.toFixed(2)
      ]),
      [],
      ['TOTAIS', '', report.totalRevenue.toFixed(2), report.totalDiscount.toFixed(2), 
       report.totalCommission.toFixed(2), report.totalProductCost.toFixed(2),
       report.totalFixedCost.toFixed(2), report.totalProfit.toFixed(2), '', '']
    ]

    const csvContent = '\uFEFF' + csvData.map(row => 
      row.map(field => '"' + field + '"').join(',')
    ).join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    const fileName = 'insights-servico-' + professionalFilter + '-' + getMonthName(selectedMonth) + '-' + selectedYear + '.csv'
    link.setAttribute('download', fileName)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const currentYear = new Date().getFullYear()
  const yearOptions = Array.from({ length: 3 }, (_, i) => currentYear - i)

  const getSelectedProfessionalName = () => {
    if (selectedProfessional === 'all') return 'Todos os Profissionais'
    return professionals.find(p => p.id === selectedProfessional)?.nome || 'Profissional'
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
            <h1 className="text-3xl font-bold text-gray-900">Insights por Serviço (Mensal)</h1>
            <p className="mt-2 text-gray-600">Análise de lucro por serviço com alocação de custos</p>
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

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex items-center space-x-4 flex-wrap gap-4">
          <div className="flex items-center space-x-2">
            <Filter className="h-5 w-5 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">Filtros:</span>
          </div>
          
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

            <div className="relative">
              <div className="absolute left-3 top-1/2 transform -translate-y-1/2">
                <Users className="h-4 w-4 text-gray-400" />
              </div>
              <select
                value={selectedProfessional}
                onChange={(e) => setSelectedProfessional(e.target.value)}
                className="appearance-none bg-white border border-gray-300 rounded-lg pl-10 pr-8 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">Todos os Profissionais</option>
                {professionals.map(prof => (
                  <option key={prof.id} value={prof.id}>
                    {prof.nome}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          <div className="text-sm text-gray-500">
            {getMonthName(selectedMonth)} de {selectedYear} - {getSelectedProfessionalName()}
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
          <div className="grid grid-cols-1 md:grid-cols-6 gap-4">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Receita Total</p>
                  <p className="text-lg font-bold text-green-600 mt-1">
                    {formatCurrencyUtil(report.totalRevenue, profile?.country || 'BR')}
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
                  <p className="text-xs font-medium text-gray-600">Descontos</p>
                  <p className="text-lg font-bold text-orange-600 mt-1">
                    {formatCurrencyUtil(report.totalDiscount, profile?.country || 'BR')}
                  </p>
                </div>
                <div className="bg-orange-50 p-2 rounded-lg">
                  <Percent className="h-5 w-5 text-orange-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Comissões</p>
                  <p className="text-lg font-bold text-blue-600 mt-1">
                    {formatCurrencyUtil(report.totalCommission, profile?.country || 'BR')}
                  </p>
                </div>
                <div className="bg-blue-50 p-2 rounded-lg">
                  <TrendingDown className="h-5 w-5 text-blue-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Produtos</p>
                  <p className="text-lg font-bold text-pink-600 mt-1">
                    {formatCurrencyUtil(report.totalProductCost, profile?.country || 'BR')}
                  </p>
                </div>
                <div className="bg-pink-50 p-2 rounded-lg">
                  <ShoppingCart className="h-5 w-5 text-pink-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Custos Fixos</p>
                  <p className="text-lg font-bold text-gray-600 mt-1">
                    {formatCurrencyUtil(report.totalFixedCost, profile?.country || 'BR')}
                  </p>
                </div>
                <div className="bg-gray-50 p-2 rounded-lg">
                  <Package className="h-5 w-5 text-gray-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-medium text-gray-600">Lucro Total</p>
                  <p className={'text-lg font-bold mt-1 ' + (report.totalProfit >= 0 ? 'text-green-600' : 'text-red-600')}>
                    {formatCurrencyUtil(report.totalProfit, profile?.country || 'BR')}
                  </p>
                </div>
                <div className={'p-2 rounded-lg ' + (report.totalProfit >= 0 ? 'bg-green-50' : 'bg-red-50')}>
                  <Target className={'h-5 w-5 ' + (report.totalProfit >= 0 ? 'text-green-600' : 'text-red-600')} />
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900">
                  Lucro por Serviço - {getMonthName(selectedMonth)} {selectedYear}
                  {selectedProfessional !== 'all' && (
                    <span className="ml-2 text-sm font-normal text-gray-600">
                      ({getSelectedProfessionalName()})
                    </span>
                  )}
                </h3>
                <div className="flex items-center space-x-2">
                  <span className="text-sm text-gray-600">Ordenar por:</span>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as any)}
                    className="text-sm border border-gray-300 rounded-lg px-3 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="profit">Lucro</option>
                    <option value="revenue">Receita</option>
                    <option value="name">Nome</option>
                    <option value="count">Atendimentos</option>
                    <option value="profitPerAppointment">Lucro/Atend.</option>
                  </select>
                </div>
              </div>
            </div>

            {report.services.length === 0 ? (
              <div className="p-8">
                <div className="text-center py-8">
                  <BarChart3 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum dado encontrado</h3>
                  <p className="text-gray-500">
                    Não há serviços finalizados para {getMonthName(selectedMonth)} de {selectedYear}
                    {selectedProfessional !== 'all' && ` por ${getSelectedProfessionalName()}`}.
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
                      {selectedProfessional === 'all' && (
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Profissional
                        </th>
                      )}
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Receita
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Desconto
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Comissão
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Produtos
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Custo Fixo
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Lucro
                      </th>
                      <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Atendimentos
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Lucro/Atend.
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {getSortedServices().map((service, index) => (
                      <tr key={service.service_id + '-' + service.professional_id + '-' + index} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900">{service.service_name}</div>
                        </td>
                        {selectedProfessional === 'all' && (
                          <td className="px-6 py-4">
                            <div className="text-sm text-gray-600">{service.professional_name || 'N/A'}</div>
                          </td>
                        )}
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className="text-sm text-gray-900">
                            {formatCurrencyUtil(service.revenue_total, profile?.country || 'BR')}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className="text-sm text-orange-600">
                            {formatCurrencyUtil(service.discount_total, profile?.country || 'BR')}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className="text-sm text-blue-600">
                            {formatCurrencyUtil(service.commission_total, profile?.country || 'BR')}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className="text-sm text-pink-600">
                            {formatCurrencyUtil(service.product_cost_total, profile?.country || 'BR')}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className="text-sm text-gray-600">
                            {formatCurrencyUtil(service.fixed_cost_allocated, profile?.country || 'BR')}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className={'text-sm font-semibold ' + (service.profit_total >= 0 ? 'text-green-600' : 'text-red-600')}>
                            {formatCurrencyUtil(service.profit_total, profile?.country || 'BR')}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-center">
                          <span className="text-sm text-gray-900">
                            {service.appointments_count}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className={'text-sm font-medium ' + (service.profit_per_appointment >= 0 ? 'text-green-600' : 'text-red-600')}>
                            {formatCurrencyUtil(service.profit_per_appointment, profile?.country || 'BR')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  
                  <tfoot className="bg-gray-100">
                    <tr>
                      <td className="px-6 py-4 text-sm font-bold text-gray-900" colSpan={selectedProfessional === 'all' ? 2 : 1}>
                        TOTAL
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="text-sm font-bold text-gray-900">
                          {formatCurrencyUtil(report.totalRevenue, profile?.country || 'BR')}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="text-sm font-bold text-orange-600">
                          {formatCurrencyUtil(report.totalDiscount, profile?.country || 'BR')}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="text-sm font-bold text-blue-600">
                          {formatCurrencyUtil(report.totalCommission, profile?.country || 'BR')}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="text-sm font-bold text-pink-600">
                          {formatCurrencyUtil(report.totalProductCost, profile?.country || 'BR')}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="text-sm font-bold text-gray-600">
                          {formatCurrencyUtil(report.totalFixedCost, profile?.country || 'BR')}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className={'text-sm font-bold ' + (report.totalProfit >= 0 ? 'text-green-600' : 'text-red-600')}>
                          {formatCurrencyUtil(report.totalProfit, profile?.country || 'BR')}
                        </span>
                      </td>
                      <td colSpan={2}></td>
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
