import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { safeNumber } from '../utils/numberUtils'
import { useNavigate } from 'react-router-dom'

interface FetchedSaleItem {
  sale_id: string
  product_id: string
  quantity: number
  unit_price: number
  sold_unit: string
  product?: {
    id: string
    name: string
    base_unit: string
    unit_size_in_base: number | null
    display_unit_label: string | null
  } | null
}

interface ItemPreview {
  name: string
  quantity: number
  formatted_unit_label: string
}

interface OpenSale {
  id: string
  appointment_id: string | null
  itemCount: number
  subtotal: number
  discount: number
  total: number
  itemsPreview: ItemPreview[]
}

/**
 * Busca vendas abertas por agendamento. Agora é “blindável” via opts.enabled.
 */
export const useOpenSalesByAppointments = (
  appointmentIds: string[],
  opts?: { enabled?: boolean }
): Record<string, OpenSale> => {
  const { user } = useAuth()
  const navigate = useNavigate()
  const enabled = opts?.enabled ?? true
  const [openSales, setOpenSales] = useState<Record<string, OpenSale>>({})

  // chave estável p/ evitar re-fetch desnecessário
  const idsKey = useMemo(() => appointmentIds.slice().sort().join('|'), [appointmentIds])

  useEffect(() => {
    // não roda sem user, sem ids ou se estiver desabilitado
    if (!enabled || !user || appointmentIds.length === 0) {
      setOpenSales({})
      return
    }

    let cancelled = false

    const fetchOpenSales = async () => {
      try {
        const { data, error } = await supabase
          .from('sales')
          .select('id, appointment_id, discount')
          .eq('user_id', user.id)
          .eq('status', 'open')
          .in('appointment_id', appointmentIds)

        if (error) {
          // 👉 Verificar se erro é 403 → redirecionar
          if ((error as any).status === 403) {
            navigate('/trial-expired')
            return
          } throw error
        }
        if (!data || data.length === 0) {
          if (!cancelled) setOpenSales({})
          return
        }

        const saleIds = data.map(sale => sale.id)

        const { data: items, error: itemsError } = await supabase
          .from('sale_items')
          .select(`
            sale_id,
            product_id,
            quantity,
            unit_price,
            sold_unit,
            product:products(id,name,base_unit,unit_size_in_base,display_unit_label)
          `)
          .in('sale_id', saleIds)
          .order('created_at', { ascending: false })

        if (itemsError) throw itemsError

        const itemsBySale: Record<string, FetchedSaleItem[]> = {}
        ;(items || []).forEach(item => {
          (itemsBySale[item.sale_id] ||= []).push(item)
        })

        const salesMap: Record<string, OpenSale> = {}
        data.forEach(sale => {
          if (!sale.appointment_id) return
          const arr = itemsBySale[sale.id] || []
          const subtotal = arr.reduce((sum, it) => sum + safeNumber(it.quantity) * safeNumber(it.unit_price), 0)
          const discount = safeNumber(sale.discount)
          const total = Math.max(0, subtotal - discount)
          const itemsPreview: ItemPreview[] = arr.slice(0, 3).map(it => ({
            name: it.product?.name ?? '—',
            quantity: safeNumber(it.quantity),
            formatted_unit_label:
              it.sold_unit === 'display_unit' && it.product?.display_unit_label
                ? (safeNumber(it.quantity) > 1
                    ? `${it.product.display_unit_label}s`
                    : it.product.display_unit_label)
                : it.sold_unit
          }))

          salesMap[sale.appointment_id] = {
            id: sale.id,
            appointment_id: sale.appointment_id,
            itemCount: arr.length,
            subtotal,
            discount,
            total,
            itemsPreview
          }
        })

        if (!cancelled) setOpenSales(salesMap)
      } catch (err) {
        // Em público/preview pode dar "Failed to fetch": não quebre a UI
        console.warn('Error fetching open sales (ignorado em público):', err)
        if (!cancelled) setOpenSales({})
      }
    }

    const to = setTimeout(fetchOpenSales, 150) // pequeno debounce
    return () => { cancelled = true; clearTimeout(to) }
  }, [enabled, user?.id, idsKey])

  return openSales
}
