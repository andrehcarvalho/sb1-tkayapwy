import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Users, Plus, Search, Phone, Mail, Calendar, Clock, User, Tag, CreditCard, Eye, CreditCard as Edit, Trash2, ShoppingCart, Cake, MessageCircle, FileText, Package, ClipboardList } from 'lucide-react'
import { PendingSalesModal } from '../../components/Sales/PendingSalesModal'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { ClientModal } from '../../components/Clientes/ClientModal'
import { ChangePaymentModal } from '../../components/Clientes/ChangePaymentModal'
import { PasswordConfirmModal } from '../../components/Common/PasswordConfirmModal'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { formatPhoneNumberForDisplay, normalizePhoneNumber, comparePhoneNumbers } from '../../utils/phoneUtils'
import { safeNumber, formatCurrency, calculateNetValue, formatMoneyBRL } from '../../utils/numberUtils'
import { formatBirthday, isBirthdayToday } from '../../utils/birthdayUtils'
import { openWhatsApp } from '../../utils/linkUtils'
import { toDate } from '../../utils/timeUtils'

// === utils locais deste arquivo ===
const toTitleCase = (s: string) => {
  if (!s) return s
  const keepLower = new Set(['da','de','do','das','dos','e'])
  return s
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .map((word, idx) => {
      if (idx > 0 && keepLower.has(word)) return word
      return word.charAt(0).toUpperCase() + word.slice(1)
    })
    .join(' ')
}


interface Client {
  id: string
  name: string
  phone: string
  phone_country?: string
  email: string
  birthday_day?: number | null
  birthday_month?: number | null
  technical_notes?: string | null
  created_at: string
  updated_at: string
  last_appointment_date?: string
}

interface ProductUsed {
  product_id: string
  product_name: string
  quantity: number
  unit: string
}

interface ClientAppointment {
  id: string
  date: string
  start_time: string
  end_time: string
  professional_name: string
  category: string
  payment_method: string
  cost: number
  service_revenue_price: number | null
  discount_value: number
  status: string
  service_id?: string
  products_used?: ProductUsed[]
  services?: {
    name: string
  }
}

interface PendingSale {
  id: string
  closed_at: string
  total: number
  subtotal: number
  discount: number
  payment_method: string
  payment_status: string
  items: {
    product_name: string
    quantity: number
    unit_price: number
    sold_unit: string
  }[]
}

interface UnifiedHistoryItem {
  date: string
  itemName: string
  value: number
  status: string
  type: 'appointment' | 'product'
  sortKey: string
}

export const Clientes: React.FC = () => {
  const { t } = useTranslation('common')
  const { user, profile } = useAuth()
  const [clients, setClients] = useState<Client[]>([])
  const [filteredClients, setFilteredClients] = useState<Client[]>([])
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [clientAppointments, setClientAppointments] = useState<ClientAppointment[]>([])
  const [pendingAppointments, setPendingAppointments] = useState<ClientAppointment[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [loading, setLoading] = useState(false)
  const [loadingAppointments, setLoadingAppointments] = useState(false)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false)
  const [selectedPendingAppointment, setSelectedPendingAppointment] = useState<ClientAppointment | null>(null)
  const [selectedClientForEdit, setSelectedClientForEdit] = useState<Client | null>(null)
  const [showPasswordConfirmModal, setShowPasswordConfirmModal] = useState(false)
  const [clientToDelete, setClientToDelete] = useState<{ id: string; name: string } | null>(null)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [pendingSales, setPendingSales] = useState<PendingSale[]>([])
  const [selectedSale, setSelectedSale] = useState<PendingSale | null>(null)
  const [showSaleModal, setShowSaleModal] = useState(false)
  const [unifiedHistory, setUnifiedHistory] = useState<UnifiedHistoryItem[]>([])

  const fetchClients = async () => {
    if (!user) return

    setLoading(true)
    try {
      const { data: clientsData, error: clientsError } = await supabase
        .from('clients')
        .select('*, phone_country, birthday_day, birthday_month, technical_notes')
        .eq('user_id', user.id)
        .order('name', { ascending: true })

      if (clientsError) throw clientsError

      // For each client, fetch their last appointment date
      const clientsWithLastAppointment = await Promise.all(
        (clientsData || []).map(async (client) => {
          const { data: appointmentData, error: appointmentError } = await supabase
            .from('appointments')
            .select('date, start_time')
            .eq('client_id', client.id)
            .order('date', { ascending: false })
            .order('start_time', { ascending: false })
            .limit(1)

          if (appointmentError) {
            console.error('Erro ao buscar último agendamento:', appointmentError)
          }

          const lastAppointment = appointmentData && appointmentData.length > 0 ? appointmentData[0] : null

          return {
            ...client,
            last_appointment_date: lastAppointment ? `${lastAppointment.date} ${lastAppointment.start_time}` : undefined
          }
        })
      )

      setClients(clientsWithLastAppointment)
      setFilteredClients(clientsWithLastAppointment)
    } catch (error: any) {
      console.error('Erro ao buscar clientes:', error)
      setErrorMessage('Erro ao carregar clientes: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  const fetchClientAppointments = async (clientId: string) => {
    if (!user) return

    setLoadingAppointments(true)
    try {
      // Fetch all appointments for the client
      const { data: allAppointments, error } = await supabase
        .from('appointments')
        .select(`
          id,
          date,
          start_time,
          end_time,
          professional_name,
          category,
          payment_method,
          cost,
          service_revenue_price,
          discount_value,
          status,
          service_id,
          products_used,
          services:service_id (
            name
          ),
          appointment_services(
            id,
            service_id,
            service_name,
            category,
            unit_price,
            duration_minutes,
            professional_id,
            position
          )
        `)
        .eq('client_id', clientId)
        .order('date', { ascending: false })
        .order('start_time', { ascending: false })

      if (error) throw error

      const appointments = (allAppointments || []).map(apt => ({
        ...apt,
        appointment_services: apt.appointment_services || []
      }))

      // Separate pending appointments (finalized with "Mensalista (a receber)")
      const pending = appointments.filter(apt =>
        apt.status === 'finalizado' && apt.payment_method === 'Mensalista (a receber)'
      )

      setClientAppointments(appointments)
      setPendingAppointments(pending)

      // Fetch ALL finalized sales for this client (not just pending)
      const { data: allSales, error: salesError } = await supabase
        .from('sales')
        .select(`
          id,
          closed_at,
          total,
          subtotal,
          discount,
          payment_method,
          payment_status
        `)
        .eq('user_id', user.id)
        .eq('client_id', clientId)
        .eq('status', 'finalized')
        .order('closed_at', { ascending: false })

      if (salesError) throw salesError

      // Separate pending and all sales
      const pendingSalesOnly = (allSales || []).filter(s => s.payment_status === 'Pendente')

      // Fetch sale items for pending sales (for the "Valores Pendentes" section)
      const enrichedPendingSales: PendingSale[] = []
      for (const sale of pendingSalesOnly) {
        const { data: items, error: itemsError } = await supabase
          .from('sale_items')
          .select(`
            quantity,
            unit_price,
            sold_unit,
            product_id
          `)
          .eq('sale_id', sale.id)

        if (itemsError) continue

        // Fetch product names
        const productIds = (items || []).map(item => item.product_id)
        const { data: products } = await supabase
          .from('products')
          .select('id, name')
          .in('id', productIds)

        const productsMap = new Map((products || []).map(p => [p.id, p]))

        enrichedPendingSales.push({
          ...sale,
          items: (items || []).map(item => ({
            product_name: productsMap.get(item.product_id)?.name || 'Produto desconhecido',
            quantity: item.quantity,
            unit_price: item.unit_price,
            sold_unit: item.sold_unit
          }))
        })
      }

      setPendingSales(enrichedPendingSales)

      // Build unified history (excluding pending items)
      const historyItems: UnifiedHistoryItem[] = []

      // Add finalized appointments (excluding mensalista a receber)
      for (const apt of appointments) {
        if (apt.status === 'finalizado' && apt.payment_method !== 'Mensalista (a receber)') {
          const serviceName = getAppointmentServiceNames(apt)
          const netValue = calculateNetValue(
            safeNumber(apt.service_revenue_price),
            safeNumber(apt.discount_value)
          )

          historyItems.push({
            date: formatDate(apt.date),
            itemName: serviceName,
            value: netValue,
            status: 'Pago',
            type: 'appointment',
            sortKey: `${apt.date}T${apt.start_time}`
          })
        } else if (apt.status === 'cancelado') {
          const serviceName = getAppointmentServiceNames(apt)

          historyItems.push({
            date: formatDate(apt.date),
            itemName: serviceName,
            value: 0,
            status: 'Cancelado',
            type: 'appointment',
            sortKey: `${apt.date}T${apt.start_time}`
          })
        }
      }

      // Add products from paid sales (excluding pending sales)
      for (const sale of allSales || []) {
        if (sale.payment_status !== 'Pendente') {
          // Fetch items for this sale
          const { data: items, error: itemsError } = await supabase
            .from('sale_items')
            .select(`
              quantity,
              unit_price,
              sold_unit,
              product_id
            `)
            .eq('sale_id', sale.id)

          if (itemsError) continue

          // Fetch product names
          const productIds = (items || []).map(item => item.product_id)
          const { data: products } = await supabase
            .from('products')
            .select('id, name')
            .in('id', productIds)

          const productsMap = new Map((products || []).map(p => [p.id, p]))

          // Create individual line for each product
          for (const item of items || []) {
            const productName = productsMap.get(item.product_id)?.name || 'Produto desconhecido'
            const itemValue = item.unit_price * item.quantity

            historyItems.push({
              date: formatDate(sale.closed_at),
              itemName: productName,
              value: itemValue,
              status: sale.payment_status === 'Pago' ? 'Pago' : 'Finalizado',
              type: 'product',
              sortKey: sale.closed_at
            })
          }
        }
      }

      // Sort by date (most recent first)
      historyItems.sort((a, b) => b.sortKey.localeCompare(a.sortKey))

      setUnifiedHistory(historyItems)
    } catch (error: any) {
      console.error('Erro ao buscar dados do cliente:', error)
      setErrorMessage('Erro ao carregar histórico: ' + error.message)
    } finally {
      setLoadingAppointments(false)
    }
  }

  useEffect(() => {
    fetchClients()
  }, [user])

  useEffect(() => {
    if (!searchTerm.trim()) {
      setFilteredClients(clients)
      return
    }

    const filtered = clients.filter(client => {
      const searchLower = searchTerm.toLowerCase()
      const userCountry = profile?.country || 'BR'
      const normalizedSearchPhone = normalizePhoneNumber(searchTerm, userCountry)

      return (
        client.name?.toLowerCase().includes(searchLower) ||
        client.email?.toLowerCase().includes(searchLower) ||
        comparePhoneNumbers(client.phone, normalizedSearchPhone, userCountry)
      )
    })

    setFilteredClients(filtered)
  }, [searchTerm, clients])

  const handleClientSelect = async (client: Client) => {
    setSelectedClient(client)
    await fetchClientAppointments(client.id)
  }

  const openModal = (client?: Client) => {
    setSelectedClientForEdit(client || null)
    setIsModalOpen(true)
  }

  const closeModal = () => {
    setIsModalOpen(false)
    setSelectedClientForEdit(null)
    setErrorMessage('')
    setSuccessMessage('')
  }

  const showSuccessMessage = (message: string) => {
    setSuccessMessage(message)
    setTimeout(() => setSuccessMessage(''), 3000)
  }

  const handleSaveClient = async (clientData: Omit<Client, 'id' | 'created_at' | 'updated_at'>) => {
    if (!user) throw new Error('Usuário não autenticado')

    const phoneCountry = clientData.phone_country || profile?.country || 'BR'
    // Check for duplicate phone numbers within this user's clients
    const normalizedPhone = normalizePhoneNumber(clientData.phone, phoneCountry)
    const { data: existingClient, error: checkError } = await supabase
      .from('clients')
      .select('id, name')
      .eq('user_id', user.id)
      .eq('phone', normalizedPhone)
      .maybeSingle()

    if (checkError) {
      throw checkError
    }

    if (existingClient) {
      throw new Error(`Já existe um cliente cadastrado com este telefone: ${existingClient.name}`)
    }

    const { error } = await supabase
      .from('clients')
      .insert({
        ...clientData,
        name: toTitleCase(clientData.name),
        phone: normalizedPhone,
        phone_country: phoneCountry,
        user_id: user.id
      })

    if (error) throw error

    await fetchClients()
    showSuccessMessage('Cliente adicionado com sucesso!')
  }

  const handleUpdateClient = async (id: string, clientData: Omit<Client, 'id' | 'created_at' | 'updated_at'>) => {
    if (!user) throw new Error('Usuário não autenticado')

    const phoneCountry = clientData.phone_country || profile?.country || 'BR'
    // Check for duplicate phone numbers within this user's clients (excluding current client)
    const normalizedPhone = normalizePhoneNumber(clientData.phone, phoneCountry)
    const { data: existingClient, error: checkError } = await supabase
      .from('clients')
      .select('id, name')
      .eq('user_id', user.id)
      .eq('phone', normalizedPhone)
      .neq('id', id)
      .maybeSingle()

    if (checkError) {
      throw checkError
    }

    if (existingClient) {
      throw new Error(`Já existe outro cliente cadastrado com este telefone: ${existingClient.name}`)
    }

    const { error } = await supabase
      .from('clients')
      .update({
        ...clientData,
        name: toTitleCase(clientData.name),
        phone: normalizedPhone,
        phone_country: phoneCountry
      })
      .eq('id', id)

    if (error) throw error

    await fetchClients()
    showSuccessMessage('Cliente atualizado com sucesso!')
  }

  const handleDeleteClient = async (id: string, clientName: string) => {
    setClientToDelete({ id, name: clientName })
    setShowPasswordConfirmModal(true)
  }

  const handleConfirmDeleteClient = async (password: string): Promise<boolean> => {
    if (!user?.email || !clientToDelete) return false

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
      const { error } = await supabase
        .from('clients')
        .delete() 
        .eq('id', clientToDelete.id)

      if (error) throw error

      await fetchClients()
      
      // Clear selected client if it was the deleted one
      if (selectedClient?.id === clientToDelete.id) {
        setSelectedClient(null)
        setClientAppointments([])
        setPendingAppointments([])
      }

      showSuccessMessage('Cliente excluído com sucesso!')
      setClientToDelete(null)
      return true
    } catch (error: any) {
      setErrorMessage('Erro ao excluir cliente: ' + error.message)
      return false
    }
  }

  const formatDate = (dateString: string) => {
    return toDate(dateString).toLocaleDateString('pt-BR')
  }

  const formatDateTime = (date: string, time: string) => {
    const dateObj = toDate(`${date}T${time}`)
    return dateObj.toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'finalizado':
        return 'bg-green-100 text-green-800'
      case 'cancelado':
        return 'bg-red-100 text-red-800'
      case 'pendente':
      default:
        return 'bg-yellow-100 text-yellow-800'
    }
  }

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'finalizado':
        return 'Finalizado'
      case 'cancelado':
        return 'Cancelado'
      case 'pendente':
      default:
        return 'Pendente'
    }
  }

  const getUnifiedStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pago':
      case 'finalizado':
        return 'bg-green-100 text-green-800'
      case 'cancelado':
        return 'bg-red-100 text-red-800'
      case 'pendente':
      default:
        return 'bg-orange-100 text-orange-800'
    }
  }

  const handleOpenPaymentModal = (appointment: ClientAppointment) => {
    setSelectedPendingAppointment(appointment)
    setIsPaymentModalOpen(true)
  }

  const handleClosePaymentModal = () => {
    setIsPaymentModalOpen(false)
    setSelectedPendingAppointment(null)
  }

  const handlePaymentSuccess = async () => {
    if (selectedClient) {
      await fetchClientAppointments(selectedClient.id)
      showSuccessMessage('Forma de pagamento alterada com sucesso!')
    }
  }

  const calculatePendingTotal = () => {
    const appointmentsTotal = pendingAppointments.reduce((total, apt) => {
      return total + calculateNetValue(apt.service_revenue_price, apt.discount_value)
    }, 0)

    const salesTotal = pendingSales.reduce((total, sale) => {
      return total + sale.total
    }, 0)

    return appointmentsTotal + salesTotal
  }

  const handleViewSale = (sale: PendingSale) => {
    setSelectedSale(sale)
    setShowSaleModal(true)
  }

  const handleSaleUpdated = async () => {
    if (selectedClient) {
      await fetchClientAppointments(selectedClient.id)
    }
  }

  // Helper function to get appointment service names for display
  const getAppointmentServiceNames = (appointment: any): string => {
    if (appointment.appointment_services && appointment.appointment_services.length > 0) {
      if (appointment.appointment_services.length === 1) {
        return appointment.appointment_services[0].service_name
      } else {
        return `${appointment.appointment_services[0].service_name} +${appointment.appointment_services.length - 1}`
      }
    }
    // Fallback to legacy fields
    return appointment.services?.name || appointment.category
  }

  const handleOpenWhatsApp = (phone: string, name: string) => {
    const message = `Olá ${name}, tudo bem?`
    openWhatsApp(phone, message)
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{t('clients.title')}</h1>
          <p className="mt-2 text-gray-600">{t('clients.subtitle')}</p>
        </div>
        <Button 
          onClick={() => openModal()}
          className="flex items-center space-x-2"
        >
          <Plus className="h-4 w-4" />
          <span>{t('clients.newClient')}</span>
        </Button>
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

      {/* Search */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
          <Input
            placeholder={t('clients.searchPlaceholder')}
            value={searchTerm ?? ''}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
        {/* Clients List */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 h-fit min-w-0">
          <div className="p-4 sm:p-6 border-b border-gray-200">
            <h3 className="text-base sm:text-lg font-semibold text-gray-900">
              {t('clients.title')} ({filteredClients.length})
            </h3>
          </div>

          <div className="max-h-96 overflow-y-auto scrollbar-thin">
            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                <span className="ml-3 text-gray-600">Carregando clientes...</span>
              </div>
            ) : filteredClients.length === 0 ? (
              <div className="p-8">
                <div className="text-center py-8">
                  <Users className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                  <h3 className="text-lg font-medium text-gray-900 mb-2">
                    {searchTerm ? 'Nenhum cliente encontrado' : 'Nenhum cliente cadastrado'}
                  </h3>
                  {(() => {
                    const message = searchTerm 
                      ? 'Tente buscar com outros termos ou cadastre um novo cliente.'
                      : 'Comece adicionando seus primeiros clientes para gerenciar melhor seu negócio.';
                    return (
                  <p className="text-gray-500 mb-6">
                    {message}
                  </p>
                    );
                  })()}
                  {!searchTerm && (
                    <Button onClick={() => openModal()}>
                      Adicionar Primeiro Cliente
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              <div className="divide-y divide-gray-200">
                {filteredClients.map((client) => (
                  <div
                    key={client.id}
                    className={`p-3 sm:p-4 hover:bg-gray-50 cursor-pointer transition-colors ${
                      selectedClient?.id === client.id ? 'bg-green-50 border-r-4 border-green-500' : ''
                    }`}
                    onClick={() => handleClientSelect(client)}
                  >
                    <div className="flex items-center justify-between gap-2 min-w-0">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <User className="h-4 w-4 text-gray-400 flex-shrink-0" />
                          <h4 className="text-sm font-medium text-gray-900 capitalize truncate" title={client.name}>{client.name}</h4>
                          {isBirthdayToday(client.birthday_day, client.birthday_month) && (
                            <div className="flex items-center gap-1 bg-pink-100 text-pink-700 px-2 py-0.5 rounded-full text-xs font-semibold animate-pulse flex-shrink-0">
                              <Cake className="h-3 w-3" />
                              <span className="hidden sm:inline">Aniversário!</span>
                            </div>
                          )}
                        </div>

                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs text-gray-600 min-w-0">
                            <Phone className="h-3 w-3 flex-shrink-0" />
                            <span className="truncate">{formatPhoneNumberForDisplay(client.phone, client.phone_country || profile?.country || 'BR')}</span>
                          </div>

                          {client.email && (
                            <div className="flex items-center gap-2 text-xs text-gray-600 min-w-0">
                              <Mail className="h-3 w-3 flex-shrink-0" />
                              <span className="truncate">{client.email}</span>
                            </div>
                          )}



                          {client.birthday_day && client.birthday_month && (
                            <div className="flex items-center gap-2 text-xs text-gray-600 min-w-0">
                              <Cake className="h-3 w-3 text-pink-500 flex-shrink-0" />
                              <span className="truncate">Aniversário: {formatBirthday(client.birthday_day, client.birthday_month)}</span>
                            </div>
                          )}

                          {client.last_appointment_date && (
                            <div className="flex items-center gap-2 text-xs text-gray-500 min-w-0">
                              <Calendar className="h-3 w-3 flex-shrink-0" />
                              <span className="truncate">Último: {formatDateTime(client.last_appointment_date.split(' ')[0], client.last_appointment_date.split(' ')[1])}</span>
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 flex-shrink-0">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            openModal(client)
                          }}
                          className="flex items-center p-2"
                        >
                          <Edit className="h-3 w-3" />
                        </Button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleOpenWhatsApp(client.phone, client.name)
                          }}
                          className="flex items-center p-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
                          title="Clique aqui para abrir WhatsApp"
                        >
                          <MessageCircle className="h-3 w-3" />
                        </button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteClient(client.id, client.name)
                          }}
                          className="flex items-center p-2"
                        >
                          <Trash2 className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Client Details Panel */}
        <div className="space-y-6">
          {/* Pending Values Section */}
          {selectedClient && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200">
              <div className="p-6 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">
                  Valores Pendentes - <span className="capitalize">{selectedClient.name}</span>
                </h3>
              </div>

              <div className="max-h-64 overflow-y-auto">
                {loadingAppointments ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-green-600"></div>
                    <span className="ml-3 text-gray-600">{t('actions.loading')}...</span>
                  </div>
                ) : pendingAppointments.length === 0 && pendingSales.length === 0 ? (
                  <div className="p-6">
                    <div className="text-center py-6">
                      <CreditCard className="h-10 w-10 mx-auto mb-3 text-gray-300" />
                      <h4 className="text-md font-medium text-gray-900 mb-1">Nenhum valor pendente</h4>
                      <p className="text-gray-500 text-sm">
                        Este cliente não possui valores pendentes de recebimento.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-200">
                    {pendingAppointments.map((appointment) => (
                      <div key={appointment.id} className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center space-x-2 mb-2">
                              <Calendar className="h-4 w-4 text-gray-400" />
                              <span className="text-sm font-medium text-gray-900">
                                {formatDateTime(appointment.date, appointment.start_time)}
                              </span>
                            </div>
                            
                            <div className="space-y-1 text-sm text-gray-600">
                              <div className="flex items-center space-x-2">
                                <Tag className="h-3 w-3" />
                                <span>
                                  {appointment.services?.name || appointment.category}
                                </span>
                              </div>
                              
                              <div className="flex items-center space-x-2">
                                <User className="h-3 w-3" />
                                <span>Profissional: {appointment.professional_name}</span>
                              </div>
                            </div>
                            
                            <div className="mt-2">
                              <span className="text-lg font-semibold text-orange-600">
                                {(() => {
                                  const grossRevenue = safeNumber(appointment.service_revenue_price)
                                  const discount = safeNumber(appointment.discount_value)
                                  const netRevenue = calculateNetValue(grossRevenue, discount)
                                  
                                  if (discount > 0) {
                                    return (
                                      <span>
                                        <span className="line-through text-gray-400 text-sm">
                                          {formatMoneyBRL(grossRevenue)}
                                        </span>
                                        {' '}
                                        {formatMoneyBRL(netRevenue)}
                                      </span>
                                    )
                                  }
                                  return formatMoneyBRL(netRevenue)
                                })()}
                              </span>
                            </div>
                          </div>
                          
                          <div className="ml-4">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleOpenPaymentModal(appointment)}
                              className="flex items-center space-x-1"
                            >
                              <CreditCard className="h-3 w-3" />
                              <span>Alterar Pagamento</span>
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                    

                    {/* Pending Sales Section */}
                    {pendingSales.length > 0 && (
                      <div className="border-t border-gray-200">
                        <div className="px-6 py-3 bg-gray-100">
                          <h4 className="text-sm font-semibold text-gray-700 flex items-center">
                            <ShoppingCart className="h-4 w-4 mr-2" />
                            Vendas Pendentes ({pendingSales.length})
                          </h4>
                        </div>
                        <div className="divide-y divide-gray-200">
                          {pendingSales.map((sale) => (
                            <div
                              key={sale.id}
                              className="px-6 py-3 hover:bg-gray-50 flex items-center justify-between"
                            >
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {new Date(sale.closed_at).toLocaleDateString('pt-BR')}
                                </p>
                                <p className="text-xs text-gray-600">
                                  {sale.items.length} item(ns) - {sale.payment_method}
                                </p>
                              </div>
                              <div className="flex items-center space-x-3">
                                <p className="text-sm font-semibold text-red-600">
                                  {formatCurrency(sale.total, profile?.country || 'BR')}
                                </p>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleViewSale(sale)}
                                  className="flex items-center space-x-1"
                                >
                                  <Eye className="h-3 w-3" />
                                  <span>Ver</span>
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {/* Total Pending */}
                    <div className="p-4 bg-orange-50 border-t-2 border-orange-200">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-gray-700">Total a Receber:</span>
                        <span className="text-lg font-bold text-orange-600">
                          {formatCurrency(calculatePendingTotal(), profile?.country || 'BR')}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Technical Notes Section */}
          {selectedClient && (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200">
              <div className="p-6 border-b border-gray-200">
                <div className="flex items-center space-x-2">
                  <FileText className="h-5 w-5 text-blue-600" />
                  <h3 className="text-lg font-semibold text-gray-900">
                    Anotações Técnicas - <span className="capitalize">{selectedClient.name}</span>
                  </h3>
                </div>
              </div>

              <div className="p-6 space-y-6">
                {/* Text Notes */}
                {selectedClient.technical_notes ? (
                  <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{selectedClient.technical_notes}</p>
                  </div>
                ) : (
                  <div className="text-center py-6">
                    <FileText className="h-10 w-10 mx-auto mb-3 text-gray-300" />
                    <p className="text-gray-500 text-sm">
                      Nenhuma anotação técnica registrada para este cliente.
                    </p>
                    <p className="text-gray-400 text-xs mt-2">
                      Clique em editar para adicionar informações como fórmulas de coloração, preferências, alergias, etc.
                    </p>
                  </div>
                )}

                {/* Divider */}
                <div className="border-t border-gray-200"></div>

                {/* Products History */}
                <div>
                  <div className="flex items-center space-x-2 mb-3">
                    <Package className="h-5 w-5 text-blue-600" />
                    <h4 className="text-base font-semibold text-gray-900">
                      Histórico de Produtos Utilizados
                    </h4>
                  </div>

                  {(() => {
                    // Filter appointments that have products
                    const appointmentsWithProducts = clientAppointments.filter(
                      apt => apt.status === 'finalizado' && apt.products_used && apt.products_used.length > 0
                    )

                    if (loadingAppointments) {
                      return (
                        <div className="flex items-center justify-center py-8">
                          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-600"></div>
                          <span className="ml-3 text-gray-600">Carregando histórico...</span>
                        </div>
                      )
                    }

                    if (appointmentsWithProducts.length === 0) {
                      return (
                        <div className="text-center py-6">
                          <Package className="h-10 w-10 mx-auto mb-3 text-gray-300" />
                          <p className="text-gray-500 text-sm">
                            Nenhum produto registrado nos atendimentos deste cliente.
                          </p>
                        </div>
                      )
                    }

                    return (
                      <div className="bg-gray-50 rounded-lg border border-gray-200 max-h-64 overflow-y-auto">
                        <div className="divide-y divide-gray-200">
                          {appointmentsWithProducts.map((appointment) => (
                            <React.Fragment key={appointment.id}>
                              {appointment.products_used!.map((product, idx) => (
                                <div
                                  key={`${appointment.id}-${idx}`}
                                  className="px-3 py-2 hover:bg-gray-100 transition-colors"
                                >
                                  <div className="flex items-center text-xs text-gray-700">
                                    <span className="w-20 flex-shrink-0 font-medium">
                                      {formatDate(appointment.date)}
                                    </span>
                                    <span className="mx-2 text-gray-400">|</span>
                                    <span className="w-24 flex-shrink-0 truncate" title={getAppointmentServiceNames(appointment)}>
                                      {getAppointmentServiceNames(appointment)}
                                    </span>
                                    <span className="mx-2 text-gray-400">|</span>
                                    <span className="flex-1 truncate" title={product.product_name}>
                                      {product.product_name}
                                    </span>
                                    <span className="mx-2 text-gray-400">|</span>
                                    <span className="w-16 flex-shrink-0 text-right font-medium text-gray-900">
                                      {product.quantity_used}{product.unit_of_measure}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    )
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* Unified History: Appointments and Product Sales */}
          <div className="bg-white rounded-xl shadow-sm border border-gray-200">
            <div className="p-6 border-b border-gray-200">
              <div className="flex items-center space-x-2">
                <ClipboardList className="h-5 w-5 text-green-600" />
                <h3 className="text-lg font-semibold text-gray-900">
                  {selectedClient ? (
                    <span>
                      Histórico de Agendamentos e Compra de Produtos - <span className="capitalize">{selectedClient.name}</span>
                    </span>
                  ) : 'Histórico de Agendamentos e Compra de Produtos'}
                </h3>
              </div>
            </div>

            <div className="max-h-96 overflow-y-auto">
              {!selectedClient ? (
                <div className="p-8">
                  <div className="text-center py-8">
                    <Eye className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Selecione um cliente</h3>
                    <p className="text-gray-500">
                      Clique em um cliente da lista ao lado para ver seu histórico de agendamentos e compras.
                    </p>
                  </div>
                </div>
              ) : loadingAppointments ? (
                <div className="flex items-center justify-center py-12">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
                  <span className="ml-3 text-gray-600">{t('actions.loading')}...</span>
                </div>
              ) : unifiedHistory.length === 0 ? (
                <div className="p-8">
                  <div className="text-center py-8">
                    <ClipboardList className="h-12 w-12 mx-auto mb-4 text-gray-300" />
                    <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum histórico</h3>
                    <p className="text-gray-500">
                      Este cliente ainda não possui agendamentos ou compras registradas.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="bg-gray-50">
                  {unifiedHistory.map((item, index) => (
                    <div
                      key={`${item.type}-${index}`}
                      className="flex items-center px-4 py-2 hover:bg-gray-100 transition-colors border-b border-gray-200 last:border-b-0"
                    >
                      <div className="w-24 flex-shrink-0">
                        <span className="text-xs text-gray-600 font-medium">
                          {item.date}
                        </span>
                      </div>
                      <span className="mx-2 text-gray-300">|</span>
                      <div className="flex-1 min-w-0">
                        <span className="text-sm text-gray-900 truncate block" title={item.itemName}>
                          {item.itemName}
                        </span>
                      </div>
                      <span className="mx-2 text-gray-300">|</span>
                      <div className="w-24 flex-shrink-0 text-right">
                        <span className="text-sm font-medium text-gray-900">
                          {item.value > 0 ? formatCurrency(item.value, profile?.country || 'BR') : '-'}
                        </span>
                      </div>
                      <span className="mx-2 text-gray-300">|</span>
                      <div className="w-24 flex-shrink-0">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getUnifiedStatusColor(item.status)}`}>
                          {item.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Client Modal */}
      <ClientModal
        isOpen={isModalOpen}
        onClose={closeModal}
        client={selectedClientForEdit}
        onSave={handleSaveClient}
        onUpdate={handleUpdateClient}
      />

      {/* Change Payment Modal */}
      {selectedPendingAppointment && (
        <ChangePaymentModal
          isOpen={isPaymentModalOpen}
          onClose={handleClosePaymentModal}
          appointmentId={selectedPendingAppointment.id}
          currentValue={selectedPendingAppointment.service_revenue_price || 0}
          serviceName={selectedPendingAppointment.services?.name || selectedPendingAppointment.category}
          appointmentDate={selectedPendingAppointment.date}
          onSuccess={handlePaymentSuccess}
        />
      )}

      {/* Password Confirmation Modal */}
      <PasswordConfirmModal
        isOpen={showPasswordConfirmModal}
        onClose={() => {
          setShowPasswordConfirmModal(false)
          setClientToDelete(null)
        }}
        onConfirm={handleConfirmDeleteClient}
        title="Confirmar Exclusão de Cliente"
        message="Esta ação removerá permanentemente o cliente e todo seu histórico de agendamentos."
        itemName={clientToDelete ? `o cliente "${clientToDelete.name}"` : 'este cliente'}
        actionDescription="excluir"
        confirmButtonText="Confirmar Exclusão"
        passwordLabel="Digite sua senha para confirmar a exclusão"
        variant="danger"
      />

      {/* Sale Details Modal */}
      {showSaleModal && selectedSale && (
        <PendingSalesModal
          sale={selectedSale}
          onClose={() => {
            setShowSaleModal(false)
            setSelectedSale(null)
          }}
          onSuccess={handleSaleUpdated}
        />
      )}
    </div>
  )
}