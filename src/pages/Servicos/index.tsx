import React, { useState, useEffect } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Scissors, Plus, CreditCard as Edit, Trash2, Clock, DollarSign, Tag, Package } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { CategoryNavbar } from '../../components/Common/CategoryNavbar'
import { ServiceModal } from '../../components/Servicos/ServiceModal'
import { PasswordConfirmModal } from '../../components/Common/PasswordConfirmModal'
import { ServiceDependencyModal } from '../../components/Servicos/ServiceDependencyModal'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { safeNumber, formatCurrency } from '../../utils/numberUtils'
import { slugify } from '../../utils/stringUtils'

interface ServiceProduct {
  product_id: string
  product_name?: string
}

interface Service {
  id: string
  name: string
  description: string
  category: string
  duration_minutes: number
  price: number
  preco_variavel: boolean
  products?: ServiceProduct[]
  created_at: string
  updated_at: string
}

interface ServiceCategory {
  id: string
  name: string
  show_in_dropdown: boolean
}

interface GroupedServices {
  [categoryName: string]: Service[]
}

export const Servicos: React.FC = () => {
  const { t } = useTranslation('common')
  const { user, profile } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [services, setServices] = useState<Service[]>([])
  const [serviceCategories, setServiceCategories] = useState<ServiceCategory[]>([])
  const [groupedServices, setGroupedServices] = useState<GroupedServices>({})
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [selectedService, setSelectedService] = useState<Service | null>(null)
  const [showPasswordConfirmModal, setShowPasswordConfirmModal] = useState(false)
  const [serviceToDelete, setServiceToDelete] = useState<{ id: string; name: string } | null>(null)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [showDependencyModal, setShowDependencyModal] = useState(false)
  const [dependencyAppointments, setDependencyAppointments] = useState<any[]>([])

  // Refs for scrollspy
  const observerRef = React.useRef<IntersectionObserver | null>(null)
  const sectionRefs = React.useRef<Map<string, HTMLElement>>(new Map())

  // Determine if we're on the categories sub-page
  const isOnCategoriesPage = location.pathname.includes('/servicos/categorias')

  const fetchServices = async () => {
    if (!user) return

    setLoading(true)
    try {
      // Fetch service categories
      const { data: categoriesData, error: categoriesError } = await supabase
        .from('service_categories')
        .select('id, name, show_in_dropdown')
        .eq('user_id', user.id)
        .eq('show_in_dropdown', true)
        .order('name', { ascending: true })

      if (categoriesError) throw categoriesError

      // Fetch services
      const { data: servicesData, error: servicesError } = await supabase
        .from('services')
        .select('*, preco_variavel')
        .eq('user_id', user.id)
        .order('name', { ascending: true })

      if (servicesError) throw servicesError

      // For each service, fetch associated products
      const servicesWithProducts = await Promise.all(
        (servicesData || []).map(async (service) => {
          const { data: serviceProducts, error: productsError } = await supabase
            .from('service_products')
            .select(`
              product_id,
              products:product_id (
                name,
                unit_of_measure
              )
            `)
            .eq('service_id', service.id)

          if (productsError) {
            console.error('Erro ao buscar produtos do serviço:', productsError)
            return { ...service, products: [] }
          }

          const products = (serviceProducts || []).map(sp => ({
            product_id: sp.product_id,
            product_name: sp.products?.name || 'Produto não encontrado'
          }))

          return { ...service, products }
        })
      )

      // Group services by category
      const grouped: GroupedServices = {}
      const categories = categoriesData || []
      
      // Initialize groups for all categories
      categories.forEach(category => {
        grouped[category.name] = []
      })
      
      // Add services to their respective categories
      servicesWithProducts.forEach(service => {
        if (grouped[service.category]) {
          grouped[service.category].push(service)
        } else {
          // Handle services with categories not in the categories table
          if (!grouped[service.category]) {
            grouped[service.category] = []
          }
          grouped[service.category].push(service)
        }
      })
      
      // Remove empty categories
      Object.keys(grouped).forEach(categoryName => {
        if (grouped[categoryName].length === 0) {
          delete grouped[categoryName]
        }
      })
      setServices(servicesWithProducts)
      setServiceCategories(categories)
      setGroupedServices(grouped)
      
      // Set initial active category
      const firstCategory = Object.keys(grouped)[0]
      if (firstCategory && !activeCategorySlug) {
        setActiveCategorySlug(slugify(firstCategory))
      }
    } catch (error: any) {
      console.error('Erro ao buscar serviços:', error)
      setErrorMessage('Erro ao carregar serviços: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchServices()
  }, [user])

  // Setup scrollspy
  useEffect(() => {
    if (isOnCategoriesPage || Object.keys(groupedServices).length === 0) return

    // Cleanup previous observer
    if (observerRef.current) {
      observerRef.current.disconnect()
    }

    // Create new observer
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const categorySlug = entry.target.getAttribute('data-category-slug')
            if (categorySlug) {
              setActiveCategorySlug(categorySlug)
            }
          }
        })
      },
      {
        rootMargin: '-20% 0px -70% 0px', // Trigger when section is 20% from top
        threshold: 0.1
      }
    )

    // Observe all category sections
    sectionRefs.current.forEach((element) => {
      if (observerRef.current) {
        observerRef.current.observe(element)
      }
    })

    return () => {
      if (observerRef.current) {
        observerRef.current.disconnect()
      }
    }
  }, [groupedServices, isOnCategoriesPage])

  // Handle category click for smooth scroll
  const handleCategoryClick = (categorySlug: string) => {
    const element = sectionRefs.current.get(categorySlug)
    if (element) {
      element.scrollIntoView({
        behavior: 'smooth',
        block: 'start'
      })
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

  const openModal = (service?: Service) => {
    setSelectedService(service || null)
    setIsModalOpen(true)
    console.log('Abrindo modal, isModalOpen será:', true); // Adicione esta linha
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setSelectedService(null)
    setErrorMessage('')
    setSuccessMessage('')
  }

  const showSuccessMessage = (message: string) => {
    setSuccessMessage(message)
    setTimeout(() => setSuccessMessage(''), 3000)
  }

  const handleSaveService = async (serviceData: Omit<Service, 'id' | 'created_at' | 'updated_at'>) => {
    if (!user) throw new Error('Usuário não autenticado')
    console.log('Dados recebidos em handleSaveService:', serviceData); // Adicione esta linha

    // Convert numeric fields before saving
    const processedServiceData = {
      ...serviceData,
      duration_minutes: safeNumber(serviceData.duration_minutes),
      price: safeNumber(serviceData.price)
    }

    // Separar dados do serviço dos produtos
    const { products, ...serviceInfo } = processedServiceData

    // Inserir serviço
    const { data: newService, error: serviceError } = await supabase
      .from('services')
      .insert({
        ...serviceInfo,
        user_id: user.id
      })
      .select()
      .single()

    if (serviceError) throw serviceError

    // Inserir produtos associados
    if (products && products.length > 0) {
      const serviceProducts = products.map(product => ({
        service_id: newService.id,
        product_id: product.product_id,
        user_id: user.id
      }))

      const { error: productsError } = await supabase
        .from('service_products')
        .insert(serviceProducts)

      if (productsError) throw productsError
    }

    await fetchServices()
    showSuccessMessage('Serviço criado com sucesso!')
  }

  const handleUpdateService = async (id: string, serviceData: Omit<Service, 'id' | 'created_at' | 'updated_at'>) => {
    if (!user) throw new Error('Usuário não autenticado')
    console.log('Dados recebidos em handleUpdateService:', id, serviceData); // Adicione esta linha
    // Separar dados do serviço dos produtos
    const { products, ...serviceInfo } = serviceData

    // Atualizar serviço
    const { error: serviceError } = await supabase
      .from('services')
      .update(serviceInfo)
      .eq('id', id)

    if (serviceError) throw serviceError

    // Remover produtos existentes
    const { error: deleteError } = await supabase
      .from('service_products')
      .delete()
      .eq('service_id', id)

    if (deleteError) throw deleteError

    // Inserir novos produtos
    if (products && products.length > 0) {
      const serviceProducts = products.map(product => ({
        service_id: id,
        product_id: product.product_id,
        user_id: user.id
      }))

      const { error: productsError } = await supabase
        .from('service_products')
        .insert(serviceProducts)

      if (productsError) throw productsError
    }

    await fetchServices()
    showSuccessMessage('Serviço atualizado com sucesso!')
  }

  const checkServiceDependencies = async (serviceId: string) => {
    if (!user) return { hasDepencies: false, appointments: [] }

    try {
      // Query appointment_services to find appointments using this service
      const { data: appointmentServices, error } = await supabase
        .from('appointment_services')
        .select(`
          appointment_id,
          appointments:appointment_id (
            id,
            date,
            start_time,
            client_name,
            professional_name
          )
        `)
        .eq('service_id', serviceId)

      if (error) throw error

      // Extract unique appointments
      const appointments = appointmentServices
        ?.map(as => as.appointments)
        .filter((apt): apt is any => apt !== null) || []

      return {
        hasDependencies: appointments.length > 0,
        appointments
      }
    } catch (error: any) {
      console.error('Erro ao verificar dependências do serviço:', error)
      return { hasDependencies: false, appointments: [] }
    }
  }

  const handleDeleteService = async (id: string) => {
    const service = services.find(s => s.id === id)
    if (!service) return

    // Check if service is used in any appointments
    const { hasDependencies, appointments } = await checkServiceDependencies(id)

    if (hasDependencies) {
      // Show dependency modal instead of proceeding with deletion
      setServiceToDelete({ id, name: service.name })
      setDependencyAppointments(appointments)
      setShowDependencyModal(true)
      return
    }

    // No dependencies, proceed with password confirmation
    setServiceToDelete({ id, name: service.name })
    setShowPasswordConfirmModal(true)
  }

  const handleConfirmDeleteService = async (password: string): Promise<boolean> => {
    if (!user?.email || !serviceToDelete) return false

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

      // Password is correct, proceed with deletion
      // Os produtos associados serão removidos automaticamente devido ao ON DELETE CASCADE
      const { error } = await supabase
        .from('services')
        .delete()
        .eq('id', serviceToDelete.id)

      if (error) throw error

      await fetchServices()
      showSuccessMessage('Serviço excluído com sucesso!')
      setServiceToDelete(null)
      return true
    } catch (error: any) {
      setErrorMessage('Erro ao excluir serviço: ' + error.message)
      return false
    }
  }

  const formatPrice = (price: number) => {
    return formatCurrency(price, profile?.country || 'BR')
  }

  const formatDuration = (minutes: number) => {
    const mins = safeNumber(minutes)
    if (mins < 60) {
      return `${mins}min`
    }
    const hours = Math.floor(mins / 60)
    const remainingMinutes = mins % 60
    return remainingMinutes > 0 ? `${hours}h ${remainingMinutes}min` : `${hours}h`
  }

  // Prepare categories for navbar
  const navbarCategories = Object.keys(groupedServices).map(categoryName => ({
    slug: slugify(categoryName),
    name: categoryName,
    count: groupedServices[categoryName].length
  }))

  // If we're on the categories sub-page, render the outlet
  if (isOnCategoriesPage) {
    return (
      <div className="space-y-6">
        {/* Main Header */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{t('services.title')}</h1>
          <p className="mt-1 sm:mt-2 text-sm sm:text-base text-gray-600">{t('services.subtitle')}</p>
        </div>

        {/* Tab Navigation */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-1 overflow-hidden relative">
          <div className="p-2 sm:p-3">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => navigate('/app/servicos')}
                className="flex items-center justify-center space-x-2 px-3 sm:px-4 py-2 sm:py-3 text-sm font-medium rounded-lg transition-colors text-gray-600 hover:text-gray-900 hover:bg-gray-50 flex-1 sm:flex-initial"
                title={t('services.title')}
              >
                <Scissors className="h-4 w-4" />
                <span className="hidden sm:inline">{t('services.title')}</span>
              </button>
              <button
                onClick={() => navigate('/app/servicos/categorias')}
                className="flex items-center justify-center space-x-2 px-3 sm:px-4 py-2 sm:py-3 text-sm font-medium rounded-lg transition-colors bg-purple-100 text-purple-700 shadow-sm flex-1 sm:flex-initial"
                title={t('services.categories')}
              >
                <Tag className="h-4 w-4" />
                <span className="hidden sm:inline">{t('services.categories')}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Tab Content */}
        <Outlet />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">{t('services.title')}</h1>
          <p className="mt-1 sm:mt-2 text-sm sm:text-base text-gray-600">{t('services.subtitle')}</p>
        </div>
        <Button
          onClick={() => openModal()}
          className="flex items-center justify-center space-x-2"
          title={t('services.newService')}
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">{t('services.newService')}</span>
        </Button>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-1 overflow-hidden relative">
        <div className="p-2 sm:p-3">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => navigate('/app/servicos')}
              className="flex items-center justify-center space-x-2 px-3 sm:px-4 py-2 sm:py-3 text-sm font-medium rounded-lg transition-colors bg-purple-100 text-purple-700 shadow-sm flex-1 sm:flex-initial"
              title={t('services.title')}
            >
              <Scissors className="h-4 w-4" />
              <span className="hidden sm:inline">{t('services.title')}</span>
            </button>
            <button
              onClick={() => navigate('/app/servicos/categorias')}
              className="flex items-center justify-center space-x-2 px-3 sm:px-4 py-2 sm:py-3 text-sm font-medium rounded-lg transition-colors text-gray-600 hover:text-gray-900 hover:bg-gray-50 flex-1 sm:flex-initial"
              title={t('services.categories')}
            >
              <Tag className="h-4 w-4" />
              <span className="hidden sm:inline">{t('services.categories')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Messages */}
      {successMessage && (
        <div className="bg-green-50 border border-green-200 text-green-600 px-4 py-3 rounded-lg">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {errorMessage}
        </div>
      )}

      {/* Category Navigation */}
      {!loading && Object.keys(groupedServices).length > 1 && (
        <CategoryNavbar
          categories={navbarCategories}
          activeCategorySlug={activeCategorySlug}
          onCategoryClick={handleCategoryClick}
        />
      )}

      {/* Services by Category */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <span className="ml-3 text-gray-600">{t('actions.loading')}...</span>
          </div>
        ) : services.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-12">
              <Scissors className="h-16 w-16 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">{t('services.noServices')}</h3>
              <p className="text-gray-500 mb-6">
                Comece criando os serviços oferecidos pelo seu negócio para organizar melhor seus atendimentos.
              </p>
              <Button onClick={() => openModal()}>
                Criar Primeiro Serviço
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-8">
            {Object.keys(groupedServices).length === 0 ? (
              <div className="p-8">
                <div className="text-center py-12">
                  <Scissors className="h-16 w-16 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">{t('services.noServices')}</h3>
                  <p className="text-gray-500 mb-6">
                    Comece criando os serviços oferecidos pelo seu negócio para organizar melhor seus atendimentos.
                  </p>
                  <Button onClick={() => openModal()}>
                    Criar Primeiro Serviço
                  </Button>
                </div>
              </div>
            ) : (
              Object.entries(groupedServices).map(([categoryName, categoryServices]) => {
                const categorySlug = slugify(categoryName)
                
                return (
                  <div
                    key={categoryName}
                    ref={(el) => setSectionRef(categorySlug, el)}
                    data-category-slug={categorySlug}
                    className="px-6 pb-6"
                  >
                    {/* Category Header */}
                    <div className="flex items-center space-x-2 mb-4 pt-6">
                      <Tag className="h-5 w-5 text-purple-600" />
                      <h2 className="text-xl font-bold text-gray-900 notranslate" translate="no">{categoryName}</h2>
                      <span className="bg-purple-100 text-purple-700 text-xs font-medium px-2 py-1 rounded-full">
                        {categoryServices.length} serviço{categoryServices.length !== 1 ? 's' : ''}
                      </span>
                    </div>

                    {/* Services Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {categoryServices.map((service) => (
                        <div key={service.id} className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1">
                              <h3 className="text-base font-semibold text-gray-900 mb-1 notranslate" translate="no">{service.name}</h3>
                            </div>
                          </div>

                          {service.description && (
                            <p className="text-gray-600 text-sm mb-3 line-clamp-2">{service.description}</p>
                          )}

                          <div className="space-y-1.5 mb-3">
                            <div className="flex items-center justify-between text-sm">
                              <div className="flex items-center space-x-1 text-gray-600">
                                <Clock className="h-3 w-3" />
                                <span>{t('services.duration')}:</span>
                              </div>
                              <span className="font-medium text-gray-900">{formatDuration(service.duration_minutes)}</span>
                            </div>

                            <div className="flex items-center justify-between text-sm">
                              <div className="flex items-center space-x-1 text-gray-600">
                                <DollarSign className="h-3 w-3" />
                                <span>{t('products.price')}:</span>
                              </div>
                              <span className="font-medium text-green-600">
                                {service.preco_variavel ? t('services.variablePrice') : formatPrice(safeNumber(service.price))}
                              </span>
                            </div>

                          </div>

                          {service.products && service.products.length > 0 && (
                            <div className="mb-3">
                              <div className="flex items-center space-x-1 mb-1">
                                <Package className="h-3 w-3 text-gray-400" />
                                <span className="text-xs font-medium text-gray-700">Produtos:</span>
                              </div>
                              <div className="space-y-1">
                                {service.products.slice(0, 1).map((product, index) => (
                                  <div key={index} className="text-xs text-gray-600 bg-gray-50 px-2 py-1 rounded notranslate" translate="no">
                                    {product.product_name}
                                  </div>
                                ))}
                                {service.products.length > 1 && (
                                  <div className="text-xs text-gray-500">
                                    +{service.products.length - 1} mais produto(s)
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                            <div className="flex space-x-1">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openModal(service)}
                                className="flex items-center space-x-1 text-xs px-2 py-1"
                              >
                                <Edit className="h-3 w-3" />
                                <span>{t('actions.edit')}</span>
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => handleDeleteService(service.id)}
                                className="flex items-center space-x-1 text-xs px-2 py-1"
                              >
                                <Trash2 className="h-3 w-3" />
                                <span>{t('actions.delete')}</span>
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        )}
      </div>

      {/* Service Modal */}
      <ServiceModal
        isOpen={isModalOpen}
        onClose={closeModal}
        service={selectedService}
        onSave={handleSaveService}
        onUpdate={handleUpdateService}
      />

      {/* Service Dependency Modal */}
      <ServiceDependencyModal
        isOpen={showDependencyModal}
        onClose={() => {
          setShowDependencyModal(false)
          setServiceToDelete(null)
          setDependencyAppointments([])
        }}
        serviceName={serviceToDelete?.name || ''}
        appointments={dependencyAppointments}
      />

      {/* Password Confirmation Modal */}
      <PasswordConfirmModal
        isOpen={showPasswordConfirmModal}
        onClose={() => {
          setShowPasswordConfirmModal(false)
          setServiceToDelete(null)
        }}
        onConfirm={handleConfirmDeleteService}
        title="Confirmar Exclusão de Serviço"
        message="Esta ação removerá permanentemente o serviço e todos os produtos associados."
        itemName={serviceToDelete ? `o serviço "${serviceToDelete.name}"` : 'este serviço'}
        actionDescription="excluir"
        confirmButtonText="Confirmar Exclusão"
        passwordLabel="Digite sua senha para confirmar a exclusão"
        variant="danger"
      />
    </div>
  )
}