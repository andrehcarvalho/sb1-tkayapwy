import React, { useState, useEffect } from 'react'
import {
  Users,
  Search,
  Calendar,
  Mail,
  Globe,
  TrendingUp,
  CheckCircle,
  XCircle,
  Clock,
  CreditCard,
  Shield
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { Button } from '../../components/ui/Button'
import { toDate } from '../../utils/timeUtils'

interface AdminUser {
  id: string
  email: string
  business_name: string | null
  country: string | null
  language: string | null
  created_at: string
  updated_at: string
  is_admin: boolean
  last_sign_in_at: string | null
  email_confirmed_at: string | null
  auth_created_at: string
  customer_id: string | null
  subscription_id: string | null
  subscription_status: string | null
  current_period_start: number | null
  current_period_end: number | null
  cancel_at_period_end: boolean | null
  unit_amount: number | null
  currency: string | null
  payment_method_brand: string | null
  payment_method_last4: string | null
  onboarding_completed_steps: number
  onboarding_total_steps: number
  onboarding_progress_percent: number
  onboarding_last_updated: string | null
}

interface StatsCard {
  title: string
  value: number
  icon: React.ReactNode
  color: string
}

export const AdminUsuarios: React.FC = () => {
  const [users, setUsers] = useState<AdminUser[]>([])
  const [filteredUsers, setFilteredUsers] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [searchTerm, setSearchTerm] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'no_subscription'>('all')
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null)

  useEffect(() => {
    fetchUsers()
  }, [])

  useEffect(() => {
    filterUsers()
  }, [searchTerm, statusFilter, users])

  const fetchUsers = async () => {
    try {
      setLoading(true)
      const { data, error } = await supabase
        .rpc('get_admin_users')

      if (error) throw error

      // Sort by created_at descending on client side
      const sortedData = (data || []).sort((a: AdminUser, b: AdminUser) => {
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      })

      setUsers(sortedData)
      setFilteredUsers(sortedData)
    } catch (error) {
      console.error('Error fetching users:', error)
    } finally {
      setLoading(false)
    }
  }

  const filterUsers = () => {
    let filtered = users

    if (searchTerm) {
      filtered = filtered.filter(user =>
        user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        user.business_name?.toLowerCase().includes(searchTerm.toLowerCase())
      )
    }

    if (statusFilter === 'active') {
      filtered = filtered.filter(user => user.subscription_status === 'active')
    } else if (statusFilter === 'no_subscription') {
      filtered = filtered.filter(user => !user.subscription_status || user.subscription_status !== 'active')
    }

    setFilteredUsers(filtered)
  }

  const stats: StatsCard[] = [
    {
      title: 'Total de Usuários',
      value: users.length,
      icon: <Users className="h-6 w-6" />,
      color: 'bg-blue-500'
    },
    {
      title: 'Assinaturas Ativas',
      value: users.filter(u => u.subscription_status === 'active').length,
      icon: <CheckCircle className="h-6 w-6" />,
      color: 'bg-green-500'
    },
    {
      title: 'Sem Assinatura',
      value: users.filter(u => !u.subscription_status || u.subscription_status !== 'active').length,
      icon: <XCircle className="h-6 w-6" />,
      color: 'bg-orange-500'
    },
    {
      title: 'Novos (7 dias)',
      value: users.filter(u => {
        const weekAgo = new Date()
        weekAgo.setDate(weekAgo.getDate() - 7)
        return new Date(u.created_at) > weekAgo
      }).length,
      icon: <TrendingUp className="h-6 w-6" />,
      color: 'bg-purple-500'
    }
  ]

  const getSubscriptionBadge = (status: string | null) => {
    if (status === 'active') {
      return <span className="px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">Ativa</span>
    }
    return <span className="px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded-full">Sem Assinatura</span>
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A'
    return toDate(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  const formatCurrency = (amount: number | null, currency: string | null) => {
    if (!amount || !currency) return 'N/A'
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: currency.toUpperCase()
    }).format(amount / 100)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Gestão de Usuários</h1>
          <p className="mt-2 text-gray-600">Visão completa de todos os usuários do sistema</p>
        </div>
        <Button onClick={fetchUsers} variant="outline">
          Atualizar
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat, index) => (
          <div key={index} className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{stat.title}</p>
                <p className="text-2xl font-bold text-gray-900 mt-1">{stat.value}</p>
              </div>
              <div className={`${stat.color} p-3 rounded-lg text-white`}>
                {stat.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="p-6 border-b border-gray-200">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-5 w-5" />
              <input
                type="text"
                placeholder="Buscar por email ou nome do negócio..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">Todos</option>
              <option value="active">Assinatura Ativa</option>
              <option value="no_subscription">Sem Assinatura</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Usuário
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Criado em
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Assinatura
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Onboarding
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center">
                      <div className="flex-shrink-0 h-10 w-10 bg-blue-100 rounded-full flex items-center justify-center">
                        <Users className="h-5 w-5 text-blue-600" />
                      </div>
                      <div className="ml-4">
                        <div className="text-sm font-medium text-gray-900 flex items-center gap-2">
                          {user.business_name || 'Sem nome'}
                          {user.is_admin && (
                            <Shield className="h-4 w-4 text-yellow-600" title="Admin" />
                          )}
                        </div>
                        <div className="text-sm text-gray-500">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="text-sm text-gray-900">{formatDate(user.created_at)}</div>
                    <div className="text-xs text-gray-500">
                      Último login: {formatDate(user.last_sign_in_at)}
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getSubscriptionBadge(user.subscription_status)}
                    {user.subscription_status === 'active' && user.unit_amount && (
                      <div className="text-xs text-gray-500 mt-1">
                        {formatCurrency(user.unit_amount, user.currency)}/mês
                      </div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {user.subscription_status !== 'active' ? (
                      <div className="flex items-center">
                        <div className="flex-1">
                          <div className="text-sm text-gray-900">
                            {user.onboarding_completed_steps}/{user.onboarding_total_steps} passos
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-2 mt-1">
                            <div
                              className="bg-blue-600 h-2 rounded-full"
                              style={{ width: `${user.onboarding_progress_percent}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-sm text-gray-500">-</div>
                    )}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <button
                      onClick={() => setSelectedUser(user)}
                      className="text-blue-600 hover:text-blue-800 font-medium"
                    >
                      Ver detalhes
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="text-center py-12">
            <Users className="h-12 w-12 text-gray-400 mx-auto mb-4" />
            <p className="text-gray-500">Nenhum usuário encontrado</p>
          </div>
        )}
      </div>

      {selectedUser && (
        <UserDetailModal
          user={selectedUser}
          onClose={() => setSelectedUser(null)}
        />
      )}
    </div>
  )
}

interface UserDetailModalProps {
  user: AdminUser
  onClose: () => void
}

const UserDetailModal: React.FC<UserDetailModalProps> = ({ user, onClose }) => {
  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'N/A'
    return toDate(dateString).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const formatCurrency = (amount: number | null, currency: string | null) => {
    if (!amount || !currency) return 'N/A'
    return new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: currency.toUpperCase()
    }).format(amount / 100)
  }

  const formatTimestamp = (timestamp: number | null) => {
    if (!timestamp) return 'N/A'
    return new Date(timestamp * 1000).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    })
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[120] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-[95%] sm:max-w-2xl md:max-w-3xl lg:max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 p-6 flex items-center justify-between">
          <h2 className="text-2xl font-bold text-gray-900">Detalhes do Usuário</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition-colors"
          >
            <XCircle className="h-6 w-6" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Mail className="h-5 w-5" />
                Informações Básicas
              </h3>
              <div className="space-y-2 text-sm">
                <div><span className="font-medium">ID:</span> <span className="text-gray-600 font-mono text-xs">{user.id}</span></div>
                <div><span className="font-medium">Email:</span> <span className="text-gray-600">{user.email}</span></div>
                <div><span className="font-medium">Nome do Negócio:</span> <span className="text-gray-600">{user.business_name || 'N/A'}</span></div>
                <div><span className="font-medium">País:</span> <span className="text-gray-600">{user.country || 'N/A'}</span></div>
                <div><span className="font-medium">Idioma:</span> <span className="text-gray-600">{user.language || 'N/A'}</span></div>
                <div>
                  <span className="font-medium">Admin:</span>
                  {user.is_admin ? (
                    <span className="ml-2 px-2 py-1 text-xs font-medium bg-yellow-100 text-yellow-800 rounded-full">Sim</span>
                  ) : (
                    <span className="ml-2 px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded-full">Não</span>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                Datas Importantes
              </h3>
              <div className="space-y-2 text-sm">
                <div><span className="font-medium">Conta criada:</span> <span className="text-gray-600">{formatDate(user.created_at)}</span></div>
                <div><span className="font-medium">Última atualização:</span> <span className="text-gray-600">{formatDate(user.updated_at)}</span></div>
                <div><span className="font-medium">Último login:</span> <span className="text-gray-600">{formatDate(user.last_sign_in_at)}</span></div>
                <div><span className="font-medium">Email confirmado:</span> <span className="text-gray-600">{user.email_confirmed_at ? 'Sim' : 'Não'}</span></div>
              </div>
            </div>
          </div>

          {user.subscription_id && (
            <div className="border-t border-gray-200 pt-6">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2 mb-4">
                <CreditCard className="h-5 w-5" />
                Informações de Assinatura
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                <div><span className="font-medium">Customer ID:</span> <span className="text-gray-600 font-mono text-xs">{user.customer_id}</span></div>
                <div><span className="font-medium">Subscription ID:</span> <span className="text-gray-600 font-mono text-xs">{user.subscription_id}</span></div>
                <div>
                  <span className="font-medium">Status:</span>
                  {user.subscription_status === 'active' ? (
                    <span className="ml-2 px-2 py-1 text-xs font-medium bg-green-100 text-green-800 rounded-full">Ativa</span>
                  ) : (
                    <span className="ml-2 px-2 py-1 text-xs font-medium bg-gray-100 text-gray-800 rounded-full">{user.subscription_status}</span>
                  )}
                </div>
                <div><span className="font-medium">Valor:</span> <span className="text-gray-600">{formatCurrency(user.unit_amount, user.currency)}</span></div>
                <div><span className="font-medium">Início do período:</span> <span className="text-gray-600">{formatTimestamp(user.current_period_start)}</span></div>
                <div><span className="font-medium">Fim do período:</span> <span className="text-gray-600">{formatTimestamp(user.current_period_end)}</span></div>
                {user.payment_method_brand && (
                  <>
                    <div><span className="font-medium">Método de pagamento:</span> <span className="text-gray-600 capitalize">{user.payment_method_brand}</span></div>
                    <div><span className="font-medium">Últimos 4 dígitos:</span> <span className="text-gray-600">•••• {user.payment_method_last4}</span></div>
                  </>
                )}
                {user.cancel_at_period_end && (
                  <div className="col-span-2">
                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-amber-800">
                      Assinatura será cancelada ao final do período
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {user.subscription_status !== 'active' && (
            <div className="border-t border-gray-200 pt-6">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2 mb-4">
                <Clock className="h-5 w-5" />
                Progresso no Onboarding
              </h3>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-700">
                      {user.onboarding_completed_steps} de {user.onboarding_total_steps} passos completados
                    </span>
                    <span className="text-sm font-medium text-gray-700">
                      {user.onboarding_progress_percent}%
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-3">
                    <div
                      className="bg-blue-600 h-3 rounded-full transition-all"
                      style={{ width: `${user.onboarding_progress_percent}%` }}
                    />
                  </div>
                </div>
                {user.onboarding_last_updated && (
                  <div className="text-sm text-gray-600">
                    Última atualização: {formatDate(user.onboarding_last_updated)}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="sticky bottom-0 bg-gray-50 border-t border-gray-200 p-6">
          <Button onClick={onClose} className="w-full">
            Fechar
          </Button>
        </div>
      </div>
    </div>
  )
}
