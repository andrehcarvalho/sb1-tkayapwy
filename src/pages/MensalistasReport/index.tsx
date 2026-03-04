import React, { useState, useEffect } from 'react'
import { DollarSign, Users, Calendar, TrendingUp, Eye, Check } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { formatCurrency } from '../../utils/numberUtils'
import { toDate, formatLocalDate, addMinutesToTime } from '../../utils/timeUtils'
import { PendingSalesModal } from '../../components/Sales/PendingSalesModal'
import { AppointmentModal } from '../../components/Agenda/AppointmentModal'

interface ClientDebt {
  client_id: string
  client_name: string
  client_phone: string
  total_debt: number
  pending_sales_count: number
  pending_appointments_count: number
  oldest_pending_date: string
  pending_sales: PendingSale[]
  pending_appointments: any[]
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

interface Appointment {
  id: string
  user_id: string
  date: string
  time: string
  start_time?: string
  end_time?: string
  duration_minutes: number | null
  client_id: string | null
  client_name: string | null
  client_phone: string | null
  professional_id: string | null
  professional_name: string | null
  status: string
  payment_method: string
  service_revenue_price: number
  additional_revenue: number
  discount_value: number
  notes: string | null
  requires_confirmation: boolean
  confirmed_at: string | null
  created_at: string
  updated_at: string
  products_used?: any[]
  appointment_services?: any[]
  stock_updated?: boolean
}

export const MensalistasReport: React.FC = () => {
  const { user, profile } = useAuth()
  const [clientsWithDebt, setClientsWithDebt] = useState<ClientDebt[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selectedSale, setSelectedSale] = useState<PendingSale | null>(null)
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null)
  const [loadingAppointment, setLoadingAppointment] = useState(false)
  const [expandedClient, setExpandedClient] = useState<string | null>(null)

  useEffect(() => {
    if (user) {
      fetchMensalistasData()
    }
  }, [user])

  const fetchMensalistasData = async () => {
    if (!user) return

    setLoading(true)
    setError(null)

    try {
      // Fetch all clients
      const { data: clients, error: clientsError } = await supabase
        .from('clients')
        .select('id, name, phone')
        .eq('user_id', user.id)
        .order('name')

      if (clientsError) throw clientsError

      if (!clients || clients.length === 0) {
        setClientsWithDebt([])
        setLoading(false)
        return
      }

      // Fetch pending sales for all clients
      const { data: pendingSales, error: salesError } = await supabase
        .from('sales')
        .select(`
          id,
          client_id,
          closed_at,
          total,
          subtotal,
          discount,
          payment_method,
          payment_status
        `)
        .eq('user_id', user.id)
        .eq('status', 'finalized')
        .eq('payment_status', 'Pendente')
        .not('client_id', 'is', null)
        .order('closed_at', { ascending: true })

      if (salesError) throw salesError

      // Fetch pending appointments (Mensalista a receber)
      const { data: pendingAppointments, error: appointmentsError } = await supabase
        .from('appointments')
        .select(`
          id,
          client_id,
          date,
          service_revenue_price,
          discount_value
        `)
        .eq('user_id', user.id)
        .eq('status', 'finalizado')
        .eq('payment_method', 'Mensalista (a receber)')
        .not('client_id', 'is', null)
        .order('date', { ascending: true })

      if (appointmentsError) throw appointmentsError

      // Group by client and calculate totals
      const clientDebtsMap = new Map<string, ClientDebt>()

      // Process sales
      for (const sale of pendingSales || []) {
        if (!sale.client_id) continue

        const client = clients.find(c => c.id === sale.client_id)
        if (!client) continue

        if (!clientDebtsMap.has(sale.client_id)) {
          clientDebtsMap.set(sale.client_id, {
            client_id: sale.client_id,
            client_name: client.name,
            client_phone: client.phone,
            total_debt: 0,
            pending_sales_count: 0,
            pending_appointments_count: 0,
            oldest_pending_date: sale.closed_at,
            pending_sales: [],
            pending_appointments: []
          })
        }

        const clientDebt = clientDebtsMap.get(sale.client_id)!
        clientDebt.total_debt += sale.total || 0
        clientDebt.pending_sales_count += 1
        
        // Update oldest date
        if (toDate(sale.closed_at).getTime() < toDate(clientDebt.oldest_pending_date).getTime()) {
          clientDebt.oldest_pending_date = sale.closed_at
        }
      }

      // Process appointments
      for (const apt of pendingAppointments || []) {
        if (!apt.client_id) continue

        const client = clients.find(c => c.id === apt.client_id)
        if (!client) continue

        if (!clientDebtsMap.has(apt.client_id)) {
          clientDebtsMap.set(apt.client_id, {
            client_id: apt.client_id,
            client_name: client.name,
            client_phone: client.phone,
            total_debt: 0,
            pending_sales_count: 0,
            pending_appointments_count: 0,
            oldest_pending_date: apt.date,
            pending_sales: [],
            pending_appointments: []
          })
        }

        const clientDebt = clientDebtsMap.get(apt.client_id)!
        const netValue = (apt.service_revenue_price || 0) - (apt.discount_value || 0)
        clientDebt.total_debt += netValue
        clientDebt.pending_appointments_count += 1
        clientDebt.pending_appointments.push(apt)

        // Update oldest date
        if (toDate(apt.date).getTime() < toDate(clientDebt.oldest_pending_date).getTime()) {
          clientDebt.oldest_pending_date = apt.date
        }
      }

      // Fetch sale items for detailed view
      for (const [clientId, clientDebt] of clientDebtsMap.entries()) {
        const clientSales = (pendingSales || []).filter(s => s.client_id === clientId)
        
        for (const sale of clientSales) {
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

          const enrichedSale: PendingSale = {
            ...sale,
            items: (items || []).map(item => ({
              product_name: productsMap.get(item.product_id)?.name || 'Produto desconhecido',
              quantity: item.quantity,
              unit_price: item.unit_price,
              sold_unit: item.sold_unit
            }))
          }

          clientDebt.pending_sales.push(enrichedSale)
        }
      }

      // Convert to array and sort by total debt
      const debtsArray = Array.from(clientDebtsMap.values()).sort(
        (a, b) => b.total_debt - a.total_debt
      )

      setClientsWithDebt(debtsArray)
    } catch (err: any) {
      console.error('Error fetching mensalistas data:', err)
      setError(err.message || 'Erro ao carregar dados dos mensalistas')
    } finally {
      setLoading(false)
    }
  }

  const totalDebt = clientsWithDebt.reduce((sum, client) => sum + client.total_debt, 0)
  const totalClients = clientsWithDebt.length
  const totalPendingTransactions = clientsWithDebt.reduce(
    (sum, client) => sum + client.pending_sales_count + client.pending_appointments_count,
    0
  )

  const formatDate = (dateStr: string) => {
    const date = toDate(dateStr)
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  const handleViewSale = (sale: PendingSale) => {
    setSelectedSale(sale)
  }

  const handleSaleUpdated = () => {
    fetchMensalistasData()
  }

  const toggleClientExpansion = (clientId: string) => {
    setExpandedClient(expandedClient === clientId ? null : clientId)
  }

  const handleViewAppointment = async (appointmentId: string) => {
    if (!user) return

    setLoadingAppointment(true)
    try {
      const { data: appointment, error: appointmentError } = await supabase
        .from('appointments')
        .select('*')
        .eq('id', appointmentId)
        .single()

      if (appointmentError) throw appointmentError

      const { data: services, error: servicesError } = await supabase
        .from('appointment_services')
        .select('*')
        .eq('appointment_id', appointmentId)
        .order('position', { ascending: true })

      if (servicesError) throw servicesError

      const enrichedAppointment: Appointment = {
        ...appointment,
        start_time: appointment.time,
        end_time: appointment.end_time || addMinutesToTime(appointment.time, appointment.duration_minutes || 0),
        appointment_services: services || [],
        products_used: appointment.products_used || []
      }

      setSelectedAppointment(enrichedAppointment)
    } catch (err: any) {
      console.error('Error fetching appointment:', err)
      setError(err.message || 'Erro ao carregar agendamento')
    } finally {
      setLoadingAppointment(false)
    }
  }

  const handleUpdateAppointment = async (id: string, appointmentData: Omit<Appointment, 'id' | 'created_at' | 'updated_at'>) => {
    if (!user) throw new Error('Usuário não autenticado')

    if (appointmentData.appointment_services) {
      const { error: deleteError } = await supabase
        .from('appointment_services')
        .delete()
        .eq('appointment_id', id)
      if (deleteError) {
        console.error('Error deleting existing appointment services:', deleteError)
        throw new Error('Erro ao atualizar serviços: ' + deleteError.message)
      }

      if (appointmentData.appointment_services.length > 0) {
        const appointmentServicesData = appointmentData.appointment_services.map((service: any) => ({
          appointment_id: id,
          service_id: service.service_id,
          service_name: service.service_name,
          category: service.category,
          unit_price: service.unit_price,
          duration_minutes: service.duration_minutes,
          professional_id: appointmentData.professional_id || null,
          position: service.position,
          products_used: service.products_used ?? []
        }))

        const { error: insertError } = await supabase
          .from('appointment_services')
          .insert(appointmentServicesData)

        if (insertError) {
          console.error('Error inserting appointment services:', insertError)
          throw new Error('Erro ao salvar serviços: ' + insertError.message)
        }
      }
    }

    const updatePayload: any = {
      user_id: user.id,
      date: appointmentData.date,
      time: appointmentData.start_time || appointmentData.time,
      duration_minutes: appointmentData.duration_minutes,
      client_id: appointmentData.client_id,
      client_name: appointmentData.client_name,
      client_phone: appointmentData.client_phone,
      professional_id: appointmentData.professional_id,
      professional_name: appointmentData.professional_name,
      status: appointmentData.status,
      payment_method: appointmentData.payment_method,
      service_revenue_price: appointmentData.service_revenue_price,
      additional_revenue: appointmentData.additional_revenue,
      discount_value: appointmentData.discount_value,
      notes: appointmentData.notes,
      requires_confirmation: appointmentData.requires_confirmation ?? false,
      confirmed_at: appointmentData.confirmed_at,
      products_used: appointmentData.products_used || []
    }

    const { error: updateError } = await supabase
      .from('appointments')
      .update(updatePayload)
      .eq('id', id)

    if (updateError) throw updateError

    await fetchMensalistasData()
    setSelectedAppointment(null)
  }

  const handleDeleteAppointment = async (id: string) => {
    if (!user) throw new Error('Usuário não autenticado')

    const { error: deleteError } = await supabase
      .from('appointments')
      .delete()
      .eq('id', id)

    if (deleteError) throw deleteError

    await fetchMensalistasData()
    setSelectedAppointment(null)
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
        <span className="ml-3 text-gray-600">Carregando relatório...</span>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Relatório de Mensalistas</h1>
        <p className="mt-2 text-gray-600">
          Acompanhe os valores pendentes de clientes mensalistas
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total a Receber</p>
              <p className="mt-2 text-3xl font-bold text-red-600">
                {formatCurrency(totalDebt, profile?.country || 'BR')}
              </p>
            </div>
            <div className="p-3 bg-red-100 rounded-lg">
              <DollarSign className="h-8 w-8 text-red-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Clientes com Pendências</p>
              <p className="mt-2 text-3xl font-bold text-blue-600">
                {totalClients}
              </p>
            </div>
            <div className="p-3 bg-blue-100 rounded-lg">
              <Users className="h-8 w-8 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Transações Pendentes</p>
              <p className="mt-2 text-3xl font-bold text-orange-600">
                {totalPendingTransactions}
              </p>
            </div>
            <div className="p-3 bg-orange-100 rounded-lg">
              <TrendingUp className="h-8 w-8 text-orange-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Clients List */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">
            Clientes com Pendências
          </h3>
        </div>

        {clientsWithDebt.length === 0 ? (
          <div className="p-8 text-center">
            <Users className="h-12 w-12 mx-auto mb-4 text-gray-300" />
            <h3 className="text-lg font-medium text-gray-900 mb-2">
              Nenhuma pendência encontrada
            </h3>
            <p className="text-gray-500">
              Não há clientes com valores pendentes no momento.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            {clientsWithDebt.map((client) => (
              <div key={client.client_id} className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex-1">
                    <h4 className="text-lg font-semibold text-gray-900 capitalize">
                      {client.client_name}
                    </h4>
                    <p className="text-sm text-gray-600 mt-1">{client.client_phone}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      Pendente desde: {formatDate(client.oldest_pending_date)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-2xl font-bold text-red-600">
                      {formatCurrency(client.total_debt, profile?.country || 'BR')}
                    </p>
                    <p className="text-sm text-gray-600 mt-1">
                      {client.pending_sales_count} venda(s) + {client.pending_appointments_count} serviço(s)
                    </p>
                  </div>
                </div>

                {/* Toggle Details Button */}
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => toggleClientExpansion(client.client_id)}
                  className="mb-3"
                >
                  {expandedClient === client.client_id ? 'Ocultar Detalhes' : 'Ver Detalhes'}
                </Button>

                {/* Expanded Details */}
                {expandedClient === client.client_id && (
                  <div className="mt-4 space-y-4 bg-gray-50 rounded-lg p-4">
                    {/* Pending Sales */}
                    {client.pending_sales.length > 0 && (
                      <div>
                        <h5 className="text-sm font-semibold text-gray-900 mb-2">
                          Vendas Pendentes ({client.pending_sales.length})
                        </h5>
                        <div className="space-y-2">
                          {client.pending_sales.map((sale) => (
                            <div
                              key={sale.id}
                              className="flex items-center justify-between bg-white p-3 rounded-lg border border-gray-200"
                            >
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {formatDate(sale.closed_at)}
                                </p>
                                <p className="text-xs text-gray-600">
                                  {sale.items.length} item(ns)
                                </p>
                              </div>
                              <div className="flex items-center space-x-3">
                                <p className="text-lg font-semibold text-gray-900">
                                  {formatCurrency(sale.total, profile?.country || 'BR')}
                                </p>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleViewSale(sale)}
                                  className="flex items-center space-x-1"
                                >
                                  <Eye className="h-4 w-4" />
                                  <span>Ver</span>
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Pending Appointments */}
                    {client.pending_appointments.length > 0 && (
                      <div>
                        <h5 className="text-sm font-semibold text-gray-900 mb-2">
                          Serviços Pendentes ({client.pending_appointments.length})
                        </h5>
                        <div className="space-y-2">
                          {client.pending_appointments.map((apt) => (
                            <div
                              key={apt.id}
                              className="flex items-center justify-between bg-white p-3 rounded-lg border border-gray-200"
                            >
                              <div>
                                <p className="text-sm font-medium text-gray-900">
                                  {formatDate(apt.date)}
                                </p>
                              </div>
                              <div className="flex items-center space-x-3">
                                <p className="text-lg font-semibold text-gray-900">
                                  {formatCurrency(
                                    (apt.service_revenue_price || 0) - (apt.discount_value || 0),
                                    profile?.country || 'BR'
                                  )}
                                </p>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleViewAppointment(apt.id)}
                                  disabled={loadingAppointment}
                                  className="flex items-center space-x-1"
                                >
                                  <Eye className="h-4 w-4" />
                                  <span>Ver</span>
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Sale Details Modal */}
      {selectedSale && (
        <PendingSalesModal
          sale={selectedSale}
          onClose={() => setSelectedSale(null)}
          onSuccess={handleSaleUpdated}
        />
      )}

      {/* Appointment Details Modal */}
      {selectedAppointment && (
        <AppointmentModal
          isOpen={true}
          appointment={selectedAppointment}
          onClose={() => setSelectedAppointment(null)}
          onSave={handleUpdateAppointment}
          onUpdate={handleUpdateAppointment}
          onDelete={handleDeleteAppointment}
        />
      )}
    </div>
  )
}
