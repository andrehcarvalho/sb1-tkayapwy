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
  Calendar,
  User,
  Package,
  Receipt,
  CreditCard
} from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { safeNumber, formatCurrency as formatCurrencyUtil, calculateNetValue, formatMoneyBRL } from '../../utils/numberUtils'
import { formatLocalDate, toDate } from '../../utils/timeUtils'

interface IncomeData {
  totalRevenue: number
  appointmentCount: number
}

interface ExpenseItem {
  id: string
  category: 'Comissão' | 'Custo Fixo' | 'Produto' | 'Outro'
  description: string
  value: number
  date: string
  details?: string
}

interface ExpensesSummary {
  totalCommissions: number
  totalFixedCosts: number
  totalProductCosts: number
  totalOtherExpenses: number
  totalExpenses: number
  expenseItems: ExpenseItem[]
}

interface MonthlyReport {
  income: IncomeData
  expenses: ExpensesSummary
  netBalance: number
}

export const IncomeVsExpenses: React.FC = () => {
  const { t } = useTranslation('common')
  const { user, profile } = useAuth()
  const navigate = useNavigate()

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return now.getMonth() + 1
  })
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear())
  const [report, setReport] = useState<MonthlyReport | null>(null)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const fetchIncomeData = async (month: number, year: number): Promise<IncomeData> => {
    if (!user) throw new Error('Usuário não autenticado')

    const startDate = formatLocalDate(new Date(year, month - 1, 1))
    const endDate = formatLocalDate(new Date(year, month, 0))

    try {
      const { data: appointments, error } = await supabase
        .from('appointments')
        .select(`
          id,
          service_revenue_price,
          discount_value
        `)
        .eq('user_id', user.id)
        .eq('status', 'finalizado')
        .gte('date', startDate)
        .lte('date', endDate)

      if (error) throw error

      // Fetch appointment_services separately if there are appointments
      const appointmentIds = (appointments || []).map(apt => apt.id).filter(id => id != null)
      let servicesByApt: Record<string, any[]> = {}

      if (appointmentIds.length > 0) {
        const { data: services, error: servicesError } = await supabase
          .from('appointment_services')
          .select(`
            id,
            appointment_id,
            service_id,
            service_name,
            unit_price,
            category,
            duration_minutes,
            position
          `)
          .in('appointment_id', appointmentIds)

        if (servicesError) {
          console.error('Error fetching appointment services:', servicesError)
        } else if (services && Array.isArray(services)) {
          servicesByApt = services.reduce((acc, s) => {
            if (s && s.appointment_id) {
              (acc[s.appointment_id] ||= []).push(s)
            }
            return acc
          }, {} as Record<string, any[]>)
        }
      }

      // Map appointments with their services
      const appointmentsWithServices = (appointments || []).map(apt => ({
        ...apt,
        appointment_services: servicesByApt[apt.id] || []
      }))

      const totalRevenue = appointmentsWithServices.reduce((sum, apt) => {
        let grossRevenue = 0
        if (apt.appointment_services && apt.appointment_services.length > 0) {
          grossRevenue = apt.appointment_services.reduce((serviceSum, service) =>
            serviceSum + safeNumber(service.unit_price), 0)
        } else {
          grossRevenue = safeNumber(apt.service_revenue_price)
        }

        return sum + calculateNetValue(grossRevenue, apt.discount_value)
      }, 0)

      return {
        totalRevenue,
        appointmentCount: appointments?.length || 0
      }
    } catch (error: any) {
      console.error('Error in fetchIncomeData:', error)
      throw new Error(`Erro ao buscar dados de receita: ${error.message}`)
    }
  }

  const fetchExpensesData = async (month: number, year: number): Promise<ExpensesSummary> => {
    if (!user) throw new Error('Usuário não autenticado')

    const startDate = formatLocalDate(new Date(year, month - 1, 1))
    const endDate = formatLocalDate(new Date(year, month, 0))
    const expenseItems: ExpenseItem[] = []

    // 1. Calcular comissões dos agendamentos finalizados
    const { data: appointments, error: appointmentsError } = await supabase
      .from('appointments')
      .select(`
        id,
        date,
        client_name,
        professional_name,
        professional_id,
        service_revenue_price,
        discount_value,
        category
      `)
      .eq('user_id', user.id)
      .eq('status', 'finalizado')
      .gte('date', startDate)
      .lte('date', endDate)

    if (appointmentsError) {
      console.error('Error fetching appointments for expenses:', appointmentsError)
      throw appointmentsError
    }

    // Fetch appointment_services separately
    const appointmentIds = (appointments || []).map(apt => apt.id).filter(id => id != null)
    let servicesByApt: Record<string, any[]> = {}

    if (appointmentIds.length > 0) {
      const { data: services, error: servicesError } = await supabase
        .from('appointment_services')
        .select(`
          id,
          appointment_id,
          service_id,
          service_name,
          unit_price,
          category,
          duration_minutes,
          position
        `)
        .in('appointment_id', appointmentIds)

      if (servicesError) {
        console.error('Error fetching appointment services for expenses:', servicesError)
      } else if (services && Array.isArray(services)) {
        servicesByApt = services.reduce((acc, s) => {
          if (s && s.appointment_id) {
            (acc[s.appointment_id] ||= []).push(s)
          }
          return acc
        }, {} as Record<string, any[]>)
      }
    }

    // Map appointments with their services
    const appointmentsWithServices = (appointments || []).map(apt => ({
      ...apt,
      appointment_services: servicesByApt[apt.id] || []
    }))

    // Buscar dados dos profissionais para calcular comissões
    const professionalIds = [...new Set((appointments || [])
      .map(apt => apt.professional_id)
      .filter(Boolean))]

    let staffData: any[] = []
    if (professionalIds.length > 0) {
      const { data: staff, error: staffError } = await supabase
        .from('staff')
        .select('id, nome, comissao_percentual')
        .in('id', professionalIds)

      if (staffError) throw staffError
      staffData = staff || []
    }

    let totalCommissions = 0
    let totalProductCosts = 0

    // Processar cada agendamento para calcular comissões e custos de produtos
    for (const appointment of appointmentsWithServices) {
      // Calcular comissão
      if (appointment.professional_id) {
        // Calculate gross revenue from appointment_services if available, fallback to legacy field
        let grossRevenue = 0
        if (appointment.appointment_services && appointment.appointment_services.length > 0) {
          grossRevenue = appointment.appointment_services.reduce((sum, service) => 
            sum + safeNumber(service.unit_price), 0)
        } else {
          grossRevenue = safeNumber(appointment.service_revenue_price)
        }
        
        const netRevenue = calculateNetValue(grossRevenue, appointment.discount_value)
        
        const professional = staffData.find(s => s.id === appointment.professional_id)
        if (professional?.comissao_percentual && netRevenue > 0) {
          const commissionValue = (netRevenue * safeNumber(professional.comissao_percentual)) / 100
          const discount = safeNumber(appointment.discount_value)

          expenseItems.push({
            id: `commission-${appointment.id}`,
            category: 'Comissão',
            description: `Comissão ${professional.nome} - ${getAppointmentServiceNames(appointment)}`,
            value: commissionValue,
            date: appointment.date,
            details: `Cliente: ${appointment.client_name}${discount > 0 ? ` (Desconto: ${formatMoneyBRL(discount)})` : ''}`
          })
          
          totalCommissions += commissionValue
        }
      }

      // Calcular custos de produtos (se houver products_used)
    }

    // 2. Buscar custos fixos pagos no mês
    const { data: fixedCosts, error: fixedCostsError } = await supabase
      .from('monthly_fixed_costs')
      .select(`
        id,
        value,
        due_date,
        payment_method,
        observations,
        fixed_cost_types (
          name,
          category
        )
      `)
      .eq('user_id', user.id)
      .eq('month', month)
      .eq('year', year)
      .eq('is_paid', true)

    if (fixedCostsError) throw fixedCostsError

    // 3. Buscar compras de produtos pagas no mês (NEW LOGIC)
    const { data: productPurchases, error: purchasesError } = await supabase
      .from('product_purchases')
      .select(`
        id,
        purchase_date,
        payment_date,
        quantity_purchased,
        unit_cost,
        total_value,
        payment_method,
        supplier,
        products:product_id (
          name,
          unit_of_measure
        )
      `)
      .eq('user_id', user.id)
      .eq('payment_status', 'Pago')
      .gte('payment_date', startDate)
      .lte('payment_date', endDate)

    if (purchasesError) throw purchasesError

    let totalFixedCosts = 0
    let totalProductPurchases = 0
    let totalOtherExpenses = 0

    for (const cost of fixedCosts || []) {
      const isOtherExpense = cost.fixed_cost_types?.category === 'Outros'
      const value = safeNumber(cost.value)

      if (isOtherExpense) {
        totalOtherExpenses += value
      } else {
        totalFixedCosts += value
      }

      expenseItems.push({
        id: `fixed-cost-${cost.id}`,
        category: isOtherExpense ? 'Outro' : 'Custo Fixo',
        description: cost.fixed_cost_types?.name || 'Custo não identificado',
        value,
        date: cost.due_date || `${year}-${month.toString().padStart(2, '0')}-01`,
        details: cost.observations || undefined
      })
    }

    // Process product purchases
    for (const purchase of productPurchases || []) {
      const purchaseValue = safeNumber(purchase.total_value)
      totalProductPurchases += purchaseValue

      expenseItems.push({
        id: `product-purchase-${purchase.id}`,
        category: 'Produto',
        description: `Compra: ${purchase.products?.name || 'Produto não encontrado'} (${safeNumber(purchase.quantity_purchased)} ${purchase.products?.unit_of_measure || ''})`,
        value: purchaseValue,
        date: purchase.payment_date,
        details: purchase.supplier ? `Fornecedor: ${purchase.supplier}` : undefined
      })
    }

    // Ordenar itens por data (mais recente primeiro)
    expenseItems.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())

    const totalExpenses = totalCommissions + totalFixedCosts + totalProductPurchases + totalOtherExpenses

    return {
      totalCommissions,
      totalFixedCosts,
      totalProductCosts: totalProductPurchases,
      totalOtherExpenses,
      totalExpenses,
      expenseItems
    }
  }

  // Helper function to get appointment service names for display
  const getAppointmentServiceNames = (appointment: any): string => {
    try {
      if (appointment.appointment_services && Array.isArray(appointment.appointment_services) && appointment.appointment_services.length > 0) {
        const firstService = appointment.appointment_services[0]
        if (firstService && firstService.service_name) {
          if (appointment.appointment_services.length === 1) {
            return firstService.service_name
          } else {
            return `${firstService.service_name} +${appointment.appointment_services.length - 1}`
          }
        }
      }
      // Fallback to category or generic label
      return appointment.category || 'Serviço'
    } catch (error) {
      console.error('Error in getAppointmentServiceNames:', error, appointment)
      return appointment.category || 'Serviço'
    }
  }

  const fetchMonthlyReport = async () => {
    if (!user) return

    setLoading(true)
    setErrorMessage('')
    setReport(null) // Clear previous report

    try {
      console.log('🔧 Debug - Buscando relatório para:', { month: selectedMonth, year: selectedYear })

      const [incomeData, expensesData] = await Promise.all([
        fetchIncomeData(selectedMonth, selectedYear),
        fetchExpensesData(selectedMonth, selectedYear)
      ])

      const netBalance = incomeData.totalRevenue - expensesData.totalExpenses

      setReport({
        income: incomeData,
        expenses: expensesData,
        netBalance
      })

      console.log('✅ Relatório carregado:', {
        receita: incomeData.totalRevenue,
        saidas: expensesData.totalExpenses,
        saldo: netBalance
      })

    } catch (error: any) {
      console.error('❌ Erro ao buscar dados do relatório:', error)
      const errorMsg = error?.message || error?.toString() || 'Erro desconhecido'
      setErrorMessage(`Erro ao carregar relatório: ${errorMsg}. Por favor, tente novamente.`)
      setReport(null)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchMonthlyReport()
  }, [selectedMonth, selectedYear, user])

  const formatDate = (dateString: string) => {
    return toDate(dateString).toLocaleDateString('pt-BR')
  }

  const getMonthName = (month: number) => {
    const months = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ]
    return months[month - 1]
  }

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Comissão':
        return <User className="h-4 w-4" />
      case 'Produto':
        return <Package className="h-4 w-4" />
      case 'Custo Fixo':
        return <Receipt className="h-4 w-4" />
      case 'Outro':
        return <CreditCard className="h-4 w-4" />
      default:
        return <DollarSign className="h-4 w-4" />
    }
  }

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'Comissão':
        return 'bg-blue-100 text-blue-800'
      case 'Produto':
        return 'bg-green-100 text-green-800'
      case 'Custo Fixo':
        return 'bg-blue-100 text-blue-800'
      case 'Outro':
        return 'bg-gray-100 text-gray-800'
      default:
        return 'bg-gray-100 text-gray-800'
    }
  }

  const exportToCSV = () => {
    if (!report) return

    const csvData = [
      ['Categoria', 'Descrição', 'Valor', 'Data', 'Detalhes'],
      ...report.expenses.expenseItems.map(item => [
        item.category,
        item.description,
        item.value.toFixed(2),
        formatDate(item.date),
        item.details || ''
      ])
    ]

    const csvContent = csvData.map(row => 
      row.map(field => `"${field}"`).join(',')
    ).join('\n')

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `entrada-vs-saida-${getMonthName(selectedMonth)}-${selectedYear}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  // Generate year options (current year and 2 years back)
  const currentYear = new Date().getFullYear()
  const yearOptions = Array.from({ length: 3 }, (_, i) => currentYear - i)

  return (
    <div className="space-y-6">
      {/* Header */}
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
            <h1 className="text-3xl font-bold text-gray-900">{t('reports.incomeVsExpenses')}</h1>
            <p className="mt-2 text-gray-600">{t('reports.subtitle')}</p>
          </div>
        </div>
        {report && (
          <Button 
            onClick={exportToCSV}
            className="flex items-center space-x-2"
          >
            <Download className="h-4 w-4" />
            <span>{t('actions.export')} CSV</span>
          </Button>
        )}
      </div>

      {/* Month/Year Filter */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Filter className="h-5 w-5 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">Período:</span>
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
          </div>

          <div className="text-sm text-gray-500">
            {getMonthName(selectedMonth)} de {selectedYear}
          </div>
        </div>
      </div>

      {/* Error Message */}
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{t('reports.totalRevenue')}</p>
                  <p className="text-2xl font-bold text-green-600 mt-2">
                    {formatCurrencyUtil(report.income.totalRevenue, profile?.country || 'BR')}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {report.income.appointmentCount} agendamento{report.income.appointmentCount !== 1 ? 's' : ''}
                  </p>
                </div>
                <div className="bg-green-50 p-3 rounded-lg">
                  <TrendingUp className="h-6 w-6 text-green-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{t('reports.totalExpenses')}</p>
                  <p className="text-2xl font-bold text-red-600 mt-2">
                    {formatCurrencyUtil(report.expenses.totalExpenses, profile?.country || 'BR')}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {report.expenses.expenseItems.length} item{report.expenses.expenseItems.length !== 1 ? 's' : ''}
                  </p>
                </div>
                <div className="bg-red-50 p-3 rounded-lg">
                  <TrendingDown className="h-6 w-6 text-red-600" />
                </div>
              </div>
            </div>

            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-gray-600">{t('reports.netBalance')}</p>
                  <p className={`text-2xl font-bold mt-2 ${
                    report.netBalance >= 0 ? 'text-green-600' : 'text-red-600'
                  }`}>
                    {formatCurrencyUtil(report.netBalance, profile?.country || 'BR')}
                  </p>
                  <p className="text-xs text-gray-500 mt-1">
                    {report.netBalance >= 0 ? t('reports.profit') : t('reports.loss')}
                  </p>
                </div>
                <div className={`p-3 rounded-lg ${
                  report.netBalance >= 0 ? 'bg-green-50' : 'bg-red-50'
                }`}>
                  <DollarSign className={`h-6 w-6 ${
                    report.netBalance >= 0 ? 'text-green-600' : 'text-red-600'
                  }`} />
                </div>
              </div>
            </div>
          </div>

          {/* Visual Chart */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-6">Comparativo Visual</h3>
            
            <div className="space-y-4">
              {/* Income Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Receita</span>
                  <span className="text-sm font-semibold text-green-600">
                    {formatCurrencyUtil(report.income.totalRevenue, profile?.country || 'BR')}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-4">
                  <div 
                    className="bg-green-500 h-4 rounded-full transition-all duration-500"
                    style={{ 
                      width: report.income.totalRevenue > 0 
                        ? `${Math.min(100, (report.income.totalRevenue / Math.max(report.income.totalRevenue, report.expenses.totalExpenses)) * 100)}%`
                        : '0%'
                    }}
                  ></div>
                </div>
              </div>

              {/* Expenses Bar */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-gray-700">Saídas</span>
                  <span className="text-sm font-semibold text-red-600">
                    {formatCurrencyUtil(report.expenses.totalExpenses, profile?.country || 'BR')}
                  </span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-4">
                  <div 
                    className="bg-red-500 h-4 rounded-full transition-all duration-500"
                    style={{ 
                      width: report.expenses.totalExpenses > 0 
                        ? `${Math.min(100, (report.expenses.totalExpenses / Math.max(report.income.totalRevenue, report.expenses.totalExpenses)) * 100)}%`
                        : '0%'
                    }}
                  ></div>
                </div>
              </div>
            </div>

            {/* Breakdown */}
            <div className="mt-6 grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center p-3 bg-blue-50 rounded-lg">
                <p className="text-xs text-gray-600">Comissões</p>
                <p className="text-sm font-semibold text-blue-600">
                  {formatCurrencyUtil(report.expenses.totalCommissions, profile?.country || 'BR')}
                </p>
              </div>
              <div className="text-center p-3 bg-orange-50 rounded-lg">
                <p className="text-xs text-gray-600">Custos Fixos</p>
                <p className="text-sm font-semibold text-orange-600">
                  {formatCurrencyUtil(report.expenses.totalFixedCosts, profile?.country || 'BR')}
                </p>
              </div>
              <div className="text-center p-3 bg-green-50 rounded-lg">
                <p className="text-xs text-gray-600">Produtos</p>
                <p className="text-sm font-semibold text-green-600">
                  {formatCurrencyUtil(report.expenses.totalProductCosts, profile?.country || 'BR')}
                </p>
              </div>
              <div className="text-center p-3 bg-gray-50 rounded-lg">
                <p className="text-xs text-gray-600">Outros</p>
                <p className="text-sm font-semibold text-gray-600">
                  {formatCurrencyUtil(report.expenses.totalOtherExpenses, profile?.country || 'BR')}
                </p>
              </div>
            </div>
          </div>

          {/* Expenses Detail Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">
                Detalhamento das Saídas - {getMonthName(selectedMonth)} {selectedYear}
              </h3>
            </div>

            {report.expenses.expenseItems.length === 0 ? (
              <div className="p-8">
                <div className="text-center py-8">
                  <TrendingDown className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhuma saída registrada</h3>
                  <p className="text-gray-500">
                    Não há despesas registradas para {getMonthName(selectedMonth)} de {selectedYear}.
                  </p>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('common.category')}
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('common.description')}
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('common.date')}
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('common.value')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {report.expenses.expenseItems.map((item) => (
                      <tr key={item.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center space-x-2">
                            <div className={`p-1 rounded ${getCategoryColor(item.category)}`}>
                              {getCategoryIcon(item.category)}
                            </div>
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getCategoryColor(item.category)}`}>
                              {item.category}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-gray-900">{item.description}</div>
                          {item.details && (
                            <div className="text-sm text-gray-500">{item.details}</div>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center space-x-1">
                            <Calendar className="h-4 w-4 text-gray-400" />
                            <span className="text-sm text-gray-900">{formatDate(item.date)}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <span className="text-sm font-medium text-red-600">
                            {formatCurrencyUtil(item.value, profile?.country || 'BR')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  
                  {/* Total Row */}
                  <tfoot className="bg-gray-100">
                    <tr>
                      <td colSpan={3} className="px-6 py-4 text-sm font-semibold text-gray-900">
                        Total de Saídas
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right">
                        <span className="text-lg font-bold text-red-600">
                          {formatCurrencyUtil(report.expenses.totalExpenses, profile?.country || 'BR')}
                        </span>
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <div className="text-center py-12">
            <TrendingUp className="h-16 w-16 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum dado encontrado</h3>
            <p className="text-gray-500">
              Não há dados suficientes para gerar o relatório de {getMonthName(selectedMonth)} de {selectedYear}.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}