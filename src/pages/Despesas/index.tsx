import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowUpCircle, CreditCard, Calendar, DollarSign, Filter, ChevronDown, Package, Building, Hash, Clock, CheckCircle, AlertCircle, CreditCard as Edit, Save, X } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { ScrollableTableContainer } from '../../components/ui/ScrollableTableContainer'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { formatCurrency, safeNumber, formatForInput } from '../../utils/numberUtils'
import { formatLocalDate, toDate } from '../../utils/timeUtils'
import { useFinanceNotifications } from '../../hooks/useFinanceNotifications'

interface ProductPurchase {
  id: string
  purchase_date: string
  quantity_purchased: number
  unit_cost: number
  total_value: number
  payment_method: string
  payment_date: string | null
  payment_status: 'Pendente' | 'Pago'
  supplier: string | null
  due_date: string | null
  purchase_unit: string | null
  products: {
    name: string
    unit_of_measure: string
  } | null
}

interface Summary {
  pending: number
  overdue: number
  paid: number
}

type StatusFilter = 'Todos' | 'Pendente' | 'Pago'

export const ContasAPagar: React.FC = () => {
  const { t } = useTranslation('common')
  const { user, profile } = useAuth()
  const { invalidateNotifications } = useFinanceNotifications()
  const [purchases, setPurchases] = useState<ProductPurchase[]>([])
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Todos')
  const [dateFrom, setDateFrom] = useState<string>('')
  const [dateTo, setDateTo] = useState<string>('')
  const [summary, setSummary] = useState<Summary>({ pending: 0, overdue: 0, paid: 0 })
  const [editingDueDateId, setEditingDueDateId] = useState<string | null>(null)
  const [editingDueDate, setEditingDueDate] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string>('')
  const [successMessage, setSuccessMessage] = useState<string>('')

  const fetchPurchases = async () => {
    if (!user) return

    setLoading(true)
    setError('')

    try {
      let query = supabase
        .from('product_purchases')
        .select(`
          id,
          purchase_date,
          quantity_purchased,
          unit_cost,
          total_value,
          payment_method,
          payment_date,
          payment_status,
          supplier,
          due_date,
          purchase_unit,
          products:product_id (
            name,
            unit_of_measure
          )
        `)
        .eq('user_id', user.id)
        .order('purchase_date', { ascending: false })

      // Apply status filter
      if (statusFilter !== 'Todos') {
        query = query.eq('payment_status', statusFilter)
      }

      // Apply date range filter (on due_date)
      if (dateFrom) {
        query = query.gte('due_date', dateFrom)
      }
      if (dateTo) {
        query = query.lte('due_date', dateTo)
      }

      const { data, error: fetchError } = await query

      if (fetchError) throw fetchError

      setPurchases(data || [])
      calculateSummary(data || [])
    } catch (err: any) {
      console.error('Error fetching purchases:', err)
      setError('Erro ao carregar compras: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  const calculateSummary = (purchaseData: ProductPurchase[]) => {
    const today = formatLocalDate(new Date())
    
    const pending = purchaseData
      .filter(p => p.payment_status === 'Pendente')
      .reduce((sum, p) => sum + safeNumber(p.total_value), 0)
    
    const overdue = purchaseData
      .filter(p => p.payment_status === 'Pendente' && p.due_date && p.due_date < today)
      .reduce((sum, p) => sum + safeNumber(p.total_value), 0)
    
    const paid = purchaseData
      .filter(p => p.payment_status === 'Pago')
      .reduce((sum, p) => sum + safeNumber(p.total_value), 0)

    setSummary({ pending, overdue, paid })
  }

  useEffect(() => {
    fetchPurchases()
  }, [user, statusFilter, dateFrom, dateTo])

  const showMessage = (message: string, type: 'success' | 'error') => {
    if (type === 'success') {
      setSuccessMessage(message)
      setTimeout(() => setSuccessMessage(''), 3000)
    } else {
      setError(message)
      setTimeout(() => setError(''), 5000)
    }
  }

  const handleMarkAsPaid = async (purchaseId: string) => {
    try {
      const { error } = await supabase
        .from('product_purchases')
        .update({
          payment_status: 'Pago',
          payment_date: formatLocalDate(new Date())
        })
        .eq('id', purchaseId)
        .eq('user_id', user!.id)

      if (error) throw error

      showMessage('Compra marcada como paga com sucesso!', 'success')
      invalidateNotifications()
      fetchPurchases()
    } catch (err: any) {
      showMessage('Erro ao marcar como pago: ' + err.message, 'error')
    }
  }

  const handleRevertToPending = async (purchaseId: string) => {
    try {
      const { error } = await supabase
        .from('product_purchases')
        .update({
          payment_status: 'Pendente',
          payment_date: null
        })
        .eq('id', purchaseId)
        .eq('user_id', user!.id)

      if (error) throw error

      showMessage('Compra revertida para pendente com sucesso!', 'success')
      invalidateNotifications()
      fetchPurchases()
    } catch (err: any) {
      showMessage('Erro ao reverter para pendente: ' + err.message, 'error')
    }
  }

  const startEditingDueDate = (purchaseId: string, currentDueDate: string | null) => {
    setEditingDueDateId(purchaseId)
    setEditingDueDate(currentDueDate || '')
  }

  const cancelEditingDueDate = () => {
    setEditingDueDateId(null)
    setEditingDueDate('')
  }

  const saveEditingDueDate = async () => {
    if (!editingDueDateId) return

    try {
      const { error } = await supabase
        .from('product_purchases')
        .update({
          due_date: editingDueDate || null
        })
        .eq('id', editingDueDateId)
        .eq('user_id', user!.id)

      if (error) throw error

      showMessage('Data de vencimento atualizada com sucesso!', 'success')
      invalidateNotifications()
      setEditingDueDateId(null)
      setEditingDueDate('')
      fetchPurchases()
    } catch (err: any) {
      showMessage('Erro ao atualizar vencimento: ' + err.message, 'error')
    }
  }

  const applyQuickFilter = (filterType: 'overdue' | 'today' | 'next7Days' | 'thisMonth' | 'noDueDate') => {
    const today = new Date()
    const todayStr = formatLocalDate(today)

    switch (filterType) {
      case 'overdue':
        setStatusFilter('Pendente')
        setDateFrom('')
        setDateTo(formatLocalDate(new Date(today.getTime() - 24 * 60 * 60 * 1000)))
        break
      case 'today':
        setStatusFilter('Pendente')
        setDateFrom(todayStr)
        setDateTo(todayStr)
        break
      case 'next7Days':
        setStatusFilter('Pendente')
        setDateFrom(todayStr)
        setDateTo(formatLocalDate(new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000)))
        break
      case 'thisMonth':
        const firstDay = new Date(today.getFullYear(), today.getMonth(), 1)
        const lastDay = new Date(today.getFullYear(), today.getMonth() + 1, 0)
        setStatusFilter('Pendente')
        setDateFrom(formatLocalDate(firstDay))
        setDateTo(formatLocalDate(lastDay))
        break
      case 'noDueDate':
        setStatusFilter('Pendente')
        setDateFrom('')
        setDateTo('')
        // Note: This will need special handling in the query to filter for NULL due_date
        break
    }
  }

  const clearFilters = () => {
    setStatusFilter('Todos')
    setDateFrom('')
    setDateTo('')
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-'
    return toDate(dateString).toLocaleDateString('pt-BR')
  }

  const getDueDateStatus = (dueDate: string | null, paymentStatus: string) => {
    if (!dueDate) return 'noDueDate'
    if (paymentStatus === 'Pago') return 'paid'

    const today = formatLocalDate(new Date())
    if (dueDate < today) return 'overdue'
    if (dueDate === today) return 'dueToday'
    return 'future'
  }

  const getDueDateBadge = (dueDate: string | null, paymentStatus: string) => {
    const status = getDueDateStatus(dueDate, paymentStatus)
    
    switch (status) {
      case 'overdue':
        return 'bg-red-100 text-red-800'
      case 'dueToday':
        return 'bg-amber-100 text-amber-800'
      case 'noDueDate':
        return 'bg-gray-100 text-gray-800'
      case 'paid':
        return 'bg-green-100 text-green-800'
      default:
        return 'bg-blue-100 text-blue-800'
    }
  }

  const getDueDateLabel = (dueDate: string | null, paymentStatus: string) => {
    const status = getDueDateStatus(dueDate, paymentStatus)
    
    switch (status) {
      case 'overdue':
        return t('payables.status.overdue')
      case 'dueToday':
        return t('payables.status.dueToday')
      case 'noDueDate':
        return t('payables.status.noDueDate')
      default:
        return formatDate(dueDate)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">{t('payables.title')}</h1>
        <p className="mt-2 text-gray-600">{t('payables.subtitle')}</p>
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

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">{t('payables.summary.pending')}</p>
              <p className="text-2xl font-bold text-orange-600 mt-2">
                {formatCurrency(summary.pending, profile?.country || 'BR')}
              </p>
            </div>
            <div className="bg-orange-50 p-3 rounded-lg">
              <Clock className="h-6 w-6 text-orange-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">{t('payables.summary.overdue')}</p>
              <p className="text-2xl font-bold text-red-600 mt-2">
                {formatCurrency(summary.overdue, profile?.country || 'BR')}
              </p>
            </div>
            <div className="bg-red-50 p-3 rounded-lg">
              <AlertCircle className="h-6 w-6 text-red-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">{t('payables.summary.paid')}</p>
              <p className="text-2xl font-bold text-green-600 mt-2">
                {formatCurrency(summary.paid, profile?.country || 'BR')}
              </p>
            </div>
            <div className="bg-green-50 p-3 rounded-lg">
              <CheckCircle className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="space-y-4">
          <div className="flex items-center space-x-2 mb-4">
            <Filter className="h-5 w-5 text-gray-400" />
            <h3 className="text-lg font-medium text-gray-900">Filtros</h3>
          </div>

          {/* Status and Date Range Filters */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t('payables.filters.status')}
              </label>
              <div className="relative">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
                  className="appearance-none bg-white border border-gray-300 rounded-lg px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent w-full"
                >
                  <option value="Todos">{t('payables.filters.all')}</option>
                  <option value="Pendente">{t('payables.filters.pending')}</option>
                  <option value="Pago">{t('payables.filters.paid')}</option>
                </select>
                <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
              </div>
            </div>

            <Input
              label="De (Vencimento)"
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />

            <Input
              label="Até (Vencimento)"
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
          </div>

          {/* Quick Filter Buttons */}
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => applyQuickFilter('overdue')}
              className="flex items-center space-x-1"
            >
              <AlertCircle className="h-3 w-3 text-red-500" />
              <span>{t('payables.filters.overdue')}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => applyQuickFilter('today')}
              className="flex items-center space-x-1"
            >
              <Clock className="h-3 w-3 text-amber-500" />
              <span>{t('payables.filters.today')}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => applyQuickFilter('next7Days')}
              className="flex items-center space-x-1"
            >
              <Calendar className="h-3 w-3 text-blue-500" />
              <span>{t('payables.filters.next7Days')}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => applyQuickFilter('thisMonth')}
              className="flex items-center space-x-1"
            >
              <Calendar className="h-3 w-3 text-purple-500" />
              <span>{t('payables.filters.thisMonth')}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => applyQuickFilter('noDueDate')}
              className="flex items-center space-x-1"
            >
              <Hash className="h-3 w-3 text-gray-500" />
              <span>{t('payables.filters.noDueDate')}</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={clearFilters}
            >
              Limpar Filtros
            </Button>
          </div>
        </div>
      </div>

      {/* Purchases Table */}
      <div
        className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden"
        style={{
          display: 'flex',
          flexDirection: 'column',
          height: 'calc(100vh - 650px)',
          minHeight: '400px'
        }}
      >
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">
            Compras ({purchases.length})
          </h3>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <span className="ml-3 text-gray-600">{t('actions.loading')}...</span>
          </div>
        ) : purchases.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-12">
              <ArrowUpCircle className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">{t('payables.empty.title')}</h3>
              <p className="text-gray-500">
                {t('payables.empty.subtitle')}
              </p>
            </div>
          </div>
        ) : (
          <ScrollableTableContainer className="overflow-x-auto overflow-y-auto flex-1">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50 sticky top-0 z-20">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider sticky left-0 bg-gray-50 z-30 w-48">
                    {t('payables.table.purchaseDate')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider sticky left-48 bg-gray-50 z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] w-64">
                    {t('payables.table.product')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('payables.table.supplier')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('payables.table.quantity')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('payables.table.unitCost')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('payables.table.total')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('payables.table.dueDate')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('payables.table.status')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('payables.table.paymentDate')}
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('payables.table.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {purchases.map((purchase) => (
                  <tr key={purchase.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap sticky left-0 bg-white z-10 w-48">
                      <div className="flex items-center space-x-2">
                        <Calendar className="h-4 w-4 text-gray-400" />
                        <span className="text-sm text-gray-900">{formatDate(purchase.purchase_date)}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap sticky left-48 bg-white z-10 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] w-64">
                      <div className="flex items-center space-x-2">
                        <Package className="h-4 w-4 text-gray-400" />
                        <div>
                          <div className="text-sm font-medium text-gray-900">
                            {purchase.products?.name || 'Produto não encontrado'}
                          </div>
                          <div className="text-xs text-gray-500">
                            {purchase.purchase_unit || purchase.products?.unit_of_measure || 'un'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        <Building className="h-4 w-4 text-gray-400" />
                        <span className="text-sm text-gray-900">{purchase.supplier || '-'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-2">
                        <Hash className="h-4 w-4 text-gray-400" />
                        <span className="text-sm text-gray-900">
                          {safeNumber(purchase.quantity_purchased).toLocaleString('pt-BR')}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">
                        {formatCurrency(safeNumber(purchase.unit_cost), profile?.country || 'BR')}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {formatCurrency(safeNumber(purchase.total_value), profile?.country || 'BR')}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {editingDueDateId === purchase.id ? (
                        <div className="flex items-center space-x-2">
                          <Input
                            type="date"
                            value={editingDueDate}
                            onChange={(e) => setEditingDueDate(e.target.value)}
                            className="w-32"
                            min={purchase.purchase_date}
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={saveEditingDueDate}
                            className="flex items-center space-x-1"
                          >
                            <Save className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={cancelEditingDueDate}
                            className="flex items-center space-x-1"
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getDueDateBadge(purchase.due_date, purchase.payment_status)}`}>
                            {getDueDateLabel(purchase.due_date, purchase.payment_status)}
                          </span>
                          {purchase.payment_status === 'Pendente' && (
                            <button
                              onClick={() => startEditingDueDate(purchase.id, purchase.due_date)}
                              className="text-gray-400 hover:text-gray-600 transition-colors"
                              title="Editar vencimento"
                            >
                              <Edit className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        purchase.payment_status === 'Pago'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-orange-100 text-orange-800'
                      }`}>
                        {purchase.payment_status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900">{formatDate(purchase.payment_date)}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end space-x-2">
                        {purchase.payment_status === 'Pendente' ? (
                          <Button
                            variant="primary"
                            size="sm"
                            onClick={() => handleMarkAsPaid(purchase.id)}
                            className="flex items-center space-x-1"
                          >
                            <CheckCircle className="h-3 w-3" />
                            <span>{t('payables.actions.markAsPaid')}</span>
                          </Button>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleRevertToPending(purchase.id)}
                            className="flex items-center space-x-1"
                          >
                            <Clock className="h-3 w-3" />
                            <span>{t('payables.actions.revertToPending')}</span>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollableTableContainer>
        )}
      </div>
    </div>
  )
}