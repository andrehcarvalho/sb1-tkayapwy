import { useState, useEffect, useMemo } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

interface Service {
  id: string
  name: string
  category: string
  duration_minutes: number
  price: number
}

interface CategoryGroup {
  categoryName: string
  services: Service[]
}

export const useStaffServices = (staffId?: string) => {
  const { user } = useAuth()
  const [services, setServices] = useState<Service[]>([])
  const [selectedServiceIds, setSelectedServiceIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Group services by category
  const categorizedServices = useMemo(() => {
    const grouped: Record<string, Service[]> = {}

    services.forEach(service => {
      const category = service.category || 'Sem Categoria'
      if (!grouped[category]) {
        grouped[category] = []
      }
      grouped[category].push(service)
    })

    // Convert to array and sort by category name
    return Object.entries(grouped)
      .map(([categoryName, services]) => ({
        categoryName,
        services: services.sort((a, b) => a.name.localeCompare(b.name))
      }))
      .sort((a, b) => a.categoryName.localeCompare(b.categoryName))
  }, [services])

  // Load all services and authorized services for the staff member
  useEffect(() => {
    if (!user) return

    const loadData = async () => {
      setLoading(true)
      setError(null)

      try {
        // Load all services
        const { data: servicesData, error: servicesError } = await supabase
          .from('services')
          .select('id, name, category, duration_minutes, price')
          .eq('user_id', user.id)
          .order('category', { ascending: true })
          .order('name', { ascending: true })

        if (servicesError) throw servicesError

        setServices(servicesData || [])

        // If editing existing staff, load their authorized services
        if (staffId) {
          const { data: authorizedData, error: authorizedError } = await supabase
            .from('staff_services')
            .select('service_id')
            .eq('staff_id', staffId)

          if (authorizedError) throw authorizedError

          const authorizedIds = new Set(
            authorizedData?.map(item => item.service_id) || []
          )
          setSelectedServiceIds(authorizedIds)
        } else {
          // For new staff, select all services by default
          const allServiceIds = new Set(servicesData?.map(s => s.id) || [])
          setSelectedServiceIds(allServiceIds)
        }
      } catch (err: any) {
        console.error('Error loading staff services:', err)
        setError(err.message || 'Erro ao carregar serviços')
      } finally {
        setLoading(false)
      }
    }

    loadData()
  }, [user, staffId])

  // Toggle a single service
  const toggleService = (serviceId: string) => {
    setSelectedServiceIds(prev => {
      const newSet = new Set(prev)
      if (newSet.has(serviceId)) {
        newSet.delete(serviceId)
      } else {
        newSet.add(serviceId)
      }
      return newSet
    })
  }

  // Toggle all services in a category
  const toggleCategory = (categoryName: string) => {
    const categoryServices = categorizedServices.find(
      cat => cat.categoryName === categoryName
    )?.services || []

    const categoryServiceIds = categoryServices.map(s => s.id)
    const allSelected = categoryServiceIds.every(id => selectedServiceIds.has(id))

    setSelectedServiceIds(prev => {
      const newSet = new Set(prev)
      if (allSelected) {
        // Deselect all
        categoryServiceIds.forEach(id => newSet.delete(id))
      } else {
        // Select all
        categoryServiceIds.forEach(id => newSet.add(id))
      }
      return newSet
    })
  }

  // Get category selection state: 'none', 'partial', or 'all'
  const getCategoryState = (categoryName: string): 'none' | 'partial' | 'all' => {
    const categoryServices = categorizedServices.find(
      cat => cat.categoryName === categoryName
    )?.services || []

    if (categoryServices.length === 0) return 'none'

    const selectedCount = categoryServices.filter(s =>
      selectedServiceIds.has(s.id)
    ).length

    if (selectedCount === 0) return 'none'
    if (selectedCount === categoryServices.length) return 'all'
    return 'partial'
  }

  // Save staff services to database
  const saveStaffServices = async (staffId: string) => {
    if (!user) throw new Error('User not authenticated')

    try {
      // Delete existing authorizations
      const { error: deleteError } = await supabase
        .from('staff_services')
        .delete()
        .eq('staff_id', staffId)

      if (deleteError) throw deleteError

      // Insert new authorizations
      if (selectedServiceIds.size > 0) {
        const authorizations = Array.from(selectedServiceIds).map(serviceId => ({
          user_id: user.id,
          staff_id: staffId,
          service_id: serviceId
        }))

        const { error: insertError } = await supabase
          .from('staff_services')
          .insert(authorizations)

        if (insertError) throw insertError
      }
    } catch (err: any) {
      console.error('Error saving staff services:', err)
      throw new Error(err.message || 'Erro ao salvar serviços autorizados')
    }
  }

  return {
    services,
    categorizedServices,
    selectedServiceIds,
    loading,
    error,
    toggleService,
    toggleCategory,
    getCategoryState,
    saveStaffServices,
    setSelectedServiceIds
  }
}
