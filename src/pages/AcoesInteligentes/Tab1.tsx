import React, { useState, useEffect } from 'react'
import { Users, MessageCircle, RefreshCw, Phone, Calendar, TrendingUp, Target, UserCheck, AlertCircle, User, Scissors, Tag, Filter } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { formatPhoneNumberForDisplay } from '../../utils/phoneUtils'
import { formatDateForDisplay } from '../../utils/timeUtils'
import { openWhatsApp } from '../../utils/linkUtils'

interface InactiveClient {
  client_id: string
  client_name: string
  client_phone: string
  client_phone_country: string
  last_service_name: string
  last_service_categories: string
  professional_name: string
  last_appointment_date: string
  days_inactive: number
  last_appointment_value: number
  total_appointments: number
}

interface ActionHistory {
  id: string
  action_type: string
  category: string
  result: string
  notes: string | null
  actual_revenue: number | null
  metadata: any
  completed_at: string
  created_at: string
}

interface Template {
  id: string
  template_name: string
  message_template: string
  success_rate: number
  usage_count: number
}

interface RecentContact {
  client_id: string
  contacted_at: string
}

export default function Tab1() {
  const { user } = useAuth()
  const [inactiveClients, setInactiveClients] = useState<InactiveClient[]>([])
  const [actionHistory, setActionHistory] = useState<ActionHistory[]>([])
  const [templates, setTemplates] = useState<Template[]>([])
  const [recentContacts, setRecentContacts] = useState<RecentContact[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState<'inactive' | 'history'>('inactive')
  const [selectedClient, setSelectedClient] = useState<InactiveClient | null>(null)
  const [selectedTemplate, setSelectedTemplate] = useState<string>('')
  const [customMessage, setCustomMessage] = useState('')
  const [showTemplateModal, setShowTemplateModal] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [selectedHistory, setSelectedHistory] = useState<ActionHistory | null>(null)
  const [resultNotes, setResultNotes] = useState('')
  const [resultRevenue, setResultRevenue] = useState('')

  const [filterProfessional, setFilterProfessional] = useState<string>('')
  const [filterService, setFilterService] = useState<string>('')
  const [filterCategory, setFilterCategory] = useState<string>('')
  const [filteredClients, setFilteredClients] = useState<InactiveClient[]>([])

  useEffect(() => {
    fetchData()
  }, [user])

  const fetchData = async () => {
    if (!user) return

    setLoading(true)
    try {
      const { data: clientsData, error: clientsError } = await supabase
        .rpc('get_inactive_clients', {
          p_user_id: user.id,
          p_days_inactive: 60
        })

      if (clientsError) throw clientsError
      setInactiveClients(clientsData || [])

      const { data: historyData, error: historyError } = await supabase
        .from('smart_actions_history')
        .select('*')
        .eq('user_id', user.id)
        .eq('action_type', 'client_reactivation')
        .order('created_at', { ascending: false })
        .limit(100)

      if (historyError) throw historyError
      setActionHistory(historyData || [])

      const { data: templatesData, error: templatesError } = await supabase
        .from('smart_actions_templates')
        .select('*')
        .eq('action_type', 'client_reactivation')
        .or('is_system.eq.true,user_id.eq.' + user.id)
        .order('is_system', { ascending: false })

      if (templatesError) throw templatesError
      setTemplates(templatesData || [])

      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
      const { data: recentData, error: recentError } = await supabase
        .from('smart_actions_history')
        .select('metadata->client_id, created_at')
        .eq('user_id', user.id)
        .eq('action_type', 'client_reactivation')
        .gte('created_at', sevenDaysAgo)

      if (!recentError && recentData) {
        const contacts: RecentContact[] = recentData
          .filter((r: any) => r.client_id)
          .map((r: any) => ({
            client_id: r.client_id,
            contacted_at: r.created_at
          }))
        setRecentContacts(contacts)
      }
    } catch (error: any) {
      console.error('Erro ao buscar dados:', error)
      setErrorMessage('Erro ao carregar dados: ' + error.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let filtered = [...inactiveClients]

    if (filterProfessional) {
      filtered = filtered.filter(client => client.professional_name === filterProfessional)
    }

    if (filterService) {
      filtered = filtered.filter(client =>
        client.last_service_name.split(' | ').includes(filterService)
      )
    }

    if (filterCategory) {
      filtered = filtered.filter(client =>
        client.last_service_categories.split(' | ').includes(filterCategory)
      )
    }

    setFilteredClients(filtered)
  }, [inactiveClients, filterProfessional, filterService, filterCategory])

  const getUniqueProfessionals = () => {
    const professionals = inactiveClients
      .map(c => c.professional_name)
      .filter(name => name && name !== 'Profissional')
    return [...new Set(professionals)].sort()
  }

  const getUniqueServices = () => {
    const allServices = inactiveClients.flatMap(c =>
      c.last_service_name.split(' | ')
    ).filter(name => name && name !== 'Serviço')
    return [...new Set(allServices)].sort()
  }

  const getUniqueCategories = () => {
    const allCategories = inactiveClients.flatMap(c =>
      c.last_service_categories.split(' | ')
    ).filter(cat => cat && cat !== 'Categoria')
    return [...new Set(allCategories)].sort()
  }

  const clearFilters = () => {
    setFilterProfessional('')
    setFilterService('')
    setFilterCategory('')
  }

  const hasActiveFilters = filterProfessional || filterService || filterCategory

  const handleOpenTemplateModal = (client: InactiveClient) => {
    setSelectedClient(client)
    setSelectedTemplate('')
    setCustomMessage('')
    setShowTemplateModal(true)
  }

  const handleTemplateChange = (templateId: string) => {
    setSelectedTemplate(templateId)
    const template = templates.find(t => t.id === templateId)
    if (template && selectedClient) {
      const message = template.message_template
        .replace('[NOME]', selectedClient.client_name)
        .replace('[SERVICO]', selectedClient.last_service_name)
        .replace('[DATA]', formatDateForDisplay(selectedClient.last_appointment_date))
        .replace('[DIAS]', selectedClient.days_inactive.toString())
      setCustomMessage(message)
    }
  }

  const handleSendWhatsApp = async () => {
    if (!user || !selectedClient || !customMessage) return

    try {
      const { error } = await supabase
        .from('smart_actions_history')
        .insert({
          user_id: user.id,
          action_type: 'client_reactivation',
          category: 'inactive_clients',
          result: 'sent',
          metadata: {
            client_id: selectedClient.client_id,
            client_name: selectedClient.client_name,
            days_inactive: selectedClient.days_inactive,
            message_sent: customMessage,
            template_id: selectedTemplate || null
          }
        })

      if (error) throw error

      if (selectedTemplate) {
        const { data: template } = await supabase
          .from('smart_actions_templates')
          .select('usage_count')
          .eq('id', selectedTemplate)
          .single()

        if (template) {
          await supabase
            .from('smart_actions_templates')
            .update({ usage_count: (template.usage_count || 0) + 1 })
            .eq('id', selectedTemplate)
        }
      }

      openWhatsApp(selectedClient.client_phone, customMessage, selectedClient.client_phone_country)

      setSuccessMessage('WhatsApp aberto! Após enviar, registre o resultado no Histórico.')
      setShowTemplateModal(false)
      setSelectedClient(null)
      fetchData()

      setTimeout(() => setSuccessMessage(''), 5000)
    } catch (error: any) {
      console.error('Erro ao registrar ação:', error)
      setErrorMessage('Erro ao registrar ação: ' + error.message)
      setTimeout(() => setErrorMessage(''), 5000)
    }
  }

  const handleUpdateResult = async (historyId: string, result: string) => {
    if (!user) return

    const revenue = result === 'converted' ? parseFloat(resultRevenue) || 0 : null

    try {
      const { error } = await supabase
        .from('smart_actions_history')
        .update({
          result,
          notes: resultNotes || null,
          actual_revenue: revenue,
          completed_at: new Date().toISOString()
        })
        .eq('id', historyId)

      if (error) throw error

      const history = actionHistory.find(h => h.id === historyId)
      if (history && history.metadata?.template_id) {
        const template = templates.find(t => t.id === history.metadata.template_id)
        if (template) {
          const converted = actionHistory.filter(h =>
            h.metadata?.template_id === template.id && h.result === 'converted'
          ).length
          const total = actionHistory.filter(h =>
            h.metadata?.template_id === template.id
          ).length + 1
          const successRate = (converted / total) * 100

          await supabase
            .from('smart_actions_templates')
            .update({ success_rate: successRate })
            .eq('id', template.id)
        }
      }

      setSuccessMessage('Resultado registrado com sucesso!')
      setSelectedHistory(null)
      setResultNotes('')
      setResultRevenue('')
      fetchData()

      setTimeout(() => setSuccessMessage(''), 5000)
    } catch (error: any) {
      console.error('Erro ao atualizar resultado:', error)
      setErrorMessage('Erro ao atualizar resultado: ' + error.message)
      setTimeout(() => setErrorMessage(''), 5000)
    }
  }

  const getInactivityBadgeColor = (days: number) => {
    if (days >= 120) return 'bg-red-100 text-red-800'
    if (days >= 90) return 'bg-orange-100 text-orange-800'
    return 'bg-yellow-100 text-yellow-800'
  }

  const getResultBadgeColor = (result: string) => {
    switch (result) {
      case 'converted': return 'bg-green-100 text-green-800'
      case 'ignored': return 'bg-gray-100 text-gray-800'
      case 'expired': return 'bg-yellow-100 text-yellow-800'
      case 'failed': return 'bg-red-100 text-red-800'
      default: return 'bg-blue-100 text-blue-800'
    }
  }

  const getResultLabel = (result: string) => {
    switch (result) {
      case 'sent': return 'Enviado'
      case 'converted': return 'Convertido'
      case 'ignored': return 'Sem Resposta'
      case 'expired': return 'Expirado'
      case 'failed': return 'Falhou'
      default: return result
    }
  }

  const isRecentlyContacted = (clientId: string) => {
    return recentContacts.some(rc => rc.client_id === clientId)
  }

  const getContactedDate = (clientId: string) => {
    const contact = recentContacts.find(rc => rc.client_id === clientId)
    return contact ? formatDateForDisplay(contact.contacted_at) : null
  }

  const totalInactive = inactiveClients.length
  const displayedClients = filteredClients.length
  const potentialRevenue = inactiveClients.reduce((sum, c) => sum + c.last_appointment_value, 0)
  const thisMonthConverted = actionHistory.filter(h => {
    const historyDate = new Date(h.completed_at || h.created_at)
    const now = new Date()
    return h.result === 'converted' &&
           historyDate.getMonth() === now.getMonth() &&
           historyDate.getFullYear() === now.getFullYear()
  }).length
  const thisMonthContacted = actionHistory.filter(h => {
    const historyDate = new Date(h.created_at)
    const now = new Date()
    return historyDate.getMonth() === now.getMonth() &&
           historyDate.getFullYear() === now.getFullYear()
  }).length
  const conversionRate = thisMonthContacted > 0 ? (thisMonthConverted / thisMonthContacted) * 100 : 0

  const clientsWithoutPhone = inactiveClients.filter(c => !c.client_phone || c.client_phone.trim() === '')

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Reativação de Clientes</h2>
            <p className="text-gray-600 mt-1">
              Recupere clientes inativos há mais de 60 dias
            </p>
          </div>
          <Button
            onClick={fetchData}
            variant="outline"
            size="sm"
            className="flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Atualizar
          </Button>
        </div>

        {successMessage && (
          <div className="mb-4 bg-green-50 border border-green-200 text-green-800 px-4 py-3 rounded-lg flex items-center gap-2">
            <UserCheck className="w-5 h-5" />
            {successMessage}
          </div>
        )}

        {errorMessage && (
          <div className="mb-4 bg-red-50 border border-red-200 text-red-800 px-4 py-3 rounded-lg flex items-center gap-2">
            <AlertCircle className="w-5 h-5" />
            {errorMessage}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <div className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <Users className="w-8 h-8 text-blue-600" />
              <div>
                <p className="text-sm text-blue-600 font-medium">Clientes Inativos</p>
                <p className="text-2xl font-bold text-blue-900">{totalInactive}</p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <TrendingUp className="w-8 h-8 text-green-600" />
              <div>
                <p className="text-sm text-green-600 font-medium">Potencial de Receita</p>
                <p className="text-2xl font-bold text-green-900">
                  R$ {potentialRevenue.toFixed(0)}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-gradient-to-br from-purple-50 to-purple-100 rounded-lg p-4">
            <div className="flex items-center gap-3">
              <Target className="w-8 h-8 text-purple-600" />
              <div>
                <p className="text-sm text-purple-600 font-medium">Taxa de Conversão</p>
                <p className="text-2xl font-bold text-purple-900">{conversionRate.toFixed(0)}%</p>
              </div>
            </div>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Filter className="w-5 h-5 text-gray-600" />
              <h3 className="font-medium text-gray-900">Filtros</h3>
            </div>
            {hasActiveFilters && (
              <Button
                onClick={clearFilters}
                variant="outline"
                size="sm"
                className="text-sm"
              >
                Limpar Filtros
              </Button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <User className="w-4 h-4" />
                Profissional
              </label>
              <select
                value={filterProfessional}
                onChange={(e) => setFilterProfessional(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Todos</option>
                {getUniqueProfessionals().map(prof => (
                  <option key={prof} value={prof}>{prof}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Scissors className="w-4 h-4" />
                Serviço
              </label>
              <select
                value={filterService}
                onChange={(e) => setFilterService(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Todos</option>
                {getUniqueServices().map(service => (
                  <option key={service} value={service}>{service}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2 flex items-center gap-2">
                <Tag className="w-4 h-4" />
                Categoria
              </label>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">Todas</option>
                {getUniqueCategories().map(category => (
                  <option key={category} value={category}>{category}</option>
                ))}
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="mt-3 flex items-center gap-2 text-sm text-gray-600">
              <span className="font-medium">Mostrando {displayedClients} de {totalInactive} clientes</span>
            </div>
          )}
        </div>

        <div className="flex gap-2 border-b border-gray-200 mb-6">
          <button
            onClick={() => setActiveTab('inactive')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'inactive'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            Clientes Inativos
          </button>
          <button
            onClick={() => setActiveTab('history')}
            className={`px-4 py-2 font-medium transition-colors ${
              activeTab === 'history'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-800'
            }`}
          >
            Histórico de Contatos
          </button>
        </div>

        {activeTab === 'inactive' && (
          <div>
            {clientsWithoutPhone.length > 0 && (
              <div className="mb-4 bg-yellow-50 border border-yellow-200 text-yellow-800 px-4 py-3 rounded-lg">
                <p className="font-medium mb-2">Clientes sem telefone cadastrado:</p>
                <p className="text-sm">
                  {clientsWithoutPhone.map(c => c.client_name).join(', ')}
                </p>
              </div>
            )}

            {filteredClients.length === 0 ? (
              <div className="text-center py-12">
                <UserCheck className="w-16 h-16 text-green-600 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">
                  {hasActiveFilters ? 'Nenhum cliente encontrado' : 'Parabéns!'}
                </h3>
                <p className="text-gray-600">
                  {hasActiveFilters ? 'Tente ajustar os filtros para ver mais resultados' : 'Todos os seus clientes estão ativos'}
                </p>
              </div>
            ) : (
              <>
                <div className="hidden md:block overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead>
                      <tr className="bg-gray-50">
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nome</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Telefone</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Último Serviço</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Profissional</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Dias Inativo</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Último Valor</th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Ação</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {filteredClients.map((client) => {
                        const recentlyContacted = isRecentlyContacted(client.client_id)
                        const contactedDate = getContactedDate(client.client_id)
                        const hasPhone = client.client_phone && client.client_phone.trim() !== ''

                        return (
                          <tr key={client.client_id} className="hover:bg-gray-50">
                            <td className="px-4 py-3 text-sm text-gray-900">{client.client_name}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">
                              {hasPhone ? formatPhoneNumberForDisplay(client.client_phone, client.client_phone_country) : '-'}
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600 max-w-xs">
                              <div className="line-clamp-2 whitespace-normal break-words" title={client.last_service_name}>
                                {client.last_service_name}
                              </div>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-600">{formatDateForDisplay(client.last_appointment_date)}</td>
                            <td className="px-4 py-3 text-sm text-gray-600">{client.professional_name}</td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getInactivityBadgeColor(client.days_inactive)}`}>
                                {client.days_inactive} dias
                              </span>
                            </td>
                            <td className="px-4 py-3 text-sm text-gray-900">
                              R$ {client.last_appointment_value.toFixed(2)}
                            </td>
                            <td className="px-4 py-3">
                              {recentlyContacted ? (
                                <span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                                  Contatado em {contactedDate}
                                </span>
                              ) : (
                                <Button
                                  onClick={() => handleOpenTemplateModal(client)}
                                  variant="outline"
                                  size="sm"
                                  className="flex items-center gap-2"
                                  disabled={!hasPhone}
                                >
                                  <MessageCircle className="w-4 h-4" />
                                  Enviar WhatsApp
                                </Button>
                              )}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="md:hidden space-y-4">
                  {filteredClients.map((client) => {
                    const recentlyContacted = isRecentlyContacted(client.client_id)
                    const contactedDate = getContactedDate(client.client_id)
                    const hasPhone = client.client_phone && client.client_phone.trim() !== ''

                    return (
                      <div key={client.client_id} className="bg-white rounded-lg shadow p-4 space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-2">
                            <Users className="w-5 h-5 text-gray-400" />
                            <span className="font-medium text-gray-900">{client.client_name}</span>
                          </div>
                          <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getInactivityBadgeColor(client.days_inactive)}`}>
                            {client.days_inactive} dias
                          </span>
                        </div>

                        {hasPhone && (
                          <div className="flex items-center gap-2 text-sm text-gray-600">
                            <Phone className="w-4 h-4" />
                            {formatPhoneNumberForDisplay(client.client_phone, client.client_phone_country)}
                          </div>
                        )}

                        <div className="text-sm text-gray-600 space-y-2">
                          <p className="break-words">
                            <strong>Último serviço:</strong> {client.last_service_name}
                          </p>
                          <p className="flex items-center gap-1">
                            <Calendar className="w-4 h-4" />
                            {formatDateForDisplay(client.last_appointment_date)}
                          </p>
                          <p className="flex items-center gap-1">
                            <User className="w-4 h-4" />
                            {client.professional_name}
                          </p>
                        </div>

                        <div className="text-sm font-medium text-gray-900">
                          Valor do último atendimento: R$ {client.last_appointment_value.toFixed(2)}
                        </div>

                        {recentlyContacted ? (
                          <span className="inline-flex px-3 py-1 text-xs font-medium rounded-full bg-blue-100 text-blue-800">
                            Contatado em {contactedDate}
                          </span>
                        ) : (
                          <Button
                            onClick={() => handleOpenTemplateModal(client)}
                            variant="primary"
                            className="w-full flex items-center justify-center gap-2"
                            disabled={!hasPhone}
                          >
                            <MessageCircle className="w-4 h-4" />
                            Enviar WhatsApp
                          </Button>
                        )}
                      </div>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        )}

        {activeTab === 'history' && (
          <div>
            {actionHistory.length === 0 ? (
              <div className="text-center py-12">
                <MessageCircle className="w-16 h-16 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum contato ainda</h3>
                <p className="text-gray-600">Comece enviando mensagens na aba Clientes Inativos</p>
              </div>
            ) : (
              <div className="space-y-4">
                {actionHistory.map((history) => (
                  <div key={history.id} className="bg-gray-50 rounded-lg p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium text-gray-900">{history.metadata?.client_name || 'Cliente'}</p>
                        <p className="text-sm text-gray-600">
                          {formatDateForDisplay(history.created_at)} - {history.metadata?.days_inactive} dias inativo
                        </p>
                      </div>
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${getResultBadgeColor(history.result)}`}>
                        {getResultLabel(history.result)}
                      </span>
                    </div>

                    {history.metadata?.message_sent && (
                      <div className="bg-white rounded p-3 text-sm text-gray-700 border border-gray-200">
                        {history.metadata.message_sent}
                      </div>
                    )}

                    {history.notes && (
                      <div className="text-sm text-gray-600">
                        <strong>Observações:</strong> {history.notes}
                      </div>
                    )}

                    {history.actual_revenue && (
                      <div className="text-sm font-medium text-green-600">
                        Receita recuperada: R$ {history.actual_revenue.toFixed(2)}
                      </div>
                    )}

                    {history.result === 'sent' && (
                      <div className="flex gap-2 pt-2">
                        <Button
                          onClick={() => setSelectedHistory(history)}
                          variant="outline"
                          size="sm"
                          className="flex-1 bg-green-50 hover:bg-green-100 text-green-700 border-green-300"
                        >
                          Cliente Agendou
                        </Button>
                        <Button
                          onClick={() => handleUpdateResult(history.id, 'ignored')}
                          variant="outline"
                          size="sm"
                          className="flex-1 bg-gray-50 hover:bg-gray-100"
                        >
                          Sem Resposta
                        </Button>
                        <Button
                          onClick={() => handleUpdateResult(history.id, 'failed')}
                          variant="outline"
                          size="sm"
                          className="flex-1 bg-red-50 hover:bg-red-100 text-red-700 border-red-300"
                        >
                          Recusou
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {showTemplateModal && selectedClient && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[120]">
          <div className="bg-white rounded-lg max-w-[95%] sm:max-w-xl md:max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 space-y-4">
              <h3 className="text-xl font-bold text-gray-900">Enviar Mensagem de Reativação</h3>
              <p className="text-gray-600">
                {selectedClient.client_name} - {selectedClient.days_inactive} dias inativo
              </p>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Selecione um template
                </label>
                <select
                  value={selectedTemplate}
                  onChange={(e) => handleTemplateChange(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Selecione...</option>
                  {templates.map((template) => (
                    <option key={template.id} value={template.id}>
                      {template.template_name}
                      {template.success_rate > 0 && ` (${template.success_rate.toFixed(0)}% conversão)`}
                    </option>
                  ))}
                </select>
              </div>

              {customMessage && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Mensagem (editável)
                  </label>
                  <textarea
                    value={customMessage}
                    onChange={(e) => setCustomMessage(e.target.value)}
                    rows={6}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              )}

              <div className="bg-blue-50 border border-blue-200 text-blue-800 px-4 py-3 rounded-lg text-sm">
                Após clicar em Enviar, o WhatsApp será aberto. Envie a mensagem manualmente e depois registre o resultado no Histórico.
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => {
                    setShowTemplateModal(false)
                    setSelectedClient(null)
                  }}
                  variant="outline"
                  className="flex-1"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={handleSendWhatsApp}
                  variant="primary"
                  className="flex-1"
                  disabled={!customMessage}
                >
                  Enviar via WhatsApp
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {selectedHistory && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[120]">
          <div className="bg-white rounded-lg max-w-[90%] sm:max-w-md w-full">
            <div className="p-6 space-y-4">
              <h3 className="text-xl font-bold text-gray-900">Cliente Agendou</h3>
              <p className="text-gray-600">Registre os detalhes da conversão</p>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Valor da receita (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={resultRevenue}
                  onChange={(e) => setResultRevenue(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="0.00"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Observações (opcional)
                </label>
                <textarea
                  value={resultNotes}
                  onChange={(e) => setResultNotes(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Detalhes do agendamento..."
                />
              </div>

              <div className="flex gap-3">
                <Button
                  onClick={() => {
                    setSelectedHistory(null)
                    setResultNotes('')
                    setResultRevenue('')
                  }}
                  variant="outline"
                  className="flex-1"
                >
                  Cancelar
                </Button>
                <Button
                  onClick={() => handleUpdateResult(selectedHistory.id, 'converted')}
                  variant="primary"
                  className="flex-1"
                >
                  Confirmar
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
