import React, { useState, useEffect } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { Scissors, Clock, DollarSign, Plus, Minus, ShoppingCart, AlertCircle, User, Tag, ChevronDown, ChevronUp } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { CategoryNavbar } from '../../components/Common/CategoryNavbar'
import { supabase } from '../../lib/supabase'
import { getBookingDraft, updateBookingDraft, initializeBookingDraft, calculateTotals } from '../../utils/bookingDraftUtils'
import { safeNumber, formatCurrency } from '../../utils/numberUtils'
import { slugify, capitalizeWords } from '../../utils/stringUtils'
import { getPublicSupabase, resolveUsernameToUserId } from '../../lib/supabasePublic'
import { injectDynamicManifest, removeDynamicManifest } from '../../utils/manifestInjection'
import type { SupabaseClient } from '@supabase/supabase-js'

interface Service {
  id: string
  name: string
  category: string
  description: string | null
  price: number
  preco_variavel: boolean
  duration_minutes: number
}

interface SelectedService {
  id: string
  name: string
  duration_minutes: number
  price: number
  preco_variavel: boolean
  category: string
}

interface ServiceCategory {
  id: string
  name: string
  show_in_dropdown: boolean
}

interface GroupedServices {
  [categoryName: string]: Service[]
}

interface StaffMember {
  id: string
  nome: string
  ativo: boolean
  color?: string // Added color property
}

export const AgendamentoPublico: React.FC = () => {
  const { salonId: identifier } = useParams<{ salonId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const [salonId, setSalonId] = useState<string | null>(null)
  const [resolving, setResolving] = useState(true)
  const pub = React.useMemo(() => (salonId ? getPublicSupabase(salonId) : null),[salonId])

  // Inject dynamic manifest for PWA
  useEffect(() => {
    injectDynamicManifest(location.pathname)

    return () => {
      removeDynamicManifest()
    }
  }, [location.pathname])

  // Resolve username to user_id
  useEffect(() => {
    if (!identifier) {
      setResolving(false)
      setError('Salão não encontrado')
      return
    }

    ;(async () => {
      try {
        const resolvedId = await resolveUsernameToUserId(identifier)
        if (resolvedId) {
          setSalonId(resolvedId)
        } else {
          setError('Salão não encontrado')
        }
      } catch (err) {
        console.error('Error resolving username:', err)
        setError('Erro ao carregar informações do salão')
      } finally {
        setResolving(false)
      }
    })()
  }, [identifier])


  const [services, setServices] = useState<Service[]>([])
  const [serviceCategories, setServiceCategories] = useState<ServiceCategory[]>([])
  const [groupedServices, setGroupedServices] = useState<GroupedServices>({})
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>('')
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([])
  const [selectedServices, setSelectedServices] = useState<SelectedService[]>([])
  const [selectedProfessionalId, setSelectedProfessionalId] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [loadingStaff, setLoadingStaff] = useState(false)
  const [error, setError] = useState('')
  const [salonInfo, setSalonInfo] = useState<{ business_name: string } | null>(null)
  const [isHydrated, setIsHydrated] = useState(false)
  const [salonCountry, setSalonCountry] = useState('BR')
  const [expandedCategories, setExpandedCategories] = useState<Set<string>>(new Set())

  // Refs for scrollspy
  const observerRef = React.useRef<IntersectionObserver | null>(null)
  const sectionRefs = React.useRef<Map<string, HTMLElement>>(new Map())

  // container que rola a lista de categorias/serviços
  const listRef = React.useRef<HTMLDivElement>(null)

  // Check if a service is selected
  const isServiceSelected = (serviceId: string): boolean => {
    return selectedServices.some(service => service.id === serviceId)
  }

  // Toggle category expanded state
  const toggleCategoryExpanded = (categoryName: string) => {
    setExpandedCategories(prev => {
      const newSet = new Set(prev)
      if (newSet.has(categoryName)) {
        newSet.delete(categoryName)
      } else {
        newSet.add(categoryName)
      }
      return newSet
    })
  }

  // Check if category is expanded
  const isCategoryExpanded = (categoryName: string): boolean => {
    return expandedCategories.has(categoryName)
  }

  // Toggle service selection
  const toggleServiceSelection = (service: Service) => {
    if (isServiceSelected(service.id)) {
      // Remove service
      setSelectedServices(prev => prev.filter(s => s.id !== service.id))
    } else {
      // Add service
      const selectedService: SelectedService = {
        id: service.id,
        name: service.name,
        duration_minutes: service.duration_minutes,
        price: service.price,
        preco_variavel: service.preco_variavel,
        category: service.category
      }
      setSelectedServices(prev => [...prev, selectedService])
    }
  }

  // Initialize or load booking draft on mount
  useEffect(() => {
    if (salonId) {
      const existingDraft = getBookingDraft()
      
      if (existingDraft && existingDraft.salonId === salonId) {
        // Re-hydrate from existing draft
        setSelectedServices(existingDraft.selectedServices)
        
        // Only set professional ID if it exists in draft - don't overwrite with empty string
        if (existingDraft.selectedProfessionalId) {
          setSelectedProfessionalId(existingDraft.selectedProfessionalId)
          console.log('🔄 Re-hydrated professional from booking draft:', existingDraft.selectedProfessionalId)
        }
        
        console.log('🔄 Re-hidrating services from booking draft:', existingDraft.selectedServices.length, 'services')
      } else {
        // Initialize new draft
        initializeBookingDraft(salonId)
        console.log('🆕 Initialized new booking draft for salon:', salonId)
      }
      
      setIsHydrated(true)
    }
  }, [salonId])

  // Validate professional selection when staff members are loaded
  useEffect(() => {
    if (staffMembers.length === 0) return

    if (selectedProfessionalId && selectedProfessionalId !== 'any') {
      const exists = staffMembers.some(s => s.id === selectedProfessionalId && s.ativo)
      if (!exists) {
        // limpar seleção inválida
        setSelectedProfessionalId('')
        updateBookingDraft({ selectedProfessionalId: null })
        console.warn('[SERVIÇOS] Profissional do draft não está mais ativo. Limpando seleção.')
      }
    }
    // IMPORTANT: não auto-setar "o primeiro" staff.
    // Se quiser padrão, setar apenas 'any' quando vazio — nunca trocar um ID já definido.
  }, [staffMembers, selectedProfessionalId])

  // Validate professional selection when staff members are loaded
  useEffect(() => {
    if (staffMembers.length > 0 && selectedProfessionalId && selectedProfessionalId !== 'any') {
      const professional = staffMembers.find(s => s.id === selectedProfessionalId && s.ativo)
      if (!professional) {
        console.warn('⚠️ Professional from booking draft is no longer active:', {
          draftProfessionalId: selectedProfessionalId,
          activeStaff: staffMembers.map(s => ({ id: s.id, nome: s.nome, ativo: s.ativo }))
        })
        
        // Clear invalid professional selection
        setSelectedProfessionalId('')
        setError('O profissional selecionado não está mais disponível. Por favor, selecione um profissional novamente.')
        
        // Clear from booking draft
        updateBookingDraft({
          selectedProfessionalId: null,
          selectedDate: null,
          selectedTime: null
        })
      } else {
        console.log('✅ Professional validated on service page:', {
          professionalId: selectedProfessionalId,
          professionalName: professional.nome
        })
      }
    }
  }, [staffMembers, selectedProfessionalId])

  // 1) PERFIL (via RPC, seguro)
  const fetchSalonInfo = async (pubClient: ReturnType<typeof getPublicSupabase>, salonId: string) => {
    try {
      const { data, error } = await pubClient.rpc('profile_public_info', { p_user_id: salonId })
      if (error) throw error
      const row = Array.isArray(data) ? data[0] : data
      setSalonInfo(row ?? null)
    } catch (error: any) {
      console.error('Erro ao buscar informações do salão:', error)
      setError('Salão não encontrado')
    }
  }
  
  // 2) SERVIÇOS + CATEGORIAS (usa pub!)
  const fetchServices = async (pubClient: ReturnType<typeof getPublicSupabase>, salonId: string) => {
    setLoading(true)
    try {
      const { data: categoriesData, error: categoriesError } = await pubClient
        .from('service_categories')
        .select('id, name, show_in_dropdown')
        .eq('user_id', salonId)
        .eq('show_in_dropdown', true)
        .order('name', { ascending: true })
      if (categoriesError) throw categoriesError
  
      const { data: servicesData, error } = await pubClient
        .from('services')
        .select('id, name, category, description, price, preco_variavel, duration_minutes, user_id, is_public')
        .eq('user_id', salonId)
        .order('name', { ascending: true })
      if (error) throw error
  
      // DEBUG opcional:
      console.log('[DEBUG services anon]', { count: servicesData?.length ?? 0, sample: servicesData?.slice(0, 3) })
  
      setServices(servicesData || [])
  
      // agrupa
      const grouped: GroupedServices = {}
      const categories = categoriesData || []
      categories.forEach(category => {
        grouped[category.name] = []
      })
      ;(servicesData || []).forEach(service => {
        if (!grouped[service.category]) grouped[service.category] = []
        grouped[service.category].push(service as Service)
      })
      Object.keys(grouped).forEach((cat) => {
        if (grouped[cat].length === 0) delete grouped[cat]
      })
      setServiceCategories(categories)
      setGroupedServices(grouped)
  
      const firstCategory = Object.keys(grouped)[0]
      if (firstCategory && !activeCategorySlug) {
        setActiveCategorySlug(slugify(firstCategory))
      }
    } catch (error: any) {
      console.error('Erro ao buscar serviços:', error)
      setError('Erro ao carregar serviços')
    } finally {
      setLoading(false)
    }
  }
  
  // 3) STAFF (RPC com pub)
  const fetchStaffMembers = async (pubClient: ReturnType<typeof getPublicSupabase>, salonId: string) => {
    setLoadingStaff(true)
    try {
      const { data, error } = await pubClient.rpc('staff_public', { p_user_id: salonId })
      if (error) throw error
      setStaffMembers((data || []).map((s: any) => ({
        id: s.id,
        nome: s.nome,
        ativo: s.ativo,
        color: s.color
      })))
    } catch (error: any) {
      console.error('Erro ao buscar profissionais (RPC):', error)
      setStaffMembers([])
      setError('Erro ao carregar profissionais.')
    } finally {
      setLoadingStaff(false)
    }
  }

  useEffect(() => {
    if (!salonId || !pub) return
    // opcional: logs pra debug
    console.log('[pub ready]', salonId)

    fetchSalonInfo(pub, salonId)
    fetchServices(pub, salonId)
    fetchStaffMembers(pub, salonId)
  }, [salonId, pub])

  // Expand all categories by default when services are loaded
  useEffect(() => {
    if (Object.keys(groupedServices).length > 0) {
      const allCategories = new Set(Object.keys(groupedServices))
      setExpandedCategories(allCategories)
    }
  }, [groupedServices])

  // Setup scrollspy
  useEffect(() => {
    if (Object.keys(groupedServices).length === 0) return
  
    // sempre limpar anterior
    if (observerRef.current) {
      observerRef.current.disconnect()
    }
  
    const rootEl = listRef.current
    if (!rootEl) return
  
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const categorySlug = entry.target.getAttribute('data-category-slug')
            if (categorySlug) setActiveCategorySlug(categorySlug)
          }
        })
      },
      {
        root: rootEl,                 // 👈 agora o root é o container scrollável
        rootMargin: '0px 0px -60% 0px',
        threshold: 0.1,
      }
    )
  
    observerRef.current = obs
  
    // observar as seções reais
    sectionRefs.current.forEach((el) => {
      if (el) obs.observe(el)
    })
  
    return () => {
      obs.disconnect()
    }
  }, [groupedServices])


  // Handle category click for smooth scroll
  const handleCategoryClick = (categorySlug: string) => {
    const el = sectionRefs.current.get(categorySlug)
    const container = listRef.current
    if (!el || !container) return
    try {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } catch {
      container.scrollTo({ top: el.offsetTop, behavior: 'smooth' })
    }
  }

  // Register section ref
  const setSectionRef = (categorySlug: string, element: HTMLElement | null) => {
    if (element) {
      sectionRefs.current.set(categorySlug, element)
    } else {
      sectionRefs.current.delete(categorySlug)
    }
  }

  // Update booking draft whenever selected services change
  useEffect(() => {
    if (isHydrated && salonId) {
      const { totalDuration, totalPrice } = calculateTotals(selectedServices)

      let professionalName: string | null = null
      if (selectedProfessionalId === 'any') {
        professionalName = 'Qualquer profissional'
      } else if (selectedProfessionalId) {
        const professional = staffMembers.find(s => s.id === selectedProfessionalId)
        professionalName = professional?.nome || null
      }

      updateBookingDraft({
        salonId,
        selectedServices,
        totalDuration,
        totalPrice,
        selectedProfessionalId,
        selectedProfessionalName: professionalName
      })

      console.log('💾 Updated booking draft:', {
        servicesCount: selectedServices.length,
        totalDuration,
        totalPrice,
        professionalId: selectedProfessionalId,
        professionalName
      })
    }
  }, [selectedServices, selectedProfessionalId, isHydrated, salonId, staffMembers])

  // Calculate total duration
  const getTotalDuration = () => {
    return selectedServices.reduce((total, service) => total + service.duration_minutes, 0)
  }

  // Calculate total price
  const getTotalPrice = () => {
    const hasVariablePrice = selectedServices.some(s => s.preco_variavel)
    if (hasVariablePrice) {
      return null // Will show "A confirmar"
    }
    return selectedServices.reduce((total, service) => total + service.price, 0)
  }

  // Format duration
  const formatDuration = (minutes: number) => {
    const mins = safeNumber(minutes)
    if (mins < 60) {
      return `${mins} min`
    }
    const hours = Math.floor(mins / 60)
    const remainingMinutes = mins % 60
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}min` : `${hours}h`
  }

  // Get service description
  const getServiceDescription = (service: Service) => {
    if (service.description && service.description.trim()) {
      return service.description
    }
    return service.category
  }

  // Prepare categories for navbar
  const navbarCategories = Object.keys(groupedServices).map(categoryName => ({
    slug: slugify(categoryName),
    name: capitalizeWords(categoryName),
    count: groupedServices[categoryName].length
  }))

  // Handle next step
  const handleNext = () => {
    if (!selectedProfessionalId) {
      setError('Selecione um profissional para continuar')
      return
    }
    
    // Navigate to calendar page
    navigate(`/book/${identifier}/calendario`)
  }

  // Handle professional selection
  const handleProfessionalSelect = (professionalId: string) => {
    setSelectedProfessionalId(professionalId)
    setError('') // Clear any previous errors
    
    // 🔴 IMPORTANTE: ao trocar de profissional, invalida data/hora do draft
    updateBookingDraft({
      selectedProfessionalId: professionalId,
      selectedDate: null,
      selectedTime: null,
    })
    
    console.log('👤 Professional selected on service page:', {
      professionalId,
      professionalName: professionalId === 'any' ? 'Qualquer profissional' : staffMembers.find(s => s.id === professionalId)?.nome
    })
  }

  if (resolving) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 mx-auto mb-4 border-b-2 border-purple-600"></div>
          <p className="text-gray-600">Carregando agendamento...</p>
        </div>
      </div>
    )
  }

  if (!salonId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <AlertCircle className="h-12 w-12 mx-auto mb-4 text-red-500" />
          <h1 className="text-xl font-semibold text-gray-900 mb-2">Salão não identificado</h1>
          <p className="text-gray-600">Verifique o link de agendamento</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50" style={{ paddingBottom: 'max(1rem, calc(1rem + env(safe-area-inset-bottom)))' }}>
      {/* Header */}
      <div className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="text-center">
            <div className="flex items-center justify-center mb-2">
              <div className="bg-purple-100 p-2 rounded-full">
                <img 
                  src="/icons/kllino_logo_192.png" 
                  alt="Kllino Logo" 
                  className="h-6 w-6"
                />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">
              Escolha seus Serviços
            </h1>
            {salonInfo && (
              <p className="text-lg text-purple-600 font-medium">
                {capitalizeWords(salonInfo.business_name)}
              </p>
            )}
            <p className="text-gray-600 text-sm mt-1">
              Selecione um ou mais serviços para seu agendamento
            </p>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {error && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg z-40 p-4">
            {error}
          </div>
        )}

        <div className="lg:grid lg:grid-cols-4 lg:gap-8 pb-32 lg:pb-0">
          {/* Services List */}
          <div className="lg:col-span-3 mb-6 lg:mb-0">
            {/* Category Navigation */}
            {!loading && Object.keys(groupedServices).length > 1 && (
              <CategoryNavbar
                categories={navbarCategories}
                activeCategorySlug={activeCategorySlug}
                onCategoryClick={handleCategoryClick}
                className="mb-6"
              />
            )}

            <div
              ref={listRef}
              className="max-h-[70vh] overflow-y-auto scroll-smooth pr-1"
            >
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
                  <span className="ml-3 text-gray-600">Carregando serviços...</span>
                </div>
              ) : services.length === 0 ? (
                <div className="text-center py-12">
                  <Scissors className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum serviço disponível</h3>
                  <p className="text-gray-500">
                    Este salão ainda não cadastrou serviços para agendamento online.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {Object.entries(groupedServices).map(([categoryName, categoryServices]) => {
                    const categorySlug = slugify(categoryName)
                    const isExpanded = isCategoryExpanded(categoryName)

                    return (
                      <div
                        key={categoryName}
                        ref={(el) => setSectionRef(categorySlug, el)}
                        data-category-slug={categorySlug}
                        className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden scroll-mt-4"
                      >
                        {/* Category Header - Clickable */}
                        <button
                          onClick={() => toggleCategoryExpanded(categoryName)}
                          className="w-full flex items-center justify-between px-4 py-3 bg-gray-100 hover:bg-gray-200 transition-colors"
                        >
                          <div className="flex items-center space-x-2">
                            <Tag className="h-4 w-4 text-purple-600" />
                            <h2 className="text-base font-bold text-gray-900">{capitalizeWords(categoryName)}</h2>
                            <span className="bg-purple-100 text-purple-700 text-xs font-medium px-2 py-0.5 rounded-full">
                              {categoryServices.length}
                            </span>
                          </div>
                          {isExpanded ? (
                            <ChevronUp className="h-5 w-5 text-gray-400" />
                          ) : (
                            <ChevronDown className="h-5 w-5 text-gray-400" />
                          )}
                        </button>

                        {/* Services List - Collapsible */}
                        {isExpanded && (
                          <div className="border-t border-gray-200">
                            {categoryServices.map((service) => (
                              <label
                                key={service.id}
                                className={`flex items-center px-4 py-3 border-b border-gray-100 last:border-b-0 cursor-pointer transition-colors hover:bg-gray-50 ${
                                  isServiceSelected(service.id) ? 'bg-purple-50' : ''
                                }`}
                              >
                                {/* Checkbox */}
                                <input
                                  type="checkbox"
                                  checked={isServiceSelected(service.id)}
                                  onChange={() => toggleServiceSelection(service)}
                                  className="h-4 w-4 text-purple-600 border-gray-300 rounded focus:ring-purple-500 cursor-pointer"
                                />

                                {/* Service Info */}
                                <div className="flex-1 ml-3 flex items-center justify-between">
                                  <span className="text-sm font-medium text-gray-900">
                                    {capitalizeWords(service.name)}
                                  </span>

                                  <div className="flex items-center space-x-3 text-xs text-gray-600">
                                    <span className="flex items-center">
                                      <Clock className="h-3 w-3 mr-1" />
                                      {formatDuration(service.duration_minutes)}
                                    </span>
                                    <span className="text-gray-300">•</span>
                                    <span className={`font-medium ${service.preco_variavel ? 'text-orange-600' : 'text-green-600'}`}>
                                      {service.preco_variavel ? 'A confirmar' : formatCurrency(safeNumber(service.price), salonCountry)}
                                    </span>
                                  </div>
                                </div>
                              </label>
                            ))}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Professional Selection */}
            {selectedServices.length > 0 && (
              <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-200 p-6 relative z-50">
                <div className="flex items-center space-x-2 mb-4">
                  <User className="h-5 w-5 text-purple-600" />
                  <h3 className="text-lg font-semibold text-gray-900">Escolha o Profissional</h3>
                </div>
                
                {loadingStaff ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-purple-600"></div>
                    <span className="ml-3 text-gray-600">Carregando profissionais...</span>
                  </div>
                ) : staffMembers.length === 0 ? (
                  <div className="text-center py-8">
                    <User className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum profissional disponível</h3>
                    <p className="text-gray-500">
                      Este salão ainda não cadastrou profissionais para agendamento online.
                    </p>
                  </div>
                ) : (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Selecione o profissional <span className="text-red-500">*</span>
                    </label>
                    <select
                      value={selectedProfessionalId}
                      onChange={(e) => handleProfessionalSelect(e.target.value)}
                      className="block w-full px-3 py-2 border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-colors relative z-50"
                      required
                    >
                      <option value="">Escolha um profissional</option>
                      <option value="any">Qualquer profissional</option>
                      {staffMembers.map((staff) => (
                        <option key={staff.id} value={staff.id}>
                          {staff.nome}
                        </option>
                      ))}
                    </select>
                    <p className="mt-2 text-sm text-gray-500">
                      {selectedProfessionalId === 'any' 
                        ? 'Você escolheu "Qualquer profissional". Os horários mostrados serão baseados na disponibilidade geral.'
                        : 'Selecione o profissional para ver os horários disponíveis na próxima etapa.'
                      }
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Mobile Summary - Regular Block Element */}
            {selectedServices.length > 0 && (
              <div className="lg:hidden bg-white rounded-xl shadow-sm border border-gray-200 p-6 mt-6 relative z-30">
                <div className="flex items-center space-x-2 mb-4">
                  <ShoppingCart className="h-4 w-4 text-purple-600" />
                  <span className="text-sm font-medium text-gray-900">
                    {selectedServices.length} serviço{selectedServices.length !== 1 ? 's' : ''} selecionado{selectedServices.length !== 1 ? 's' : ''}
                  </span>
                </div>

                <div className="space-y-3 mb-4">
                  {selectedServices.map((service) => (
                    <div key={service.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-b-0">
                      <div className="flex-1">
                        <p className="text-sm font-medium text-gray-900">{capitalizeWords(service.name)}</p>
                        <div className="flex items-center space-x-2 mt-1">
                          <span className="text-xs text-gray-500">
                            {formatDuration(safeNumber(service.duration_minutes))}
                          </span>
                          <span className="text-xs text-gray-300">•</span>
                          <span className="text-xs text-gray-500">
                            {service.preco_variavel ? 'A confirmar' : formatCurrency(safeNumber(service.price), salonCountry)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="border-t border-gray-200 pt-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700">Duração Total:</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {formatDuration(getTotalDuration())}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700">Preço Total:</span>
                    <span className="text-sm font-semibold text-gray-900">
                      {getTotalPrice() === null ? 'A confirmar' : formatCurrency(getTotalPrice()!, salonCountry)}
                    </span>
                  </div>
                </div>

                <Button
                  onClick={handleNext}
                  disabled={!selectedProfessionalId}
                  className="w-full mt-4 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg"
                >
                  {selectedProfessionalId ? 'Próximo' : 'Selecione um profissional'}
                </Button>
              </div>
            )}
          </div>

          {/* Desktop Summary - Sticky Right Panel */}
          <div className="hidden lg:block lg:col-span-1">
            <div className="sticky top-24 z-30 relative">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center space-x-2 mb-4">
                  <ShoppingCart className="h-5 w-5 text-purple-600" />
                  <h3 className="text-lg font-semibold text-gray-900">Resumo do Agendamento</h3>
                </div>

                {selectedServices.length === 0 ? (
                  <div className="text-center py-8">
                    <div className="text-gray-400 mb-2">
                      <ShoppingCart className="h-8 w-8 mx-auto" />
                    </div>
                    <p className="text-gray-500 text-sm">
                      Nenhum serviço selecionado
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-3 mb-6">
                      {selectedServices.map((service) => (
                        <div key={service.id} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-b-0">
                          <div className="flex-1">
                            <p className="text-sm font-medium text-gray-900">{capitalizeWords(service.name)}</p>
                            <div className="flex items-center space-x-2 mt-1">
                              <span className="text-xs text-gray-500">
                               {formatDuration(safeNumber(service.duration_minutes))}
                              </span>
                              <span className="text-xs text-gray-300">•</span>
                              <span className="text-xs text-gray-500">
                               {service.preco_variavel ? 'A confirmar' : formatCurrency(safeNumber(service.price))}
                              </span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="border-t border-gray-200 pt-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-700">Duração Total:</span>
                        <span className="text-sm font-semibold text-gray-900">
                          {formatDuration(getTotalDuration())}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-700">Preço Total:</span>
                        <span className="text-sm font-semibold text-gray-900">
                          {getTotalPrice() === null ? 'A confirmar' : formatCurrency(getTotalPrice()!)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-700">Desconto:</span>
                        <span className="text-sm font-semibold text-gray-900">
                          R$ 0,00
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-gray-200 pt-2">
                        <span className="text-sm font-medium text-gray-700">Total a Pagar:</span>
                        <span className="text-sm font-bold text-green-600">
                          {getTotalPrice() === null ? 'A confirmar' : formatCurrency(getTotalPrice()!)}
                        </span>
                      </div>
                    </div>

                    <Button
                      onClick={handleNext}
                      disabled={!selectedProfessionalId}
                      className="w-full mt-6 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg transform transition hover:scale-105"
                    >
                      {selectedProfessionalId ? 'Próximo' : 'Selecione um profissional'}
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}