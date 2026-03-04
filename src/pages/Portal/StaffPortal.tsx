// src/pages/Portal/StaffPortal.tsx
import React from 'react'
import { useParams, useLocation } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { injectDynamicManifest, removeDynamicManifest } from '../../utils/manifestInjection'
import { Button } from '../../components/ui/Button'
import { DatePickerCalendar } from '../../components/ui/DatePickerCalendar'
import { Input } from '../../components/ui/Input'
import { formatCurrency } from '../../utils/numberUtils'
import { monthStartEnd } from '../../utils/commissions'
import { HOURS, generateHours, getAppointmentsForSlot, getAppointmentPosition } from '../../utils/scheduleGrid'
import { ClientAutocomplete } from '../../components/Portal/ClientAutocomplete'
import { ErrorBoundary } from '../../components/Common/ErrorBoundary'
import { StaffTimeOffModalPortal } from '../../components/Portal/StaffTimeOffModalPortal'
import { StaffClientCreateModal } from '../../components/Portal/StaffClientCreateModal'
import { darkenColor } from '../../utils/colorPalette_updated'

type Summary = {
  staff_id: string
  staff_name: string
  services_count: number
  services_total: number
  commissions_total: number
  advances_total: number
  balance_due: number
}

type StatementRow = {
  transaction_type: 'service' | 'advance'
  transaction_date: string
  description: string
  service_value: number
  commission_value: number
  advance_value: number
  status: string | null
}

type StaffTimeOff = {
  id: string
  staff_id: string
  starts_at: string
  ends_at: string
  reason: string | null
}

const toYMD = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const monthToRange = (yyyyMm: string) => {
  const [y, m] = yyyyMm.split('-').map(Number)
  const start = new Date(y, m - 1, 1)
  const end = new Date(y, m, 0)
  return { startISO: toYMD(start), endISO: toYMD(end) }
}

export default function StaffPortal() {
  const { token = '' } = useParams()
  const location = useLocation()

  // Inject dynamic manifest for PWA installation at this specific URL
  React.useEffect(() => {
    injectDynamicManifest(location.pathname)

    return () => {
      removeDynamicManifest()
    }
  }, [location.pathname])

  // valida se o token da URL é um UUID
  const tokenIsUuid = React.useMemo(
    () =>
      /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        String(token)
      ),
    [token]
  )
  const [pin, setPin] = React.useState('')
  const [authOk, setAuthOk] = React.useState(false)
  const [staffName, setStaffName] = React.useState('')

  const [portalInfo, setPortalInfo] = React.useState<{ staffName: string; businessName?: string } | null>(null)
  const [whoLoading, setWhoLoading] = React.useState(false)

  // aba atual
  const [tab, setTab] = React.useState<'comissoes' | 'agenda'>('agenda')

  // filtros - inicializar com o mês atual
  const { startISO, endISO } = monthStartEnd()
  const [dateStart, setDateStart] = React.useState(startISO)
  const [dateEnd, setDateEnd] = React.useState(endISO)

  const { start, end } = React.useMemo(() => {
    return { start: dateStart, end: dateEnd }
  }, [dateStart, dateEnd])

  // dados
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [summary, setSummary] = React.useState<Summary | null>(null)
  const [statement, setStatement] = React.useState<StatementRow[]>([])
  const [displayHours, setDisplayHours] = React.useState<string[]>(HOURS)

  // bloqueios de horário
  const [timeOffs, setTimeOffs] = React.useState<StaffTimeOff[]>([])
  const [loadingTimeOffs, setLoadingTimeOffs] = React.useState(false)
  const [timeOffModalOpen, setTimeOffModalOpen] = React.useState(false)
  const [editingTimeOff, setEditingTimeOff] = React.useState<StaffTimeOff | null>(null)

  React.useEffect(() => {
    // precisa do tokenIsUuid já calculado
    if (!tokenIsUuid) {
      setPortalInfo(null)
      return
    }
    let cancelled = false
    ;(async () => {
      try {
        setWhoLoading(true)
        const { data, error } = await supabase.rpc('staff_portal_token_info', { p_token: token })
        if (error) throw error
        const row = Array.isArray(data) ? data[0] : data
        if (!cancelled) {
          setPortalInfo(row ? { staffName: row.staff_name, businessName: row.business_name || undefined } : null)
        }
      } catch {
        if (!cancelled) setPortalInfo(null)
      } finally {
        if (!cancelled) setWhoLoading(false)
      }
    })()
    return () => { cancelled = true }
  }, [token, tokenIsUuid])

  const validate = async () => {
    try {
      setError('')
      const { data, error } = await supabase.rpc('staff_portal_validate', {
        p_token: token,
        p_pin: pin
      })
      if (error) throw error
      const row = Array.isArray(data) ? data[0] : data
      if (!row?.ok) {
        setAuthOk(false)
        setStaffName('')
        setSummary(null)
        setStatement([])
        setError('PIN inválido')
        return
      }
      setAuthOk(true)
      setStaffName(row.staff_name || '')
      setTab('agenda')
      // Save token to localStorage for PWA persistence
      localStorage.setItem('staff_portal_token', token)
    } catch (e: any) {
      setError(e.message || 'Falha ao validar PIN')
    }
  }

  const handleLogout = () => {
    localStorage.removeItem('staff_portal_token')
    setAuthOk(false)
    setPin('')
    setStaffName('')
    setSummary(null)
    setStatement([])
    window.location.reload()
  }

  const load = async () => {
    if (!authOk) return
    setLoading(true)
    setError('')
    try {
      const [{ data: sum, error: e1 }, { data: stm, error: e2 }] = await Promise.all([
        supabase.rpc('staff_portal_commissions_summary', {
          p_token: token,
          p_pin: pin,
          p_start: start,
          p_end: end
        }),
        supabase.rpc('staff_portal_commissions_statement', {
          p_token: token,
          p_pin: pin,
          p_start: start,
          p_end: end
        })
      ])
      if (e1) throw e1
      if (e2) throw e2
      const sRow = Array.isArray(sum) ? sum[0] : sum
      setSummary(sRow || null)
      setStatement(Array.isArray(stm) ? stm : [])
    } catch (e: any) {
      setError(e.message || 'Erro ao carregar dados')
      setSummary(null)
      setStatement([])
    } finally {
      setLoading(false)
    }
  }

  const loadTimeOffs = async () => {
    if (!authOk) return
    setLoadingTimeOffs(true)
    setError('')
    try {
      const { data, error } = await supabase.rpc('staff_portal_time_off_list', {
        p_token: token,
        p_pin: pin
      })
      if (error) throw error
      setTimeOffs(Array.isArray(data) ? data : [])
    } catch (e: any) {
      setError(e.message || 'Erro ao carregar bloqueios de horário')
      setTimeOffs([])
    } finally {
      setLoadingTimeOffs(false)
    }
  }

  const handleDeleteTimeOff = async (timeOffId: string) => {
    if (!window.confirm('Tem certeza que deseja deletar este bloqueio de horário?')) return

    setLoadingTimeOffs(true)
    setError('')
    try {
      const { error } = await supabase.rpc('staff_portal_time_off_delete', {
        p_token: token,
        p_pin: pin,
        p_time_off_id: timeOffId
      })
      if (error) throw error
      await loadTimeOffs()
    } catch (e: any) {
      setError(e.message || 'Erro ao deletar bloqueio')
    } finally {
      setLoadingTimeOffs(false)
    }
  }

  const openNewTimeOff = () => {
    setEditingTimeOff(null)
    setTimeOffModalOpen(true)
  }

  const openEditTimeOff = (timeOff: StaffTimeOff) => {
    setEditingTimeOff(timeOff)
    setTimeOffModalOpen(true)
  }

  React.useEffect(() => {
    if (authOk && tab === 'comissoes') load()
  }, [authOk, start, end, tab])

  return (
  <ErrorBoundary fallbackTitle="Erro no Portal" showDetails={false}>
  <div
    className={`max-w-5xl mx-auto px-4 py-8 ${open ? 'overflow-hidden' : ''}`}
    style={{
      paddingBottom: 'max(2rem, calc(2rem + env(safe-area-inset-bottom)))'
    }}
  >
    <h1 className="text-2xl font-bold mb-2">Portal do Profissional</h1>
    <p className="text-gray-600 mb-6">
      Acesse suas comissões e agenda através deste portal seguro.
    </p>

    {!authOk ? (
      <div className="bg-white border-2 border-gray-200 rounded-2xl shadow-xl p-8 max-w-md mx-auto">
        {/* Cabeçalho dinâmico */}
        <div className="mb-6 text-center">
          <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {whoLoading
              ? 'Carregando...'
              : portalInfo?.staffName
                ? `Portal de ${portalInfo.staffName}`
                : 'Portal do Profissional'}
          </h1>
          <p className="text-gray-600 text-sm">
            {portalInfo?.businessName
              ? portalInfo.businessName
              : 'Acesse suas comissões e agenda através deste portal seguro.'}
          </p>
          {!whoLoading && tokenIsUuid && !portalInfo && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700 font-medium">Link inválido ou desativado.</p>
            </div>
          )}
          {!tokenIsUuid && (
            <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700 font-medium">Token da URL inválido.</p>
            </div>
          )}
        </div>

        {/* Campo PIN */}
        <div className="mb-6">
          <label className="block text-sm font-semibold text-gray-700 mb-2">
            PIN de Acesso <span className="text-red-500">*</span>
          </label>
          <input
            type="password"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="Digite seu PIN de 6 dígitos"
            maxLength={6}
            className="block w-full px-4 py-3 border border-gray-300 rounded-lg text-center text-lg font-mono tracking-widest focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
          />
          <p className="mt-2 text-xs text-gray-500 text-center">Digite o PIN de 6 dígitos fornecido pelo estabelecimento</p>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <svg className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <p className="text-sm text-red-700 font-medium">{error}</p>
          </div>
        )}

        <Button
          onClick={validate}
          disabled={pin.length !== 6 || !tokenIsUuid || whoLoading || !portalInfo}
          className="w-full py-3 text-base font-semibold"
        >
          {whoLoading ? 'Verificando...' : 'Entrar no Portal'}
        </Button>
      </div>
    ) : (
      <>
        {/* Header with Logout Button */}
        <div className="flex justify-between items-center mb-4">
          <div className="text-sm text-gray-600">
            Conectado como <span className="font-semibold text-gray-900">{staffName}</span>
          </div>
          <button
            onClick={handleLogout}
            className="px-4 py-2 text-sm font-medium text-red-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors flex items-center gap-2"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sair
          </button>
        </div>

        {/* Abas */}
        <div className="border-b border-gray-200 mb-6">
          <div className="flex gap-1">
            <button
              className={`px-6 py-3 text-sm font-semibold rounded-t-lg transition-all ${
                tab === 'agenda'
                  ? 'bg-white text-blue-600 border-x border-t border-gray-200 -mb-[1px]'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
              onClick={() => setTab('agenda')}
            >
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span>Agenda</span>
              </div>
            </button>
            <button
              className={`px-6 py-3 text-sm font-semibold rounded-t-lg transition-all ${
                tab === 'comissoes'
                  ? 'bg-white text-blue-600 border-x border-t border-gray-200 -mb-[1px]'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50'
              }`}
              onClick={() => setTab('comissoes')}
            >
              <div className="flex items-center gap-2">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Comissões</span>
              </div>
            </button>
          </div>
        </div>

        {/* Conteúdo das abas */}
        {tab === 'comissoes' ? (
          <>
            {/* Filtros e período */}
            <div className="bg-white border-2 border-gray-200 rounded-2xl p-6 mb-6 shadow-sm">
              <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-1">Profissional</div>
                    <div className="text-xl font-bold text-gray-900">{staffName || '—'}</div>
                  </div>
                  <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                    <svg className="w-6 h-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                    </svg>
                  </div>
                </div>

                <div className="border-t border-gray-200 pt-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_auto] gap-3 items-end">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">De</label>
                      <input
                        type="date"
                        value={dateStart}
                        onChange={(e) => setDateStart(e.target.value)}
                        className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Até</label>
                      <input
                        type="date"
                        value={dateEnd}
                        onChange={(e) => setDateEnd(e.target.value)}
                        className="block w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm transition-colors"
                      />
                    </div>

                    <div className="sm:col-span-2 lg:col-span-1">
                      <Button onClick={load} disabled={loading} className="whitespace-nowrap w-full sm:w-auto">
                        {loading ? 'Carregando...' : 'Aplicar Filtros'}
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 px-3 py-2 bg-blue-50 rounded-lg">
                    <p className="text-xs text-blue-700">
                      <span className="font-semibold">Período ativo:</span> {start} a {end}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {error && (
              <div className="mb-4 text-sm text-red-600 bg-red-50 border border-red-200 rounded p-2">
                {error}
              </div>
            )}

            {/* Resumo */}
            <div className="bg-white border-2 border-gray-200 rounded-2xl mb-6 shadow-sm overflow-hidden">
              <div className="px-6 py-4 bg-gradient-to-r from-blue-50 to-white border-b border-gray-200">
                <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                  <svg className="w-5 h-5 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  Resumo do período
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
                        <th className="px-6 py-3 font-semibold text-gray-700">Serviços</th>
                        <th className="px-6 py-3 font-semibold text-gray-700">Valor serviços</th>
                        <th className="px-6 py-3 font-semibold text-gray-700">Comissões</th>
                        <th className="px-6 py-3 font-semibold text-gray-700">Pagamentos (vales)</th>
                        <th className="px-6 py-3 font-semibold text-gray-700">Saldo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {!summary ? (
                        <tr>
                          <td className="px-6 py-12 text-center text-gray-500" colSpan={5}>
                            <div className="flex flex-col items-center gap-2">
                              <svg className="w-12 h-12 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
                              </svg>
                              <p className="font-medium">Sem dados para o período selecionado</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        <tr className="border-t border-gray-100 hover:bg-gray-50 transition-colors">
                          <td className="px-6 py-4 font-semibold text-gray-900">{summary.services_count}</td>
                          <td className="px-6 py-4 font-medium text-gray-700">{formatCurrency(summary.services_total || 0)}</td>
                          <td className="px-6 py-4 font-medium text-green-600">{formatCurrency(summary.commissions_total || 0)}</td>
                          <td className="px-6 py-4 font-medium text-orange-600">{formatCurrency(summary.advances_total || 0)}</td>
                          <td className="px-6 py-4">
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-bold ${
                                Number(summary.balance_due || 0) < 0
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-green-100 text-green-700'
                              }`}
                            >
                              {formatCurrency(summary.balance_due || 0)}
                            </span>
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Extrato */}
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
                        <th className="px-6 py-3 font-semibold text-gray-700">Valor serviço</th>
                        <th className="px-6 py-3 font-semibold text-gray-700">Comissão (entrada)</th>
                        <th className="px-6 py-3 font-semibold text-gray-700">Pagamento (saída)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {statement.length === 0 ? (
                        <tr>
                          <td className="px-6 py-12 text-center text-gray-500" colSpan={5}>
                            <div className="flex flex-col items-center gap-2">
                              <svg className="w-12 h-12 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                              </svg>
                              <p className="font-medium">Nenhum lançamento no período</p>
                            </div>
                          </td>
                        </tr>
                      ) : (
                        statement.filter(r => r.status === 'finalizado' || r.transaction_type === 'advance').map((r, i) => {
                          const isEarning = r.transaction_type === 'service'
                          return (
                            <tr key={i} className="border-t border-gray-100 hover:bg-gray-50 transition-colors">
                              <td className="px-6 py-3 font-medium text-gray-900">{r.transaction_date}</td>
                              <td className="px-6 py-3">
                                <span className="text-gray-700 font-medium">{r.description}</span>
                              </td>
                              <td className="px-6 py-3 font-medium text-gray-700">
                                {isEarning ? formatCurrency(r.service_value || 0) : <span className="text-gray-400">—</span>}
                              </td>
                              <td className="px-6 py-3">
                                {isEarning ? (
                                  <span className="inline-flex items-center px-2 py-1 rounded-md bg-green-50 text-green-700 text-xs font-semibold">
                                    + {formatCurrency(r.commission_value || 0)}
                                  </span>
                                ) : <span className="text-gray-400">—</span>}
                              </td>
                              <td className="px-6 py-3">
                                {!isEarning ? (
                                  <span className="inline-flex items-center px-2 py-1 rounded-md bg-orange-50 text-orange-700 text-xs font-semibold">
                                    - {formatCurrency(r.advance_value || 0)}
                                  </span>
                                ) : <span className="text-gray-400">—</span>}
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
        ) : (
          // Aba Agenda (validação via TOKEN+PIN feita na RPC)
          <AgendaPortalDayView
            token={token as string}
            pin={pin}
            staffName={staffName}
          />
        )}
      </>
    )}
  </div>
  </ErrorBoundary>
)
}

// --- AGENDA DO PORTAL (visual diário, 1 profissional) ---
type PortalAppointment = {
  id: string
  date: string
  start_time: string
  end_time: string
  client_name: string | null
  client_id: string | null
  client_phone?: string | null
  professional_name: string | null
  status: string
  requires_confirmation: boolean
  service_name: string | null
  service_id?: string | null
  service_ids?: string[] | null
  category?: string | null
  service_revenue_price?: number | null
  notes?: string | null
}

type Service = {
  id: string
  name: string
  category: string
  duration_minutes: number
  price: number
}

type FormState = {
  date: string
  start: string   // HH:MM
  duration: string // minutos
  client: string
  client_id: string | null
  selected_service_ids: string[]
}

const toLocalYMD = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

const AgendaPortalDayView: React.FC<{
  token: string
  pin: string
  staffName: string
}> = ({ token, pin, staffName }) => {
  const [selectedDate, setSelectedDate] = React.useState<Date>(() => new Date())

  const [rows, setRows] = React.useState<PortalAppointment[]>([])
  const [services, setServices] = React.useState<Service[]>([])
  const [loadingServices, setLoadingServices] = React.useState(false)
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState('')
  const [displayHours, setDisplayHours] = React.useState<string[]>(HOURS)

  // bloqueios de horário
  const [timeOffBlocks, setTimeOffBlocks] = React.useState<StaffTimeOff[]>([])
  const [loadingTimeOffs, setLoadingTimeOffs] = React.useState(false)
  const [timeOffModalOpen, setTimeOffModalOpen] = React.useState(false)
  const [editingTimeOff, setEditingTimeOff] = React.useState<StaffTimeOff | null>(null)

  // modal
  const [open, setOpen] = React.useState(false)
  const [showConfirm, setShowConfirm] = React.useState(false)
  const [appointmentToDelete, setAppointmentToDelete] = React.useState<string | null>(null)

  React.useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = 'unset'
    }
    return () => {
      document.body.style.overflow = 'unset'
    }
  }, [open])
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const [form, setForm] = React.useState<FormState>({
    date: toLocalYMD(new Date()),
    start: '',
    duration: '60',
    client: '',
    client_id: null,
    selected_service_ids: []
  })
  const [serviceSearch, setServiceSearch] = React.useState('')
  const resetForm = () => {
    setForm({ date: toLocalYMD(selectedDate), start: '', duration: '60', client: '', client_id: null, selected_service_ids: [] })
    setServiceSearch('')
  }

  // Client create modal state
  const [clientCreateModalOpen, setClientCreateModalOpen] = React.useState(false)
  const [clientCreateInitialName, setClientCreateInitialName] = React.useState('')

  const handleOpenClientCreateModal = (initialName: string) => {
    setClientCreateInitialName(initialName)
    setClientCreateModalOpen(true)
  }

  const handleClientCreated = (client: any) => {
    setForm(f => ({ ...f, client: client.name, client_id: client.id }))
    setClientCreateModalOpen(false)
  }

  // Fetch available services
  const loadServices = async () => {
    setLoadingServices(true)
    try {
      const { data, error } = await supabase.rpc('staff_portal_services_list', {
        p_token: token,
        p_pin: pin
      })
      if (error) throw error
      setServices(Array.isArray(data) ? data : [])
    } catch (e: any) {
      console.error('Erro ao carregar serviços:', e)
      setServices([])
    } finally {
      setLoadingServices(false)
    }
  }

  const loadTimeOffs = async () => {
    setLoadingTimeOffs(true)
    try {
      const { data, error } = await supabase.rpc('staff_portal_time_off_list', {
        p_token: token,
        p_pin: pin
      })
      if (error) throw error
      setTimeOffBlocks(Array.isArray(data) ? data : [])
    } catch (e: any) {
      console.error('Erro ao carregar bloqueios:', e)
      setTimeOffBlocks([])
    } finally {
      setLoadingTimeOffs(false)
    }
  }

  const handleDeleteTimeOff = async (timeOffId: string) => {
    if (!window.confirm('Tem certeza que deseja deletar este bloqueio de horário?')) return
    setLoadingTimeOffs(true)
    try {
      const { error } = await supabase.rpc('staff_portal_time_off_delete', {
        p_token: token,
        p_pin: pin,
        p_time_off_id: timeOffId
      })
      if (error) throw error
      await loadTimeOffs()
    } catch (e: any) {
      setError(e.message || 'Erro ao deletar bloqueio')
    } finally {
      setLoadingTimeOffs(false)
    }
  }

  const isTimeSlotBlocked = (hour: string): StaffTimeOff | null => {
    const day = toLocalYMD(selectedDate)
    const [hourNum] = hour.split(':').map(Number)

    for (const timeOff of timeOffBlocks) {
      const startDateTime = new Date(timeOff.starts_at)
      const endDateTime = new Date(timeOff.ends_at)
      const slotDateTime = new Date(`${day}T${hour}:00`)

      if (slotDateTime >= startDateTime && slotDateTime < endDateTime) {
        return timeOff
      }
    }
    return null
  }

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const day = toLocalYMD(selectedDate)

      // Fetch salon hours to determine display hours
      const { data: salonHoursData, error: salonHoursError } = await supabase.rpc('staff_portal_salon_hours', {
        p_token: token
      })

      // Calculate earliest opening and latest closing from salon hours
      let earliestHour = 8
      let latestHour = 20

      if (!salonHoursError && salonHoursData && Array.isArray(salonHoursData) && salonHoursData.length > 0) {
        const openingHours = salonHoursData
          .filter((h: any) => h.open_time)
          .map((h: any) => parseInt(String(h.open_time).split(':')[0]))
        const closingHours = salonHoursData
          .filter((h: any) => h.close_time)
          .map((h: any) => parseInt(String(h.close_time).split(':')[0]))

        if (openingHours.length > 0) {
          earliestHour = Math.min(...openingHours)
        }
        if (closingHours.length > 0) {
          latestHour = Math.max(...closingHours)
        }
      }

      // Generate dynamic hours based on salon hours
      const dynamicHours = generateHours(earliestHour, latestHour)
      setDisplayHours(dynamicHours)

      const { data, error } = await supabase.rpc('staff_portal_appointments_list', {
        p_token: token,
        p_pin: pin,
        p_start: day,
        p_end: day
      })
      if (error) throw error
      setRows(Array.isArray(data) ? data : [])
    } catch (e: any) {
      setError(e.message || 'Erro ao carregar agenda')
      setRows([])
    } finally {
      setLoading(false)
    }
  }

  React.useEffect(() => {
    if (token && pin) {
      load()
      loadServices()
      loadTimeOffs()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, pin, selectedDate])

  const goTo = (deltaDays: number) => {
    const d = new Date(selectedDate)
    d.setDate(d.getDate() + deltaDays)
    setSelectedDate(d)
  }

  const getCurrentTime = () => {
    const now = new Date()
    const hours = now.getHours()
    const minutes = now.getMinutes()

    // Arredondar para o próximo intervalo de 15 minutos
    const roundedMinutes = Math.ceil(minutes / 15) * 15
    const finalHours = roundedMinutes === 60 ? hours + 1 : hours
    const finalMinutes = roundedMinutes === 60 ? 0 : roundedMinutes

    return `${String(finalHours).padStart(2, '0')}:${String(finalMinutes).padStart(2, '0')}`
  }

  const openNew = (time?: string) => {
    setEditingId(null)
    setForm({
      date: toLocalYMD(selectedDate),
      start: time || getCurrentTime(),
      duration: '60',
      client: '',
      client_id: null,
      selected_service_ids: []
    })
    setOpen(true)
  }

  const openEdit = (r: PortalAppointment) => {
    setEditingId(r.id)
    const durationGuess = (() => {
      try {
        const [sh, sm] = String(r.start_time).split(':').map(Number)
        const [eh, em] = String(r.end_time).split(':').map(Number)
        const mins = (eh * 60 + em) - (sh * 60 + sm)
        return String(mins > 0 ? mins : 60)
      } catch { return '60' }
    })()
    const existingServiceIds = r.service_ids && r.service_ids.length > 0
      ? r.service_ids
      : []
    setForm({
      date: r.date,
      start: String(r.start_time).slice(0, 5),
      duration: durationGuess,
      client: r.client_name || '',
      client_id: r.client_id || null,
      selected_service_ids: existingServiceIds
    })
    setOpen(true)
  }

  const handleCancel = (id: string) => {
    setAppointmentToDelete(id)
    setShowConfirm(true)
  }

  const confirmDelete = async () => {
    if (!appointmentToDelete) return
    setShowConfirm(false)
    setLoading(true)
    setError('')
    try {
      const { error } = await supabase.rpc('staff_portal_appointment_delete', {
        p_token: token,
        p_pin: pin,
        p_appointment_id: appointmentToDelete
      })
      if (error) throw error
      await load()
      setOpen(false)
      setEditingId(null)
    } catch (e: any) {
      alert(e.message || 'Falha ao deletar')
    } finally {
      setLoading(false)
      setAppointmentToDelete(null)
    }
  }

  const selectedServices = React.useMemo(() => {
    return services.filter(s => form.selected_service_ids.includes(s.id))
  }, [services, form.selected_service_ids])

  const totalDuration = React.useMemo(() => {
    return selectedServices.reduce((sum, s) => sum + s.duration_minutes, 0)
  }, [selectedServices])

  const totalPrice = React.useMemo(() => {
    return selectedServices.reduce((sum, s) => sum + s.price, 0)
  }, [selectedServices])

  React.useEffect(() => {
    if (selectedServices.length > 0) {
      setForm(f => ({ ...f, duration: String(totalDuration) }))
    }
  }, [totalDuration, selectedServices.length])

  const toggleService = (serviceId: string) => {
    setForm(f => {
      const ids = f.selected_service_ids
      const exists = ids.includes(serviceId)
      return {
        ...f,
        selected_service_ids: exists
          ? ids.filter(id => id !== serviceId)
          : [...ids, serviceId]
      }
    })
  }

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    try {
      const d = form.date?.trim()
      const t = form.start?.trim()
      const client = form.client?.trim() || ''
      const serviceIds = form.selected_service_ids

      if (!d || !t || !client) {
        setError('Preencha data, inicio e cliente.')
        return
      }

      if (!form.client_id) {
        setError('Selecione ou cadastre um cliente antes de criar o agendamento.')
        return
      }

      if (serviceIds.length === 0) {
        setError('Selecione pelo menos um servico.')
        return
      }

      if (services.length === 0) {
        setError('Nenhum servico cadastrado. Entre em contato com o administrador.')
        return
      }

      const [hours, minutes] = t.split(':').map(Number)
      if (isNaN(hours) || isNaN(minutes)) {
        setError('Horario invalido. Use o formato HH:MM.')
        return
      }

      const startTime = `${t}:00`

      setLoading(true)
      setError('')

      if (editingId) {
        const { error } = await supabase.rpc('staff_portal_appointment_update', {
          p_token: token,
          p_pin: pin,
          p_appointment_id: editingId,
          p_client_id: form.client_id,
          p_client_name: client,
          p_date: d,
          p_start_time: startTime,
          p_service_ids: serviceIds,
          p_notes: ''
        })
        if (error) throw error
      } else {
        const { error } = await supabase.rpc('staff_portal_appointment_create', {
          p_token: token,
          p_pin: pin,
          p_client_id: form.client_id,
          p_client_name: client,
          p_date: d,
          p_start_time: startTime,
          p_service_ids: serviceIds,
          p_notes: ''
        })
        if (error) throw error
      }

      setOpen(false)
      resetForm()
      await load()
    } catch (e: any) {
      setError(e.message || 'Erro ao salvar agendamento')
    } finally {
      setLoading(false)
    }
  }

  // appointments do dia (uma coluna só)
  const appts = rows

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border-2 border-gray-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
              <svg className="w-7 h-7 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h2 className="text-2xl font-bold text-gray-900">Agenda — {staffName || 'Profissional'}</h2>
              <p className="mt-1 text-sm text-gray-600">Visualização diária dos seus agendamentos</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 bg-gray-100 rounded-lg p-1">
              <button
                onClick={() => goTo(-1)}
                className="px-3 py-2 text-sm font-medium text-gray-700 hover:bg-white hover:shadow-sm rounded-md transition-all"
              >
                ← Voltar
              </button>
              <button
                onClick={() => setSelectedDate(new Date())}
                className="px-4 py-2 text-sm font-semibold text-blue-600 bg-white shadow-sm rounded-md"
              >
                Hoje
              </button>
              <button
                onClick={() => goTo(1)}
                className="px-3 py-2 text-sm font-medium text-gray-700 hover:bg-white hover:shadow-sm rounded-md transition-all"
              >
                Avançar →
              </button>
            </div>
            <DatePickerCalendar
              value={toLocalYMD(selectedDate)}
              onChange={(date) => setSelectedDate(new Date(date + 'T00:00:00'))}
              token={token}
              pin={pin}
            />
            <Button variant="outline" onClick={load} disabled={loading}>
              {loading ? 'Carregando...' : '↻ Atualizar'}
            </Button>
            <Button onClick={() => openNew()}>+ Novo</Button>
            <Button
              variant="outline"
              onClick={() => {
                setEditingTimeOff(null)
                setTimeOffModalOpen(true)
              }}
              className="flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              Bloquear Horário
            </Button>
          </div>
        </div>
      </div>

      {/* Erros */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-600 px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* Grade por horários (1 coluna) */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="ml-3 text-gray-600">Carregando agenda...</span>
          </div>
        ) : (
          <div className="w-full">
            <div className="w-full">
              {/* Cabeçalho: Horário + Profissional */}
              <div className="grid border-b border-gray-200 bg-gray-50" style={{ gridTemplateColumns: `65px 1fr` }}>
                <div className="p-2 bg-white border-r border-gray-200 sticky left-0 z-30 flex items-center justify-center shadow-sm">
                  <span className="text-xs font-medium text-gray-600">Horário</span>
                </div>
                <div className="p-3 bg-gray-50 text-center">
                  <div className="text-sm font-medium text-gray-900">{staffName || 'Profissional'}</div>
                  <div className="text-xs text-gray-500 mt-1">{appts.length} agendamento{appts.length !== 1 ? 's' : ''}</div>
                </div>
              </div>

              {/* Linhas por horário */}
              {displayHours.map((hour) => {
                const blockedTimeOff = isTimeSlotBlocked(hour)
                const isBlocked = !!blockedTimeOff

                return (
                  <div key={hour} className="grid border-b border-gray-100 last:border-b-0" style={{ gridTemplateColumns: `65px 1fr` }}>
                    {/* coluna dos horários */}
                    <div className="p-2 bg-white border-r border-gray-200 flex items-center justify-center sticky left-0 z-20 shadow-sm">
                      <span className="text-xs font-medium text-gray-600">{hour}</span>
                    </div>

                    {/* coluna da profissional (slots clicáveis ou bloqueados) */}
                    <div
                      className={`border-r border-gray-200 min-h-[60px] relative transition-colors ${
                        isBlocked
                          ? 'bg-gray-100 cursor-not-allowed'
                          : 'hover:bg-gray-50 cursor-pointer'
                      }`}
                      style={isBlocked ? {
                        backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(0,0,0,0.03) 10px, rgba(0,0,0,0.03) 20px)'
                      } : undefined}
                      onClick={() => !isBlocked && openNew(hour)}
                    >
                      {isBlocked && (
                        <div className="absolute inset-0 flex items-center justify-center z-10">
                          <div className="bg-gray-200 rounded-lg px-3 py-2 flex items-center gap-2 shadow-sm border border-gray-300">
                            <svg className="w-4 h-4 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                            </svg>
                            <span className="text-xs font-medium text-gray-700">Bloqueado</span>
                            <div className="flex gap-1 ml-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setEditingTimeOff(blockedTimeOff)
                                  setTimeOffModalOpen(true)
                                }}
                                className="p-1 hover:bg-gray-300 rounded transition-colors"
                                title="Editar bloqueio"
                              >
                                <svg className="w-3 h-3 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                </svg>
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation()
                                  handleDeleteTimeOff(blockedTimeOff.id)
                                }}
                                className="p-1 hover:bg-gray-300 rounded transition-colors"
                                title="Remover bloqueio"
                              >
                                <svg className="w-3 h-3 text-red-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}

                      {!isBlocked && getAppointmentsForSlot(appts as any, hour).map((apt) => {
                      const pos = getAppointmentPosition(apt as any, hour)
                      if (!pos.isStart) return null

                      const isPending = apt.requires_confirmation
                      const isConfirmed = apt.status === 'confirmado'
                      const isCanceled = apt.status === 'cancelado'
                      const isFinalized = apt.status === 'finalizado'

                      const baseColor = '#DBEAFE'
                      const bg = isPending ? '#FFF7ED' : isFinalized ? darkenColor(baseColor, 40) : baseColor
                      const br = isPending ? '#FDBA74' : isFinalized ? darkenColor('#3B82F6', 40) : '#3B82F6'

                      const isCompact = pos.height <= 60
                      const isUltraCompact = pos.height <= 45

                      return (
                        <div
                          key={apt.id}
                          className={`absolute left-1 right-1 rounded-lg border-l-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer ${
                            isPending ? 'border-2' : 'border'
                          } ${
                            isUltraCompact ? 'p-1' : isCompact ? 'p-1.5' : 'p-2'
                          }`}
                          style={{
                            backgroundColor: bg,
                            borderLeftColor: br,
                            borderColor: isPending ? br : '#E5E7EB',
                            height: `${pos.height}px`,
                            top: `${pos.offsetTop + 2}px`,
                            zIndex: 5
                          }}
                          onClick={(e) => { e.stopPropagation(); openEdit(apt) }}
                        >
                          {isFinalized && (
                            <CheckCircle2
                              className={`absolute top-2 right-2 z-20 text-gray-700 opacity-60 ${
                                isUltraCompact ? 'w-3.5 h-3.5' : isCompact ? 'w-4 h-4' : 'w-[18px] h-[18px]'
                              }`}
                              title="Finalizado"
                              aria-label="Finalizado"
                            />
                          )}
                          {isConfirmed && !isFinalized && (
                            <div className={`absolute top-1 right-1 z-20 inline-flex items-center gap-1 px-1 py-0.5 rounded bg-green-200 ${
                              isUltraCompact ? 'text-[9px]' : 'text-[10px]'
                            } font-semibold text-green-800`}>
                              ✓
                            </div>
                          )}
                          <div className={`${
                            isUltraCompact ? 'text-[10px] leading-tight' : isCompact ? 'text-[11px] leading-tight' : 'text-xs'
                          } font-semibold text-gray-900 truncate flex items-center gap-1 ${isConfirmed ? 'pr-8' : ''}`}>
                            <span className="text-gray-500">{String(apt.start_time).slice(0,5)}</span>
                            {isPending && <span className="text-[9px] bg-orange-100 text-orange-700 px-1 py-0.5 rounded-full font-medium">Pend</span>}
                          </div>
                          <div className={`${
                            isUltraCompact ? 'text-[10px] leading-tight' : isCompact ? 'text-[11px] leading-tight' : 'text-xs'
                          } font-medium text-gray-700 truncate ${isUltraCompact ? '' : 'mt-0.5'} ${isConfirmed ? 'pr-8' : ''}`}>
                            {apt.client_name || '—'}
                          </div>
                          <div
                            className={`${
                              isUltraCompact ? 'text-[10px] leading-tight' : isCompact ? 'text-[11px] leading-tight' : 'text-[11px]'
                            } truncate ${isUltraCompact ? '' : 'mt-0.5'} ${
                              isPending ? 'text-orange-700' : 'text-blue-700'
                            } font-medium ${isConfirmed ? 'pr-8' : ''}`}
                            title={apt.service_name || 'Serviço'}
                          >
                            {apt.service_name || 'Serviço'}
                          </div>
                          {isCanceled && !isUltraCompact && (
                            <div className={`${isCompact ? '' : 'mt-1'} inline-flex px-1 py-0.5 rounded-full bg-red-100 text-red-700 text-[9px] font-semibold`}>
                              Cancelado
                            </div>
                          )}
                        </div>
                      )
                    })}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}
      </div>

      {/* Modal simples (criar/editar) */}
      {open && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-[9999] overflow-y-auto overflow-x-hidden p-2 sm:p-4 animate-in fade-in duration-200" onClick={(e) => { if (e.target === e.currentTarget && !loading) setOpen(false) }}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-2 p-3 sm:p-6 my-8 animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="flex items-center justify-between mb-4 pb-4 border-b border-gray-200">
              <h3 className="text-xl font-bold text-gray-900">
                {editingId ? 'Editar agendamento' : 'Novo agendamento'}
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={loading}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
              >
                <svg className="w-5 h-5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={onSubmit} className="space-y-3 sm:space-y-4 overflow-x-hidden">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
                <div className="min-w-0">
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Data <span className="text-red-500">*</span></label>
                  <input
                    type="date"
                    value={form.date}
                    onChange={(e) => setForm(f => ({ ...f, date: e.target.value }))}
                    className="block w-full max-w-full px-2 py-2 sm:px-3 sm:py-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors [-webkit-appearance:none] [appearance:none]"
                    style={{ WebkitAppearance: 'none', appearance: 'none', minWidth: 0 }}
                    required
                  />
                </div>
                <div className="min-w-0">
                  <label className="block text-sm font-semibold text-gray-700 mb-1.5">Início <span className="text-red-500">*</span></label>
                  <input
                    type="time"
                    value={form.start}
                    onChange={(e) => setForm(f => ({ ...f, start: e.target.value }))}
                    className="block w-full max-w-full px-2 py-2 sm:px-3 sm:py-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors [-webkit-appearance:none] [appearance:none]"
                    style={{ WebkitAppearance: 'none', appearance: 'none', minWidth: 0 }}
                    required
                  />
                </div>
              </div>

              <div className="min-w-0">
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Duração (min) <span className="text-red-500">*</span></label>
                <input
                  type="number"
                  min={1}
                  value={form.duration}
                  onChange={(e) => setForm(f => ({ ...f, duration: e.target.value }))}
                  className="block w-full max-w-full px-2 py-2 sm:px-3 sm:py-3 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-colors"
                  style={{ minWidth: 0 }}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">Cliente <span className="text-red-500">*</span></label>
                <ClientAutocomplete
                  value={form.client}
                  clientId={form.client_id}
                  onChange={(name, clientId) => setForm(f => ({ ...f, client: name, client_id: clientId }))}
                  placeholder="Nome do cliente"
                  disabled={false}
                  token={token}
                  pin={pin}
                  onOpenCreateModal={handleOpenClientCreateModal}
                />
              </div>

              <div className="min-w-0">
                <label className="block text-sm font-semibold text-gray-700 mb-1.5">
                  Servicos <span className="text-red-500">*</span>
                  {selectedServices.length > 0 && (
                    <span className="ml-2 text-xs font-normal text-blue-600">
                      {selectedServices.length} selecionado{selectedServices.length > 1 ? 's' : ''}
                    </span>
                  )}
                </label>
                {loadingServices ? (
                  <div className="flex items-center justify-center py-3 bg-gray-50 rounded-lg border border-gray-200">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                    <span className="ml-2 text-sm text-gray-600">Carregando servicos...</span>
                  </div>
                ) : services.length === 0 ? (
                  <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
                    <p className="text-sm text-yellow-800 font-medium mb-2">Nenhum servico disponivel</p>
                    <p className="text-xs text-yellow-700">
                      O administrador ainda nao cadastrou servicos.
                    </p>
                  </div>
                ) : (
                  <div className="border border-gray-300 rounded-lg overflow-hidden">
                    <div className="relative border-b border-gray-200">
                      <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      <input
                        type="text"
                        value={serviceSearch}
                        onChange={(e) => setServiceSearch(e.target.value)}
                        placeholder="Buscar servico..."
                        className="w-full pl-9 pr-3 py-2 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-blue-500"
                      />
                    </div>
                    <div className="max-h-48 overflow-y-auto divide-y divide-gray-100">
                      {(() => {
                        const searchLower = serviceSearch.toLowerCase().trim()
                        const filtered = searchLower
                          ? services.filter(s => s.name.toLowerCase().includes(searchLower))
                          : services
                        const grouped = filtered.reduce<Record<string, Service[]>>((acc, s) => {
                          if (!acc[s.category]) acc[s.category] = []
                          acc[s.category].push(s)
                          return acc
                        }, {})
                        const entries = Object.entries(grouped)
                        if (entries.length === 0) {
                          return (
                            <div className="px-3 py-4 text-sm text-gray-500 text-center">
                              Nenhum servico encontrado
                            </div>
                          )
                        }
                        return entries.map(([cat, catServices]) => (
                          <div key={cat}>
                            <div className="px-3 py-1.5 bg-gray-50 text-xs font-semibold text-gray-500 uppercase tracking-wider sticky top-0">
                              {cat}
                            </div>
                            {catServices.map((service) => {
                              const isSelected = form.selected_service_ids.includes(service.id)
                              return (
                                <label
                                  key={service.id}
                                  className={`flex items-center gap-3 px-3 py-2.5 cursor-pointer transition-colors ${
                                    isSelected ? 'bg-blue-50' : 'hover:bg-gray-50'
                                  }`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => toggleService(service.id)}
                                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500 flex-shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="text-sm font-medium text-gray-900 truncate">{service.name}</div>
                                    <div className="text-xs text-gray-500">{service.duration_minutes}min - {formatCurrency(service.price)}</div>
                                  </div>
                                </label>
                              )
                            })}
                          </div>
                        ))
                      })()}
                    </div>
                    {selectedServices.length > 0 && (
                      <div className="px-3 py-2 bg-blue-50 border-t border-blue-100 flex items-center justify-between">
                        <span className="text-xs font-medium text-blue-700">
                          Total: {totalDuration}min
                        </span>
                        <span className="text-xs font-semibold text-blue-700">
                          {formatCurrency(totalPrice)}
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
                  <svg className="w-5 h-5 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-4 border-t border-gray-200">
                {editingId ? (
                  <button
                    type="button"
                    onClick={() => editingId && handleCancel(editingId)}
                    className="text-red-600 hover:text-red-700 text-sm font-medium transition-colors"
                  >
                    Cancelar agendamento
                  </button>
                ) : <span />}

                <div className="flex gap-3">
                  <Button variant="outline" type="button" onClick={() => setOpen(false)} disabled={loading}>
                    Fechar
                  </Button>
                  <Button
                    type="submit"
                    disabled={loading || services.length === 0}
                    title={services.length === 0 ? 'Não é possível criar agendamento sem serviços cadastrados' : undefined}
                  >
                    {loading ? 'Salvando...' : editingId ? 'Salvar' : 'Criar'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {showConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[10000] p-4">
          <div className="bg-white rounded-2xl p-4 sm:p-6 max-w-[90%] sm:max-w-sm w-full shadow-2xl">
            <h3 className="text-lg font-semibold mb-2">Confirmar exclusão</h3>
            <p className="text-gray-600 mb-6">
              Tem certeza que deseja deletar este agendamento?
            </p>
            <div className="flex gap-3 justify-end">
              <Button
                variant="outline"
                onClick={() => {
                  setShowConfirm(false)
                  setAppointmentToDelete(null)
                }}
              >
                Cancelar
              </Button>
              <Button
                onClick={confirmDelete}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                Deletar
              </Button>
            </div>
          </div>
        </div>
      )}

      <StaffTimeOffModalPortal
        isOpen={timeOffModalOpen}
        onClose={() => {
          setTimeOffModalOpen(false)
          setEditingTimeOff(null)
        }}
        onSuccess={() => {
          loadTimeOffs()
          setEditingTimeOff(null)
        }}
        token={token}
        pin={pin}
        staffName={staffName}
        editingTimeOff={editingTimeOff}
      />

      <StaffClientCreateModal
        isOpen={clientCreateModalOpen}
        onClose={() => setClientCreateModalOpen(false)}
        onSuccess={handleClientCreated}
        token={token}
        pin={pin}
        initialName={clientCreateInitialName}
      />
    </div>
  )
}
