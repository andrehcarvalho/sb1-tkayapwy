import React, { useState, useEffect } from 'react'
import { X, Calendar, Package, TrendingDown, TrendingUp, ShoppingCart, AlertTriangle, FileText } from 'lucide-react'
import { Button } from '../ui/Button'
import { supabase } from '../../lib/supabase'
import { formatLocalDate, toDate } from '../../utils/timeUtils'
import { formatCurrency, safeNumber } from '../../utils/numberUtils'
import { formatStockDisplay, type ProductInventoryInfo } from '../../utils/unitConversions'

interface StockMovement {
  id: string
  quantity_changed: number
  movement_type: string
  movement_date: string
  created_at: string
}

interface PurchaseBatchConsumption {
  id: string
  sale_id: string
  purchase_id: string
  quantity_consumed_base: number
  unit_cost: number
  created_at: string
  sales?: {
    id: string
    created_at: string
    total: number
    status: string
  }
  product_purchases?: {
    purchase_date: string
    supplier: string
  }
}

interface ProductPurchase {
  id: string
  purchase_date: string
  quantity_purchased: number
  quantity_purchased_base: number
  quantity_remaining_base: number
  unit_cost: number
  total_value: number
  supplier: string | null
  purchase_unit: string | null
}

interface Sale {
  id: string
  total: number
  status: string
  created_at: string
  sale_items?: {
    id: string
    quantity: number
    sold_unit: string
    unit_price: number
    cost_price: number | null
  }[]
}

interface Product {
  id: string
  name: string
  base_unit: 'g' | 'ml' | 'un'
  unit_size_in_base: number | null
  display_unit_label: string | null
  stock_quantity_base: number
  product_type: 'internal' | 'resale'
}

interface ProductStockAuditProps {
  isOpen: boolean
  onClose: () => void
  product: Product | null
  userId: string
  country: string
}

export const ProductStockAudit: React.FC<ProductStockAuditProps> = ({
  isOpen,
  onClose,
  product,
  userId,
  country
}) => {
  const [activeTab, setActiveTab] = useState<'movements' | 'fifo' | 'reconciliation'>('movements')
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([])
  const [batchConsumptions, setBatchConsumptions] = useState<PurchaseBatchConsumption[]>([])
  const [purchases, setPurchases] = useState<ProductPurchase[]>([])
  const [sales, setSales] = useState<Sale[]>([])
  const [otherMovements, setOtherMovements] = useState<StockMovement[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (isOpen && product) {
      fetchAuditData()
    }
  }, [isOpen, product, activeTab])

  const fetchAuditData = async () => {
    if (!product) return

    setLoading(true)
    setError('')

    try {
      if (activeTab === 'movements') {
        await fetchStockMovements()
      } else if (activeTab === 'fifo' && product.product_type === 'resale') {
        await fetchFIFOData()
      } else if (activeTab === 'reconciliation') {
        await fetchReconciliationData()
      }
    } catch (err: any) {
      console.error('Erro ao carregar dados de auditoria:', err)
      setError('Erro ao carregar dados: ' + err.message)
    } finally {
      setLoading(false)
    }
  }

  const formatSaleIdentifier = (sales?: { id: string; created_at: string } | null): string => {
    if (!sales) return '-'
    return `#${sales.id.substring(0, 8).toUpperCase()}`
  }

  const fetchStockMovements = async () => {
    if (!product) return

    const { data, error } = await supabase
      .from('stock_movements')
      .select('*')
      .eq('user_id', userId)
      .eq('product_id', product.id)
      .order('movement_date', { ascending: false })
      .limit(100)

    if (error) throw error
    setStockMovements(data || [])
  }

  const fetchFIFOData = async () => {
    if (!product) return

    const [consumptionsResult, purchasesResult] = await Promise.all([
      supabase
        .from('purchase_batch_consumption')
        .select(`
          *,
          sales:sale_id (
            id,
            created_at,
            total,
            status
          ),
          product_purchases:purchase_id (
            purchase_date,
            supplier
          )
        `)
        .eq('user_id', userId)
        .eq('product_id', product.id)
        .order('created_at', { ascending: false })
        .limit(50),

      supabase
        .from('product_purchases')
        .select('*')
        .eq('user_id', userId)
        .eq('product_id', product.id)
        .order('purchase_date', { ascending: false })
    ])

    if (consumptionsResult.error) throw consumptionsResult.error
    if (purchasesResult.error) throw purchasesResult.error

    setBatchConsumptions(consumptionsResult.data || [])
    setPurchases(purchasesResult.data || [])
  }

  const fetchReconciliationData = async () => {
    if (!product) return

    const [purchasesResult, salesResult, adjustmentsResult] = await Promise.all([
      supabase
        .from('product_purchases')
        .select('*')
        .eq('user_id', userId)
        .eq('product_id', product.id)
        .order('purchase_date', { ascending: true }),

      supabase
        .from('sales')
        .select(`
          *,
          sale_items!inner (
            id,
            quantity,
            sold_unit,
            unit_price,
            cost_price
          )
        `)
        .eq('user_id', userId)
        .eq('sale_items.product_id', product.id)
        .eq('status', 'finalized')
        .order('created_at', { ascending: true }),

      supabase
        .from('stock_movements')
        .select('*')
        .eq('user_id', userId)
        .eq('product_id', product.id)
        .in('movement_type', ['adjustment', 'deduction', 'consumption'])
        .order('movement_date', { ascending: true })
    ])

    if (purchasesResult.error) throw purchasesResult.error
    if (salesResult.error) throw salesResult.error
    if (adjustmentsResult.error) throw adjustmentsResult.error

    setPurchases(purchasesResult.data || [])
    setSales(salesResult.data || [])
    setOtherMovements(adjustmentsResult.data || [])
  }

  const formatDate = (dateString: string) => {
    if (!dateString) return '-'
    return toDate(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatPrice = (price: number) => {
    return formatCurrency(price, country || 'BR')
  }

  const getMovementTypeIcon = (type: string) => {
    switch (type) {
      case 'sale':
        return <ShoppingCart className="h-4 w-4 text-red-500" />
      case 'purchase':
        return <Package className="h-4 w-4 text-green-500" />
      case 'adjustment':
        return <AlertTriangle className="h-4 w-4 text-yellow-500" />
      case 'deduction':
        return <TrendingDown className="h-4 w-4 text-red-500" />
      case 'consumption':
        return <TrendingDown className="h-4 w-4 text-orange-500" />
      default:
        return <FileText className="h-4 w-4 text-gray-500" />
    }
  }

  const getMovementTypeName = (type: string) => {
    const types: Record<string, string> = {
      sale: 'Venda',
      purchase: 'Compra',
      adjustment: 'Ajuste Manual',
      deduction: 'Dedução',
      consumption: 'Consumo'
    }
    return types[type] || type
  }

  const convertToBaseUnit = (quantity: number, soldUnit: string): number => {
    if (!product) return quantity

    if (soldUnit === product.base_unit) {
      return quantity
    }

    if (product.unit_size_in_base && soldUnit === product.display_unit_label) {
      return quantity * product.unit_size_in_base
    }

    return quantity
  }

  const calculateReconciliation = () => {
    if (!product) return null

    const totalPurchased = purchases.reduce((sum, p) => sum + safeNumber(p.quantity_purchased_base), 0)
    const totalRemaining = purchases.reduce((sum, p) => sum + safeNumber(p.quantity_remaining_base), 0)

    const totalSold = sales.reduce((sum, sale) => {
      const saleItemsTotal = (sale.sale_items || []).reduce((itemSum, item) => {
        const quantityInBase = convertToBaseUnit(safeNumber(item.quantity), item.sold_unit)
        return itemSum + quantityInBase
      }, 0)
      return sum + saleItemsTotal
    }, 0)

    const totalOtherMovements = otherMovements.reduce((sum, mov) => sum + safeNumber(mov.quantity_changed), 0)

    const currentStock = product.stock_quantity_base
    const calculatedStock = totalRemaining + totalOtherMovements

    return {
      totalPurchased,
      totalSold,
      totalRemaining,
      totalOtherMovements,
      currentStock,
      calculatedStock,
      difference: currentStock - calculatedStock
    }
  }

  if (!isOpen || !product) return null

  const reconciliation = activeTab === 'reconciliation' ? calculateReconciliation() : null

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[120]">
      <div className="bg-white rounded-xl shadow-xl max-w-[95%] sm:max-w-2xl md:max-w-3xl lg:max-w-4xl xl:max-w-5xl 2xl:max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Auditoria de Estoque</h2>
            <p className="text-sm text-gray-600 mt-1">
              Produto: <span className="font-semibold">{product.name}</span> •
              Tipo: <span className="font-semibold">{product.product_type === 'resale' ? 'Revenda' : 'Uso Interno'}</span>
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="h-6 w-6" />
          </button>
        </div>

        <div className="border-b border-gray-200">
          <nav className="flex space-x-8 px-6" aria-label="Tabs">
            <button
              onClick={() => setActiveTab('movements')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'movements'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Movimentações
            </button>
            {product.product_type === 'resale' && (
              <button
                onClick={() => setActiveTab('fifo')}
                className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === 'fifo'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Rastreamento FIFO
              </button>
            )}
            <button
              onClick={() => setActiveTab('reconciliation')}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                activeTab === 'reconciliation'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              Reconciliação
            </button>
          </nav>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-3 text-gray-600">Carregando...</span>
            </div>
          ) : error ? (
            <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
              {error}
            </div>
          ) : (
            <>
              {activeTab === 'movements' && (
                <div>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Histórico de Movimentações ({stockMovements.length})
                  </h3>
                  {stockMovements.length === 0 ? (
                    <div className="text-center py-8 text-gray-500">
                      Nenhuma movimentação registrada para este produto
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tipo</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Quantidade</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Impacto</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-gray-200">
                          {stockMovements.map((movement) => (
                            <tr key={movement.id} className="hover:bg-gray-50">
                              <td className="px-4 py-3 whitespace-nowrap">
                                <div className="flex items-center space-x-2">
                                  {getMovementTypeIcon(movement.movement_type)}
                                  <span className="text-sm text-gray-900">
                                    {getMovementTypeName(movement.movement_type)}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                                {formatDate(movement.movement_date)}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-right">
                                <span className={`text-sm font-medium ${
                                  movement.quantity_changed > 0 ? 'text-green-600' : 'text-red-600'
                                }`}>
                                  {movement.quantity_changed > 0 ? '+' : ''}{safeNumber(movement.quantity_changed).toLocaleString('pt-BR')} {product.base_unit}
                                </span>
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap">
                                {movement.quantity_changed > 0 ? (
                                  <div className="flex items-center space-x-1 text-green-600">
                                    <TrendingUp className="h-4 w-4" />
                                    <span className="text-xs">Entrada</span>
                                  </div>
                                ) : (
                                  <div className="flex items-center space-x-1 text-red-600">
                                    <TrendingDown className="h-4 w-4" />
                                    <span className="text-xs">Saída</span>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'fifo' && product.product_type === 'resale' && (
                <div className="space-y-6">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">
                      Lotes de Compra ({purchases.length})
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200 bg-white rounded-lg">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data Compra</th>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Fornecedor</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Qtd Comprada</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Qtd Restante</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">% Consumido</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Custo Unit.</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {purchases.map((purchase) => {
                            const percentConsumed = ((purchase.quantity_purchased_base - purchase.quantity_remaining_base) / purchase.quantity_purchased_base) * 100
                            const isFullyConsumed = purchase.quantity_remaining_base <= 0

                            return (
                              <tr key={purchase.id} className={isFullyConsumed ? 'bg-gray-50' : 'bg-green-50'}>
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                  {formatDate(purchase.purchase_date)}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                                  {purchase.supplier || '-'}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-right text-sm text-gray-900">
                                  {safeNumber(purchase.quantity_purchased_base).toLocaleString('pt-BR')} {product.base_unit}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-right">
                                  <span className={`text-sm font-medium ${
                                    isFullyConsumed ? 'text-gray-400' : 'text-green-600'
                                  }`}>
                                    {safeNumber(purchase.quantity_remaining_base).toLocaleString('pt-BR')} {product.base_unit}
                                  </span>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-right text-sm">
                                  <span className={`font-medium ${
                                    isFullyConsumed ? 'text-gray-400' : 'text-blue-600'
                                  }`}>
                                    {percentConsumed.toFixed(1)}%
                                  </span>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-right text-sm text-gray-900">
                                  {formatPrice(safeNumber(purchase.unit_cost))}
                                </td>
                              </tr>
                            )
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">
                      Consumo por Venda ({batchConsumptions.length})
                    </h3>
                    {batchConsumptions.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        Nenhum consumo FIFO registrado ainda
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200 bg-white rounded-lg">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Venda #</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data Compra</th>
                              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Qtd Consumida</th>
                              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Custo Unit.</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {batchConsumptions.map((consumption) => (
                              <tr key={consumption.id} className="hover:bg-gray-50">
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                  {formatDate(consumption.created_at)}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                                  {formatSaleIdentifier(consumption.sales)}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                                  {consumption.product_purchases?.purchase_date
                                    ? formatDate(consumption.product_purchases.purchase_date)
                                    : '-'}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium text-red-600">
                                  {safeNumber(consumption.quantity_consumed_base).toLocaleString('pt-BR')} {product.base_unit}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-right text-sm text-gray-900">
                                  {formatPrice(safeNumber(consumption.unit_cost))}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {activeTab === 'reconciliation' && reconciliation && (
                <div className="space-y-6">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">Resumo de Reconciliação</h3>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-sm text-gray-600">Total Comprado</p>
                        <p className="text-2xl font-bold text-gray-900">
                          {reconciliation.totalPurchased.toLocaleString('pt-BR')} {product.base_unit}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Total Vendido</p>
                        <p className="text-2xl font-bold text-red-600">
                          {reconciliation.totalSold.toLocaleString('pt-BR')} {product.base_unit}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Ajustes e Consumos (Agendamentos)</p>
                        <p className={`text-2xl font-bold ${
                          reconciliation.totalOtherMovements >= 0 ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {reconciliation.totalOtherMovements > 0 ? '+' : ''}{reconciliation.totalOtherMovements.toLocaleString('pt-BR')} {product.base_unit}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Estoque Calculado (Compras - Vendas + Ajustes)</p>
                        <p className="text-2xl font-bold text-blue-600">
                          {reconciliation.calculatedStock.toLocaleString('pt-BR')} {product.base_unit}
                        </p>
                      </div>
                      <div className="col-span-2">
                        <p className="text-sm text-gray-600">Estoque Atual no Sistema</p>
                        <p className="text-2xl font-bold text-green-600">
                          {reconciliation.currentStock.toLocaleString('pt-BR')} {product.base_unit}
                        </p>
                      </div>
                    </div>

                    {Math.abs(reconciliation.difference) > 0.01 && (
                      <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                        <div className="flex items-start space-x-2">
                          <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
                          <div>
                            <p className="text-sm font-semibold text-yellow-800">Discrepância Detectada</p>
                            <p className="text-sm text-yellow-700 mt-1">
                              Diferença de {Math.abs(reconciliation.difference).toLocaleString('pt-BR')} {product.base_unit}
                              {reconciliation.difference > 0 ? ' a mais' : ' a menos'} no estoque do sistema.
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {Math.abs(reconciliation.difference) <= 0.01 && (
                      <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-lg">
                        <p className="text-sm font-semibold text-green-800">✓ Estoque Reconciliado</p>
                        <p className="text-sm text-green-700 mt-1">
                          O estoque está correto! Todas as movimentações estão contabilizadas.
                        </p>
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">
                      Histórico de Compras ({purchases.length})
                    </h3>
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-gray-200 bg-white rounded-lg">
                        <thead className="bg-gray-50">
                          <tr>
                            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Quantidade</th>
                            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Valor Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                          {purchases.map((purchase) => (
                            <tr key={purchase.id} className="hover:bg-gray-50">
                              <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                {formatDate(purchase.purchase_date)}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-right text-sm text-gray-900">
                                +{safeNumber(purchase.quantity_purchased_base).toLocaleString('pt-BR')} {product.base_unit}
                              </td>
                              <td className="px-4 py-3 whitespace-nowrap text-right text-sm text-gray-900">
                                {formatPrice(safeNumber(purchase.total_value))}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">
                      Movimentações - Ajustes, Deduções e Consumos ({otherMovements.length})
                    </h3>
                    {otherMovements.length === 0 ? (
                      <div className="text-center py-8 text-gray-500 bg-white rounded-lg border border-gray-200">
                        Nenhuma movimentação registrada para este produto
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200 bg-white rounded-lg">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Quantidade</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tipo</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {otherMovements.map((movement) => (
                              <tr key={movement.id} className="hover:bg-gray-50">
                                <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                  {formatDate(movement.movement_date)}
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap text-right">
                                  <span className={`text-sm font-medium ${
                                    movement.quantity_changed >= 0 ? 'text-green-600' : 'text-red-600'
                                  }`}>
                                    {movement.quantity_changed > 0 ? '+' : ''}{safeNumber(movement.quantity_changed).toLocaleString('pt-BR')} {product.base_unit}
                                  </span>
                                </td>
                                <td className="px-4 py-3 whitespace-nowrap">
                                  <div className="flex items-center space-x-2">
                                    {getMovementTypeIcon(movement.movement_type)}
                                    <span className="text-sm text-gray-900">{getMovementTypeName(movement.movement_type)}</span>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold text-gray-900 mb-4">
                      Histórico de Vendas ({sales.length})
                    </h3>
                    {sales.length === 0 ? (
                      <div className="text-center py-8 text-gray-500">
                        Nenhuma venda registrada para este produto
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="min-w-full divide-y divide-gray-200 bg-white rounded-lg">
                          <thead className="bg-gray-50">
                            <tr>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Venda #</th>
                              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Quantidade</th>
                              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Valor Total da Venda</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {sales.map((sale) => {
                              const saleItemsForProduct = (sale.sale_items || [])
                              const totalQuantityBase = saleItemsForProduct.reduce((sum, item) => {
                                return sum + convertToBaseUnit(safeNumber(item.quantity), item.sold_unit)
                              }, 0)

                              return (
                                <tr key={sale.id} className="hover:bg-gray-50">
                                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                                    {formatDate(sale.created_at)}
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                                    #{sale.id.substring(0, 8).toUpperCase()}
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap text-right text-sm font-medium text-red-600">
                                    -{totalQuantityBase.toLocaleString('pt-BR')} {product.base_unit}
                                  </td>
                                  <td className="px-4 py-3 whitespace-nowrap text-right text-sm text-gray-900">
                                    {formatPrice(safeNumber(sale.total))}
                                  </td>
                                </tr>
                              )
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <div className="border-t border-gray-200 p-6 flex justify-end space-x-3">
          <Button onClick={onClose} variant="secondary">
            Fechar
          </Button>
        </div>
      </div>
    </div>
  )
}
