import React, { useState, useRef, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Search, Package, ChevronDown } from 'lucide-react'
import { useProductsSearch } from '../../hooks/useProductsSearch'
import { formatStockDisplay, type ProductInventoryInfo } from '../../utils/unitConversions'
import { formatCurrency } from '../../utils/numberUtils'
import { useAuth } from '../../contexts/AuthContext'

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

interface ProductSearchInputProps {
  allowedTypes?: Array<'internal' | 'resale'>
  onSelect: (product: Product) => void
  placeholder?: string
  disabled?: boolean
  className?: string
}

export const ProductSearchInput: React.FC<ProductSearchInputProps> = ({
  allowedTypes = ['resale'],
  onSelect,
  placeholder,
  disabled = false,
  className = ''
}) => {
  const { t } = useTranslation('common')
  const { profile } = useAuth()
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const { data: products, loading, error } = useProductsSearch({
    query,
    allowedTypes,
    limit: 10
  })

  const defaultPlaceholder = t('products.searchPlaceholder', 'Buscar produtos...')

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        inputRef.current &&
        !inputRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false)
      }
    }

    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Handle keyboard navigation
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen || products.length === 0) return

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault()
        setSelectedIndex(prev => Math.min(prev + 1, products.length - 1))
        break
      case 'ArrowUp':
        e.preventDefault()
        setSelectedIndex(prev => Math.max(prev - 1, -1))
        break
      case 'Enter':
        e.preventDefault()
        if (selectedIndex >= 0 && selectedIndex < products.length) {
          handleProductSelect(products[selectedIndex])
        }
        break
      case 'Escape':
        setIsOpen(false)
        setSelectedIndex(-1)
        break
    }
  }

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value
    setQuery(value)
    setIsOpen(value.length > 0)
    setSelectedIndex(-1)
  }

  const handleProductSelect = (product: Product) => {
    onSelect(product)
    setQuery('')
    setIsOpen(false)
    setSelectedIndex(-1)
    inputRef.current?.blur()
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

  const getProductTypeBadge = (productType: 'internal' | 'resale') => {
    const isInternal = productType === 'internal'
    return (
      <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
        isInternal
          ? 'bg-gray-100 text-gray-800'
          : 'bg-purple-100 text-purple-800'
      }`}>
        {isInternal ? t('products.internal') : t('products.resale')}
      </span>
    )
  }

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleInputChange}
          onKeyDown={handleKeyDown}
          onFocus={() => query.length > 0 && setIsOpen(true)}
          placeholder={placeholder || defaultPlaceholder}
          disabled={disabled}
          className={`
            block w-full pl-10 pr-10 py-2 border border-gray-300 rounded-lg shadow-sm 
            placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-purple-500 
            focus:border-transparent transition-colors
            ${disabled ? 'bg-gray-50 cursor-not-allowed' : 'bg-white'}
          `}
        />
        {isOpen && (
          <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
        )}
      </div>

      {/* Dropdown */}
      {isOpen && (
        <div
          ref={dropdownRef}
          className="absolute z-[85] w-full mt-1 bg-white border border-gray-200 rounded-lg shadow-lg max-h-64 overflow-y-auto"
        >
          {loading ? (
            <div className="p-4 text-center">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600 mx-auto"></div>
              <span className="text-sm text-gray-600 mt-2">{t('actions.loading')}...</span>
            </div>
          ) : error ? (
            <div className="p-4 text-center text-red-600 text-sm">
              {error}
            </div>
          ) : products.length === 0 ? (
            <div className="p-4 text-center text-gray-500 text-sm">
              {query ? 'Nenhum produto encontrado' : 'Digite para buscar produtos'}
            </div>
          ) : (
            <div className="divide-y divide-gray-200">
              {products.map((product, index) => {
                const stockDisplay = formatStock(product)
                
                return (
                  <button
                    key={product.id}
                    onClick={() => handleProductSelect(product)}
                    className={`
                      w-full p-3 text-left hover:bg-gray-50 transition-colors
                      ${index === selectedIndex ? 'bg-purple-50' : ''}
                    `}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center space-x-2 mb-1">
                          <Package className="h-4 w-4 text-gray-400 flex-shrink-0" />
                          <span className="text-sm font-medium text-gray-900 truncate">
                            <span className="normal-case">{product.name}</span>
                          </span>
                          {getProductTypeBadge(product.product_type)}
                        </div>
                        
                        {product.description && (
                          <p className="text-xs text-gray-500 truncate mb-1">
                            {product.description}
                          </p>
                        )}
                        
                        <div className="flex items-center justify-between text-xs text-gray-600">
                          <span>
                            Estoque: {stockDisplay.primary}
                          </span>
                          {product.product_type === 'resale' && (
                            <span className="font-medium text-green-600">
                              {formatCurrency(product.price, profile?.country || 'BR')}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}