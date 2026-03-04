import React, { useState, useEffect } from 'react'
import { Cake, Users, Search, Phone, Calendar, Gift, PartyPopper, ArrowRight, Check, X, AlertCircle, Clock, ChevronDown, ChevronUp, Trash2, MessageSquare } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { BirthdayStatusBadge } from '../../components/Clientes/BirthdayStatusBadge'
import { useBirthdayMessages, ClientWithBirthdayStatus } from '../../hooks/useBirthdayMessages'
import { formatBirthdayLong, MONTH_NAMES } from '../../utils/birthdayUtils'
import { formatPhoneNumberForDisplay } from '../../utils/phoneUtils'
import { openWhatsApp as openWhatsAppLink } from '../../utils/linkUtils'
import { useToast } from '../../contexts/ToastContext'
import { useBirthdayNotifications } from '../../hooks/useBirthdayNotifications'
import { toDate } from '../../utils/timeUtils'

type FilterType = 'all' | 'pending' | 'sent'

export const Aniversarios: React.FC = () => {
  const { user, profile } = useAuth()
  const lookbackDays = profile?.birthday_lookback_days || 7
  const { clients, loading, markAsSent, unmarkAsSent, getHistory, deleteHistoryEntry, counts, refresh } = useBirthdayMessages(lookbackDays)
  const { showSuccess, showError } = useToast()
  const { invalidateNotifications } = useBirthdayNotifications()
  const [filteredClients, setFilteredClients] = useState<ClientWithBirthdayStatus[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [filterType, setFilterType] = useState<FilterType>('all')
  const [showHistory, setShowHistory] = useState(false)
  const [history, setHistory] = useState<any[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [sendingClientId, setSendingClientId] = useState<string | null>(null)
  const [noteModalClient, setNoteModalClient] = useState<ClientWithBirthdayStatus | null>(null)
  const [noteText, setNoteText] = useState('')

  useEffect(() => {
    let filtered = [...clients]

    if (searchTerm.trim()) {
      const searchLower = searchTerm.toLowerCase()
      filtered = filtered.filter(client =>
        client.name?.toLowerCase().includes(searchLower) ||
        client.phone?.includes(searchTerm)
      )
    }

    if (filterType === 'pending') {
      filtered = filtered.filter(c => !c.message_sent)
    } else if (filterType === 'sent') {
      filtered = filtered.filter(c => c.message_sent)
    }

    filtered.sort((a, b) => {
      if (a.message_sent && !b.message_sent) return 1
      if (!a.message_sent && b.message_sent) return -1
      if (a.days_until_birthday < 0 && b.days_until_birthday >= 0) return -1
      if (a.days_until_birthday >= 0 && b.days_until_birthday < 0) return 1
      return a.days_until_birthday - b.days_until_birthday
    })

    setFilteredClients(filtered)
  }, [clients, searchTerm, filterType])

  const loadHistory = async () => {
    setLoadingHistory(true)
    const { data, error } = await getHistory(50, 0)
    if (!error) {
      setHistory(data)
    } else {
      showError(error)
    }
    setLoadingHistory(false)
  }

  useEffect(() => {
    if (showHistory) {
      loadHistory()
    }
  }, [showHistory])

  const handleMarkAsSent = async (client: ClientWithBirthdayStatus, withNote: boolean = false) => {
    if (withNote) {
      setNoteModalClient(client)
      setNoteText('')
      return
    }

    setSendingClientId(client.id)
    const result = await markAsSent(client.id)
    setSendingClientId(null)

    if (result.success) {
      showSuccess(`Mensagem de ${client.name} marcada como enviada!`)
      invalidateNotifications()
    } else {
      showError(result.error || 'Erro ao marcar mensagem')
    }
  }

  const handleSaveWithNote = async () => {
    if (!noteModalClient) return

    setSendingClientId(noteModalClient.id)
    const result = await markAsSent(noteModalClient.id, noteText.trim() || undefined)
    setSendingClientId(null)
    setNoteModalClient(null)
    setNoteText('')

    if (result.success) {
      showSuccess(`Mensagem de ${noteModalClient.name} marcada como enviada!`)
      invalidateNotifications()
    } else {
      showError(result.error || 'Erro ao marcar mensagem')
    }
  }

  const handleUnmark = async (client: ClientWithBirthdayStatus) => {
    setSendingClientId(client.id)
    const result = await unmarkAsSent(client.id)
    setSendingClientId(null)

    if (result.success) {
      showSuccess(`Mensagem de ${client.name} desmarcada`)
      invalidateNotifications()
    } else {
      showError(result.error || 'Erro ao desmarcar mensagem')
    }
  }

  const handleDeleteHistory = async (messageId: string) => {
    const result = await deleteHistoryEntry(messageId)
    if (result.success) {
      showSuccess('Registro removido do histórico')
      loadHistory()
      invalidateNotifications()
    } else {
      showError(result.error || 'Erro ao remover registro')
    }
  }

  const openWhatsApp = (client: ClientWithBirthdayStatus) => {
    const message = client.message_sent
      ? `Olá ${client.name}! Tudo bem com você?`
      : `Olá ${client.name}! Feliz aniversário! 🎂🎉`
    openWhatsAppLink(client.phone || '', message)
  }

  const todayClients = clients.filter(c => c.days_until_birthday === 0)
  const lookbackClients = clients.filter(c => c.days_until_birthday < 0 && c.days_until_birthday >= -lookbackDays)
  const thisWeekClients = clients.filter(c => c.days_until_birthday > 0 && c.days_until_birthday <= 7)
  const thisMonthClients = clients.filter(c => {
    const today = new Date()
    return c.birthday_month === today.getMonth() + 1
  })

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-pink-100 rounded-lg">
              <Cake className="h-6 w-6 text-pink-600" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Aniversários</h1>
              <p className="mt-1 text-gray-600">Gerencie e acompanhe mensagens de aniversário</p>
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-3xl font-bold text-pink-600">{clients.length}</div>
          <div className="text-sm text-gray-600">No período configurado</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-red-50 to-red-100 border-2 border-red-300 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-red-700 uppercase mb-1">Hoje</div>
              <div className="text-2xl font-bold text-red-900">
                {counts.today.sent}/{counts.today.total}
              </div>
              <div className="text-xs text-red-600 mt-1">
                {counts.today.pending} pendente{counts.today.pending !== 1 ? 's' : ''}
              </div>
            </div>
            <div className="p-3 bg-red-200 rounded-full">
              <PartyPopper className="h-6 w-6 text-red-700" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-yellow-50 to-yellow-100 border-2 border-yellow-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-yellow-700 uppercase mb-1">Últimos {lookbackDays} dias</div>
              <div className="text-2xl font-bold text-yellow-900">
                {counts.lookback.sent}/{counts.lookback.total}
              </div>
              <div className="text-xs text-yellow-600 mt-1">
                {counts.lookback.pending} pendente{counts.lookback.pending !== 1 ? 's' : ''}
              </div>
            </div>
            <div className="p-3 bg-yellow-200 rounded-full">
              <AlertCircle className="h-6 w-6 text-yellow-700" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-blue-50 to-blue-100 border-2 border-blue-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-blue-700 uppercase mb-1">Próximos 7 dias</div>
              <div className="text-2xl font-bold text-blue-900">{thisWeekClients.length}</div>
              <div className="text-xs text-blue-600 mt-1">Esta semana</div>
            </div>
            <div className="p-3 bg-blue-200 rounded-full">
              <Calendar className="h-6 w-6 text-blue-700" />
            </div>
          </div>
        </div>

        <div className="bg-gradient-to-br from-purple-50 to-purple-100 border-2 border-purple-200 rounded-xl p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs font-medium text-purple-700 uppercase mb-1">Este Mês</div>
              <div className="text-2xl font-bold text-purple-900">{thisMonthClients.length}</div>
              <div className="text-xs text-purple-600 mt-1">Aniversariantes</div>
            </div>
            <div className="p-3 bg-purple-200 rounded-full">
              <Gift className="h-6 w-6 text-purple-700" />
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-6">
          <div className="flex-1">
            <Input
              icon={<Search className="h-5 w-5" />}
              placeholder="Buscar por nome ou telefone..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          <div className="flex items-center space-x-2">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as FilterType)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            >
              <option value="all">Todos ({counts.allPending + counts.allSent})</option>
              <option value="pending">Pendentes ({counts.allPending})</option>
              <option value="sent">Enviados ({counts.allSent})</option>
            </select>
          </div>
        </div>

        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-gray-900">
            Próximos Aniversários ({counts.allPending} pendentes, {counts.allSent} enviados)
          </h3>
        </div>

        {loading ? (
          <div className="text-center py-12 text-gray-500">Carregando...</div>
        ) : filteredClients.length === 0 ? (
          <div className="text-center py-12 text-gray-500">
            {searchTerm ? 'Nenhum cliente encontrado' : 'Nenhum aniversário no período configurado'}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredClients.map((client) => (
              <div
                key={client.id}
                className={`
                  border rounded-lg p-4 transition-all hover:shadow-md
                  ${!client.message_sent && client.days_until_birthday < -3 ? 'border-red-300 bg-red-50' : 'border-gray-200'}
                `}
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center space-x-3 mb-2">
                      <h4 className="font-semibold text-gray-900">{client.name}</h4>
                      <BirthdayStatusBadge
                        birthdayDay={client.birthday_day}
                        birthdayMonth={client.birthday_month}
                        messageSent={client.message_sent}
                        sentAt={client.sent_at}
                        lookbackDays={lookbackDays}
                      />
                    </div>
                    <div className="text-sm text-gray-600 space-y-1">
                      <div className="flex items-center space-x-2">
                        <Cake className="h-4 w-4" />
                        <span>{formatBirthdayLong(client.birthday_day, client.birthday_month)}</span>
                      </div>
                      {client.phone && (
                        <div className="flex items-center space-x-2">
                          <Phone className="h-4 w-4" />
                          <span>{formatPhoneNumberForDisplay(client.phone)}</span>
                        </div>
                      )}
                      {client.sent_notes && (
                        <div className="flex items-start space-x-2 mt-2 bg-gray-50 rounded p-2">
                          <MessageSquare className="h-4 w-4 mt-0.5 flex-shrink-0" />
                          <span className="text-xs italic">{client.sent_notes}</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col space-y-2 ml-4">
                    {client.phone && (
                      <Button
                        size="sm"
                        onClick={() => openWhatsApp(client)}
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        <Phone className="h-4 w-4 mr-1" />
                        WhatsApp
                      </Button>
                    )}
                    {client.message_sent ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleUnmark(client)}
                        disabled={sendingClientId === client.id}
                        className="border-gray-300"
                      >
                        <X className="h-4 w-4 mr-1" />
                        Desmarcar
                      </Button>
                    ) : (
                      <div className="flex space-x-1">
                        <Button
                          size="sm"
                          onClick={() => handleMarkAsSent(client, false)}
                          disabled={sendingClientId === client.id}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          <Check className="h-4 w-4 mr-1" />
                          Enviei
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleMarkAsSent(client, true)}
                          disabled={sendingClientId === client.id}
                          title="Marcar com nota"
                        >
                          <MessageSquare className="h-4 w-4" />
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <button
          onClick={() => setShowHistory(!showHistory)}
          className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors rounded-xl"
        >
          <h3 className="text-lg font-semibold text-gray-900">
            Histórico de Envios (Ano Atual)
          </h3>
          {showHistory ? <ChevronUp className="h-5 w-5" /> : <ChevronDown className="h-5 w-5" />}
        </button>

        {showHistory && (
          <div className="px-6 pb-6 border-t border-gray-200">
            {loadingHistory ? (
              <div className="text-center py-8 text-gray-500">Carregando histórico...</div>
            ) : history.length === 0 ? (
              <div className="text-center py-8 text-gray-500">Nenhum envio registrado este ano</div>
            ) : (
              <div className="space-y-2 mt-4">
                {history.map((entry: any) => (
                  <div key={entry.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                    <div className="flex-1">
                      <div className="font-medium text-gray-900">{entry.clients?.name || 'Cliente desconhecido'}</div>
                      <div className="text-sm text-gray-600">
                        {toDate(entry.sent_at).toLocaleString('pt-BR')}
                      </div>
                      {entry.notes && (
                        <div className="text-xs text-gray-500 italic mt-1">{entry.notes}</div>
                      )}
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDeleteHistory(entry.id)}
                      className="text-red-600 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {noteModalClient && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold mb-4">Adicionar Nota (Opcional)</h3>
            <p className="text-sm text-gray-600 mb-4">
              Cliente: <strong>{noteModalClient.name}</strong>
            </p>
            <textarea
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Ex: Cliente ficou muito feliz com a mensagem..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent resize-none"
              rows={4}
            />
            <div className="flex space-x-3 mt-4">
              <Button
                onClick={handleSaveWithNote}
                disabled={sendingClientId === noteModalClient.id}
                className="flex-1"
              >
                <Check className="h-4 w-4 mr-2" />
                Salvar
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  setNoteModalClient(null)
                  setNoteText('')
                }}
                disabled={sendingClientId === noteModalClient.id}
              >
                <X className="h-4 w-4 mr-2" />
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
