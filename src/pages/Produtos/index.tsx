import React, { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next';
import { Package, Plus, Edit, ToggleLeft, ToggleRight, DollarSign, Hash, ShoppingCart, ChevronDown, ChevronUp, Calendar, Building, Clock, FileText, Settings, X, HelpCircle, Search } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { ConfirmModal } from '../../components/ui/ConfirmModal'
import { ProductModal } from '../../components/Produtos/ProductModal'
import { ProductPurchaseModal } from '../../components/Produtos/ProductPurchaseModal'
import { ProductStockAudit } from '../../components/Produtos/ProductStockAudit'
import { ProductStockAdjustmentModal } from '../../components/Produtos/ProductStockAdjustmentModal'
import { PasswordConfirmModal } from '../../components/Common/PasswordConfirmModal'
import { ScrollableTableContainer } from '../../components/ui/ScrollableTableContainer'
import { Tooltip } from '../../components/ui/Tooltip'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { useToast } from '../../contexts/ToastContext'
import { useLocation } from 'react-router-dom';
import { safeNumber, formatCurrency } from '../../utils/numberUtils'
import { formatStockDisplay, type ProductInventoryInfo } from '../../utils/unitConversions'
import { formatLocalDate, toDate } from '../../utils/timeUtils'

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
  quantity_remaining_base: number
  quantity_purchased_base: number
}

interface Product {
  id: string
  name: string
  description: string
  stock_quantity: number // Legacy field (kept for backward compatibility)
  unit_of_measure: string // Legacy field (kept for backward compatibility)
  base_unit: 'g' | 'ml' | 'un'
  unit_size_in_base: number | null
  display_unit_label: string | null
  stock_quantity_base: number
  min_stock: number | null
  price: number
  ativo: boolean
  product_type: 'internal' | 'resale' // Add this
  created_at: string
  updated_at: string
}

export const Produtos: React.FC = () => {
  const { t } = useTranslation('common')
  const { user, profile } = useAuth()
  const { showSuccess, showError } = useToast()
  const location = useLocation();
  const [products, setProducts] = useState<Product[]>([])
  const [loading, setLoading] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false)
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false)
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [showPasswordConfirmModal, setShowPasswordConfirmModal] = useState(false)
  const [productToToggle, setProductToToggle] = useState<{ id: string; name: string; currentStatus: boolean } | null>(null)
  const [showPurchaseConfirmModal, setShowPurchaseConfirmModal] = useState(false)
  const [newlyCreatedProduct, setNewlyCreatedProduct] = useState<Product | null>(null)
  const [expandedProductId, setExpandedProductId] = useState<string | null>(null)
  const [purchaseHistory, setPurchaseHistory] = useState<Record<string, ProductPurchase[]>>({})
  const [loadingPurchases, setLoadingPurchases] = useState<Record<string, boolean>>({})
  const [searchQuery, setSearchQuery] = useState('')

  const fetchProducts = async () => {
    if (!user) return

    setLoading(true)
    try {
      const queryParams = new URLSearchParams(location.search);
      const currentFilterType = (queryParams.get('type') === 'resale' ? 'resale' : 'internal') as 'internal' | 'resale';

      const { data, error } = await supabase
        .from('products')
        .select(`
          id,
          name,
          description,
          stock_quantity,
          unit_of_measure,
          base_unit,
          unit_size_in_base,
          display_unit_label,
          stock_quantity_base,
          min_stock,
          price,
          ativo, 
          product_type,
          created_at,
          updated_at
        `)
        .eq('user_id', user.id)
        .eq('product_type', currentFilterType) // Apply filter here
        .order('created_at', { ascending: false })

      if (error) throw error

      setProducts(data || [])
    } catch (error: any) {
      console.error('Erro ao buscar produtos:', error)
      showError('Erro ao carregar produtos: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchProducts()
  }, [user, location.search]) // Depend on location.search

  const openModal = (product?: Product) => {
    setSelectedProduct(product || null)
    setIsModalOpen(true)
  }

  const openPurchaseModal = (product?: Product) => {
    setSelectedProduct(product || null)
    setIsPurchaseModalOpen(true)
  }

  const openAuditModal = (product: Product) => {
    setSelectedProduct(product)
    setIsAuditModalOpen(true)
  }

  const openAdjustmentModal = (product: Product) => {
    setSelectedProduct(product)
    setIsAdjustmentModalOpen(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setIsPurchaseModalOpen(false)
    setIsAuditModalOpen(false)
    setIsAdjustmentModalOpen(false)
    setSelectedProduct(null)
  }

  const handleSaveProduct = async (productData: Omit<Product, 'id' | 'created_at' | 'updated_at'>) => {
    if (!user) throw new Error('Usuário não autenticado')

    const productPayload = {
      user_id: user.id,
      name: productData.name,
      description: productData.description,
      stock_quantity: 0, // Legacy field
      unit_of_measure: productData.unit_of_measure || productData.base_unit, // Legacy field
      base_unit: productData.base_unit,
      unit_size_in_base: productData.unit_size_in_base,
      display_unit_label: productData.display_unit_label,
      stock_quantity_base: 0, // Start with zero stock
      min_stock: productData.min_stock,
      price: productData.product_type === 'resale' ? productData.price : 0,
      ativo: productData.ativo,
      product_type: productData.product_type
    }

    const { data: newProduct, error } = await supabase
      .from('products')
      .insert(productPayload)
      .select()
      .single()

    if (error) {
      console.error('Erro ao criar produto:', error)
      throw error
    }

    console.log('Produto criado com sucesso:', newProduct.id)

    await fetchProducts()
    showSuccess('Produto criado com sucesso!')

    setNewlyCreatedProduct(newProduct)
    setShowPurchaseConfirmModal(true)
  }

  const handleSavePurchase = async (purchaseData: {
    product_id: string;
    purchase_date: string;
    quantity_purchased: number;
    unit_cost: number;
    payment_method: string;
    payment_date: string | null;
    payment_status: 'Pendente' | 'Pago';
    supplier: string;
    purchase_unit: string;
    due_date: string | null;
    due_date: string | null;
  }) => {
    if (!user) throw new Error('Usuário não autenticado')

    // Use the updated add_product_purchase RPC function for existing products
    const { data, error } = await supabase.rpc('add_product_purchase', {
      p_user_id: user.id,
      p_purchase_date: purchaseData.purchase_date,
      p_quantity_purchased: purchaseData.quantity_purchased,
      p_unit_cost: purchaseData.unit_cost,
      p_payment_method: purchaseData.payment_method,
      p_product_id: purchaseData.product_id,
      p_payment_date: purchaseData.payment_status === 'Pago' ? purchaseData.payment_date : null,
      p_payment_status: purchaseData.payment_status,
      p_supplier: purchaseData.supplier || null,
      p_purchase_unit: purchaseData.purchase_unit,
      p_due_date: purchaseData.payment_status === 'Pendente' ? purchaseData.due_date : null
    })

    if (error) throw error;

    await fetchProducts()
    showSuccess('Compra registrada e estoque atualizado com sucesso!')
  }

  const handleUpdateProduct = async (id: string, productData: Omit<Product, 'id' | 'created_at' | 'updated_at'>) => {
    // Whitelist only columns that exist in the 'products' table
    // IMPORTANT: stock_quantity_base is intentionally excluded - stock can only be changed via purchases or adjustments
    const productColumnsToUpdate = {
      name: productData.name,
      description: productData.description,
      stock_quantity: safeNumber(productData.stock_quantity), // Legacy field
      unit_of_measure: productData.unit_of_measure, // Legacy field
      base_unit: productData.base_unit,
      unit_size_in_base: productData.unit_size_in_base,
      display_unit_label: productData.display_unit_label,
      // stock_quantity_base: REMOVED - must be updated via purchases or adjustments only
      min_stock: productData.min_stock,
      price: safeNumber(productData.price),
      ativo: productData.ativo,
      product_type: productData.product_type,
    }

    const { error } = await supabase
      .from('products')
      .update({
        ...productColumnsToUpdate
      })
      .eq('id', id)

    if (error) throw error

    await fetchProducts()
    showSuccess('Produto atualizado com sucesso!')
  }

  const handleToggleProductStatus = async (id: string, currentStatus: boolean) => {
    const product = products.find(p => p.id === id)
    if (!product) return

    setProductToToggle({ id, name: product.name, currentStatus })
    setShowPasswordConfirmModal(true)
  }

  const handleConfirmToggleProductStatus = async (password: string): Promise<boolean> => {
    if (!user?.email || !productToToggle) return false

    try {
      // Verify password with Supabase Auth
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: password
      })

      if (authError) {
        console.error('Erro de autenticação:', authError)
        return false
      }

      // Password is correct, proceed with status change
      const newStatus = !productToToggle.currentStatus
      const { error } = await supabase
        .from('products')
        .update({ ativo: newStatus })
        .eq('id', productToToggle.id)

      if (error) {
        showError('Erro ao alterar status: ' + error.message)
        return false
      }

      await fetchProducts()
      showSuccess(`Produto ${newStatus ? 'ativado' : 'desativado'} com sucesso!`)
      setProductToToggle(null)
      return true
    } catch (error: any) {
      showError('Erro ao alterar status: ' + error.message)
      return false
    }
  }

  const formatPrice = (price: number) => {
    return formatCurrency(price, profile?.country || 'BR')
  }

  const formatStock = (product: Product) => {
    const productInfo: ProductInventoryInfo = {
      base_unit: product.base_unit,
      unit_size_in_base: product.unit_size_in_base,
      display_unit_label: product.display_unit_label,
      stock_quantity_base: product.stock_quantity_base
    }
    
    return formatStockDisplay(productInfo)
  }

  const getStockStatus = (stockBase: number) => {
    if (stockBase <= 5) return { label: t('products.lowStock'), color: 'text-red-500' }
    if (stockBase <= 20) return { label: t('products.mediumStock'), color: 'text-yellow-500' }
    return { label: t('products.goodStock'), color: 'text-green-500' }
  }

  const getStockStatusWithMinStock = (stockBase: number, minStock: number | null) => {
    if (minStock && minStock > 0) {
      if (stockBase <= minStock) return { label: t('products.lowStock'), color: 'text-red-500' }
      if (stockBase <= minStock * 2) return { label: t('products.mediumStock'), color: 'text-yellow-500' }
      return { label: t('products.goodStock'), color: 'text-green-500' }
    }
    return getStockStatus(stockBase)
  }

  const togglePurchaseHistory = async (productId: string) => {
    if (expandedProductId === productId) {
      setExpandedProductId(null)
      return
    }

    setExpandedProductId(productId)

    if (!purchaseHistory[productId]) {
      await fetchPurchaseHistory(productId)
    }
  }

  const fetchPurchaseHistory = async (productId: string) => {
    if (!user) return

    setLoadingPurchases(prev => ({ ...prev, [productId]: true }))

    try {
      const { data, error } = await supabase
        .from('product_purchases')
        .select('*')
        .eq('user_id', user.id)
        .eq('product_id', productId)
        .order('purchase_date', { ascending: false })

      if (error) throw error

      setPurchaseHistory(prev => ({ ...prev, [productId]: data || [] }))
    } catch (error: any) {
      console.error('Erro ao buscar histórico de compras:', error)
      showError('Erro ao carregar histórico de compras: ' + error.message)
    } finally {
      setLoadingPurchases(prev => ({ ...prev, [productId]: false }))
    }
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

  const filteredProducts = products.filter(product => {
    if (!searchQuery) return true

    // Função para normalizar texto (remove acentos)
    const normalize = (text: string) =>
      text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

    const normalizedQuery = normalize(searchQuery)
    const normalizedName = normalize(product.name)
    const normalizedDescription = product.description ? normalize(product.description) : ''

    return (
      normalizedName.includes(normalizedQuery) ||
      normalizedDescription.includes(normalizedQuery)
    )
  })

  const handleClearSearch = () => {
    setSearchQuery('')
  }

  useEffect(() => {
    const handleKeyPress = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        const searchInput = document.querySelector('input[placeholder*="Buscar"]') as HTMLInputElement
        if (searchInput) {
          searchInput.focus()
        }
      }
    }

    window.addEventListener('keydown', handleKeyPress)
    return () => window.removeEventListener('keydown', handleKeyPress)
  }, [])
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{t('products.title')}</h1>
          <p className="mt-2 text-gray-600">{t('products.subtitle')}</p>
        </div>
        <Button
          onClick={() => openModal()}
          className="flex items-center space-x-2"
        >
          <Plus className="h-4 w-4" />
          <span>{t('products.newProduct')}</span>
        </Button>
      </div>

      {/* Search Bar */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="flex items-center gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
            <Input
              type="text"
              placeholder={`Buscar ${location.search.includes('type=resale') ? 'produto para revenda' : 'produto interno'} por nome...`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          {searchQuery && (
            <button
              onClick={handleClearSearch}
              className="flex items-center space-x-1 px-3 py-2 text-sm text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="h-4 w-4" />
              <span>Limpar</span>
            </button>
          )}
        </div>
        {searchQuery && (
          <div className="mt-2 text-sm text-gray-600">
            <span className="font-medium">{filteredProducts.length}</span> produto{filteredProducts.length !== 1 ? 's' : ''} encontrado{filteredProducts.length !== 1 ? 's' : ''}
          </div>
        )}
      </div>

      {/* Products Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden" style={{ height: 'calc(100vh - 320px)', display: 'flex', flexDirection: 'column' }}>
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
           <span className="ml-3 text-gray-600">{t('actions.loading')}...</span>
          </div>
        ) : products.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-12">
              <Package className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">{t('products.noProducts')}</h3>
              <p className="text-gray-500 mb-6">
                {t('products.subtitle')}
              </p>
              <Button onClick={() => openModal()}>
                {t('products.newProduct')}
              </Button>
            </div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-12">
              <Package className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum produto encontrado</h3>
              <p className="text-gray-500 mb-6">
                Tente buscar com outros termos ou verifique se o produto existe.
              </p>
              <Button onClick={handleClearSearch} variant="outline">
                Limpar Busca
              </Button>
            </div>
          </div>
        ) : (
          <ScrollableTableContainer className="overflow-x-auto overflow-y-auto flex-1">
            <table className="min-w-full divide-y divide-gray-200 relative">
              <thead className="bg-gray-50 sticky top-0 z-20">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-16 sticky left-0 bg-gray-50 z-30">
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-80 sticky left-16 bg-gray-50 z-30 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)]">
                    {t('products.product')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('products.unit')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('products.price')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('products.stock')}
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('team.status')}
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {t('common.actions')}
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredProducts.map((product) => (
                  <React.Fragment key={product.id}>
                    <tr
                      className="group hover:bg-gray-50 transition-all duration-300"
                    >
                      <td className="px-6 py-4 whitespace-nowrap w-16 sticky left-0 z-20 bg-white group-hover:bg-gray-50 transition-all duration-300">
                        <button
                          onClick={() => togglePurchaseHistory(product.id)}
                          className="text-gray-400 hover:text-gray-600 transition-colors"
                        >
                          {expandedProductId === product.id ? (
                            <ChevronUp className="h-5 w-5" />
                          ) : (
                            <ChevronDown className="h-5 w-5" />
                          )}
                        </button>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap w-80 sticky left-16 z-20 shadow-[2px_0_5px_-2px_rgba(0,0,0,0.1)] bg-white group-hover:bg-gray-50 transition-all duration-300">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-10 w-10">
                          <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center">
                            <Package className="h-5 w-5 text-purple-600" />
                          </div>
                        </div>
                        <div className="ml-4">
                          <div className="text-sm font-medium text-gray-900 capitalize">{product.name}</div>
                          <div className="flex items-center space-x-2 mt-1">
                            <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              product.product_type === 'internal'
                                ? 'bg-gray-100 text-gray-800'
                                : 'bg-purple-100 text-purple-800'
                            }`}>
                              {product.product_type === 'internal' ? t('products.internal') : t('products.resale')}
                            </span>
                          </div>
                          {product.description && (
                            <div className="text-sm text-gray-500 truncate max-w-xs">
                              {product.description}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm text-gray-900 capitalize">
                        {product.base_unit === 'g' && 'Peso (gramas)'}
                        {product.base_unit === 'ml' && 'Volume (mililitros)'}
                        {product.base_unit === 'un' && 'Unidades'}
                      </div>
                      <div className="text-sm text-gray-500">
                        Base: {product.base_unit}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {product.product_type === 'resale' ? (
                        <>
                          <div className="flex items-center space-x-1">
                            <DollarSign className="h-4 w-4" />
                            <span className="text-sm font-medium text-gray-900">
                              {formatPrice(safeNumber(product.price))}
                            </span>
                          </div>
                          <div className="text-xs text-gray-500">
                            {t('products.per')} {product.unit_of_measure || product.base_unit || 'un'}
                          </div>
                        </>
                      ) : (
                        <div className="text-sm text-gray-900">{t('products.internal')}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center space-x-1">
                        <Hash className="h-4 w-4" />
                        <div className="text-sm text-gray-900">
                          {formatStock(product).primary}
                        </div>
                      </div>
                      <div className={`text-xs ${getStockStatusWithMinStock(product.stock_quantity_base, product.min_stock).color}`}>
                        {getStockStatusWithMinStock(product.stock_quantity_base, product.min_stock).label}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                        product.ativo 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {product.ativo ? t('team.active') : t('team.inactive')}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      <div className="flex items-center justify-end space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openAuditModal(product)}
                          className="flex items-center space-x-1"
                          title="Ver auditoria de estoque"
                        >
                          <FileText className="h-3 w-3" />
                          <span>Auditoria</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openAdjustmentModal(product)}
                          className="flex items-center space-x-1"
                          title="Ajustar estoque manualmente"
                        >
                          <Settings className="h-3 w-3" />
                          <span>Ajustar</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openModal(product)}
                          className="flex items-center space-x-1"
                        >
                          <Edit className="h-3 w-3" />
                         <span>{t('actions.edit')}</span>
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => openPurchaseModal(product)}
                          className="flex items-center space-x-1"
                        >
                          <ShoppingCart className="h-3 w-3" />
                          <span>{t('products.registerPurchase')}</span>
                        </Button>
                        <Button
                          variant={product.ativo ? "danger" : "secondary"}
                          size="sm"
                          onClick={() => handleToggleProductStatus(product.id, product.ativo)}
                          className="flex items-center space-x-1"
                        >
                          {product.ativo ? (
                            <ToggleLeft className="h-3 w-3" />
                          ) : (
                            <ToggleRight className="h-3 w-3" />
                          )}
                         <span>{product.ativo ? t('actions.deactivate') : t('actions.activate')}</span>
                        </Button>
                      </div>
                    </td>
                  </tr>

                  {expandedProductId === product.id && (
                    <tr>
                      <td colSpan={7} className="px-0 py-0">
                        <div className="bg-gray-50 px-6 py-4 border-t border-gray-200">
                          {loadingPurchases[product.id] ? (
                            <div className="flex items-center justify-center py-8">
                              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-gray-600"></div>
                              <span className="ml-3 text-gray-600">Carregando histórico...</span>
                            </div>
                          ) : purchaseHistory[product.id]?.length > 0 ? (
                            <div>
                              <div className="flex items-center justify-between mb-4">
                                <h4 className="text-sm font-semibold text-gray-900">
                                  Histórico de Compras ({purchaseHistory[product.id].length})
                                </h4>
                                <div className="flex items-center space-x-4 text-sm">
                                  <div className="text-gray-600">
                                    <span className="font-medium">Total Gasto:</span>{' '}
                                    <span className="text-gray-900 font-semibold">
                                      {formatPrice(
                                        purchaseHistory[product.id].reduce((sum, p) => sum + safeNumber(p.total_value), 0)
                                      )}
                                    </span>
                                  </div>
                                  <div className="text-gray-600">
                                    <span className="font-medium">Qtd Total:</span>{' '}
                                    <span className="text-gray-900 font-semibold">
                                      {purchaseHistory[product.id]
                                        .reduce((sum, p) => sum + safeNumber(p.quantity_purchased), 0)
                                        .toLocaleString('pt-BR')}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <ScrollableTableContainer className="overflow-x-auto overflow-y-auto">
                                <table className="min-w-full divide-y divide-gray-200 bg-white rounded-lg shadow-sm">
                                  <thead className="bg-gray-100">
                                    <tr>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Qtd</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Unidade</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">
                                        <div className="flex items-center gap-1">
                                          <span>Custo de Aquisição</span>
                                          <Tooltip content="Valor pago ao fornecedor por unidade. Este não é o preço de revenda ao cliente.">
                                            <HelpCircle className="h-3 w-3 text-gray-400" />
                                          </Tooltip>
                                        </div>
                                      </th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Valor Total Pago</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Fornecedor</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Vencimento</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                                      <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Qtd Restante</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-200">
                                    {purchaseHistory[product.id].map((purchase) => (
                                      <tr key={purchase.id} className={`${
                                        purchase.quantity_remaining_base > 0 ? 'bg-green-50' : 'bg-white'
                                      }`}>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <div className="flex items-center space-x-2">
                                            <Calendar className="h-4 w-4 text-gray-400" />
                                            <span className="text-sm text-gray-900">{formatDate(purchase.purchase_date)}</span>
                                          </div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <span className="text-sm text-gray-900">
                                            {safeNumber(purchase.quantity_purchased).toLocaleString('pt-BR')}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <span className="text-sm text-gray-600">
                                            {purchase.purchase_unit || product.base_unit}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <span className="text-sm text-gray-900">
                                            {formatPrice(safeNumber(purchase.unit_cost))}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <span className="text-sm font-semibold text-gray-900">
                                            {formatPrice(safeNumber(purchase.total_value))}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <div className="flex items-center space-x-2">
                                            <Building className="h-4 w-4 text-gray-400" />
                                            <span className="text-sm text-gray-900">{purchase.supplier || '-'}</span>
                                          </div>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                            getDueDateBadge(purchase.due_date, purchase.payment_status)
                                          }`}>
                                            {formatDate(purchase.due_date)}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                            purchase.payment_status === 'Pago'
                                              ? 'bg-green-100 text-green-800'
                                              : 'bg-orange-100 text-orange-800'
                                          }`}>
                                            {purchase.payment_status}
                                          </span>
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                          <span className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-full ${
                                            purchase.quantity_remaining_base > 0
                                              ? 'bg-green-100 text-green-700'
                                              : 'bg-gray-100 text-gray-500'
                                          }`}>
                                            {safeNumber(purchase.quantity_remaining_base).toLocaleString('pt-BR')} {product.base_unit}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </ScrollableTableContainer>
                            </div>
                          ) : (
                            <div className="text-center py-8">
                              <Package className="h-12 w-12 mx-auto mb-3 text-gray-300" />
                              <p className="text-sm text-gray-500">Nenhuma compra registrada para este produto</p>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
                ))}
              </tbody>
            </table>
          </ScrollableTableContainer>
        )}
      </div>

      {/* Product Modal */}
      <ProductModal
        isOpen={isModalOpen}
        onClose={closeModal}
        product={selectedProduct}
        onSave={handleSaveProduct}
        onUpdate={handleUpdateProduct}
      />

      {/* Product Purchase Modal (new) */}
      <ProductPurchaseModal
        isOpen={isPurchaseModalOpen}
        onClose={closeModal}
        product={selectedProduct}
        onSave={handleSavePurchase}
      />

      {/* Product Stock Audit Modal */}
      <ProductStockAudit
        isOpen={isAuditModalOpen}
        onClose={closeModal}
        product={selectedProduct}
        userId={user?.id || ''}
        country={profile?.country || 'BR'}
      />

      {/* Product Stock Adjustment Modal */}
      <ProductStockAdjustmentModal
        isOpen={isAdjustmentModalOpen}
        onClose={closeModal}
        product={selectedProduct}
        userId={user?.id || ''}
        onSuccess={() => {
          fetchProducts()
          showSuccess('Estoque ajustado com sucesso!')
        }}
      />

      {/* Purchase Confirmation Modal */}
      <ConfirmModal
        isOpen={showPurchaseConfirmModal}
        onClose={() => {
          setShowPurchaseConfirmModal(false)
          setNewlyCreatedProduct(null)
        }}
        onConfirm={() => {
          if (newlyCreatedProduct) {
            setSelectedProduct(newlyCreatedProduct)
            setIsPurchaseModalOpen(true)
          }
          setShowPurchaseConfirmModal(false)
          setNewlyCreatedProduct(null)
        }}
        title="Registrar Compra Inicial?"
        message="Deseja registrar uma compra inicial para este produto agora? Isso ajudará a controlar o estoque desde o início."
        confirmText="Registrar Agora"
        cancelText="Depois"
        variant="success"
      />

      {/* Password Confirmation Modal */}
      <PasswordConfirmModal
        isOpen={showPasswordConfirmModal}
        onClose={() => {
          setShowPasswordConfirmModal(false)
          setProductToToggle(null)
        }}
        onConfirm={handleConfirmToggleProductStatus}
        title={productToToggle?.currentStatus ? "Confirmar Desativação de Produto" : "Confirmar Ativação de Produto"}
        message={productToToggle?.currentStatus ? "Esta ação desativará o produto do sistema temporariamente." : "Esta ação reativará o produto no sistema."}
        itemName={productToToggle ? `o produto "${productToToggle.name}"` : 'este produto'}
        actionDescription={productToToggle?.currentStatus ? 'desativar' : 'ativar'}
        confirmButtonText={productToToggle?.currentStatus ? 'Confirmar Desativação' : 'Confirmar Ativação'}
        passwordLabel={productToToggle?.currentStatus ? 'Digite sua senha para confirmar a desativação' : 'Digite sua senha para confirmar a ativação'}
        variant={productToToggle?.currentStatus ? 'warning' : 'secondary'}
      />
    </div>
  )
}