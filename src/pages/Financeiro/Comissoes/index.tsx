// src/pages/Financeiro/Comissoes/index.tsx
import React from 'react'
import { useAuth } from '../../../contexts/AuthContext'
import { getCommissionSummary, getCommissionStatement,monthStartEnd, monthToRange, recordAdvance, closePeriod, deleteAdvance, CommissionSummaryRow, CommissionStatementRow } from '../../../utils/commissions'
import { supabase } from '../../../lib/supabase'
import { Button } from '../../../components/ui/Button'
import { formatCurrency } from '../../../utils/numberUtils'
import { CommissionAdvanceModal } from '../../../components/Financeiro/CommissionAdvanceModal'
import { DollarSign, Filter, CheckCircle, Info, Trash2 } from 'lucide-react'

export default function ComissoesPage() {
  const { user } = useAuth()
  const { startISO } = monthStartEnd()

  const defaultMonth = startISO.slice(0, 7)
  const [month, setMonth] = React.useState<string>(defaultMonth)

  // intervalo opcional (se ambos preenchidos, sobrepõe o mês)
  const [rangeStart, setRangeStart] = React.useState<string>('')
  const [rangeEnd, setRangeEnd] = React.useState<string>('')
  
  // período efetivo: usa o range se COMPLETO; senão usa o mês
  const { start, end } = React.useMemo(() => {
    if (rangeStart && rangeEnd) {
      return { start: rangeStart, end: rangeEnd }
    }
    const r = monthToRange(month)
    return { start: r.startISO, end: r.endISO }
  }, [month, rangeStart, rangeEnd])
  
  // profissional
  type StaffOpt = { id: string; name: string }
  const [staffList, setStaffList] = React.useState<StaffOpt[]>([])
  const [staffId, setStaffId] = React.useState<string>('') // obrigatório
  
  // dados
  const [rows, setRows] = React.useState<CommissionSummaryRow[]>([]) // resumo (vai vir 1 registro)
  const [statement, setStatement] = React.useState<CommissionStatementRow[]>([]) // extrato
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  
  // modal vale
  const [advanceOpen, setAdvanceOpen] = React.useState(false)
  const [advanceStaff, setAdvanceStaff] = React.useState<{ id: string; name: string } | null>(null)

  const [deletingId, setDeletingId] = React.useState<string | null>(null)

  // ⬇️ substitua o seu useEffect atual por este
  React.useEffect(() => {
    const normalize = (s: string) =>
      String(s || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[()]/g, '')
        .trim()
        .toLowerCase()

    const loadStaff = async () => {
      if (!user) return
      try {
        const { data, error } = await supabase
          .from('staff')
          .select('id, nome, funcao, ativo')
          .eq('user_id', user.id)
          .eq('ativo', true)
          .order('nome', { ascending: true })

        if (error) throw error

        const list = (data || [])
          .filter((s) => !normalize(s.funcao).includes('proprietaria'))
          .map((s) => ({ id: s.id, name: s.nome }))

        setStaffList(list)
      } catch (e) {
        console.error('Erro ao carregar equipe:', e)
        setStaffList([])
      }
    }

    loadStaff()
  }, [user])

  const handleChangeMonth = (yyyyMm: string) => {
    setMonth(yyyyMm)
    setRangeStart('')
    setRangeEnd('')
  }

  const load = async () => {
    if (!user || !staffId) return
    console.log('[Comissões] load:', { start, end, staffId })
    setLoading(true)
    setError('')
    try {
      // resumo (um profissional)
      console.log('[Comissões] Fetching summary...')
      const sum = await getCommissionSummary({ userId: user.id, startISO: start, endISO: end, staffId })
      console.log('[Comissões] Summary received:', sum)
      setRows(sum || [])

      // extrato detalhado
      console.log('[Comissões] Fetching statement...')
      const st = await getCommissionStatement({
        userId: user.id,
        staffId,
        startISO: start,
        endISO: end,
      })
      console.log('[Comissões] Statement received:', { count: st?.length, items: st })
      setStatement(st || [])
    } catch (e: any) {
      console.error('[Comissões] Load error:', e)
      setError(e.message || 'Erro ao carregar comissões')
      setRows([])
      setStatement([])
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    if (user && staffId) load()
  }, [user, staffId, start, end])

  const handleApplyFilter = () => load()

  const handleOpenAdvance = (r: CommissionSummaryRow) => {
    setAdvanceStaff({ id: r.staff_id, name: r.staff_name })
    setAdvanceOpen(true)
  }

  const handleSaveAdvance = async ({ dateISO, amount, note }: { dateISO: string; amount: number; note?: string }) => {
    if (!user || !advanceStaff) return
    await recordAdvance({
      userId: user.id,
      staffId: advanceStaff.id,
      dateISO,
      amount,
      note,
    })
    await load()
  }

  const handleClosePeriod = async () => {
    if (!user) return
    if (!confirm(`Fechar período ${start} a ${end}?`)) return
    try {
      setLoading(true)
      await closePeriod({ userId: user.id, startISO: start, endISO: end })
      await load()
      alert('Período fechado com sucesso!')
    } catch (e: any) {
      alert(e.message || 'Erro ao fechar período. Verifique se a RPC commission_close_period está criada.')
    } finally {
      setLoading(false)
    }
  }

  const handleDeleteAdvance = async (advanceId: string, amount: number, description: string) => {
    if (!user) return

    console.log('[handleDeleteAdvance] Called with:', { advanceId, amount, description, userId: user.id })

    const descText = description && description !== 'Vale' ? ` (${description})` : ''
    const confirmMsg = `Deseja deletar o vale de ${formatCurrency(amount)}${descText}?`

    if (!confirm(confirmMsg)) {
      console.log('[handleDeleteAdvance] User cancelled')
      return
    }

    try {
      setDeletingId(advanceId)
      console.log('[handleDeleteAdvance] Calling deleteAdvance...')
      const result = await deleteAdvance({ userId: user.id, advanceId })
      console.log('[handleDeleteAdvance] Delete completed:', result)

      console.log('[handleDeleteAdvance] Clearing statement state...')
      setStatement([])
      setRows([])

      console.log('[handleDeleteAdvance] Reloading data...')
      await load()
      console.log('[handleDeleteAdvance] Data reloaded')

      alert('Vale deletado com sucesso!')
    } catch (e: any) {
      console.error('[handleDeleteAdvance] Error:', e)
      alert(e.message || 'Erro ao deletar vale')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
            <DollarSign className="w-7 h-7 text-blue-600" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Comissões</h1>
            <p className="text-sm text-gray-600 mt-1">Gestão de comissões e pagamentos da equipe</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={handleClosePeriod} disabled={loading}>
            <CheckCircle className="h-4 w-4 mr-1" /> Fechar período
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white border-2 border-gray-200 rounded-2xl p-6 mb-6 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          {/* Mês (3 colunas) */}
          <div className="md:col-span-3">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Mês</label>
            <input
              type="month"
              value={month}
              onChange={(e) => handleChangeMonth(e.target.value)}
              className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition-colors"
            />
          </div>
      
          {/* Profissional (4 colunas) */}
          <div className="md:col-span-4">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Profissional</label>
            <select
              value={staffId}
              onChange={(e) => setStaffId(e.target.value)}
              className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition-colors"
            >
              <option value="">Selecione um profissional…</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
      
          {/* Início (2 colunas) */}
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Início</label>
            <input
              type="date"
              value={rangeStart}
              onChange={(e) => setRangeStart(e.target.value)}
              className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition-colors"
            />
          </div>

          {/* Fim (2 colunas) */}
          <div className="md:col-span-2">
            <label className="block text-sm font-semibold text-gray-700 mb-2">Fim</label>
            <input
              type="date"
              value={rangeEnd}
              onChange={(e) => setRangeEnd(e.target.value)}
              className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm transition-colors"
            />
          </div>
      
          {/* Aplicar (1 coluna) */}
          <div className="md:col-span-1 flex">
            <Button
              onClick={load}
              disabled={
                !staffId ||
                // se um dos campos do range foi preenchido, obrigue os dois
                ((rangeStart || rangeEnd) && !(rangeStart && rangeEnd))
              }
              className="w-full"
            >
              <Filter className="h-4 w-4 mr-1" /> Aplicar
            </Button>
          </div>
        </div>
      
        <div className="mt-4 px-3 py-2 bg-blue-50 rounded-lg">
          <p className="text-xs text-blue-700">
            <span className="font-semibold">Período ativo:</span> {start} a {end}
            {(rangeStart && rangeEnd) && <span className="ml-2 font-medium">(Período personalizado)</span>}
          </p>
        </div>
      </div>

      {error && <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">{error}</div>}

      {/* Estado sem prof selecionado */}
      {!staffId && (
        <div className="bg-white border-2 border-gray-200 rounded-2xl p-8 shadow-sm text-center">
          <div className="flex flex-col items-center gap-3">
            <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center">
              <svg className="w-8 h-8 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <p className="text-gray-600 font-medium">Selecione um profissional para visualizar as comissões</p>
            <p className="text-sm text-gray-500">Use os filtros acima para escolher o período e profissional</p>
          </div>
        </div>
      )}
      
      {/* Resumo + Extrato quando há profissional */}
      {staffId && (
        <>
          {/* Resumo (apenas do profissional selecionado) */}
          <div className="bg-white border-2 border-gray-200 rounded-2xl mb-6 shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-blue-50 to-white border-b border-gray-200">
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                </svg>
                Resumo do período
              </h3>
            </div>
            {staffId && (
              <div className="px-6 py-3 text-sm text-gray-600 border-b border-gray-100 bg-gray-50">
                <div className="flex items-center gap-2">
                  <svg className="w-4 h-4 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span>
                    Profissional: <span className="font-semibold text-gray-900">
                      {staffList.find(s => s.id === staffId)?.name || '—'}
                    </span>
                    <span className="mx-2 text-gray-400">•</span>
                    Período: <span className="font-medium">{start} a {end}</span>
                  </span>
                </div>
              </div>
            )}
            {loading ? (
              <div className="p-8 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-3 text-gray-600 font-medium">Carregando dados...</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="text-left bg-gray-50">
                      <th className="px-6 py-3 font-semibold text-gray-700">Profissional</th>
                      <th className="px-6 py-3 font-semibold text-gray-700">Serviços</th>
                      <th className="px-6 py-3 font-semibold text-gray-700">Valor serviços</th>
                      <th className="px-6 py-3 font-semibold text-gray-700">Comissões</th>
                      <th className="px-6 py-3 font-semibold text-gray-700">Vales</th>
                      <th className="px-6 py-3 font-semibold text-gray-700">Saldo</th>
                      <th className="px-6 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 ? (
                      <tr>
                        <td className="px-6 py-12 text-center text-gray-500" colSpan={7}>
                          <div className="flex flex-col items-center gap-2">
                            <svg className="w-12 h-12 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                            </svg>
                            <p className="font-medium">Sem dados para o período selecionado</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      rows.map((r) => (
                        <tr key={r.staff_id} className="border-t border-gray-100 hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 font-semibold text-gray-900">{r.staff_name}</td>
                          <td className="px-6 py-4 font-semibold text-gray-900">{r.services_count}</td>
                          <td className="px-6 py-4 font-medium text-gray-700">{formatCurrency(r.services_total || 0)}</td>
                          <td className="px-6 py-4 font-medium text-green-600">{formatCurrency(r.commissions_total || 0)}</td>
                          <td className="px-6 py-4 font-medium text-orange-600">{formatCurrency(r.advances_total || 0)}</td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-bold ${
                                Number(r.balance || 0) < 0
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-green-100 text-green-700'
                              }`}
                            >
                              {formatCurrency(r.balance || 0)}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <Button variant="outline" size="sm" onClick={() => handleOpenAdvance(r)}>
                                <DollarSign className="h-4 w-4 mr-1" /> Lançar pagamento
                              </Button>
                              <span
                                className="inline-flex items-center text-gray-500"
                                title="Use para lançar qualquer saída para este profissional (vale, adiantamento, pagamento parcial/final)."
                                aria-label="Ajuda sobre lançamentos"
                              >
                                <Info className="h-4 w-4" />
                              </span>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
      
          {/* Extrato detalhado (entradas/saídas) */}
          <div className="bg-white border-2 border-gray-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 bg-gradient-to-r from-blue-50 to-white border-b border-gray-200">
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                </svg>
                Extrato do período
              </h3>
            </div>
            {loading ? (
              <div className="p-8 flex items-center justify-center">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-3 text-gray-600 font-medium">Carregando dados...</span>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead>
                    <tr className="text-left bg-gray-50">
                      <th className="px-6 py-3 font-semibold text-gray-700">Data</th>
                      <th className="px-6 py-3 font-semibold text-gray-700">Descrição</th>
                      <th className="px-6 py-3 font-semibold text-gray-700">Valor Serviço</th>
                      <th className="px-6 py-3 font-semibold text-gray-700">Comissão (Entrada)</th>
                      <th className="px-6 py-3 font-semibold text-gray-700">Vale (Saída)</th>
                      <th className="px-6 py-3 text-center font-semibold text-gray-700">Ações</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statement.length === 0 ? (
                      <tr>
                        <td className="px-6 py-12 text-center text-gray-500" colSpan={6}>
                          <div className="flex flex-col items-center gap-2">
                            <svg className="w-12 h-12 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <p className="font-medium">Nenhum lançamento no período</p>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      statement.map((row, idx) => {
                        const isEarning = row.kind === 'earning'
                        const isDeleting = !isEarning && row.advance_id === deletingId
                        return (
                          <tr key={idx} className="border-t border-gray-100 hover:bg-gray-50 transition-colors">
                            <td className="px-6 py-3 font-medium text-gray-900">{row.date}</td>
                            <td className="px-6 py-3">
                              {isEarning ? (
                                <div className="flex flex-col">
                                  {row.client_name && <span className="font-semibold text-gray-900">{row.client_name}</span>}
                                  {row.service_name && <span className="text-gray-600 text-xs mt-0.5">{row.service_name}</span>}
                                </div>
                              ) : (
                                <span className="text-gray-700 font-medium">
                                  Vale{row.description && row.description !== 'Vale' ? ` — ${row.description}` : ''}
                                </span>
                              )}
                            </td>
                            <td className="px-6 py-3 font-medium text-gray-700">
                              {isEarning ? formatCurrency(row.total_value || 0) : <span className="text-gray-400">—</span>}
                            </td>
                            <td className="px-6 py-3">
                              {isEarning ? (
                                <span className="inline-flex items-center px-2 py-1 rounded-md bg-green-50 text-green-700 text-xs font-semibold">
                                  + {formatCurrency(row.commission_amount || 0)}
                                </span>
                              ) : <span className="text-gray-400">—</span>}
                            </td>
                            <td className="px-6 py-3">
                              {!isEarning ? (
                                <span className="inline-flex items-center px-2 py-1 rounded-md bg-orange-50 text-orange-700 text-xs font-semibold">
                                  - {formatCurrency(row.advance_amount || 0)}
                                </span>
                              ) : <span className="text-gray-400">—</span>}
                            </td>
                            <td className="px-6 py-3 text-center">
                              {!isEarning && row.advance_id ? (
                                <button
                                  onClick={() => handleDeleteAdvance(row.advance_id!, row.advance_amount || 0, row.description)}
                                  disabled={isDeleting}
                                  className="inline-flex items-center justify-center p-2 rounded-lg hover:bg-red-50 text-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                                  title="Deletar vale"
                                >
                                  {isDeleting ? (
                                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-red-600"></div>
                                  ) : (
                                    <Trash2 className="h-4 w-4" />
                                  )}
                                </button>
                              ) : null}
                            </td>
                          </tr>
                        )
                      })
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <CommissionAdvanceModal
        open={advanceOpen}
        onClose={() => setAdvanceOpen(false)}
        onSave={handleSaveAdvance}
        staffName={advanceStaff?.name || ''}
        defaultDateISO={start}
      />
    </div>
  )
}
