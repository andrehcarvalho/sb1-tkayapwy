import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Calendar, DollarSign, TrendingUp, Filter, ChevronDown, ShoppingBag } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { safeNumber, formatCurrency } from '../../utils/numberUtils'
import { formatLocalDate, toDate } from '../../utils/timeUtils'

interface DailySummary {
  date: string
  dailyTotalRevenue: number
  dailyReceivedRevenue: number
  dailyPendingRevenue: number
  appointmentCount: number
  productSalesCount: number
  productSalesRevenue: number
  paymentMethods: {
    [key: string]: {
      totalAmount: number
      appointmentCount: number
    }
  }
}

interface MonthlyTotal {
  totalAppointments: number
  totalReceivedRevenue: number
  totalPendingRevenue: number
  totalMonthlyRevenue: number
  totalProductSales: number
  totalProductSalesRevenue: number
  paymentMethods: {
    'Dinheiro': number
    'PIX': number
    'Cartão de Débito': number
    'Cartão de Crédito': number
    'Transferência Bancária': number
    'Outro': number
  }
}

const PAYMENT_METHODS = ['Dinheiro', 'PIX', 'Cartão de Débito', 'Cartão de Crédito', 'Transferência Bancária', 'Outro'] as const

export const Caixa: React.FC = () => {
  const { t } = useTranslation('common')
  const { user } = useAuth()
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return now.getMonth() + 1
  })
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear())
  const [dailySummary, setDailySummary] = useState<DailySummary[]>([])
  const [monthlyTotal, setMonthlyTotal] = useState<MonthlyTotal | null>(null)
  const [expandedDays, setExpandedDays] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  const fetchRevenueSummary = async () => {
    if (!user) return

    setLoading(true)
    setErrorMessage('')

    try {
      const startDate = new Date(selectedYear, selectedMonth - 1, 1)
      const nextMonthStart = new Date(selectedYear, selectedMonth, 1)

      const startDateStr = formatLocalDate(startDate)
      const nextMonthStartStr = formatLocalDate(nextMonthStart)

      const { data: appointments, error } = await supabase
        .from('appointments')
        .select(`
          date,
          service_revenue_price,
          discount_value,
          payment_method,
          status,
          appointment_services(
            unit_price
          )
        `)
        .eq('user_id', user.id)
        .gte('date', startDateStr)
        .lt('date', nextMonthStartStr)
        .order('date', { ascending: false })

      if (error) throw error

      const { data: productSales, error: salesError } = await supabase
        .from('sales')
        .select(`
          id,
          closed_at,
          total,
          payment_method,
          status
        `)
        .eq('user_id', user.id)
        .eq('status', 'finalized')
        .gte('closed_at', startDateStr)
        .lt('closed_at', nextMonthStartStr)
        .order('closed_at', { ascending: false })

      if (salesError) throw salesError

      const dailyData = new Map<string, DailySummary>()
      let totalAppointments = 0
      let totalReceivedRevenue = 0
      let totalPendingRevenue = 0
      let totalProductSales = 0
      let totalProductSalesRevenue = 0
      const totalPaymentMethods = {
        'Dinheiro': 0,
        'PIX': 0,
        'Cartão de Débito': 0,
        'Cartão de Crédito': 0,
        'Transferência Bancária': 0,
        'Outro': 0
      }

      appointments?.forEach(appointment => {
        if (appointment.status !== 'finalizado') return

        const date = appointment.date

        let grossRevenue = 0
        if (appointment.appointment_services && appointment.appointment_services.length > 0) {
          grossRevenue = appointment.appointment_services.reduce((sum, service) =>
            sum + safeNumber(service.unit_price), 0)
        } else {
          grossRevenue = safeNumber(appointment.service_revenue_price)
        }

        const discount = safeNumber(appointment.discount_value)
        const netRevenue = Math.max(0, grossRevenue - discount)
        const paymentMethod = appointment.payment_method || 'Outro'
        const isPendingPayment = paymentMethod === 'Mensalista (a receber)'

        if (!dailyData.has(date)) {
          dailyData.set(date, {
            date,
            dailyTotalRevenue: 0,
            dailyReceivedRevenue: 0,
            dailyPendingRevenue: 0,
            appointmentCount: 0,
            productSalesCount: 0,
            productSalesRevenue: 0,
            paymentMethods: {}
          })
        }

        const dayData = dailyData.get(date)!
        dayData.appointmentCount += 1
        dayData.dailyTotalRevenue += netRevenue

        if (!isPendingPayment) {
          dayData.dailyReceivedRevenue += netRevenue
        } else {
          dayData.dailyPendingRevenue += netRevenue
        }

        if (!dayData.paymentMethods[paymentMethod]) {
          dayData.paymentMethods[paymentMethod] = {
            totalAmount: 0,
            appointmentCount: 0
          }
        }
        dayData.paymentMethods[paymentMethod].totalAmount += netRevenue
        dayData.paymentMethods[paymentMethod].appointmentCount += 1

        totalAppointments += 1

        if (!isPendingPayment) {
          totalReceivedRevenue += netRevenue
          if (PAYMENT_METHODS.includes(paymentMethod as any)) {
            totalPaymentMethods[paymentMethod as keyof typeof totalPaymentMethods] += netRevenue
          } else {
            totalPaymentMethods['Outro'] += netRevenue
          }
        } else {
          totalPendingRevenue += netRevenue
        }
      })

      productSales?.forEach(sale => {
        const saleTotal = safeNumber(sale.total)
        const paymentMethod = sale.payment_method || 'Outro'
        const saleDate = sale.closed_at ? formatLocalDate(sale.closed_at) : null
        if (!saleDate) return

        if (!dailyData.has(saleDate)) {
          dailyData.set(saleDate, {
            date: saleDate,
            dailyTotalRevenue: 0,
            dailyReceivedRevenue: 0,
            dailyPendingRevenue: 0,
            appointmentCount: 0,
            productSalesCount: 0,
            productSalesRevenue: 0,
            paymentMethods: {}
          })
        }

        const dayData = dailyData.get(saleDate)!
        dayData.productSalesCount += 1
        dayData.productSalesRevenue += saleTotal
        dayData.dailyTotalRevenue += saleTotal
        dayData.dailyReceivedRevenue += saleTotal

        if (!dayData.paymentMethods[paymentMethod]) {
          dayData.paymentMethods[paymentMethod] = {
            totalAmount: 0,
            appointmentCount: 0
          }
        }
        dayData.paymentMethods[paymentMethod].totalAmount += saleTotal
        dayData.paymentMethods[paymentMethod].appointmentCount += 1

        totalProductSales += 1
        totalProductSalesRevenue += saleTotal
        totalReceivedRevenue += saleTotal

        if (PAYMENT_METHODS.includes(paymentMethod as any)) {
          totalPaymentMethods[paymentMethod as keyof typeof totalPaymentMethods] += saleTotal
        } else {
          totalPaymentMethods['Outro'] += saleTotal
        }
      })

      const sortedDailySummary = Array.from(dailyData.values()).sort((a, b) =>
        toDate(b.date).getTime() - toDate(a.date).getTime()
      )

      const totalMonthlyRevenue = totalReceivedRevenue + totalPendingRevenue
      setDailySummary(sortedDailySummary)
      setMonthlyTotal({
        totalAppointments,
        totalReceivedRevenue,
        totalPendingRevenue,
        totalMonthlyRevenue,
        totalProductSales,
        totalProductSalesRevenue,
        paymentMethods: totalPaymentMethods
      })

    } catch (error: any) {
      console.error('Erro ao buscar dados de faturamento:', error)
      setErrorMessage('Erro ao carregar dados de faturamento: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchRevenueSummary()
  }, [selectedMonth, selectedYear, user])

  const formatDate = (dateString: string) => {
    const date = toDate(dateString)
    return {
      short: date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
      full: date.toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        weekday: 'short'
      })
    }
  }

  const getMonthName = (month: number) => {
    const months = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ]
    return months[month - 1]
  }

  const currentYear = new Date().getFullYear()
  const yearOptions = Array.from({ length: 3 }, (_, i) => currentYear - i)

  const toggleDayExpansion = (date: string) => {
    setExpandedDays(prev =>
      prev.includes(date)
        ? prev.filter(d => d !== date)
        : [...prev, date]
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">{t('cashier.title')}</h1>
        <p className="mt-2 text-gray-600">{t('cashier.subtitle')}</p>
      </div>

      {/* Month/Year Filter */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <Filter className="h-5 w-5 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">{t('actions.filter')}:</span>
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

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {errorMessage}
        </div>
      )}

      {/* Monthly Summary Cards */}
      {monthlyTotal && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6">
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{t('cashier.monthlyAppointments')}</p>
                <p className="text-2xl font-bold text-gray-900 mt-2">{monthlyTotal.totalAppointments}</p>
              </div>
              <div className="bg-blue-50 p-3 rounded-lg">
                <Calendar className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{t('cashier.monthlyRevenue')}</p>
                <p className="text-2xl font-bold text-gray-900 mt-2">{formatCurrency(monthlyTotal.totalMonthlyRevenue)}</p>
              </div>
              <div className="bg-green-50 p-3 rounded-lg">
                <DollarSign className="h-6 w-6 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{t('cashier.receivedValue')}</p>
                <p className="text-2xl font-bold text-gray-900 mt-2">
                  {formatCurrency(monthlyTotal.totalReceivedRevenue)}
                </p>
              </div>
              <div className="bg-blue-50 p-3 rounded-lg">
                <DollarSign className="h-6 w-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">{t('cashier.pendingValue')}</p>
                <p className="text-2xl font-bold text-gray-900 mt-2">{formatCurrency(monthlyTotal.totalPendingRevenue)}</p>
              </div>
              <div className="bg-orange-50 p-3 rounded-lg">
                <TrendingUp className="h-6 w-6 text-orange-600" />
              </div>
            </div>
            <div className="mt-2">
              <p className="text-xs text-gray-500">Serviços finalizados não recebidos</p>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Vendas de Produtos</p>
                <p className="text-2xl font-bold text-gray-900 mt-2">{formatCurrency(monthlyTotal.totalProductSalesRevenue)}</p>
              </div>
              <div className="bg-violet-50 p-3 rounded-lg">
                <ShoppingBag className="h-6 w-6 text-violet-600" />
              </div>
            </div>
            <div className="mt-2">
              <p className="text-xs text-gray-500">{monthlyTotal.totalProductSales} venda{monthlyTotal.totalProductSales !== 1 ? 's' : ''} de produtos</p>
            </div>
          </div>
        </div>
      )}

      {/* Daily Revenue Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">{t('cashier.dailySummary')}</h3>
          <p className="text-sm text-gray-500 mt-1">Clique em um dia para ver detalhes das formas de pagamento</p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-3 text-gray-600">{t('actions.loading')}...</span>
          </div>
        ) : dailySummary.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-8">
              <Calendar className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum faturamento encontrado</h3>
              <p className="text-gray-500">
                Não há agendamentos finalizados para {getMonthName(selectedMonth)} de {selectedYear}.
              </p>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            <div className="hidden md:block bg-gray-50 px-6 py-3">
              <div className="grid grid-cols-5 gap-4 text-xs font-medium text-gray-500 uppercase tracking-wider">
                <div className="text-left">{t('common.date')}</div>
                <div className="text-right">Faturamento do Dia</div>
                <div className="text-right">Total Recebido</div>
                <div className="text-right">Total Pendente</div>
                <div className="text-center">{t('common.details')}</div>
              </div>
            </div>

            {dailySummary.map((day) => {
              const isExpanded = expandedDays.includes(day.date)
              const dateFormatted = formatDate(day.date)

              return (
                <div key={day.date}>
                  <div
                    className="px-4 md:px-6 py-4 hover:bg-gray-50 cursor-pointer transition-colors"
                    onClick={() => toggleDayExpansion(day.date)}
                  >
                    <div className="md:hidden space-y-3">
                      <div className="flex items-start justify-between">
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {dateFormatted.full}
                          </div>
                          <div className="text-xs text-gray-500 mt-1">
                            {day.appointmentCount} agendamento{day.appointmentCount !== 1 ? 's' : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors flex-shrink-0 ml-2"
                        >
                          Ver detalhes
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-gray-50 rounded-lg p-3">
                          <div className="text-xs text-gray-600 mb-1">Faturamento</div>
                          <div className="text-sm font-semibold text-gray-900">
                            {formatCurrency(day.dailyTotalRevenue)}
                          </div>
                        </div>

                        <div className="bg-green-50 rounded-lg p-3">
                          <div className="text-xs text-green-700 mb-1">Recebido</div>
                          <div className="text-sm font-semibold text-green-700">
                            {formatCurrency(day.dailyReceivedRevenue)}
                          </div>
                        </div>

                        <div className="bg-orange-50 rounded-lg p-3 col-span-2">
                          <div className="text-xs text-orange-700 mb-1">Pendente</div>
                          <div className="text-sm font-semibold text-orange-700">
                            {formatCurrency(day.dailyPendingRevenue)}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="hidden md:grid grid-cols-5 gap-4 items-center">
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {dateFormatted.full}
                        </div>
                        <div className="text-xs text-gray-500">
                          {day.appointmentCount} agendamento{day.appointmentCount !== 1 ? 's' : ''}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-medium text-gray-900">
                          {formatCurrency(day.dailyTotalRevenue)}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-medium text-green-600">
                          {formatCurrency(day.dailyReceivedRevenue)}
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-sm font-medium text-orange-600">
                          {formatCurrency(day.dailyPendingRevenue)}
                        </div>
                      </div>

                      <div className="text-center">
                        <button
                          type="button"
                          className="text-xs text-blue-600 hover:text-blue-800 font-medium transition-colors"
                        >
                          Ver detalhes
                        </button>
                      </div>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-6 py-4 bg-gray-50 border-t border-gray-100">
                      <h4 className="text-sm font-medium text-gray-900 mb-3">
                        Detalhes das Formas de Pagamento - {dateFormatted.short}
                      </h4>

                      {Object.keys(day.paymentMethods).length === 0 ? (
                        <p className="text-sm text-gray-500">Nenhuma forma de pagamento registrada</p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                          {Object.entries(day.paymentMethods).map(([method, data]) => (
                            <div key={method} className="bg-white p-3 rounded-lg border border-gray-200">
                              <div className="flex items-center justify-between mb-2">
                                <span className="text-sm font-medium text-gray-700">{method}</span>
                                <span className="text-xs text-gray-500">
                                  {data.appointmentCount} agendamento{data.appointmentCount !== 1 ? 's' : ''}
                                </span>
                              </div>
                              <div className="text-lg font-semibold text-gray-900">
                                {formatCurrency(data.totalAmount)}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )
            })}

            {monthlyTotal && (
              <div className="bg-gray-100 px-4 md:px-6 py-4 border-t-2 border-gray-300">
                <div className="md:hidden space-y-3">
                  <div className="flex items-center space-x-2 text-sm font-semibold text-gray-900 mb-3">
                    <TrendingUp className="h-4 w-4" />
                    <span>{t('cashier.totalMonth')}</span>
                    <span className="text-xs font-normal text-gray-500">
                      ({monthlyTotal.totalAppointments} agendamentos)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white rounded-lg p-3 border border-gray-200">
                      <div className="text-xs text-gray-600 mb-1">Faturamento</div>
                      <div className="text-base font-bold text-gray-900">
                        {formatCurrency(monthlyTotal.totalMonthlyRevenue)}
                      </div>
                    </div>

                    <div className="bg-white rounded-lg p-3 border border-green-200">
                      <div className="text-xs text-green-700 mb-1">Recebido</div>
                      <div className="text-base font-bold text-green-600">
                        {formatCurrency(monthlyTotal.totalReceivedRevenue)}
                      </div>
                    </div>

                    <div className="bg-white rounded-lg p-3 border border-orange-200 col-span-2">
                      <div className="text-xs text-orange-700 mb-1">Pendente</div>
                      <div className="text-base font-bold text-orange-600">
                        {formatCurrency(monthlyTotal.totalPendingRevenue)}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="hidden md:grid grid-cols-5 gap-4 items-center font-semibold">
                  <div className="flex items-center space-x-2 text-sm text-gray-900">
                    <TrendingUp className="h-4 w-4" />
                    <span>{t('cashier.totalMonth')}</span>
                    <span className="text-xs font-normal text-gray-500">
                      ({monthlyTotal.totalAppointments} agendamentos)
                    </span>
                  </div>

                  <div className="text-right text-sm font-bold text-gray-900">
                    {formatCurrency(monthlyTotal.totalMonthlyRevenue)}
                  </div>

                  <div className="text-right text-sm font-bold text-green-600">
                    {formatCurrency(monthlyTotal.totalReceivedRevenue)}
                  </div>

                  <div className="text-right text-sm font-bold text-orange-600">
                    {formatCurrency(monthlyTotal.totalPendingRevenue)}
                  </div>

                  <div className="text-center">
                    <span className="text-xs text-gray-500">-</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}