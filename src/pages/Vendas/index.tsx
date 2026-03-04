import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Filter, ChevronDown, Plus, ShoppingCart, ShoppingBag, Eye, Package } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { safeNumber, formatCurrency } from '../../utils/numberUtils'
import { formatLocalDate, toDate } from '../../utils/timeUtils'

interface Sale {
  id: string
  appointment_id: string | null
  subtotal: number
  total: number
  itemsCount: number
  discount: number
  status: 'open' | 'finalized' | 'cancelled'
  created_at: string
}

interface FinalizedSale {
  id: string
  closed_at: string
  total: number
  subtotal: number
  discount: number
  payment_method: string | null
  payment_status: string | null
  customer_name: string | null
  client_id: string | null
  itemsCount: number
  items: {
    product_name: string
    quantity: number
    unit_price: number
    total_price: number
    cost_price: number | null
  }[]
}

const PAYMENT_METHODS = ['Dinheiro', 'PIX', 'Cartão de Débito', 'Cartão de Crédito', 'Transferência Bancária', 'Outro'] as const

export const Vendas: React.FC = () => {
  const { t } = useTranslation('common')
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return now.getMonth() + 1
  })
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear())
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [openSales, setOpenSales] = useState<Sale[]>([])
  const [finalizedSales, setFinalizedSales] = useState<FinalizedSale[]>([])
  const [selectedSale, setSelectedSale] = useState<FinalizedSale | null>(null)
  const [showSaleDetails, setShowSaleDetails] = useState(false)
  const [isUpdatingPayment, setIsUpdatingPayment] = useState(false)
  const [showPaymentMethodModal, setShowPaymentMethodModal] = useState(false)
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState('')

  const handleOpenPaymentMethodModal = () => {
    setSelectedPaymentMethod(selectedSale?.payment_method || '')
    setShowPaymentMethodModal(true)
  }

  const handleConfirmPayment = async () => {
    if (!selectedSale || !user || !selectedPaymentMethod) return

    setIsUpdatingPayment(true)
    try {
      const { error } = await supabase
        .from('sales')
        .update({
          payment_status: 'Pago',
          payment_method: selectedPaymentMethod,
          updated_at: new Date().toISOString()
        })
        .eq('id', selectedSale.id)
        .eq('user_id', user.id)

      if (error) throw error

      await fetchFinalizedSales()

      setShowPaymentMethodModal(false)
      setShowSaleDetails(false)
      setSelectedSale(null)
      setSelectedPaymentMethod('')
    } catch (error: any) {
      console.error('Erro ao atualizar status de pagamento:', error)
      setErrorMessage('Erro ao marcar como pago: ' + error.message)
    } finally {
      setIsUpdatingPayment(false)
    }
  }

  const fetchOpenSales = async () => {
    if (!user) return

    try {
      const { data: sales, error } = await supabase
        .from('sales')
        .select('id, appointment_id, status, created_at, discount')
        .eq('user_id', user.id)
        .eq('status', 'open')
        .order('created_at', { ascending: false })

      if (error) throw error
      if (!sales || sales.length === 0) {
        setOpenSales([])
        return
      }

      const saleIds = sales.map(s => s.id)
      const { data: items, error: itemsError } = await supabase
        .from('sale_items')
        .select('sale_id, quantity, unit_price')
        .in('sale_id', saleIds)

      if (itemsError) throw itemsError

      const agg = new Map<string, { subtotal: number; itemsCount: number }>()
      saleIds.forEach(id => agg.set(id, { subtotal: 0, itemsCount: 0 }))

      ;(items || []).forEach(it => {
        const entry = agg.get(it.sale_id)
        if (entry) {
          const qty = Number(it.quantity) || 0
          const price = Number(it.unit_price) || 0
          entry.subtotal += qty * price
          entry.itemsCount += qty
        }
      })

      const enriched = sales.map(s => {
        const sub = agg.get(s.id)?.subtotal ?? 0
        const disc = Number(s.discount) || 0
        return {
          ...s,
          subtotal: sub,
          total: Math.max(0, sub - disc),
          itemsCount: agg.get(s.id)?.itemsCount ?? 0,
        }
      })

      setOpenSales(enriched)
    } catch (err: any) {
      console.error('Error fetching open sales:', err)
      setErrorMessage('Erro ao carregar vendas em aberto: ' + err.message)
    }
  }

  const fetchFinalizedSales = async () => {
    if (!user) return

    setLoading(true)
    try {
      const startDate = new Date(selectedYear, selectedMonth - 1, 1)
      const nextMonthStart = new Date(selectedYear, selectedMonth, 1)
      const startDateStr = formatLocalDate(startDate)
      const nextMonthStartStr = formatLocalDate(nextMonthStart)

      const { data: sales, error } = await supabase
        .from('sales')
        .select('id, closed_at, total, subtotal, discount, payment_method, payment_status, customer_name, client_id')
        .eq('user_id', user.id)
        .eq('status', 'finalized')
        .gte('closed_at', startDateStr)
        .lt('closed_at', nextMonthStartStr)
        .order('closed_at', { ascending: false })

      if (error) throw error
      if (!sales || sales.length === 0) {
        setFinalizedSales([])
        return
      }

      const saleIds = sales.map(s => s.id)
      const { data: items, error: itemsError } = await supabase
        .from('sale_items')
        .select('sale_id, product_id, products(name), quantity, unit_price, total_price, cost_price')
        .in('sale_id', saleIds)

      if (itemsError) throw itemsError

      const itemsBySale = new Map<string, any[]>()
      saleIds.forEach(id => itemsBySale.set(id, []))

      ;(items || []).forEach(item => {
        const saleItems = itemsBySale.get(item.sale_id)
        if (saleItems) {
          saleItems.push(item)
        }
      })

      const enriched: FinalizedSale[] = sales.map(s => {
        const saleItems = itemsBySale.get(s.id) || []
        return {
          id: s.id,
          closed_at: s.closed_at,
          total: safeNumber(s.total),
          subtotal: safeNumber(s.subtotal),
          discount: safeNumber(s.discount),
          payment_method: s.payment_method,
          payment_status: s.payment_status,
          customer_name: s.customer_name,
          client_id: s.client_id,
          itemsCount: saleItems.reduce((sum, item) => sum + safeNumber(item.quantity), 0),
          items: saleItems.map(item => ({
            product_name: item.products?.name || 'Produto excluído',
            quantity: safeNumber(item.quantity),
            unit_price: safeNumber(item.unit_price),
            total_price: safeNumber(item.total_price),
            cost_price: item.cost_price ? safeNumber(item.cost_price) : null
          }))
        }
      })

      setFinalizedSales(enriched)
    } catch (err: any) {
      console.error('Error fetching finalized sales:', err)
      setErrorMessage('Erro ao carregar histórico de vendas: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOpenSales()
  }, [user])

  useEffect(() => {
    fetchFinalizedSales()
  }, [selectedMonth, selectedYear, user])

  const handleResumeSale = (saleId: string) => {
    navigate(`/app/vendas/nova?saleId=${saleId}`)
  }

  const handleViewSaleDetails = (sale: FinalizedSale) => {
    setSelectedSale(sale)
    setShowSaleDetails(true)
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900">{t('sales.title')}</h1>
        <p className="mt-2 text-gray-600">{t('sales.subtitle')}</p>
      </div>

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {errorMessage}
        </div>
      )}

      {/* Open Sales Section */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-200 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">{t('sales.openSales')}</h3>
          <Button
            onClick={() => navigate('/app/vendas/nova')}
            className="flex items-center space-x-2"
          >
            <Plus className="h-4 w-4" />
            <span>{t('sales.newSale')}</span>
          </Button>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <span className="ml-3 text-gray-600">{t('actions.loading')}...</span>
          </div>
        ) : openSales.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-8">
              <ShoppingCart className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">{t('sales.noOpenSales')}</h3>
              <p className="text-gray-500 mb-6">
                {t('sales.noOpenSalesDescription')}
              </p>
              <Button onClick={() => navigate('/app/vendas/nova')}>
                {t('sales.newSale')}
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ID da Venda
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Agendamento Vinculado
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Valor Total
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {openSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {sale.id.substring(0, 8)}...
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {sale.appointment_id ? sale.appointment_id.substring(0, 8) + '...' : 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {formatCurrency(sale.total, profile?.country || 'BR')}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <Button size="sm" onClick={() => handleResumeSale(sale.id)}>
                        {t('sales.resume')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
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

      {/* Finalized Sales History */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-semibold text-gray-900">{t('sales.salesHistory')}</h3>
              <p className="text-sm text-gray-500 mt-1">{t('sales.salesHistorySubtitle')}</p>
            </div>
            <div className="flex items-center space-x-2 text-sm text-gray-600">
              <Package className="h-4 w-4" />
              <span>{finalizedSales.length} venda{finalizedSales.length !== 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <span className="ml-3 text-gray-600">{t('actions.loading')}...</span>
          </div>
        ) : finalizedSales.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-8">
              <ShoppingBag className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">{t('sales.noSalesHistory')}</h3>
              <p className="text-gray-500">
                Não há vendas de produtos finalizadas para {getMonthName(selectedMonth)} de {selectedYear}.
              </p>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Data/Hora
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('sales.products')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('sales.paymentMethod')}
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Valor Total
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {finalizedSales.map((sale) => {
                  const saleDate = sale.closed_at ? toDate(sale.closed_at) : null
                  const dateStr = saleDate ? saleDate.toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  }) : 'N/A'

                  return (
                    <tr key={sale.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {dateStr}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        <div className="flex items-center space-x-2">
                          <span className="font-medium">{sale.itemsCount}</span>
                          <span className="text-gray-500">
                            {sale.itemsCount === 1 ? 'produto' : 'produtos'}
                          </span>
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {sale.items.slice(0, 2).map(item => item.product_name).join(', ')}
                          {sale.items.length > 2 && ` +${sale.items.length - 2}`}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                          {sale.payment_method || 'Não informado'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-right font-semibold text-gray-900">
                        {formatCurrency(sale.total, profile?.country || 'BR')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <button
                          onClick={() => handleViewSaleDetails(sale)}
                          className="text-blue-600 hover:text-blue-900 flex items-center space-x-1 ml-auto"
                        >
                          <Eye className="h-4 w-4" />
                          <span>{t('sales.viewDetails')}</span>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Sale Details Modal */}
      {showSaleDetails && selectedSale && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-[95%] sm:max-w-xl md:max-w-2xl lg:max-w-3xl w-full max-h-[90vh] overflow-hidden">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{t('sales.saleDetails')}</h2>
                <p className="text-sm text-gray-500 mt-1">
                  {selectedSale.closed_at ? toDate(selectedSale.closed_at).toLocaleDateString('pt-BR', {
                    day: '2-digit',
                    month: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit'
                  }) : 'N/A'}
                </p>
                {selectedSale.customer_name && (
                  <p className="text-sm text-gray-700 mt-2 font-medium">
                    Cliente: {selectedSale.customer_name}
                  </p>
                )}
              </div>
              <button
                onClick={() => setShowSaleDetails(false)}
                className="text-gray-400 hover:text-gray-600 transition-colors"
              >
                ×
              </button>
            </div>

            <div className="p-6 overflow-y-auto max-h-[calc(90vh-200px)]">
              <div className="mb-6">
                <h3 className="text-lg font-semibold text-gray-900 mb-4">{t('sales.productsSold')}</h3>
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Produto</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Qtd</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Preço Unit.</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Custo Unit.</th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {selectedSale.items.map((item, index) => {
                        const profit = item.cost_price ? (item.unit_price - item.cost_price) * item.quantity : null
                        const profitMargin = item.cost_price && item.unit_price > 0
                          ? ((item.unit_price - item.cost_price) / item.unit_price * 100)
                          : null

                        return (
                          <tr key={index} className="hover:bg-gray-50">
                            <td className="px-4 py-3 text-sm text-gray-900">{item.product_name}</td>
                            <td className="px-4 py-3 text-sm text-right text-gray-900">{item.quantity}</td>
                            <td className="px-4 py-3 text-sm text-right text-gray-900">
                              {formatCurrency(item.unit_price, profile?.country || 'BR')}
                            </td>
                            <td className="px-4 py-3 text-sm text-right text-gray-600">
                              {item.cost_price ? formatCurrency(item.cost_price, profile?.country || 'BR') : '-'}
                            </td>
                            <td className="px-4 py-3 text-sm text-right font-semibold text-gray-900">
                              {formatCurrency(item.total_price, profile?.country || 'BR')}
                              {profit !== null && (
                                <div className="text-xs text-green-600 mt-1">
                                  Lucro: {formatCurrency(profit, profile?.country || 'BR')}
                                  {profitMargin !== null && ` (${profitMargin.toFixed(1)}%)`}
                                </div>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="space-y-3">
                <div className="flex justify-between items-center py-2 border-t border-gray-200">
                  <span className="text-sm font-medium text-gray-600">{t('sales.subtotal')}:</span>
                  <span className="text-lg font-semibold text-gray-900">
                    {formatCurrency(selectedSale.subtotal, profile?.country || 'BR')}
                  </span>
                </div>

                {selectedSale.discount > 0 && (
                  <div className="flex justify-between items-center py-2">
                    <span className="text-sm font-medium text-gray-600">{t('sales.discount')}:</span>
                    <span className="text-lg font-semibold text-red-600">
                      - {formatCurrency(selectedSale.discount, profile?.country || 'BR')}
                    </span>
                  </div>
                )}

                <div className="flex justify-between items-center py-3 border-t-2 border-gray-300">
                  <span className="text-base font-bold text-gray-900">{t('sales.total')}:</span>
                  <span className="text-2xl font-bold text-gray-900">
                    {formatCurrency(selectedSale.total, profile?.country || 'BR')}
                  </span>
                </div>

                {selectedSale.payment_method && (
                  <div className="flex justify-between items-center py-2 bg-gray-50 px-4 rounded-lg">
                    <span className="text-sm font-medium text-gray-600">{t('sales.paymentMethod')}:</span>
                    <span className="inline-flex px-3 py-1 text-sm font-medium rounded-full bg-blue-100 text-blue-800">
                      {selectedSale.payment_method}
                    </span>
                  </div>
                )}

                {selectedSale.payment_status && (
                  <div className="flex justify-between items-center py-2 bg-gray-50 px-4 rounded-lg">
                    <span className="text-sm font-medium text-gray-600">Status do Pagamento:</span>
                    <span className="text-sm font-medium text-gray-900">{selectedSale.payment_status}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50">
              <div className="flex items-center justify-end space-x-3">
                <Button
                  variant="outline"
                  onClick={() => setShowSaleDetails(false)}
                  disabled={isUpdatingPayment}
                >
                  {t('sales.close')}
                </Button>
                {selectedSale.payment_status === 'Pendente' && (
                  <Button
                    onClick={handleOpenPaymentMethodModal}
                    disabled={isUpdatingPayment}
                    className="bg-green-600 hover:bg-green-700"
                  >
                    {t('sales.markAsPaid')}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Payment Method Selection Modal */}
      {showPaymentMethodModal && selectedSale && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-[90%] sm:max-w-md w-full">
            <div className="p-6 border-b border-gray-200">
              <h2 className="text-xl font-bold text-gray-900">Selecionar Método de Pagamento</h2>
              <p className="text-sm text-gray-500 mt-1">
                Escolha como o pagamento foi recebido
              </p>
            </div>

            <div className="p-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Método de Pagamento <span className="text-red-500">*</span>
              </label>
              <select
                value={selectedPaymentMethod}
                onChange={(e) => setSelectedPaymentMethod(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-green-500"
              >
                <option value="">Selecione...</option>
                <option value="Dinheiro">Dinheiro</option>
                <option value="PIX">PIX</option>
                <option value="Cartão de Débito">Cartão de Débito</option>
                <option value="Cartão de Crédito">Cartão de Crédito</option>
                <option value="Transferência Bancária">Transferência Bancária</option>
                <option value="Outro">Outro</option>
              </select>
              {!selectedPaymentMethod && (
                <p className="mt-1 text-xs text-red-600">Selecione um método de pagamento</p>
              )}
            </div>

            <div className="p-6 border-t border-gray-200 bg-gray-50 flex items-center justify-end space-x-3">
              <Button
                variant="outline"
                onClick={() => {
                  setShowPaymentMethodModal(false)
                  setSelectedPaymentMethod('')
                }}
                disabled={isUpdatingPayment}
              >
                Cancelar
              </Button>
              <Button
                onClick={handleConfirmPayment}
                disabled={isUpdatingPayment || !selectedPaymentMethod}
                className="bg-green-600 hover:bg-green-700"
              >
                {isUpdatingPayment ? 'Confirmando...' : 'Confirmar Pagamento'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
