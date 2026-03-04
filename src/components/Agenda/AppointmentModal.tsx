import React, { useState, useEffect } from 'react'
import ReactDOM from 'react-dom'
import { X, Save, Trash2, Plus, Minus, User, Calendar, Clock, DollarSign, Tag, AlertCircle, CheckCircle } from 'lucide-react'
import { Button } from '../ui/Button'
import { Input } from '../ui/Input'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { formatLocalDate, addMinutesToTime, hasTimeConflict } from '../../utils/timeUtils'
import { toNumberOrNull, safeNumber, formatCurrency, formatForInput } from '../../utils/numberUtils'
import { capitalizeWords } from '../../utils/stringUtils'

interface ServiceProductUsed {
  product_id: string
  product_name: string
  unit_of_measure: string
  quantity_used: number | null;
  cost_per_unit: number
  total_cost: number
  control_type: 'per_attendance' | 'monthly'
  product_base_unit?: string
  product_display_unit_label?: string
  product_unit_size_in_base?: number
}

interface AppointmentService {
  id?: string
  service_id: string
  service_name: string
  category: string
  unit_price: number
  duration_minutes: number
  professional_id: string | null
  position: number
  commission_percent?: number | null
  commission_amount?: number | null
  products_used?: ServiceProductUsed[]
}

interface Appointment {
  id?: string
  client_name: string
  client_id?: string | null
  category: string
  products_used: ServiceProductUsed[]
  cost: number
  professional_name: string
  professional_id: string | null
  payment_method: string
  start_time: string
  end_time: string
  date: string
  service_id?: string | null
  service_revenue_price?: number | null
  discount_value: number
  stock_updated?: boolean
  status: string
  requires_confirmation?: boolean
  created_at?: string
  updated_at?: string
  services?: {
    name: string
  } | null
  appointment_services?: AppointmentService[]
}

interface Client {
  id: string
  name: string
  phone: string
  email: string
}

interface Service {
  id: string
  name: string
  category: string
  duration_minutes: number
  price: number
  preco_variavel: boolean
}

interface Product {
  id: string
  name: string
  unit_of_measure: string
  stock_quantity: number
  base_unit?: string
  display_unit_label?: string
  unit_size_in_base?: number
  product_type?: 'internal' | 'retail' | string
  ativo?: boolean
}

interface StaffMember {
  id: string
  nome: string
  ativo: boolean
  comissao_percentual: number | null
}

interface AppointmentModalProps {
  isOpen: boolean
  onClose: () => void
  appointment?: Appointment | null
  initialValues?: {
    date?: string
    startTime?: string
    professionalId?: string
    professionalName?: string
  }
  onSave: (appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
  onUpdate: (id: string, appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>) => Promise<void>
  onDelete: (id: string) => Promise<void>
}

const PAYMENT_METHODS = [
  'Dinheiro',
  'PIX',
  'Cartão de Débito',
  'Cartão de Crédito',
  'Transferência Bancária',
  'Mensalista (a receber)',
  'Outro'
]

export const AppointmentModal: React.FC<AppointmentModalProps> = ({
  isOpen,
  onClose,
  appointment,
  initialValues,
  onSave,
  onUpdate,
  onDelete
}) => {
  const { user, profile } = useAuth()
  const initializedRef = React.useRef(false)
  const lastInitKeyRef = React.useRef('')
  const clientInputRef = React.useRef<HTMLInputElement>(null)
  const [formData, setFormData] = useState<Omit<Appointment, 'id' | 'created_at' | 'updated_at'>>({
    client_name: '',
    client_id: null,
    category: '',
    products_used: [],
    cost: 0,
    professional_name: '',
    professional_id: null,
    payment_method: '',
    start_time: '',
    end_time: '',
    date: '',
    service_id: null,
    service_revenue_price: null,
    discount_value: 0,
    stock_updated: false,
    status: 'pendente',
    requires_confirmation: false,
    appointment_services: []
  })

  const [clients, setClients] = useState<Client[]>([])
  const [services, setServices] = useState<Service[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [loading, setLoading] = useState(false)
  const [loadingData, setLoadingData] = useState(false)
  const [error, setError] = useState('')
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [loadingProducts, setLoadingProducts] = useState(false)
  const [clientSearchTerm, setClientSearchTerm] = useState('')
  const [filteredClients, setFilteredClients] = useState<Client[]>([])
  const [highlightIndex, setHighlightIndex] = useState(-1)
  const [isClientInputFocused, setIsClientInputFocused] = useState(false)
  const [showNewClientForm, setShowNewClientForm] = useState(false)
  const [newClientData, setNewClientData] = useState({ name: '', phone: '', email: '' })

  const isEditing = !!appointment?.id

  // Body scroll lock and scroll to top for iOS/PWA fix
  useEffect(() => {
    if (!isOpen) return

    // Scroll to top immediately when modal opens (multiple attempts for reliability)
    window.scrollTo({ top: 0, behavior: 'instant' })

    // Additional scroll attempt after a brief delay for PWA reliability
    const scrollTimeout = setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }, 50)

    // Lock body scroll
    const originalOverflow = document.body.style.overflow
    const originalPosition = document.body.style.position
    const originalTop = document.body.style.top
    const originalWidth = document.body.style.width
    const scrollY = window.scrollY

    document.body.style.overflow = 'hidden'
    document.body.style.position = 'fixed'
    document.body.style.top = `-${scrollY}px`
    document.body.style.width = '100%'

    // Cleanup: restore body scroll and position
    return () => {
      clearTimeout(scrollTimeout)
      document.body.style.overflow = originalOverflow
      document.body.style.position = originalPosition
      document.body.style.top = originalTop
      document.body.style.width = originalWidth
      window.scrollTo(0, scrollY)
    }
  }, [isOpen])

  // Focus on first input field when modal opens for better UX
  useEffect(() => {
    if (!isOpen || loadingData) return

    const focusTimeout = setTimeout(() => {
      clientInputRef.current?.focus()
    }, 100)

    return () => clearTimeout(focusTimeout)
  }, [isOpen, loadingData])

  // Fetch data for dropdowns
  const fetchData = async () => {
    if (!user) return

    setLoadingData(true)
    try {
      const [clientsResult, servicesResult, productsResult, staffResult] = await Promise.all([
        supabase.from('clients').select('id, name, phone, email').eq('user_id', user.id).order('name'),
        supabase.from('services').select('id, name, category, duration_minutes, price, preco_variavel').eq('user_id', user.id).order('name'),
        supabase.from('products').select('id, name, unit_of_measure, stock_quantity').eq('user_id', user.id).eq('ativo', true).eq('product_type', 'internal').order('name'),
        supabase.from('staff').select('id, nome, ativo, comissao_percentual').eq('user_id', user.id).eq('ativo', true).order('nome')
      ])

      if (clientsResult.error) throw clientsResult.error
      if (servicesResult.error) throw servicesResult.error
      if (productsResult.error) throw productsResult.error
      if (staffResult.error) throw staffResult.error

      setClients(clientsResult.data || [])
      setServices(servicesResult.data || [])
      setProducts(productsResult.data || [])
      setStaffMembers(staffResult.data || [])
    } catch (error: any) {
      console.error('Erro ao carregar dados:', error)
      setError('Erro ao carregar dados: ' + error.message)
    } finally {
      setLoadingData(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      fetchData()
    }
  }, [isOpen, user])

  // quando os clientes chegam do fetch, popular lista inicial
  useEffect(() => {
    setFilteredClients(clients || [])
  }, [clients])
  
  // filtra conforme digita e liga o “novo cliente” se não encontrar
  useEffect(() => {
    const term = clientSearchTerm.trim().toLowerCase()
    if (!term) {
      setFilteredClients(clients || [])
      setShowNewClientForm(false)
      return
    }
    const f = (clients || []).filter(c =>
      c.name.toLowerCase().includes(term) ||
      (c.email || '').toLowerCase().includes(term) ||
      (c.phone || '').toLowerCase().includes(term)
    )
    setFilteredClients(f)
    setShowNewClientForm(f.length === 0)
  }, [clientSearchTerm, clients])

  // reseta o destaque da sugestão quando o termo ou o tamanho da lista mudarem
  useEffect(() => {
    setHighlightIndex(-1)
  }, [clientSearchTerm, filteredClients.length])
  
  // ao abrir/editar, deixa o input preenchido com o nome atual
  useEffect(() => {
    if (!isOpen) return
    const raw = appointment?.client_name || formData.client_name || ''
    setClientSearchTerm(capitalizeWords(raw))
  }, [isOpen, appointment?.id])

  // auto-vincula cliente legado pelo nome quando id está ausente
  useEffect(() => {
    if (!isOpen) return
    if (formData.client_id) return

    const name = (formData.client_name || '').trim()
    if (!name || clients.length === 0) return

    // tenta match exato (case-insensitive) apenas
    const exact = clients.find(
      c => c.name.trim().toLowerCase() === name.toLowerCase()
    )
    if (exact) {
      onSelectClient(exact)
    }
  }, [isOpen, clients, formData.client_name])

  const calcCommissionAmount = (price: number, percent?: number | null) => {
    const p = safeNumber(percent)
    return Math.round(safeNumber(price) * (p / 100) * 100) / 100
  }

  useEffect(() => {
    if (!isOpen) return
    const defaultPercent =
      staffMembers.find(s => s.id === formData.professional_id)?.comissao_percentual ?? null
  
    if (defaultPercent == null) return
    if (!formData.appointment_services?.length) return
  
    setFormData(prev => {
      const arr = (prev.appointment_services || []).map(svc => {
        if (svc.commission_percent == null) {
          return {
            ...svc,
            commission_percent: defaultPercent,
            commission_amount: calcCommissionAmount(safeNumber(svc.unit_price), defaultPercent)
          }
        }
        return svc
      })
      return { ...prev, appointment_services: arr }
    })
  }, [isOpen, formData.professional_id, staffMembers])

  // === handler: digitação no campo do cliente ===
  const onClientSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value
    const v = capitalizeWords(raw)
    setClientSearchTerm(v)
  
    // zera client_id e mantém client_name alinhado ao que foi digitado
    setFormData(prev => ({ ...prev, client_id: null, client_name: v }))
  
    if (v.trim().length === 0) {
      setShowNewClientForm(false)
    }
  }

  // Handlers de Cliente --------------------------------------------------------
  const onSelectClient = (idOrClient: string | Client) => {
    const c = typeof idOrClient === 'string'
      ? clients.find(x => x.id === idOrClient)
      : idOrClient
  
    if (!c) return
  
    const display = capitalizeWords(c.name)
  
    setFormData(prev => ({
      ...prev,
      client_id: c.id,
      client_name: display,
    }))
    setClientSearchTerm(display)
    setShowNewClientForm(false)
    setNewClientData({ name: '', phone: '', email: '' })
    setError('')
  }

  const handleClientInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!filteredClients.length || formData.client_id) return
  
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setHighlightIndex((i) => Math.min(i + 1, filteredClients.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setHighlightIndex((i) => Math.max(i - 1, 0))
    } else if (e.key === 'Enter') {
      if (highlightIndex >= 0 && highlightIndex < filteredClients.length) {
        e.preventDefault()
        onSelectClient(filteredClients[highlightIndex])
      }
    } else if (e.key === 'Escape') {
      setHighlightIndex(-1)
    }
  }
  
  const onChangeNewClientField = (
    field: 'name' | 'phone' | 'email',
    value: string
  ) => {
    setNewClientData(prev => ({ ...prev, [field]: value }))
  }
  
  const onCreateNewClient = async () => {
    if (!user) {
      setError('Usuário não autenticado.')
      return
    }
    const name = newClientData.name.trim()
    if (!name) {
      setError('Informe o nome do novo cliente.')
      return
    }

    const phone = newClientData.phone?.trim()
    if (!phone) {
      setError('Telefone é obrigatório para cadastrar um novo cliente.')
      return
    }

    try {
      setError('')
      const payload = {
        user_id: user.id,
        name: capitalizeWords(name),
        phone: phone,
        email: newClientData.email?.trim() || null,
      }

      const { data, error } = await supabase
        .from('clients')
        .insert(payload)
        .select('id, name, phone, email')
        .single()

      if (error) throw error
  
      // adiciona à lista (mantendo ordenação simples por nome)
      setClients(prev => {
        const next = [...prev, data as Client]
        next.sort((a, b) => a.name.localeCompare(b.name))
        return next
      })
  
      // seleciona o novo cliente
      const display = capitalizeWords(data!.name)

      setFormData(prev => ({
        ...prev,
        client_id: data!.id,
        client_name: display,
      }))
      
      setClientSearchTerm(display)
      setShowNewClientForm(false)
      setNewClientData({ name: '', phone: '', email: '' })
    } catch (e: any) {
      setError(e?.message || 'Erro ao criar cliente.')
    }
  }

  
  // ---- [PRODUCT COST + SUGESTÕES] -------------------------------------------

  // FIFO do custo por unidade base do lote aberto
  const fetchOpenLotCostPerBase = async (productIds: string[]): Promise<Map<string, number>> => {
    if (!user || productIds.length === 0) return new Map()
    try {
      // tamanhos em unidade base
      const { data: productsRows, error: prodErr } = await supabase
        .from('products')
        .select('id, unit_size_in_base')
        .eq('user_id', user.id)
        .in('id', productIds)
      if (prodErr) throw prodErr
  
      const sizeMap = new Map<string, number>()
      ;(productsRows || []).forEach(p => sizeMap.set(p.id, Number(p.unit_size_in_base) || 1))
  
      // compras (ordem cronológica)
      const { data: purchases, error: purchErr } = await supabase
        .from('product_purchases')
        .select('product_id, purchase_date, unit_cost, quantity_purchased, quantity_purchased_base')
        .eq('user_id', user.id)
        .in('product_id', productIds)
        .order('purchase_date', { ascending: true })
      if (purchErr) throw purchErr
  
      // consumo (saídas) em unidade base
      const { data: moves, error: movesErr } = await supabase
        .from('stock_movements')
        .select('product_id, movement_type, quantity_changed')
        .eq('user_id', user.id)
        .in('product_id', productIds)
      if (movesErr) throw movesErr
  
      const consumedMap = new Map<string, number>()
      ;(moves ?? []).forEach(m => {
        if (m.movement_type === 'deduction') {
          const prev = Number(consumedMap.get(m.product_id) || 0)
          consumedMap.set(m.product_id, prev + Number(m.quantity_changed || 0))
        }
      })
  
      // compras agrupadas
      const byProduct = new Map<string, any[]>()
      ;(purchases ?? []).forEach(p => {
        const arr = byProduct.get(p.product_id) || []
        arr.push(p)
        byProduct.set(p.product_id, arr)
      })
  
      // determina o lote aberto (FIFO) e retorna custo por unidade base
      const costMap = new Map<string, number>()
      for (const pid of productIds) {
        const list = byProduct.get(pid) || []
        if (list.length === 0) { costMap.set(pid, 0); continue }
  
        let consumed = Number(consumedMap.get(pid) || 0)
        let openPurchase: any = null
  
        for (const pu of list) {
          const qtyPurchased = Number(pu.quantity_purchased || 0)
          const unitSize = sizeMap.get(pid) || 1
          const basePerUnit = (pu.quantity_purchased_base != null && qtyPurchased > 0)
            ? Number(pu.quantity_purchased_base) / qtyPurchased
            : unitSize
          const purchasedBaseThisRow = qtyPurchased * basePerUnit
  
          if (consumed >= purchasedBaseThisRow) {
            consumed -= purchasedBaseThisRow
            continue
          }
          openPurchase = { ...pu, basePerUnit }
          break
        }
  
        const row = openPurchase || list[list.length - 1]
        const qtyPurchased = Number(row.quantity_purchased || 0)
        const unitSize = sizeMap.get(pid) || 1
        const basePerUnit = (row.quantity_purchased_base != null && qtyPurchased > 0)
          ? Number(row.quantity_purchased_base) / qtyPurchased
          : unitSize
  
        const costPerBase = Number(row.unit_cost || 0) / (basePerUnit || 1)
        costMap.set(pid, costPerBase)
      }
  
      return costMap
    } catch (e) {
      console.error('[Modal] Error fetching open-lot costs:', e)
      return new Map()
    }
  }
  
  // pré-preenche custo do produto selecionado (e recalcula total)
  const prefillProductCost = async (serviceIndex: number, productIndex: number, productId: string) => {
    if (!user) return
    try {
      const costMap = await fetchOpenLotCostPerBase([productId])
      const cost = costMap.get(productId) || 0
  
      setFormData(prev => {
        const services = [...(prev.appointment_services || [])]
        const line = { ...(services[serviceIndex] || {}) }
        const prods = [...(line.products_used || [])]
        const p = { ...(prods[productIndex] || {}) }
  
        p.cost_per_unit = cost
        p.total_cost = Math.round(Number(p.quantity_used || 0) * cost * 100) / 100
  
        prods[productIndex] = p
        services[serviceIndex] = { ...line, products_used: prods }
        return { ...prev, appointment_services: services }
      })
  
      // mantém o agregado em sincronia
      setTimeout(() => syncProductsUsedFromServices(), 0)
    } catch (e) {
      console.error('[Modal] prefillProductCost error:', e)
    }
  }
  
  // carrega produtos sugeridos de um serviço (service_products) e auto-preenche custos (FIFO)
  const loadProductSuggestions = async (serviceIndex: number, serviceId: string) => {
    if (!user || !serviceId) return
    setLoadingProducts(true)
    try {
      // produtos do serviço
      const { data: serviceProducts, error: spErr } = await supabase
        .from('service_products')
        .select(`
          product_id,
          products:product_id (
            id, name, base_unit, unit_of_measure, product_type, unit_size_in_base
          )
        `)
        .eq('service_id', serviceId)
        .eq('user_id', user.id)
  
      if (spErr) throw spErr
  
      const internal = (serviceProducts || []).filter((sp: any) =>
        !sp.products?.product_type || sp.products?.product_type === 'internal'
      )
  
      if (internal.length === 0) {
        // sem sugeridos → zera os da linha
        setFormData(prev => {
          const services = [...(prev.appointment_services || [])]
          if (services[serviceIndex]) services[serviceIndex] = { ...services[serviceIndex], products_used: [] }
          return { ...prev, appointment_services: services }
        })
        setTimeout(() => syncProductsUsedFromServices(), 0)
        return
      }
  
      const ids = internal.map((sp: any) => sp.product_id)
      const costMap = await fetchOpenLotCostPerBase(ids)
  
      // detalhes (caso precise base_unit)
      const { data: prods, error: pErr } = await supabase
        .from('products')
        .select('id, name, base_unit, unit_of_measure, product_type')
        .in('id', ids)
  
      if (pErr) throw pErr
  
      const productsUsed: ServiceProductUsed[] = internal.map((sp: any) => {
        const pr = prods?.find(p => p.id === sp.product_id) as any
        return {
          product_id: sp.product_id,
          product_name: pr?.name || sp.products?.name || 'Produto',
          unit_of_measure: pr?.base_unit || pr?.unit_of_measure || 'unidade',
          quantity_used: null,
          cost_per_unit: costMap.get(sp.product_id) || 0,
          total_cost: 0,
          control_type: 'per_attendance'
        }
      })
  
      setFormData(prev => {
        const services = [...(prev.appointment_services || [])]
        if (services[serviceIndex]) {
          services[serviceIndex] = { ...services[serviceIndex], products_used: productsUsed }
        }
        return { ...prev, appointment_services: services }
      })
  
      setTimeout(() => syncProductsUsedFromServices(), 0)
    } catch (e: any) {
      console.error('[Modal] loadProductSuggestions error:', e)
      setError('Erro ao carregar produtos sugeridos: ' + (e?.message || ''))
    } finally {
      setLoadingProducts(false)
    }
  }


  // Sync products_used from appointment_services
  const syncProductsUsedFromServices = () => {
    setFormData(prev => {
      const aggregated: ServiceProductUsed[] = []
  
      prev.appointment_services?.forEach(service => {
        service.products_used?.forEach(product => {
          // só agrega per_attendance com quantidade > 0
          if (product.control_type === 'per_attendance' && safeNumber(product.quantity_used) > 0) {
            const qty = safeNumber(product.quantity_used)
            const total = Math.round(safeNumber(product.total_cost) * 100) / 100
  
            const idx = aggregated.findIndex(p => p.product_id === product.product_id)
            if (idx >= 0) {
              aggregated[idx].quantity_used = safeNumber(aggregated[idx].quantity_used) + qty
              aggregated[idx].total_cost = Math.round((safeNumber(aggregated[idx].total_cost) + total) * 100) / 100
            } else {
              aggregated.push({
                ...product,
                quantity_used: qty,
                total_cost: total
              })
            }
          }
        })
      })
  
      return { ...prev, products_used: aggregated }
    })
  }

  // Apply saved quantities to service products
  const applySavedQuantitiesToServiceProducts = (savedProductsUsed: ServiceProductUsed[]) => {
    console.log('[Modal] applySavedQuantitiesToServiceProducts called with:', savedProductsUsed)
    
    try {
      setFormData(prev => {
        const updatedAppointmentServices = prev.appointment_services?.map(service => {
          const updatedProductsUsed = service.products_used?.map(product => {
            const savedProduct = savedProductsUsed.find(sp => sp.product_id === product.product_id)
            if (savedProduct) {
              console.log(`[Modal] Applying saved quantity ${savedProduct.quantity_used} to product ${product.product_name}`)
              return {
                ...product,
                quantity_used: savedProduct.quantity_used,
                total_cost: savedProduct.total_cost
              }
            }
            return product
          }) || []
          
          return {
            ...service,
            products_used: updatedProductsUsed
          }
        }) || []
        
        console.log('[Modal] Updated appointment_services with saved quantities:', updatedAppointmentServices)
        
        return {
          ...prev,
          appointment_services: updatedAppointmentServices
        }
      })
      
      // Re-sync aggregated products_used after applying saved quantities
      setTimeout(() => {
        syncProductsUsedFromServices()
      }, 0)
      
    } catch (error: any) {
      console.error('Erro ao reidratar produtos na edição:', error.message)
    }
  }

  // Initialize form data
  useEffect(() => {
    // Only initialize when modal is open
    if (!isOpen) {
      initializedRef.current = false
      return
    }

    // Create stable initialization key
    const currentInitKey = `${appointment?.id || 'new'}|${initialValues?.date || ''}|${initialValues?.startTime || ''}|${initialValues?.professionalId || ''}`
    
    // Determine if we need to re-initialize
    const shouldInitialize = 
      !initializedRef.current || // First open
      currentInitKey !== lastInitKeyRef.current // Key changed

    if (!shouldInitialize) {
      console.log('[Modal][INIT] Skipping re-initialization, key unchanged:', currentInitKey)
      return
    }

    let initReason = 'unknown'
    
    if (appointment) {
      initReason = 'appointmentChange'
      console.log('[Modal] Initializing form with appointment:', appointment)
      
      setFormData({
        client_name: appointment.client_name || '',
        client_id: appointment.client_id || null,
        category: appointment.category || '',
        products_used: appointment.products_used || [],
        cost: appointment.cost || 0,
        professional_name: appointment.professional_name || '',
        professional_id: appointment.professional_id || null,
        payment_method: appointment.payment_method || '',
        start_time: appointment.start_time || '',
        end_time: appointment.end_time || '',
        date: appointment.date || '',
        service_id: appointment.service_id || null,
        service_revenue_price: appointment.service_revenue_price || null,
        discount_value: appointment.discount_value || 0,
        stock_updated: appointment.stock_updated || false,
        status: appointment.status || 'pendente',
        requires_confirmation: appointment.requires_confirmation || false,
        appointment_services: appointment.appointment_services || []
      })
      
      // Apply saved quantities if editing
      if (appointment.products_used && appointment.products_used.length > 0) {
        console.log('[Modal] Applying saved products_used to services:', appointment.products_used)
        setTimeout(() => {
          applySavedQuantitiesToServiceProducts(appointment.products_used)
        }, 100)
      }
    } else if (initialValues) {
      initReason = 'initialValuesChange'
      // Pre-fill form with initial values for new appointment
      setFormData({
        client_name: '',
        client_id: null,
        category: '',
        products_used: [],
        cost: 0,
        professional_name: initialValues?.professionalName || '',
        professional_id: initialValues?.professionalId || null,
        payment_method: '',
        start_time: initialValues?.startTime || '',
        end_time: '',
        date: initialValues?.date || '',
        service_id: null,
        service_revenue_price: null,
        discount_value: 0,
        stock_updated: false,
        status: 'pendente',
        requires_confirmation: false,
        appointment_services: []
      })
    } else {
      initReason = 'firstOpen'
      // Reset form for new appointment
      setFormData({
        client_name: '',
        client_id: null,
        category: '',
        products_used: [],
        cost: 0,
        professional_name: '',
        professional_id: null,
        payment_method: '',
        start_time: '',
        end_time: '',
        date: '',
        service_id: null,
        service_revenue_price: null,
        discount_value: 0,
        stock_updated: false,
        status: 'pendente',
        requires_confirmation: false,
        appointment_services: []
      })
    }
    
    // Mark as initialized and update key
    initializedRef.current = true
    lastInitKeyRef.current = currentInitKey
    
    console.log(`[Modal][INIT] reason=${initReason} key=${currentInitKey}`)
    
    // Log appointment_services length after initialization
    setTimeout(() => {
      setFormData(prev => {
        console.log(`[Modal][INIT] appointment_services.length=${prev.appointment_services?.length || 0}`)
        return prev
      })
    }, 0)
    
    setError('')
  }, [isOpen, appointment?.id])

  useEffect(() => {
    if (!isOpen) return
    if (!formData.appointment_services?.length) return
  
    // para cada linha, se não houver produtos sugeridos ainda, busca
    formData.appointment_services.forEach((svc, idx) => {
      if (svc?.service_id && (!svc.products_used || svc.products_used.length === 0)) {
        loadProductSuggestions(idx, svc.service_id)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, appointment?.id])
  
  const handleInputChange = (field: keyof typeof formData, value: any) => {
    if (field === 'client_id' && value) {
      const selectedClient = clients.find(c => c.id === value)
      if (selectedClient) {
        setFormData(prev => ({
          ...prev,
          client_id: value,
          client_name: selectedClient.name
        }))
        return
      }
    }

    if (field === 'professional_id' && value) {
      const selectedProfessional = staffMembers.find(s => s.id === value)
      if (selectedProfessional) {
        setFormData(prev => ({
          ...prev,
          professional_id: value,
          professional_name: selectedProfessional.nome,
          // Update professional_id for all services when appointment professional changes
          appointment_services: (prev.appointment_services || []).map(service => ({
            ...service,
            professional_id: value
          }))
        }))
        return
      }
    }

    if (field === 'service_revenue_price' || field === 'discount_value' || field === 'cost') {
      setFormData(prev => ({
        ...prev,
        [field]: toNumberOrNull(value)
      }))
    } else {
      setFormData(prev => ({
        ...prev,
        [field]: value
      }))
    }
  }

  const addService = () => {
    console.log('[Modal] addService clicked')
    if (services.length === 0) {
      setError('Nenhum serviço disponível. Cadastre serviços primeiro.')
      return
    }

    const firstSvc = services[0]
    const defaultPercent =
      staffMembers.find(s => s.id === formData.professional_id)?.comissao_percentual ?? null

    const newService: AppointmentService = {
      service_id: firstSvc.id,
      service_name: firstSvc.name,
      category: firstSvc.category,
      unit_price: firstSvc.price,
      duration_minutes: firstSvc.duration_minutes,
      professional_id: formData.professional_id,
      position: (formData.appointment_services?.length || 0) + 1,
      commission_percent: defaultPercent,
      commission_amount: defaultPercent != null ? calcCommissionAmount(firstSvc.price, defaultPercent) : null,
      products_used: []
    }

    setFormData(prev => ({
      ...prev,
      appointment_services: [...(prev.appointment_services || []), newService]
    }))
  }

  const removeService = (index: number) => {
    setFormData(prev => ({
      ...prev,
      appointment_services: prev.appointment_services?.filter((_, i) => i !== index) || []
    }))
    
    // Re-sync aggregated products after removing service
    setTimeout(() => {
      syncProductsUsedFromServices()
    }, 0)
  }

  const updateService = (index: number, field: keyof AppointmentService, value: any) => {
    setFormData(prev => {
      const updatedServices = [...(prev.appointment_services || [])]
  
      if (field === 'service_id' && value) {
        const selectedService = services.find(s => s.id === value)
        if (selectedService) {
          // Pega o percentual de comissão atual (se existir)
          const currentCommissionPercent = updatedServices[index].commission_percent

          updatedServices[index] = {
            ...updatedServices[index],
            service_id: value,
            service_name: selectedService.name,
            category: selectedService.category,
            unit_price: selectedService.price,
            duration_minutes: selectedService.duration_minutes,
            // Recalcula comissão baseada no novo preço e no percentual atual
            commission_amount: currentCommissionPercent != null
              ? calcCommissionAmount(selectedService.price, currentCommissionPercent)
              : null,
            // zera sugestões antes de recarregar
            products_used: []
          }
        }
      } else if (field === 'unit_price' || field === 'duration_minutes') {
          const toNum = toNumberOrNull(value)
          updatedServices[index] = {
            ...updatedServices[index],
            [field]: toNum
          } as any
        
          // se mudou o preço, recalcula o valor da comissão a partir do percent atual (se houver)
          if (field === 'unit_price') {
            const cp = updatedServices[index].commission_percent
            if (cp != null) {
              updatedServices[index].commission_amount = calcCommissionAmount(safeNumber(toNum), cp)
            } else {
              // Se commission_percent é null (proprietário), commission_amount também deve ser null
              updatedServices[index].commission_amount = null
            }
          }
      } else {
        updatedServices[index] = {
          ...updatedServices[index],
          [field]: value
        }
      }
  
      return { ...prev, appointment_services: updatedServices }
    })
  
    // se mudou o serviço → buscar sugestões
    if (field === 'service_id' && value) {
      setLoadingProducts(true)
      loadProductSuggestions(index, value).finally(() => setLoadingProducts(false))
    }
  }

  const handleCommissionPercentChange = (serviceIndex: number, raw: string) => {
    const percent = toNumberOrNull(raw)
    setFormData(prev => {
      const arr = [...(prev.appointment_services || [])]
      const svc = { ...(arr[serviceIndex] || {}) }
      svc.commission_percent = percent
      // Se percent for null (proprietário), commission_amount também deve ser null
      svc.commission_amount = percent != null ? calcCommissionAmount(safeNumber(svc.unit_price), percent) : null
      arr[serviceIndex] = svc
      return { ...prev, appointment_services: arr }
    })
  }
  
  const handleCommissionAmountChange = (serviceIndex: number, raw: string) => {
    const amount = toNumberOrNull(raw)
    setFormData(prev => {
      const arr = [...(prev.appointment_services || [])]
      const svc = { ...(arr[serviceIndex] || {}) }
      const price = safeNumber(svc.unit_price)
  
      svc.commission_amount = safeNumber(amount)
      // mantém percent coerente quando possível
      if (price > 0 && amount != null) {
        svc.commission_percent = Math.round(((safeNumber(amount) / price) * 100) * 100) / 100
      } else if (price === 0) {
        svc.commission_percent = null
      }
  
      arr[serviceIndex] = svc
      return { ...prev, appointment_services: arr }
    })
  }

  const addProductToService = (serviceIndex: number) => {
    if (products.length === 0) {
      setError('Nenhum produto disponível. Cadastre produtos primeiro.')
      return
    }
  
    // pega o 1º produto disponível
    const first = products[0]
    const newProduct: ServiceProductUsed = {
      product_id: first.id,
      product_name: first.name,
      unit_of_measure: (first as any).base_unit || first.unit_of_measure || 'unidade',
      quantity_used: null,
      cost_per_unit: 0, // será preenchido
      total_cost: 0,
      control_type: 'per_attendance'
    }
  
    let newIndex = 0
    setFormData(prev => {
      const updatedServices = [...(prev.appointment_services || [])]
      const line = { ...(updatedServices[serviceIndex] || {}) }
      const arr = [...(line.products_used || [])]
      arr.push(newProduct)
      newIndex = arr.length - 1
      updatedServices[serviceIndex] = { ...line, products_used: arr }
      return { ...prev, appointment_services: updatedServices }
    })
  
    // preenche custo (FIFO) para o 1º produto adicionado
    prefillProductCost(serviceIndex, newIndex, first.id)
  }


  const removeProductFromService = (serviceIndex: number, productIndex: number) => {
    setFormData(prev => {
      const updatedServices = [...(prev.appointment_services || [])]
      updatedServices[serviceIndex] = {
        ...updatedServices[serviceIndex],
        products_used: updatedServices[serviceIndex].products_used?.filter((_, i) => i !== productIndex) || []
      }
      
      return {
        ...prev,
        appointment_services: updatedServices
      }
    })
    
    // Re-sync aggregated products after removing product
    setTimeout(() => {
      syncProductsUsedFromServices()
    }, 0)
  }

  const handleProductChange = (
    serviceIndex: number,
    productIndex: number,
    field: keyof ServiceProductUsed,
    value: any
  ) => {
    setFormData(prev => {
      const updatedServices = [...(prev.appointment_services || [])]
      const updatedProducts = [...(updatedServices[serviceIndex].products_used || [])]
  
      if (field === 'product_id' && value) {
        const selectedProduct = products.find(p => p.id === value)
        if (selectedProduct) {
          // 🔹 zera quantidade/total ao trocar de produto
          updatedProducts[productIndex] = {
            ...updatedProducts[productIndex],
            product_id: value,
            product_name: selectedProduct.name,
            unit_of_measure: selectedProduct.unit_of_measure,
            quantity_used: null,
            total_cost: 0
            // cost_per_unit será preenchido pelo prefill (FIFO) abaixo
          }
        }
      } else if (field === 'quantity_used' || field === 'cost_per_unit') {
        const numericValue = toNumberOrNull(value)
  
        const current = {
          ...updatedProducts[productIndex],
          [field]: numericValue
        } as ServiceProductUsed
  
        const q = current.quantity_used == null ? 0 : Number(current.quantity_used)
        const c = current.cost_per_unit == null ? 0 : Number(current.cost_per_unit)
        current.total_cost = Math.round(q * c * 100) / 100
  
        updatedProducts[productIndex] = current
      } else {
        updatedProducts[productIndex] = {
          ...updatedProducts[productIndex],
          [field]: value
        }
      }
  
      updatedServices[serviceIndex] = {
        ...updatedServices[serviceIndex],
        products_used: updatedProducts
      }
  
      return { ...prev, appointment_services: updatedServices }
    })
  
    // 🔹 quando trocar o produto, preenche custo/total via FIFO
    if (field === 'product_id' && value) {
      prefillProductCost(serviceIndex, productIndex, value)
    }
  
    // 🔹 mantém o agregado sincronizado
    if (field === 'product_id' || field === 'quantity_used' || field === 'cost_per_unit') {
      setTimeout(() => {
        syncProductsUsedFromServices()
      }, 0)
    }
  }

  const handleProductQuantityChange = (
    serviceIndex: number,
    productIndex: number,
    rawValue: string
  ) => {
    // campo vazio -> null (para permitir apagar o "0")
    const parsed = rawValue.trim() === '' ? null : toNumberOrNull(rawValue)
  
    handleProductChange(serviceIndex, productIndex, 'quantity_used', parsed)
  
    // mantém o agregado sincronizado
    setTimeout(() => {
      syncProductsUsedFromServices()
    }, 0)
  }

  const calculateTotalDuration = () => {
    return formData.appointment_services?.reduce((total, service) => 
      total + safeNumber(service.duration_minutes), 0) || 0
  }

  const calculateTotalRevenue = () => {
    return formData.appointment_services?.reduce((total, service) => 
      total + safeNumber(service.unit_price), 0) || 0
  }

  // soma do custo de produtos (já arredondado a 2 casas)
  const calculateProductsCost = () => {
    const total = (formData.products_used || []).reduce(
      (sum, p) => sum + safeNumber(p.total_cost),
      0
    )
    return Math.round(total * 100) / 100
  }
  
  // soma das comissões dos serviços (já arredondado a 2 casas)
  const calculateTotalCommission = () => {
    const total = (formData.appointment_services || []).reduce(
      (sum, svc) => sum + safeNumber(svc.commission_amount),
      0
    )
    return Math.round(total * 100) / 100
  }
  
  // receita - custo produtos - comissão - desconto
  const calculateNetValue = () => {
    const revenue   = calculateTotalRevenue()
    const prodCost  = calculateProductsCost()
    const commTotal = calculateTotalCommission()
    const discount  = safeNumber(formData.discount_value)
  
    return Math.round((revenue - prodCost - commTotal - discount) * 100) / 100
  }

  const validateForm = () => {
    if (!formData.client_id) {
      return 'Selecione um cliente na lista ou crie um novo (botão "Criar e selecionar") antes de salvar.'
    }
  
    if (!formData.date) return 'Data é obrigatória'
    if (!formData.start_time) return 'Horário de início é obrigatório'
    if (!formData.professional_id) return 'Profissional é obrigatório'
  
    if (!formData.appointment_services || formData.appointment_services.length === 0) {
      return 'Pelo menos um serviço é obrigatório'
    }
  
    if (formData.status === 'finalizado' && !formData.payment_method) {
      return 'Forma de pagamento é obrigatória para agendamentos finalizados'
    }
  
    for (let i = 0; i < formData.appointment_services.length; i++) {
      const service = formData.appointment_services[i]
      if (!service.service_id) return `Serviço ${i + 1}: Selecione um serviço`
      if (safeNumber(service.unit_price) < 0) return `Serviço ${i + 1}: Preço não pode ser negativo`
      if (safeNumber(service.duration_minutes) <= 0) return `Serviço ${i + 1}: Duração deve ser maior que zero`
    }
  
    return null
  }

  // ↓↓↓ ADICIONE ESTE HELPER ANTES DO handleSubmit ↓↓↓
  // NOTE: Stock deduction logic has been moved to parent components
  // (AgendaByProfessionalDay.tsx and AgendaOverview.tsx) to avoid duplicate deductions.
  // The modal only prepares the data and calls onSave/onUpdate.

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (showNewClientForm && !formData.client_id) {
      setError('Você digitou um novo cliente. Clique em "Criar e selecionar" para cadastrá-lo antes de salvar o agendamento.')
      return
    }
    
    const validationError = validateForm()
    if (validationError) {
      setError(validationError)
      return
    }

    setLoading(true)
    setError('')

    try {
      // Calculate end time based on total duration
      const totalDuration = calculateTotalDuration()
      const calculatedEndTime = addMinutesToTime(formData.start_time, totalDuration)

      // Allow overlapping appointments for internal staff (allowOverlap = true)
      // This enables scenarios like attending multiple clients simultaneously
      if (formData.professional_id) {
        const hasConflict = await hasTimeConflict({
          userId: user!.id,
          professionalId: formData.professional_id,
          date: formData.date,
          startTime: formData.start_time,
          endTime: calculatedEndTime,
          ignoreAppointmentId: appointment?.id,
          allowOverlap: true
        })

        if (hasConflict) {
          setError(`Conflito de horário detectado para ${formData.professional_name}. Escolha outro horário ou profissional.`)
          setLoading(false)
          return
        }
      }

      // Prepare final form data
      const finalFormData = {
        ...formData,
        client_name: capitalizeWords(formData.client_name.trim()),
        end_time: calculatedEndTime,
        service_revenue_price: calculateTotalRevenue(),
        cost: formData.products_used.reduce((sum, product) => sum + safeNumber(product.total_cost), 0),
        // Always send stock_updated as false for new appointments
        // Parent component will handle stock deduction and update this flag
        stock_updated: appointment?.id ? formData.stock_updated : false
      }


      console.log('[Modal] finalFormData.products_used:', finalFormData.products_used)

      if (isEditing && appointment?.id) {
        await onUpdate(appointment.id, finalFormData)
      } else {
        await onSave(finalFormData)
      }
      
      onClose()
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar agendamento')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!appointment?.id) return

    try {
      await onDelete(appointment.id)
      onClose()
    } catch (err: any) {
      setError(err.message || 'Erro ao excluir agendamento')
    }
  }

  if (!isOpen) return null

  return (
    <>
      <div
        className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[1000] p-2 sm:p-4 animate-fade-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="appointment-modal-title"
      >
        <div className="bg-white rounded-xl shadow-xl w-full max-w-[calc(100vw-1rem)] sm:max-w-6xl h-[calc(100dvh-2rem)] sm:h-auto sm:max-h-[95dvh] flex flex-col overflow-hidden animate-slide-up">
          <div className="flex items-center justify-between p-3 sm:p-6 border-b border-gray-200 flex-shrink-0">
            <h2 id="appointment-modal-title" className="text-lg sm:text-xl font-semibold text-gray-900">
              {isEditing ? 'Editar Agendamento' : 'Novo Agendamento'}
            </h2>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <X className="h-5 w-5 text-gray-500" />
            </button>
          </div>

          {loadingData ? (
            <div className="flex items-center justify-center py-12 flex-1">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
              <span className="ml-3 text-gray-600">Carregando dados...</span>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
              <div className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-6 space-y-3 sm:space-y-6">
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg text-sm">
                  {error}
                </div>
              )}

              {/* Basic Information */}
              <div className="grid grid-cols-1 gap-2 sm:gap-4 min-w-0">
                <div className="relative">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Cliente <span className="text-red-500">*</span>
                  </label>

                  {/* Campo de busca + sugestões */}
                  <div className="relative">
                    <input
                      ref={clientInputRef}
                      type="text"
                      value={clientSearchTerm}
                      onChange={onClientSearchChange}
                      onKeyDown={handleClientInputKeyDown}
                      onFocus={() => setIsClientInputFocused(true)}
                      onBlur={() => setIsClientInputFocused(false)}
                      placeholder="Digite para buscar ou criar um novo cliente"
                      className="block w-full px-3 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors min-h-[44px]"
                    />

                    {/* Sugestões ao digitar */}
                      {!formData.client_id &&
                        isClientInputFocused &&
                        clientSearchTerm.trim().length > 0 &&
                        filteredClients.length > 0 && (
                        <ul
                          role="listbox"
                          className="absolute z-20 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow max-h-56 overflow-auto"
                        >
                          {filteredClients.slice(0, 8).map((c, i) => (
                            <li key={c.id}>
                              <button
                                type="button"
                                role="option"
                                aria-selected={i === highlightIndex}
                                className={`w-full text-left px-3 py-2 ${
                                  i === highlightIndex ? 'bg-purple-50' : 'hover:bg-gray-50'
                                }`}
                                onMouseEnter={() => setHighlightIndex(i)}
                                onMouseLeave={() => setHighlightIndex(-1)}
                                onMouseDown={(e) => { e.preventDefault(); onSelectClient(c) }}
                              >
                                <div className="font-medium text-gray-900">{capitalizeWords(c.name)}</div>
                                <div className="text-xs text-gray-500">{c.phone || c.email || 'Sem contato'}</div>
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                  </div>

                  {/* Mostra quem está selecionado (SEMPRE visível) */}
                  <div className="mt-2 text-xs text-gray-600">
                    <span className="mr-1">Selecionado:</span>
                    <span className="font-medium text-gray-900">
                      {capitalizeWords(formData.client_name || '') || 'Nenhum'}
                    </span>

                    {!!formData.client_id && (
                      <button
                        type="button"
                        className="ml-2 underline text-purple-700"
                        onClick={() => {
                          setFormData(prev => ({ ...prev, client_id: null, client_name: '' }))
                          setClientSearchTerm('')
                          setShowNewClientForm(false)
                          setNewClientData({ name: '', phone: '', email: '' })
                        }}
                      >
                        Trocar
                      </button>
                    )}
                  </div>

                  {/* CTA para criar novo cliente quando não houver matches */}
                  {filteredClients.length === 0 &&
                    clientSearchTerm.trim().length >= 2 &&
                    !formData.client_id &&
                    !showNewClientForm && (
                      <div className="mt-2 text-sm text-gray-600">
                        Nenhum cliente encontrado.&nbsp;
                        <button
                          type="button"
                          className="text-purple-700 underline"
                          onClick={() => {
                            setShowNewClientForm(true)
                            setNewClientData(prev => ({
                              ...prev,
                              name: clientSearchTerm.trim(), // pré-preenche o nome
                            }))
                          }}
                        >
                          Criar novo cliente "{capitalizeWords(clientSearchTerm.trim())}"
                        </button>
                      </div>
                  )}

                  {/* Formulário inline para criar novo cliente quando não houver matches */}
                  {showNewClientForm && (
                    <div className="mt-3 p-3 border border-dashed border-gray-300 rounded-lg">
                      <p className="text-sm text-gray-700 mb-2">
                        Nenhum cliente encontrado. Criar novo?
                      </p>
                      <div className="grid grid-cols-1 gap-2">
                        <input
                          type="text"
                          value={newClientData.name}
                          onChange={(e) =>
                            setNewClientData(prev => ({ ...prev, name: e.target.value }))
                          }
                          placeholder="Nome (obrigatório)"
                          className="px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 min-h-[44px]"
                        />
                        <input
                          type="tel"
                          value={newClientData.phone}
                          onChange={(e) =>
                            setNewClientData(prev => ({ ...prev, phone: e.target.value }))
                          }
                          placeholder="Telefone (obrigatório)"
                          className="px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 min-h-[44px]"
                        />
                        <input
                          type="email"
                          value={newClientData.email}
                          onChange={(e) =>
                            setNewClientData(prev => ({ ...prev, email: e.target.value }))
                          }
                          placeholder="E-mail (opcional)"
                          className="px-3 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 min-h-[44px]"
                        />
                      </div>
                      <div className="mt-3">
                        <Button
                          type="button"
                          onClick={onCreateNewClient}
                          className="flex items-center space-x-2"
                        >
                          <Plus className="h-4 w-4" />
                          <span>Criar e selecionar</span>
                        </Button>
                      </div>
                    </div>
                  )}
                </div>


                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Profissional <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={formData.professional_id || ''}
                    onChange={(e) => handleInputChange('professional_id', e.target.value || null)}
                    className="block w-full px-3 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                    required
                  >
                    <option value="">Selecione um profissional</option>
                    {staffMembers.map((staff) => (
                      <option key={staff.id} value={staff.id}>
                        {staff.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-4 min-w-0">
                  <div className="min-w-0">
                    <Input
                      label="Data"
                      type="date"
                      value={formData.date}
                      onChange={(e) => handleInputChange('date', e.target.value)}
                      required
                    />
                  </div>

                  <div className="min-w-0">
                    <Input
                      label="Início"
                      type="time"
                      value={formData.start_time}
                      onChange={(e) => handleInputChange('start_time', e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      value={formData.status}
                      onChange={(e) => handleInputChange('status', e.target.value)}
                      className="block w-full px-3 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                    >
                      <option value="pendente">Pendente</option>
                      <option value="confirmado">Confirmado</option>
                      <option value="finalizado">Finalizado</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Forma de Pagamento
                    </label>
                    <select
                      value={formData.payment_method}
                      onChange={(e) => handleInputChange('payment_method', e.target.value)}
                      className="block w-full px-3 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors"
                    >
                      <option value="">Selecione uma forma</option>
                      {PAYMENT_METHODS.map((method) => (
                        <option key={method} value={method}>
                          {method}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Services Section */}
              <div className="space-y-3 sm:space-y-4">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0">
                  <h3 className="text-base sm:text-lg font-medium text-gray-900">Serviços</h3>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={addService}
                    className="flex items-center space-x-2 w-full sm:w-auto justify-center min-h-[44px]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Adicionar Serviço</span>
                  </Button>
                </div>

                {formData.appointment_services && formData.appointment_services.length > 0 ? (
                  <div className="space-y-3 sm:space-y-4">
                    {formData.appointment_services.map((service, serviceIndex) => (
                      <div key={serviceIndex} className="bg-gray-50 p-3 sm:p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center justify-between mb-3 sm:mb-4">
                          <h4 className="text-sm sm:text-md font-medium text-gray-900">Serviço {serviceIndex + 1}</h4>
                          <Button
                            type="button"
                            variant="danger"
                            size="sm"
                            onClick={() => removeService(serviceIndex)}
                            className="flex items-center space-x-1 min-h-[44px]"
                          >
                            <Minus className="h-3 w-3" />
                            <span>Remover</span>
                          </Button>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:gap-4 mb-3 sm:mb-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                              Serviço <span className="text-red-500">*</span>
                            </label>
                            <select
                              value={service.service_id}
                              onChange={(e) => updateService(serviceIndex, 'service_id', e.target.value)}
                              className="block w-full px-3 py-3 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors min-h-[44px]"
                              required
                            >
                              <option value="">Selecione um serviço</option>
                              {services.map((svc) => (
                                <option key={svc.id} value={svc.id}>
                                  {svc.name} - {formatCurrency(svc.price, profile?.country || 'BR')}
                                </option>
                              ))}
                            </select>
                          </div>

                          <Input
                            label="Preço (R$)"
                            type="number"
                            min="0"
                            step="0.01"
                            value={formatForInput(service.unit_price)}
                            onChange={(e) => updateService(serviceIndex, 'unit_price', e.target.value)}
                            required
                          />

                          <Input
                            label="Duração (min)"
                            type="number"
                            min="1"
                            step="1"
                            value={formatForInput(service.duration_minutes)}
                            onChange={(e) => updateService(serviceIndex, 'duration_minutes', e.target.value)}
                            required
                          />
                        </div>

                        {/* Comissão do serviço (fora do grid anterior) */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 mb-2">
                          <Input
                            label="Comissão (%)"
                            type="number"
                            min="0"
                            step="0.01"
                            value={formatForInput(service.commission_percent)}
                            onChange={(e) => handleCommissionPercentChange(serviceIndex, e.target.value)}
                          />

                          <Input
                            label="Comissão (R$)"
                            type="number"
                            min="0"
                            step="0.01"
                            value={formatForInput(service.commission_amount)}
                            onChange={(e) => handleCommissionAmountChange(serviceIndex, e.target.value)}
                          />
                        </div>

                        {formData.professional_id && (
                          <div className="text-xs text-gray-500 mb-2">
                            Padrão do profissional: {staffMembers.find(s => s.id === formData.professional_id)?.comissao_percentual ?? '—'}%
                          </div>
                        )}

                        {/* Products Used in This Service */}
                        <div className="space-y-2 sm:space-y-3">
                          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-0">
                            <h5 className="text-xs sm:text-sm font-medium text-gray-700">Produtos Utilizados</h5>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => addProductToService(serviceIndex)}
                              className="flex items-center space-x-1 w-full sm:w-auto justify-center min-h-[44px]"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Produto</span>
                            </Button>
                          </div>

                          {service.products_used && service.products_used.length > 0 && (
                            <div className="space-y-2">
                              {service.products_used.map((product, productIndex) => (
                                <div key={productIndex} className="bg-white p-2 sm:p-3 rounded border border-gray-200">
                                  <div className="grid grid-cols-1 gap-2 sm:gap-3">
                                    <div>
                                      <label className="block text-xs font-medium text-gray-600 mb-1">Produto</label>
                                      <select
                                        value={product.product_id}
                                        onChange={(e) => handleProductChange(serviceIndex, productIndex, 'product_id', e.target.value)}
                                        className="block w-full px-3 py-3 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 min-h-[44px]"
                                      >
                                        {products.map((prod) => (
                                          <option key={prod.id} value={prod.id}>
                                            {prod.name}
                                          </option>
                                        ))}
                                      </select>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2">
                                      <div>
                                        <label className="block text-xs font-medium text-gray-600 mb-1">
                                          Qtd ({product.unit_of_measure})
                                        </label>
                                        <input
                                          type="number"
                                          min="0"
                                          step="0.01"
                                          value={product.quantity_used ?? ''}
                                          onChange={(e) => handleProductQuantityChange(serviceIndex, productIndex, e.target.value)}
                                          className="block w-full px-3 py-3 text-sm border border-gray-300 rounded focus:outline-none focus:ring-1 focus:ring-purple-500 min-h-[44px]"
                                        />
                                      </div>

                                      <div>
                                        <label className="block text-xs font-medium text-gray-600 mb-1">Total</label>
                                        <div className="px-3 py-3 text-sm bg-gray-100 rounded border min-h-[44px] flex items-center">
                                          {formatCurrency(safeNumber(product.total_cost), profile?.country || 'BR')}
                                        </div>
                                      </div>
                                    </div>

                                    <Button
                                      type="button"
                                      variant="danger"
                                      size="sm"
                                      onClick={() => removeProductFromService(serviceIndex, productIndex)}
                                      className="w-full sm:w-auto min-h-[44px]"
                                    >
                                      <Trash2 className="h-3 w-3 sm:mr-0 mr-2" />
                                      <span className="sm:hidden">Remover Produto</span>
                                    </Button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-6 sm:py-8 bg-gray-50 rounded-lg border border-gray-200">
                    <Tag className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-3 sm:mb-4 text-gray-300" />
                    <p className="text-sm sm:text-base text-gray-500 mb-3 sm:mb-0">Nenhum serviço adicionado</p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={addService}
                      className="mt-3 sm:mt-4 w-full sm:w-auto min-h-[44px]"
                    >
                      Adicionar Primeiro Serviço
                    </Button>
                  </div>
                )}
              </div>

              {/* Summary */}
              <div className="bg-purple-50 p-3 sm:p-4 rounded-lg border border-purple-200 mb-3 sm:mb-0">
                <h3 className="text-sm sm:text-md font-medium text-gray-900 mb-2 sm:mb-3">Resumo do Agendamento</h3>
                <div className="grid grid-cols-2 gap-2 sm:gap-4 text-xs sm:text-sm">
                  <div className="p-2 bg-white rounded">
                    <span className="block text-gray-600 text-xs mb-1">Duração Total:</span>
                    <div className="font-medium text-gray-900">{calculateTotalDuration()} min</div>
                  </div>

                  <div className="p-2 bg-white rounded">
                    <span className="block text-gray-600 text-xs mb-1">Receita Total:</span>
                    <div className="font-medium text-green-600">
                      {formatCurrency(calculateTotalRevenue(), profile?.country || 'BR')}
                    </div>
                  </div>

                  <div className="p-2 bg-white rounded">
                    <span className="block text-gray-600 text-xs mb-1">Custo Produtos:</span>
                    <div className="font-medium text-red-600">
                      {formatCurrency(calculateProductsCost(), profile?.country || 'BR')}
                    </div>
                  </div>

                  <div className="p-2 bg-white rounded">
                    <span className="block text-gray-600 text-xs mb-1">Comissão Total:</span>
                    <div className="font-medium text-blue-600">
                      {formatCurrency(calculateTotalCommission(), profile?.country || 'BR')}
                    </div>
                  </div>

                  <div className="p-2 bg-white rounded">
                    <span className="block text-gray-600 text-xs mb-1">Desconto:</span>
                    <div className="font-medium text-orange-600">
                      {formatCurrency(safeNumber(formData.discount_value), profile?.country || 'BR')}
                    </div>
                  </div>

                  <div className="p-2 bg-white rounded col-span-2 sm:col-span-1">
                    <span className="block text-gray-600 text-xs mb-1">Líquido:</span>
                    <div className="font-semibold text-gray-900 text-base">
                      {formatCurrency(calculateNetValue(), profile?.country || 'BR')}
                    </div>
                  </div>
                </div>
              </div>
              </div>

              {/* Actions */}
              <div className="flex-shrink-0 border-t border-gray-200 bg-white p-3 sm:p-6">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="order-2 sm:order-1">
                    {isEditing && (
                      <Button
                        type="button"
                        variant="danger"
                        onClick={() => setShowDeleteConfirm(true)}
                        className="flex items-center justify-center space-x-2 w-full sm:w-auto min-h-[44px]"
                      >
                        <Trash2 className="h-4 w-4" />
                        <span>Excluir</span>
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 order-1 sm:order-2">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={onClose}
                      disabled={loading}
                      className="min-h-[44px]"
                    >
                      Cancelar
                    </Button>
                    <Button
                      type="submit"
                      disabled={loading}
                      className="flex items-center justify-center space-x-2 min-h-[44px]"
                    >
                      <Save className="h-4 w-4" />
                      <span>{loading ? 'Salvando...' : 'Salvar'}</span>
                    </Button>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Delete Confirmation Modal - Rendered via Portal to escape z-index stacking context */}
      {showDeleteConfirm && ReactDOM.createPortal(
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[1100] p-4">
          <div className="bg-white rounded-lg p-4 sm:p-6 max-w-md w-full">
            <div className="flex items-center space-x-3 mb-3 sm:mb-4">
              <AlertCircle className="h-5 w-5 sm:h-6 sm:w-6 text-red-600" />
              <h3 className="text-base sm:text-lg font-semibold text-gray-900">Confirmar Exclusão</h3>
            </div>
            <p className="text-sm sm:text-base text-gray-600 mb-4 sm:mb-6">
              Tem certeza que deseja excluir este agendamento? Esta ação não pode ser desfeita.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 sm:gap-3">
              <Button
                variant="outline"
                onClick={() => setShowDeleteConfirm(false)}
                className="min-h-[44px]"
              >
                Cancelar
              </Button>
              <Button
                variant="danger"
                onClick={handleDelete}
                className="flex items-center justify-center space-x-2 min-h-[44px]"
              >
                <Trash2 className="h-4 w-4" />
                <span>Excluir</span>
              </Button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  )
}