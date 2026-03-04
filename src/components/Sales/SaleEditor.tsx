import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { X, Save, Trash2, Plus, Minus, ShoppingCart, DollarSign, Tag, Calendar, User, AlertCircle, CheckCircle, CreditCard } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { ProductSearchInput } from '../Products/ProductSearchInput'
import { ClientSelectInput } from './ClientSelectInput'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { safeNumber, formatCurrency, formatForInput, toNumberOrNull } from '../../utils/numberUtils'
import { getAvailablePurchaseUnits, convertToBaseUnit, formatStockDisplay, type ProductInventoryInfo } from '../../utils/unitConversions'
import { useNavigate } from 'react-router-dom'

interface Product {
  id: string
  name: string
  description: string
  stock_quantity: number
  unit_of_measure: string
  base_unit: 'g' | 'ml' | 'un'
  unit_size_in_base: number | null
  display_unit_label: string | null
  stock_quantity_base: number
  min_stock: number | null
  price: number
  ativo: boolean
  product_type: 'internal' | 'resale'
  created_at: string
  updated_at: string
}

interface SaleItem {
  id?: string
  product_id: string
  quantity: number
  unit_price: number
  cost_price?: number // FIFO-calculated cost per unit (set by finalize_sale)
  sold_unit: 'g' | 'kg' | 'ml' | 'l' | 'un' | 'display_unit' // Unit in which the product was sold
  // UI-only fields for rendering (not sent to backend)
  product_base_unit?: string
  product_unit_size_in_base?: number | null
  product_display_unit_label?: string | null
}

interface Sale {
  id: string
  user_id: string
  appointment_id: string | null
  client_id: string | null
  status: 'open' | 'finalized' | 'cancelled'
  discount: number
  payment_method?: string | null
  payment_status?: string
  customer_name?: string | null
  customer_phone?: string | null
  created_at: string
  updated_at: string
}

interface Client {
  id: string
  name: string
  phone: string
  email: string
}

interface SaleEditorProps {
  mode: 'appointment' | 'walkin'
  appointmentId?: string
  existingSaleId?: string
}

const PAYMENT_METHODS = [
  'Dinheiro',
  'PIX',
  'Cartão de Débito',
  'Cartão de Crédito',
  'Transferência Bancária',
  'Mensalista (a receber)',
  'Outro'
] as const

const PAYMENT_STATUS = ['Pendente', 'Pago'] as const

export const SaleEditor: React.FC<SaleEditorProps> = ({ mode, appointmentId, existingSaleId }) => {
  const { t } = useTranslation('common')
  const { user, profile } = useAuth()
  const navigate = useNavigate()
  const creatingRef = useRef(false)

  const [sale, setSale] = useState<Sale | null>(null)
  const [saleItems, setSaleItems] = useState<SaleItem[]>([])
  const [productNamesMap, setProductNamesMap] = useState<Record<string, string>>({})
  const [discount, setDiscount] = useState<number>(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [isFinalizing, setIsFinalizing] = useState(false)
  const [isCancelling, setIsCancelling] = useState(false)
  const [appointmentDetails, setAppointmentDetails] = useState<any>(null)

  // Payment info states
  const [paymentMethod, setPaymentMethod] = useState<string>('')
  const [paymentStatus, setPaymentStatus] = useState<string>('Pendente')
  const [customerName, setCustomerName] = useState<string>('')
  const [customerPhone, setCustomerPhone] = useState<string>('')
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)

  const getSoldUnitForResale = (product: Product): SaleItem['sold_unit'] => {
    // If base unit is 'un', use 'un'
    if (product.base_unit === 'un') {
      return 'un'
    }
    // If display unit is configured, use it
    if (product.display_unit_label && product.unit_size_in_base && product.unit_size_in_base > 0) {
      return 'display_unit'
    }
    // Fallback to base unit
    return product.base_unit as SaleItem['sold_unit']
  }

  const formatSoldUnitDisplay = (item: SaleItem): string => {
    if (item.sold_unit === 'display_unit' && item.product_display_unit_label && item.product_unit_size_in_base) {
      return `Venda por: ${item.product_display_unit_label} (${item.product_unit_size_in_base} ${item.product_base_unit})`
    }
    return `Venda por: ${item.sold_unit}`
  }

  // Helper function to get quantity input step and min values
  const getQuantityInputProps = (soldUnit: SaleItem['sold_unit']) => {
    if (soldUnit === 'display_unit' || soldUnit === 'un') {
      return { step: 1, min: 1 }
    }
    return { step: 0.01, min: 0.01 }
  }

  const showMessage = (msg: string, type: 'success' | 'error') => {
    if (type === 'success') setSuccessMessage(msg)
    else setError(msg)
    setTimeout(() => {
      if (type === 'success') setSuccessMessage(null)
      else setError(null)
    }, 5000)
  }

  const checkItemCountInDB = async (): Promise<number> => {
    if (!sale) return 0
    const { count, error } = await supabase
      .from('sale_items')
      .select('*', { count: 'exact', head: true })
      .eq('sale_id', sale.id)

    if (error) throw error
    return count || 0
  }

  const persistSaleItems = async () => {
    if (!sale || !user) throw new Error('Sale or user not available')

    try {
      // Fetch current items from database
      const { data: currentDbItems, error: fetchError } = await supabase
        .from('sale_items')
        .select('id, product_id, quantity, sold_unit, unit_price')
        .eq('sale_id', sale.id)

      if (fetchError) throw fetchError

      const currentDbItemsMap = new Map(
        (currentDbItems || []).map(item => [item.product_id, item])
      )

      // Track which products are in the current state
      const currentProductIds = new Set(saleItems.map(item => item.product_id))

      // Delete items that are no longer in saleItems
      const itemsToDelete = (currentDbItems || []).filter(
        dbItem => !currentProductIds.has(dbItem.product_id)
      )

      for (const itemToDelete of itemsToDelete) {
        const { error: deleteError } = await supabase
          .from('sale_items')
          .delete()
          .eq('id', itemToDelete.id)
        if (deleteError) throw deleteError
      }

      // Upsert current sale items
      for (const item of saleItems) {
        const existingItem = currentDbItemsMap.get(item.product_id)
        
        const itemData = {
          sale_id: sale.id,
          product_id: item.product_id,
          quantity: item.quantity,
          unit_price: item.unit_price,
          sold_unit: item.sold_unit,
          total_price: item.quantity * item.unit_price
        }

        if (existingItem) {
          // Update if anything changed
          if (
            existingItem.quantity !== item.quantity ||
            existingItem.unit_price !== item.unit_price ||
            existingItem.sold_unit !== item.sold_unit
          ) {
            const { error: updateError } = await supabase
              .from('sale_items')
              .update(itemData)
              .eq('id', existingItem.id)
            if (updateError) throw updateError
          }
        } else {
          // Insert new item
          const { error: insertError } = await supabase
            .from('sale_items')
            .insert(itemData)
          if (insertError) throw insertError
        }
      }

      // Update discount in sale
      if (sale.discount !== discount) {
        const { error: discountError } = await supabase
          .from('sales')
          .update({ discount })
          .eq('id', sale.id)
        if (discountError) throw discountError
      }
    } catch (err: any) {
      console.error('Error persisting sale items:', err)
      throw new Error(`Erro ao salvar itens: ${err.message}`)
    }
  }

  const fetchOrCreateOpenSale = async (appointmentId: string) => {
    if (!user) throw new Error('User not authenticated')

    // First, try to find existing open sale
    const { data: existingSale, error: fetchError } = await supabase
      .from('sales')
      .select('id, status, discount, appointment_id, client_id, created_at, updated_at, user_id, payment_method, payment_status, customer_name, customer_phone')
      .eq('user_id', user.id)
      .eq('appointment_id', appointmentId)
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (fetchError) throw fetchError

    if (existingSale) {
      return existingSale
    }

    // Create new open sale for this appointment
    const { data: newSale, error: createError } = await supabase
      .from('sales')
      .insert({
        user_id: user.id,
        appointment_id: appointmentId,
        status: 'open',
        discount: 0,
        payment_status: 'Pendente'
      })
      .select()
      .single()

    if (createError) throw createError
    return newSale
  }

  const fetchSaleData = useCallback(async () => {
    if (!user) return
    if (creatingRef.current) return

    creatingRef.current = true
    setLoading(true)
    setError(null)

    try {
      let currentSale: Sale | null = null

      if (mode === 'appointment' && appointmentId) {
        // Fetch appointment details
        const { data: appointment, error: appointmentError } = await supabase
          .from('appointments')
          .select('id, client_id, client_name, date, start_time')
          .eq('id', appointmentId)
          .single()

        if (appointmentError) throw appointmentError
        setAppointmentDetails(appointment)

        // If appointment has a client, fetch client details
        if (appointment.client_id) {
          const { data: client, error: clientError } = await supabase
            .from('clients')
            .select('id, name, phone, email')
            .eq('id', appointment.client_id)
            .single()
          
          if (!clientError && client) {
            setSelectedClient(client)
          }
        }

        // Fetch or create sale for this appointment
        currentSale = await fetchOrCreateOpenSale(appointmentId)
      } else if (existingSaleId) {
        // Fetch existing sale by ID
        const { data: existingSale, error: fetchError } = await supabase
          .from('sales')
          .select('*')
          .eq('id', existingSaleId)
          .eq('user_id', user.id)
          .single()

        if (fetchError) throw fetchError
        currentSale = existingSale

        // Fetch client if linked
        if (existingSale.client_id) {
          const { data: client } = await supabase
            .from('clients')
            .select('id, name, phone, email')
            .eq('id', existingSale.client_id)
            .single()
          
          if (client) setSelectedClient(client)
        }
      } else {
        // Walk-in mode: Don't create sale automatically, wait for user to click "Save"
        currentSale = null
      }

      if (currentSale) {
        setSale(currentSale)
        setDiscount(currentSale.discount || 0)
        setPaymentMethod(currentSale.payment_method || '')
        setPaymentStatus(currentSale.payment_status || 'Pendente')
        setCustomerName(currentSale.customer_name || '')
        setCustomerPhone(currentSale.customer_phone || '')

        // Fetch sale items
        const { data: items, error: itemsError } = await supabase
          .from('sale_items')
          .select('id, product_id, quantity, unit_price, sold_unit')
          .eq('sale_id', currentSale.id)

        if (itemsError) throw itemsError

        // Fetch product details for all items
        if (items && items.length > 0) {
          const productIds = items.map(item => item.product_id)
          const { data: products, error: productsError } = await supabase
            .from('products')
            .select('id, name, base_unit, unit_size_in_base, display_unit_label')
            .in('id', productIds)

          if (productsError) throw productsError

          const productsMap = new Map(products?.map(p => [p.id, p]) || [])
          const namesMap: Record<string, string> = {}

          const enrichedItems = items.map(item => {
            const product = productsMap.get(item.product_id)
            if (product) namesMap[item.product_id] = product.name

            return {
              ...item,
              product_base_unit: product?.base_unit,
              product_unit_size_in_base: product?.unit_size_in_base,
              product_display_unit_label: product?.display_unit_label
            }
          })

          setSaleItems(enrichedItems)
          setProductNamesMap(namesMap)
        } else {
          setSaleItems([])
          setProductNamesMap({})
        }
      } else {
        // New sale: initialize with empty state
        setSale(null)
        setDiscount(0)
        setPaymentMethod('')
        setPaymentStatus('Pendente')
        setCustomerName('')
        setCustomerPhone('')
        setSaleItems([])
        setProductNamesMap({})
      }
    } catch (err: any) {
      console.error('Error fetching sale data:', err)
      setError(err.message || 'Failed to load sale data')
    } finally {
      setLoading(false)
      creatingRef.current = false
    }
  }, [user, mode, appointmentId, existingSaleId])

  useEffect(() => {
    fetchSaleData()
  }, [fetchSaleData])

  // Automatically set payment status to Pendente when Mensalista is selected
  useEffect(() => {
    if (paymentMethod === 'Mensalista (a receber)') {
      setPaymentStatus('Pendente')
    }
  }, [paymentMethod])

  // Automatically sync customer_name when a client is selected
  useEffect(() => {
    if (selectedClient) {
      setCustomerName(selectedClient.name)
    }
  }, [selectedClient])

  const handleProductSelect = async (product: Product) => {
    // Check if product already exists in sale items
    const existingItem = saleItems.find(item => item.product_id === product.id)
    if (existingItem) {
      showMessage('Produto já adicionado. Altere a quantidade se necessário.', 'error')
      return
    }

    // Store product name
    setProductNamesMap(prev => ({ ...prev, [product.id]: product.name }))

    // Determine sold_unit based on product configuration
    const soldUnit = getSoldUnitForResale(product)

    const newItem: SaleItem = {
      product_id: product.id,
      quantity: 1,
      unit_price: product.price,
      sold_unit: soldUnit,
      // UI-only fields for rendering
      product_base_unit: product.base_unit,
      product_unit_size_in_base: product.unit_size_in_base,
      product_display_unit_label: product.display_unit_label
    }
    setSaleItems(prevItems => [...prevItems, newItem])
  }

  const handleRemoveItem = (productId: string) => {
    setSaleItems(prevItems => prevItems.filter(item => item.product_id !== productId))
  }

  const handleQuantityChange = (productId: string, quantity: number) => {
    setSaleItems(prevItems =>
      prevItems.map(item =>
        item.product_id === productId ? { ...item, quantity: Math.max(0.01, quantity) } : item
      )
    )
  }

  const handleSaveSale = async () => {
    if (!user) return
    if (isSaving) return // Prevent double-click

    setIsSaving(true)
    setError(null)
    setSuccessMessage(null)

    try {
      // Validate: If Mensalista selected, must have client
      if (paymentMethod === 'Mensalista (a receber)' && !selectedClient) {
        throw new Error('Selecione um cliente para vendas mensalistas')
      }

      // If sale doesn't exist yet, create it first
      if (!sale) {
        const { data: newSale, error: createError } = await supabase
          .from('sales')
          .insert({
            user_id: user.id,
            appointment_id: appointmentId || null,
            client_id: selectedClient?.id || null,
            status: 'open',
            discount: discount || 0,
            payment_method: paymentMethod || null,
            payment_status: paymentStatus || 'Pendente',
            customer_name: customerName || null,
            customer_phone: customerPhone || null
          })
          .select()
          .single()

        if (createError) throw createError
        setSale(newSale)
        
        // Now persist items with the new sale ID
        const newSaleForPersist = newSale
        
        for (const item of saleItems) {
          const itemData = {
            sale_id: newSaleForPersist.id,
            product_id: item.product_id,
            quantity: item.quantity,
            unit_price: item.unit_price,
            sold_unit: item.sold_unit,
            total_price: item.quantity * item.unit_price
          }

          const { error: insertError } = await supabase
            .from('sale_items')
            .insert(itemData)
          if (insertError) throw insertError
        }
      } else {
        // Persist items for existing sale
        await persistSaleItems()
        
        // Update payment info and client
        const { error: updateError } = await supabase
          .from('sales')
          .update({
            client_id: selectedClient?.id || null,
            payment_method: paymentMethod || null,
            payment_status: paymentStatus || 'Pendente',
            customer_name: customerName || null,
            customer_phone: customerPhone || null
          })
          .eq('id', sale.id)
          
        if (updateError) throw updateError
      }

      showMessage('Venda salva com sucesso!', 'success')
    } catch (err: any) {
      console.error('Error saving sale:', err)
      showMessage(err.message || 'Erro ao salvar venda', 'error')
    } finally {
      setIsSaving(false)
    }
  }

  const handleFinalizeSale = async () => {
    if (!sale || !user) return
    if (isFinalizing) return // Prevent double-click

    // Validate payment method only if status is "Pago"
    if (paymentStatus === 'Pago' && !paymentMethod) {
      showMessage('Selecione o método de pagamento para vendas com status "Pago"', 'error')
      return
    }

    // Validate: If Mensalista selected, must have client
    if (paymentMethod === 'Mensalista (a receber)' && !selectedClient) {
      showMessage('Selecione um cliente para vendas mensalistas', 'error')
      return
    }

    setIsFinalizing(true)
    setError(null)
    setSuccessMessage(null)

    try {
      // Persist sale items first
      await persistSaleItems()
      
      // Update payment info and client before finalizing
      const { error: updateError } = await supabase
        .from('sales')
        .update({
          client_id: selectedClient?.id || null,
          payment_method: paymentMethod,
          payment_status: paymentStatus,
          customer_name: customerName || null,
          customer_phone: customerPhone || null
        })
        .eq('id', sale.id)
        
      if (updateError) throw updateError

      // Check item count in database again
      const dbItemCount = await checkItemCountInDB()
      if (dbItemCount === 0) {
        throw new Error('Não é possível finalizar uma venda sem itens. Adicione produtos primeiro.')
      }

      const { data, error: rpcError } = await supabase.rpc('finalize_sale', {
        p_user_id: user.id,
        p_sale_id: sale.id
      })

      if (rpcError) throw rpcError
      
      // Handle RPC response
      if (data && typeof data === 'object' && 'ok' in data) {
        if (!data.ok) {
          if (data.error === 'sale_has_no_items') {
            throw new Error('Não é possível finalizar uma venda sem itens. Adicione produtos primeiro.')
          }
          // Check for FIFO-related errors
          if (data.error && data.error.includes('Insufficient purchase inventory')) {
            throw new Error('Estoque insuficiente de compras. Verifique se o produto tem compras cadastradas.')
          }
          if (data.error && data.error.includes('FIFO cost calculation failed')) {
            throw new Error('Erro ao calcular custo do produto. Verifique o estoque de compras.')
          }
          throw new Error(data.error || 'Erro desconhecido ao finalizar venda')
        }
      }

      showMessage('Venda finalizada com sucesso!', 'success')
      
      // Navigate based on payment type
      if (paymentMethod === 'Mensalista (a receber)' && selectedClient) {
        setTimeout(() => navigate('/app/clientes'), 2000) // Navigate to clients page to see balance
      } else {
        setTimeout(() => navigate('/app/financeiro/receitas'), 2000)
      }
    } catch (err: any) {
      console.error('Error finalizing sale:', err)
      showMessage(err.message || 'Erro ao finalizar venda', 'error')
    } finally {
      setIsFinalizing(false)
    }
  }

  const handleCancelSale = async () => {
    if (!sale || !user) return
    if (isCancelling) return // Prevent double-click

    setIsCancelling(true)
    setError(null)
    setSuccessMessage(null)

    try {
      const { error: cancelError } = await supabase
        .from('sales')
        .update({ status: 'cancelled' })
        .eq('id', sale.id)

      if (cancelError) throw cancelError

      showMessage('Venda cancelada com sucesso!', 'success')
      
      if (mode === 'appointment' && appointmentId) {
        navigate(`/app/agenda`)
      } else {
        navigate('/app/financeiro/receitas')
      }
    } catch (err: any) {
      console.error('Error cancelling sale:', err)
      showMessage(err.message || 'Erro ao cancelar venda', 'error')
    } finally {
      setIsCancelling(false)
    }
  }

  const subtotal = saleItems.reduce((sum, item) => sum + (item.quantity * item.unit_price), 0)
  const total = Math.max(0, subtotal - (discount || 0))

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">{t('common.loading')}</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50 p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">
            {mode === 'appointment' ? t('agenda.ticket') : t('cashier.newSale')}
          </h1>
          {appointmentDetails && (
            <p className="mt-2 text-gray-600">
              {t('sales.linkedAppointment')}: {appointmentDetails.client_name} ({appointmentDetails.date} {appointmentDetails.start_time})
            </p>
          )}
          {!sale && saleItems.length > 0 && (
            <div className="mt-2 flex items-center space-x-2 text-orange-600">
              <AlertCircle className="h-4 w-4" />
              <span className="text-sm font-medium">Rascunho não salvo - Clique em "Salvar" para registrar a venda</span>
            </div>
          )}
        </div>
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Product Search */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">
              {t('products.title')}
            </h3>
            <ProductSearchInput
              allowedTypes={['resale']}
              onSelect={handleProductSelect}
              placeholder={t('products.searchPlaceholder')}
            />
          </div>

          {/* Sale Items Table */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">
                {t('sales.selectedProducts')}
              </h3>
            </div>

            {saleItems.length === 0 ? (
              <div className="p-8">
                <div className="text-center py-8">
                  <ShoppingCart className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    {t('sales.empty')}
                  </h3>
                  <p className="text-gray-500">
                    {t('products.searchPlaceholder')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('products.product')}
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('products.unit')}
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('sales.quantity')}
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('sales.unitPrice')}
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('sales.subtotalShort')}
                      </th>
                      <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                        {t('common.actions')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {saleItems.map((item, index) => (
                      <tr key={item.id || index} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center space-x-2">
                            <div className="text-sm font-medium text-gray-900 normal-case">{productNamesMap[item.product_id] || 'Produto não encontrado'}</div>
                            <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                              {t('products.resale')}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-600">
                            {formatSoldUnitDisplay(item)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <input
                            type="number"
                            value={item.quantity}
                            onChange={(e) => handleQuantityChange(item.product_id, parseFloat(e.target.value) || 0)}
                            className="w-20 px-2 py-1 border border-gray-300 rounded-md text-sm"
                            {...getQuantityInputProps(item.sold_unit)}
                          />
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">
                            {formatCurrency(item.unit_price, profile?.country || 'BR')}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <div className="text-sm font-semibold text-gray-900">
                            {formatCurrency(item.quantity * item.unit_price, profile?.country || 'BR')}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right">
                          <button
                            onClick={() => handleRemoveItem(item.product_id)}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Summary */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <DollarSign className="h-5 w-5 mr-2 text-green-600" />
              {t('sales.total')}
            </h3>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium text-gray-700">{t('sales.subtotal')}:</span>
                <span className="text-lg font-semibold text-gray-900">
                  {formatCurrency(subtotal, profile?.country || 'BR')}
                </span>
              </div>

              <Input
                label={t('sales.discount')}
                type="number"
                min="0"
                step="0.01"
                value={discount ?? ''}
                onChange={(e) => setDiscount(safeNumber(e.target.value))}
              />

              <div className="flex items-center justify-between border-t border-gray-200 pt-3">
                <span className="text-lg font-bold text-gray-900">{t('sales.total')}:</span>
                <span className="text-2xl font-bold text-green-600">
                  {formatCurrency(total, profile?.country || 'BR')}
                </span>
              </div>
            </div>
          </div>

          {/* Payment Information */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
              <CreditCard className="h-5 w-5 mr-2 text-blue-600" />
              Informações de Pagamento
            </h3>

            <div className="space-y-4">
              {/* Client Selection (only for walk-in) */}
              {mode === 'walkin' && (
                <ClientSelectInput
                  selectedClient={selectedClient}
                  onSelectClient={setSelectedClient}
                  disabled={false}
                />
              )}

              {/* Payment Method */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Método de Pagamento {paymentStatus === 'Pago' && <span className="text-red-500">*</span>}
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                    !paymentMethod && paymentStatus === 'Pago' ? 'border-red-300 bg-red-50' : 'border-gray-300'
                  }`}
                >
                  <option value="">Selecione...</option>
                  {PAYMENT_METHODS.map(method => (
                    <option key={method} value={method}>{method}</option>
                  ))}
                </select>
                {!paymentMethod && paymentStatus === 'Pago' && (
                  <p className="mt-1 text-xs text-red-600">Campo obrigatório para vendas com status "Pago"</p>
                )}
                {paymentMethod === 'Mensalista (a receber)' && !selectedClient && (
                  <p className="mt-1 text-xs text-red-600">Selecione um cliente acima</p>
                )}
              </div>

              {/* Payment Status */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Status do Pagamento
                </label>
                <div className="flex space-x-4">
                  {PAYMENT_STATUS.map(status => (
                    <label key={status} className="flex items-center">
                      <input
                        type="radio"
                        value={status}
                        checked={paymentStatus === status}
                        onChange={(e) => setPaymentStatus(e.target.value)}
                        disabled={paymentMethod === 'Mensalista (a receber)'}
                        className="mr-2"
                      />
                      <span className="text-sm text-gray-700">{status}</span>
                    </label>
                  ))}
                </div>
                {paymentMethod === 'Mensalista (a receber)' && (
                  <p className="mt-1 text-xs text-gray-500">
                    Status fixado em "Pendente" para mensalistas
                  </p>
                )}
              </div>

              {/* Customer Name/Phone for walk-in without client selection */}
              {mode === 'walkin' && !selectedClient && (
                <>
                  <Input
                    label="Nome do Cliente (Opcional)"
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Digite o nome do cliente"
                  />

                  <Input
                    label="Telefone (Opcional)"
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="(00) 00000-0000"
                  />
                </>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="space-y-3">
              <Button
                onClick={handleSaveSale}
                disabled={isSaving || saleItems.length === 0}
                className="w-full flex items-center justify-center space-x-2"
              >
                <Save className="h-4 w-4" />
                <span>{isSaving ? t('actions.saving') + '...' : t('actions.save')}</span>
              </Button>
              <Button
                onClick={handleFinalizeSale}
                disabled={isFinalizing || !sale || saleItems.length === 0 || (paymentStatus === 'Pago' && !paymentMethod) || (paymentMethod === 'Mensalista (a receber)' && !selectedClient)}
                className="w-full flex items-center justify-center space-x-2 bg-green-600 hover:bg-green-700"
              >
                <CheckCircle className="h-4 w-4" />
                <span>
                  {isFinalizing
                    ? 'Finalizando...'
                    : (!sale
                        ? 'Salve antes de finalizar'
                        : (saleItems.length === 0
                            ? 'Adicione itens para finalizar'
                            : ((paymentStatus === 'Pago' && !paymentMethod)
                                ? 'Selecione método de pagamento'
                                : ((paymentMethod === 'Mensalista (a receber)' && !selectedClient)
                                    ? 'Selecione um cliente'
                                    : t('sales.finish')))))}
                </span>
              </Button>
              <Button
                onClick={handleCancelSale}
                disabled={isCancelling || !sale}
                variant="danger"
                className="w-full flex items-center justify-center space-x-2"
              >
                <X className="h-4 w-4" />
                <span>{isCancelling ? t('actions.updating') + '...' : t('sales.cancelSale')}</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
