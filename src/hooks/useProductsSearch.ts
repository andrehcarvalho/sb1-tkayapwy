import { useState, useEffect } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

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

interface UseProductsSearchParams {
  query?: string
  allowedTypes?: Array<'internal' | 'resale'>
  limit?: number
}

interface UseProductsSearchReturn {
  data: Product[]
  loading: boolean
  error: string | null
}

export const useProductsSearch = ({
  query = '',
  allowedTypes = ['resale'],
  limit = 20
}: UseProductsSearchParams = {}): UseProductsSearchReturn => {
  const { user } = useAuth()
  const [data, setData] = useState<Product[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const searchProducts = async () => {
      if (!user) {
        setData([])
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      try {
        let queryBuilder = supabase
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
          .eq('ativo', true)
          .in('product_type', allowedTypes)
          .order('created_at', { ascending: false })
          .limit(limit)

        // Add text search if query is provided
        if (query.trim()) {
          queryBuilder = queryBuilder.or(`name.ilike.%${query.trim()}%,description.ilike.%${query.trim()}%`)
        }

        const { data: products, error: searchError } = await queryBuilder

        if (searchError) throw searchError

        setData(products || [])
      } catch (err: any) {
        console.error('Error searching products:', err)
        setError(err.message || 'Erro ao buscar produtos')
        setData([])
      } finally {
        setLoading(false)
      }
    }

    // Debounce search to avoid too many requests
    const timeoutId = setTimeout(searchProducts, query ? 300 : 0)
    
    return () => clearTimeout(timeoutId)
  }, [user, query, allowedTypes, limit])

  return { data, loading, error }
}