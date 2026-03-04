import React, { useState, useEffect } from 'react'
import { DollarSign, Plus, Filter, ChevronDown, Calendar, TrendingUp, CreditCard as Edit, Save, X, Trash2, Copy, AlertCircle } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { FixedCostTypeModal } from '../../components/CustosFixos/FixedCostTypeModal'
import { PasswordConfirmModal } from '../../components/Common/PasswordConfirmModal'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import { formatLocalDate, toDate } from '../../utils/timeUtils'
import { toNumberOrZero, toNumberOrNull, safeNumber, formatCurrency, formatForInput } from '../../utils/numberUtils'
import { useFinanceNotifications } from '../../hooks/useFinanceNotifications'

interface FixedCostType {
  id: string
  name: string
  category: string
  default_value: number
  default_due_day: number
  default_payment_method: string | null
  created_at: string
  updated_at: string
}

interface MonthlyFixedCost {
  id: string
  fixed_cost_type_id: string
  month: number
  year: number
  value: number
  due_date: string | null
  payment_method: string | null
  is_paid: boolean
  observations: string | null
  created_at: string
  updated_at: string
  fixed_cost_types?: FixedCostType
}

interface MonthlySummary {
  totalCosts: number
  totalPaid: number
  totalPending: number
}

interface CostToDelete {
  id: string
  name: string
  fixed_cost_type_id: string
}

const CATEGORIES = ['Infraestrutura', 'Funcionário', 'Serviços', 'Outros']
const PAYMENT_METHODS = ['Dinheiro', 'PIX', 'Cartão de Débito', 'Cartão de Crédito', 'Boleto', 'Transferência']

export const CustosFixos: React.FC = () => {
  const { user, profile } = useAuth()
  const { invalidateNotifications } = useFinanceNotifications()
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date()
    return now.getMonth() + 1
  })
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear())
  const [fixedCostTypes, setFixedCostTypes] = useState<FixedCostType[]>([])
  const [monthlyCosts, setMonthlyCosts] = useState<MonthlyFixedCost[]>([])
  const [editingCost, setEditingCost] = useState<string | null>(null)
  const [editValues, setEditValues] = useState<Partial<MonthlyFixedCost>>({})
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [showPasswordConfirmModal, setShowPasswordConfirmModal] = useState(false)
  const [costToDelete, setCostToDelete] = useState<CostToDelete | null>(null)
  const [loading, setLoading] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [copyingFromPreviousYear, setCopyingFromPreviousYear] = useState(false)

  const fetchFixedCostTypes = async () => {
    if (!user) return

    try {
      const { data, error } = await supabase
        .from('fixed_cost_types')
        .select('*')
        .eq('user_id', user.id)
        .order('name', { ascending: true })

      if (error) throw error
      const costTypes = data || []
      setFixedCostTypes(costTypes)
      return costTypes
    } catch (error: any) {
      console.error('Erro ao buscar tipos de custos fixos:', error)

      let errorMsg = 'Erro ao carregar tipos de custos: '
      if (error?.message) {
        errorMsg += error.message
      } else if (error?.code) {
        errorMsg += `Código de erro: ${error.code}`
      } else if (typeof error === 'string') {
        errorMsg += error
      } else {
        errorMsg += 'Erro desconhecido. Verifique sua conexão.'
      }

      setErrorMessage(errorMsg)
      return []
    }
  }

  const fetchMonthlyCosts = async (month: number, year: number) => {
    if (!user) return

    try {
      const { data, error } = await supabase
        .from('monthly_fixed_costs')
        .select(`
          *,
          fixed_cost_types (
            id,
            name,
            category
          )
        `)
        .eq('user_id', user.id)
        .eq('month', month)
        .eq('year', year)
        .order('created_at', { ascending: true })

      if (error) throw error
      const costs = data || []
      setMonthlyCosts(costs)
      return costs
    } catch (error: any) {
      console.error('Erro ao buscar custos mensais:', error)

      let errorMsg = 'Erro ao carregar custos mensais: '
      if (error?.message) {
        errorMsg += error.message
      } else if (error?.code) {
        errorMsg += `Código de erro: ${error.code}`
      } else if (typeof error === 'string') {
        errorMsg += error
      } else {
        errorMsg += 'Erro desconhecido. Verifique sua conexão.'
      }

      setErrorMessage(errorMsg)
      return []
    }
  }

  const generateMissingMonthlyCosts = async (month: number, year: number, costTypes: FixedCostType[], existingCosts: MonthlyFixedCost[]) => {
    if (!user || costTypes.length === 0) return

    try {
      // 1. Buscar custos fixos já marcados como excluídos para este mês/ano
      const { data: deletedCosts, error: deletedCostsError } = await supabase
        .from('deleted_fixed_costs')
        .select('fixed_cost_type_id')
        .eq('user_id', user.id)
        .eq('month', month)
        .eq('year', year)

      if (deletedCostsError) {
        console.error('Erro ao buscar custos fixos excluídos:', deletedCostsError)
        throw deletedCostsError
      }

      const deletedCostTypeIds = new Set(deletedCosts?.map(dc => dc.fixed_cost_type_id))

      // 2. Encontrar tipos de custo ausentes, excluindo aqueles marcados como excluídos
      // IMPORTANTE: Apenas incluir tipos de custo criados no mesmo ano visualizado
      const existingCostTypeIds = existingCosts.map(cost => cost.fixed_cost_type_id)
      const missingCostTypes = costTypes.filter(type => {
        // Verificar se já existe ou foi excluído
        if (existingCostTypeIds.includes(type.id) || deletedCostTypeIds.has(type.id)) {
          return false
        }

        // Verificar se o tipo de custo foi criado no mesmo ano visualizado
        const createdDate = new Date(type.created_at)
        const createdYear = createdDate.getFullYear()
        const createdMonth = createdDate.getMonth() + 1

        // Apenas criar entrada se:
        // 1. O ano visualizado é o mesmo ano de criação do tipo de custo
        // 2. O mês visualizado é >= ao mês de criação do tipo de custo
        if (year !== createdYear) {
          return false
        }

        if (month < createdMonth) {
          return false
        }

        return true
      })

      if (missingCostTypes.length === 0) return

      // 3. Criar entradas mensais usando os valores padrão do tipo de custo
      const newMonthlyCosts = missingCostTypes.map(type => {
        // Calcular due_date baseado no default_due_day
        let dueDate: string | null = null
        if (type.default_due_day) {
          const daysInMonth = new Date(year, month, 0).getDate()
          const actualDueDay = Math.min(type.default_due_day, daysInMonth)
          dueDate = formatLocalDate(new Date(year, month - 1, actualDueDay))
        }

        return {
          user_id: user.id,
          fixed_cost_type_id: type.id,
          month,
          year,
          value: safeNumber(type.default_value),
          due_date: dueDate,
          payment_method: type.default_payment_method,
          is_paid: false,
          observations: null
        }
      })

      const { error } = await supabase
        .from('monthly_fixed_costs')
        .insert(newMonthlyCosts)

      if (error) {
        if (error.code !== '23505') {
          throw error
        }
      } else {
        invalidateNotifications()
      }

      // 4. Recarregar os custos mensais para refletir as novas entradas
      await fetchMonthlyCosts(month, year)
    } catch (error: any) {
      if (error.code !== '23505') {
        console.error('Erro ao gerar custos mensais:', error)

        let errorMsg = 'Erro ao gerar custos mensais: '
        if (error?.message) {
          errorMsg += error.message
        } else if (error?.code) {
          errorMsg += `Código de erro: ${error.code}`
        } else if (typeof error === 'string') {
          errorMsg += error
        } else {
          errorMsg += 'Erro desconhecido. Verifique sua conexão.'
        }

        setErrorMessage(errorMsg)
      }
    }
  }

  const loadData = async () => {
    setLoading(true)
    setErrorMessage('')

    try {
      const costTypes = await fetchFixedCostTypes()
      const existingCosts = await fetchMonthlyCosts(selectedMonth, selectedYear)
      
      // Generate missing monthly costs with the fresh data
      if (costTypes && existingCosts) {
        await generateMissingMonthlyCosts(selectedMonth, selectedYear, costTypes, existingCosts)
      }
    } catch (error: any) {
      console.error('Erro ao carregar dados:', error)

      let errorMsg = 'Erro ao carregar dados: '
      if (error?.message) {
        errorMsg += error.message
      } else if (error?.code) {
        errorMsg += `Código de erro: ${error.code}`
      } else if (typeof error === 'string') {
        errorMsg += error
      } else {
        errorMsg += 'Erro desconhecido. Verifique sua conexão.'
      }

      setErrorMessage(errorMsg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user) {
      loadData()
    }
  }, [selectedMonth, selectedYear, user])


  const handleSaveFixedCostType = async (costTypeData: Omit<FixedCostType, 'id' | 'created_at' | 'updated_at'>) => {
    if (!user) throw new Error('Usuário não autenticado')

    // Convert numeric fields before saving
    const processedCostTypeData = {
      ...costTypeData,
      default_value: safeNumber(costTypeData.default_value),
      default_due_day: safeNumber(costTypeData.default_due_day)
    }

    const { data: newCostType, error } = await supabase
      .from('fixed_cost_types')
      .insert({
        ...processedCostTypeData,
        user_id: user.id
      })
      .select()
      .single()

    if (error) throw error

    // Create monthly entries for the remainder of the current year
    if (newCostType) {
      await createMonthlyEntriesForNewCostType(newCostType)
    }

    await fetchFixedCostTypes()
    showSuccessMessage('Tipo de custo fixo adicionado com sucesso!')
  }

  const createMonthlyEntriesForNewCostType = async (costType: FixedCostType) => {
    if (!user) return

    try {
      // Usar a data de criação do tipo de custo ao invés da data atual
      const createdDate = new Date(costType.created_at)
      const createdMonth = createdDate.getMonth() + 1 // JavaScript months are 0-indexed
      const createdYear = createdDate.getFullYear()

      // 1. Buscar custos fixos já marcados como excluídos para este tipo de custo no ano de criação
      const { data: deletedCosts, error: deletedCostsError } = await supabase
        .from('deleted_fixed_costs')
        .select('month')
        .eq('user_id', user.id)
        .eq('fixed_cost_type_id', costType.id)
        .eq('year', createdYear)

      if (deletedCostsError) {
        console.error('Erro ao buscar custos fixos excluídos para novo tipo:', deletedCostsError)
        throw deletedCostsError
      }

      const deletedMonths = new Set(deletedCosts?.map(dc => dc.month))

      const monthlyEntries = []
      // Criar entradas apenas do mês de criação até dezembro do ano de criação
      for (let month = createdMonth; month <= 12; month++) {
        // 2. Apenas crie a entrada se não estiver marcada como excluída para este mês
        if (!deletedMonths.has(month)) {
          let dueDate: string | null = null
          if (costType.default_due_day) {
            const daysInMonth = new Date(createdYear, month, 0).getDate()
            const actualDueDay = Math.min(costType.default_due_day, daysInMonth)
            dueDate = formatLocalDate(new Date(createdYear, month - 1, actualDueDay))
          }

          monthlyEntries.push({
            user_id: user.id,
            fixed_cost_type_id: costType.id,
            month,
            year: createdYear,
            value: safeNumber(costType.default_value),
            due_date: dueDate,
            payment_method: costType.default_payment_method,
            is_paid: false,
            observations: null
          })
        }
      }

      if (monthlyEntries.length > 0) {
        const { error } = await supabase
          .from('monthly_fixed_costs')
          .insert(monthlyEntries)

        if (error) {
          if (error.code !== '23505') {
            throw error
          }
        }

        await fetchMonthlyCosts(selectedMonth, selectedYear)
      }
    } catch (error: any) {
      console.error('Erro ao criar registros mensais para novo tipo de custo:', error)
    }
  }

  const handleUpdateMonthlyCost = async (costId: string, updatedFields: Partial<MonthlyFixedCost>) => {
    try {
      // Convert numeric fields before saving
      const processedFields = {
        ...updatedFields,
        value: updatedFields.value !== undefined ? safeNumber(updatedFields.value) : undefined
      }

      const { error } = await supabase
        .from('monthly_fixed_costs')
        .update(processedFields)
        .eq('id', costId)

      if (error) throw error

      invalidateNotifications()
      await fetchMonthlyCosts(selectedMonth, selectedYear)
      showSuccessMessage('Custo atualizado com sucesso!')
    } catch (error: any) {
      console.error('Erro ao atualizar custo:', error)

      let errorMsg = 'Erro ao atualizar custo: '
      if (error?.message) {
        errorMsg += error.message
      } else if (error?.code) {
        errorMsg += `Código de erro: ${error.code}`
      } else if (typeof error === 'string') {
        errorMsg += error
      } else {
        errorMsg += 'Erro desconhecido. Verifique sua conexão.'
      }

      setErrorMessage(errorMsg)
    }
  }

  const startEditing = (cost: MonthlyFixedCost) => {
    setEditingCost(cost.id)
    setEditValues({
      value: cost.value,
      due_date: cost.due_date,
      payment_method: cost.payment_method,
      is_paid: cost.is_paid,
      observations: cost.observations
    })
  }

  const cancelEditing = () => {
    setEditingCost(null)
    setEditValues({})
  }

  const saveEditing = async () => {
    if (!editingCost) return

    await handleUpdateMonthlyCost(editingCost, editValues)
    setEditingCost(null)
    setEditValues({})
  }

  const handleDeleteMonthlyCost = (cost: MonthlyFixedCost) => {
    setCostToDelete({
      id: cost.id,
      name: cost.fixed_cost_types?.name || 'Custo',
      fixed_cost_type_id: cost.fixed_cost_type_id
    })
    setShowPasswordConfirmModal(true)
  }

  const handleConfirmDeleteMonthlyCost = async (password: string): Promise<boolean> => {
    if (!user?.email || !costToDelete) return false

    try {
      // 1. Verificar senha do usuário
      const { error: authError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password: password
      })

      if (authError) {
        console.error('Erro de autenticação:', authError)
        return false
      }

      // 2. Inserir registro na tabela 'deleted_fixed_costs'
      const { error: insertDeletedError } = await supabase
        .from('deleted_fixed_costs')
        .insert({
          user_id: user.id,
          fixed_cost_type_id: costToDelete.fixed_cost_type_id,
          month: selectedMonth,
          year: selectedYear,
        })

      if (insertDeletedError) {
        console.error('Erro ao registrar custo como excluído:', insertDeletedError)
        // Se for uma violação de unicidade (já marcado como excluído), continue com a exclusão
        if (insertDeletedError.code !== '23505') {
          throw insertDeletedError
        }
      }

      // 3. Deletar o custo da tabela 'monthly_fixed_costs'
      const { error: deleteMonthlyError } = await supabase
        .from('monthly_fixed_costs')
        .delete()
        .eq('id', costToDelete.id)

      if (deleteMonthlyError) {
        console.error('Erro ao excluir custo mensal:', deleteMonthlyError)
        throw deleteMonthlyError
      }

      // 4. Recarregar os dados para refletir as mudanças
      invalidateNotifications()
      await loadData()
      showSuccessMessage('Custo mensal excluído com sucesso!')
      setCostToDelete(null)
      return true
    } catch (error: any) {
      console.error('❌ Erro crítico na exclusão do custo mensal:', error)

      let errorMsg = 'Erro ao excluir custo mensal: '
      if (error?.message) {
        errorMsg += error.message
      } else if (error?.code) {
        errorMsg += `Código de erro: ${error.code}`
      } else if (typeof error === 'string') {
        errorMsg += error
      } else {
        errorMsg += 'Erro desconhecido. Verifique sua conexão.'
      }

      setErrorMessage(errorMsg)
      return false
    }
  }

  const calculateSummary = (): MonthlySummary => {
    const totalCosts = monthlyCosts.reduce((sum, cost) => sum + safeNumber(cost.value), 0)
    const totalPaid = monthlyCosts.filter(cost => cost.is_paid).reduce((sum, cost) => sum + safeNumber(cost.value), 0)
    const totalPending = totalCosts - totalPaid

    return { totalCosts, totalPaid, totalPending }
  }

  const showSuccessMessage = (message: string) => {
    setSuccessMessage(message)
    setTimeout(() => setSuccessMessage(''), 3000)
  }

  const copyTypesFromPreviousYear = async () => {
    if (!user) return

    setCopyingFromPreviousYear(true)
    setErrorMessage('')

    try {
      // 1. Buscar tipos de custos do ano anterior
      const previousYear = selectedYear - 1
      const { data: previousYearTypes, error: fetchError } = await supabase
        .from('fixed_cost_types')
        .select('*')
        .eq('user_id', user.id)

      if (fetchError) throw fetchError

      if (!previousYearTypes || previousYearTypes.length === 0) {
        setErrorMessage(`Não há tipos de custos fixos cadastrados no ano ${previousYear}`)
        return
      }

      // Filtrar apenas os tipos de custo criados no ano anterior
      const typesFromPreviousYear = previousYearTypes.filter(type => {
        const createdYear = new Date(type.created_at).getFullYear()
        return createdYear === previousYear
      })

      if (typesFromPreviousYear.length === 0) {
        setErrorMessage(`Não há tipos de custos fixos criados especificamente no ano ${previousYear}`)
        return
      }

      // 2. Criar novos tipos de custos para o ano atual
      const newCostTypes = typesFromPreviousYear.map(type => ({
        user_id: user.id,
        name: type.name,
        category: type.category,
        default_value: type.default_value,
        default_due_day: type.default_due_day,
        default_payment_method: type.default_payment_method
      }))

      const { data: createdTypes, error: insertError } = await supabase
        .from('fixed_cost_types')
        .insert(newCostTypes)
        .select()

      if (insertError) throw insertError

      // 3. Para cada tipo de custo criado, gerar entradas mensais para o ano todo
      if (createdTypes) {
        for (const newType of createdTypes) {
          // Criar entradas para todos os 12 meses do ano atual
          const monthlyEntries = []
          for (let month = 1; month <= 12; month++) {
            let dueDate: string | null = null
            if (newType.default_due_day) {
              const daysInMonth = new Date(selectedYear, month, 0).getDate()
              const actualDueDay = Math.min(newType.default_due_day, daysInMonth)
              dueDate = formatLocalDate(new Date(selectedYear, month - 1, actualDueDay))
            }

            monthlyEntries.push({
              user_id: user.id,
              fixed_cost_type_id: newType.id,
              month,
              year: selectedYear,
              value: safeNumber(newType.default_value),
              due_date: dueDate,
              payment_method: newType.default_payment_method,
              is_paid: false,
              observations: null
            })
          }

          const { error: monthlyError } = await supabase
            .from('monthly_fixed_costs')
            .insert(monthlyEntries)

          if (monthlyError && monthlyError.code !== '23505') {
            throw monthlyError
          }
        }
      }

      // 4. Recarregar os dados
      await loadData()
      showSuccessMessage(`${createdTypes?.length || 0} tipo(s) de custo fixo copiado(s) do ano ${previousYear}!`)
    } catch (error: any) {
      console.error('Erro ao copiar tipos de custos:', error)

      let errorMsg = 'Erro ao copiar tipos de custos: '
      if (error?.message) {
        errorMsg += error.message
      } else if (error?.code) {
        errorMsg += `Código de erro: ${error.code}`
      } else if (typeof error === 'string') {
        errorMsg += error
      } else {
        errorMsg += 'Erro desconhecido. Verifique sua conexão.'
      }

      setErrorMessage(errorMsg)
    } finally {
      setCopyingFromPreviousYear(false)
    }
  }

  const hasTypesForCurrentYear = () => {
    return fixedCostTypes.some(type => {
      const createdYear = new Date(type.created_at).getFullYear()
      return createdYear === selectedYear
    })
  }

  const formatDate = (dateString: string | null) => {
    if (!dateString) return ''
    return toDate(dateString).toLocaleDateString('pt-BR')
  }

  const getMonthName = (month: number) => {
    const months = [
      'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
      'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
    ]
    return months[month - 1]
  }

  // Year dropdown: Always start from 2025, extend 3 years into the future
  const currentYear = new Date().getFullYear()
  const minYear = 2025
  const maxYear = currentYear + 3
  const yearOptions = Array.from({ length: maxYear - minYear + 1 }, (_, i) => minYear + i)
  const summary = calculateSummary()

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Custos Fixos</h1>
          <p className="mt-2 text-gray-600">Gerencie suas despesas fixas mensais</p>
        </div>
        <Button 
          onClick={() => setIsModalOpen(true)}
          className="flex items-center space-x-2"
        >
          <Plus className="h-4 w-4" />
          <span>Adicionar Custo Fixo</span>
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

      {/* Month/Year Filter */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-3 md:p-4">
        <div className="flex flex-col space-y-3 md:flex-row md:items-center md:space-y-0 md:space-x-4">
          <div className="flex items-center space-x-2">
            <Filter className="h-5 w-5 text-gray-400" />
            <span className="text-sm font-medium text-gray-700">Filtrar por:</span>
          </div>

          <div className="flex flex-col space-y-2 sm:flex-row sm:items-center sm:space-y-0 sm:space-x-2">
            <div className="relative w-full sm:w-auto">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                className="appearance-none w-full bg-white border border-gray-300 rounded-lg px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {getMonthName(i + 1)}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>

            <div className="relative w-full sm:w-auto">
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                className="appearance-none w-full bg-white border border-gray-300 rounded-lg px-4 py-2 pr-8 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent"
              >
                {yearOptions.map(year => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <ChevronDown className="absolute right-2 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 pointer-events-none" />
            </div>
          </div>

          <div className="text-sm text-gray-500 pt-1 md:pt-0">
            {getMonthName(selectedMonth)} de {selectedYear}
          </div>
        </div>
      </div>

      {/* Warning message if no cost types for current year */}
      {!loading && fixedCostTypes.length > 0 && !hasTypesForCurrentYear() && (
        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 rounded-lg">
          <div className="flex items-start">
            <AlertCircle className="h-5 w-5 text-amber-400 mt-0.5 mr-3 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="text-sm font-medium text-amber-800 mb-1">
                Nenhum tipo de custo fixo para {selectedYear}
              </h3>
              <p className="text-sm text-amber-700 mb-3">
                Você está visualizando o ano {selectedYear}, mas todos os seus tipos de custos fixos foram criados em anos anteriores.
                Para gerenciar custos fixos em {selectedYear}, você precisa criar novos tipos de custos para este ano ou copiar os tipos do ano anterior.
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  onClick={() => setIsModalOpen(true)}
                  size="sm"
                  className="flex items-center space-x-2"
                >
                  <Plus className="h-4 w-4" />
                  <span>Criar Novo Tipo de Custo</span>
                </Button>
                <Button
                  onClick={copyTypesFromPreviousYear}
                  disabled={copyingFromPreviousYear}
                  variant="outline"
                  size="sm"
                  className="flex items-center space-x-2"
                >
                  {copyingFromPreviousYear ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-gray-600"></div>
                      <span>Copiando...</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4" />
                      <span>Copiar Tipos de {selectedYear - 1}</span>
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total de Custos do Mês</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">{formatCurrency(summary.totalCosts, profile?.country || 'BR')}</p>
            </div>
            <div className="bg-blue-50 p-3 rounded-lg">
              <DollarSign className="h-6 w-6 text-blue-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Pago</p>
              <p className="text-2xl font-bold text-green-600 mt-2">{formatCurrency(summary.totalPaid, profile?.country || 'BR')}</p>
            </div>
            <div className="bg-green-50 p-3 rounded-lg">
              <Calendar className="h-6 w-6 text-green-600" />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-gray-600">Total Pendente</p>
              <p className="text-2xl font-bold text-red-600 mt-2">{formatCurrency(summary.totalPending, profile?.country || 'BR')}</p>
            </div>
            <div className="bg-red-50 p-3 rounded-lg">
              <TrendingUp className="h-6 w-6 text-red-600" />
            </div>
          </div>
        </div>
      </div>

      {/* Costs Table */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="p-6 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">
            Custos Fixos - {getMonthName(selectedMonth)} {selectedYear}
          </h3>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
            <span className="ml-3 text-gray-600">Carregando custos...</span>
          </div>
        ) : monthlyCosts.length === 0 ? (
          <div className="p-8">
            <div className="text-center py-8">
              <DollarSign className="h-12 w-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">Nenhum custo fixo encontrado</h3>
              <p className="text-gray-500 mb-6">
                Adicione tipos de custos fixos para começar a gerenciar as despesas mensais do seu negócio.
              </p>
              <Button onClick={() => setIsModalOpen(true)}>
                Adicionar Primeiro Custo Fixo
              </Button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Nome do Custo
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Categoria
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Valor
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Vencimento
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Pagamento
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Pago?
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Observações
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {monthlyCosts.map((cost) => (
                  <tr key={cost.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {cost.fixed_cost_types?.name || 'Nome não encontrado'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className="inline-flex px-2 py-1 text-xs font-semibold rounded-full bg-gray-100 text-gray-800">
                        {cost.fixed_cost_types?.category || 'Categoria não encontrada'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {editingCost === cost.id ? (
                        <Input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0,00"
                          value={formatForInput(editValues.value)}
                          onChange={(e) => setEditValues(prev => ({ ...prev, value: toNumberOrNull(e.target.value) }))}
                          className="w-24"
                        />
                      ) : (
                        <div className="text-sm text-gray-900">{formatCurrency(safeNumber(cost.value), profile?.country || 'BR')}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {editingCost === cost.id ? (
                        <Input
                          type="date"
                          value={editValues.due_date || ''}
                          onChange={(e) => setEditValues(prev => ({ ...prev, due_date: e.target.value || null }))}
                          className="w-32"
                        />
                      ) : (
                        <div className="text-sm text-gray-900">{formatDate(cost.due_date)}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {editingCost === cost.id ? (
                        <select
                          value={editValues.payment_method || ''}
                          onChange={(e) => setEditValues(prev => ({ ...prev, payment_method: e.target.value || null }))}
                          className="block w-full px-3 py-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm"
                        >
                          <option value="">Selecionar</option>
                          {PAYMENT_METHODS.map((method) => (
                            <option key={method} value={method}>
                              {method}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="text-sm text-gray-900">{cost.payment_method || '-'}</div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {editingCost === cost.id ? (
                        <input
                          type="checkbox"
                          checked={editValues.is_paid || false}
                          onChange={(e) => setEditValues(prev => ({ ...prev, is_paid: e.target.checked }))}
                          className="h-4 w-4 text-purple-600 focus:ring-purple-500 border-gray-300 rounded"
                        />
                      ) : (
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          cost.is_paid 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {cost.is_paid ? 'Pago' : 'Pendente'}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {editingCost === cost.id ? (
                        <textarea
                          value={editValues.observations || ''}
                          onChange={(e) => setEditValues(prev => ({ ...prev, observations: e.target.value || null }))}
                          placeholder="Observações..."
                          className="block w-full px-3 py-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-transparent text-sm resize-none capitalize"
                          rows={2}
                        />
                      ) : (
                        <div className="text-sm text-gray-900 max-w-xs truncate">
                          {cost.observations || '-'}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                      {editingCost === cost.id ? (
                        <div className="flex items-center justify-end space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={saveEditing}
                            className="flex items-center space-x-1"
                          >
                            <Save className="h-3 w-3" />
                            <span>Salvar</span>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={cancelEditing}
                            className="flex items-center space-x-1"
                          >
                            <X className="h-3 w-3" />
                            <span>Cancelar</span>
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => startEditing(cost)}
                            className="flex items-center space-x-1"
                          >
                            <Edit className="h-3 w-3" />
                            <span>Editar</span>
                          </Button>
                          <Button
                            variant="danger"
                            size="sm"
                            onClick={() => handleDeleteMonthlyCost(cost)}
                            className="flex items-center space-x-1"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>Excluir</span>
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Fixed Cost Type Modal */}
      <FixedCostTypeModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveFixedCostType}
      />

      {/* Password Confirmation Modal */}
      <PasswordConfirmModal
        isOpen={showPasswordConfirmModal}
        onClose={() => {
          setShowPasswordConfirmModal(false)
          setCostToDelete(null)
        }}
        onConfirm={handleConfirmDeleteMonthlyCost}
        title="Confirmar Exclusão de Custo Mensal"
        message="Esta ação removerá o custo apenas deste mês específico, sem afetar outros meses."
        itemName={costToDelete ? `o custo "${costToDelete.name}"` : 'este custo'}
        actionDescription="excluir"
        confirmButtonText="Confirmar Exclusão"
        passwordLabel="Digite sua senha para confirmar a exclusão"
        variant="danger"
      />
    </div>
  )
}