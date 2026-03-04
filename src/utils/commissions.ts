// src/utils/commissions.ts
import { supabase } from '../lib/supabase'

/** Tipos do resumo por profissional (linha da tabela “topo”) */
export type CommissionSummaryRow = {
  staff_id: string
  staff_name: string
  services_count: number
  services_total: number
  commissions_total: number
  advances_total?: number
  balance?: number
}

/** Linhas de serviços (ganhos de comissão) vindas da RPC commissions_earnings */
export type CommissionEarningRow = {
  appointment_id: string
  service_id: string
  service_name: string
  date: string         // YYYY-MM-DD
  client_name?: string | null
  staff_id: string
  total_value: number
  commission_percent: number
  commission_amount: number
}

/** Linhas de vales (saídas) */
export type CommissionAdvanceRow = {
  id?: string
  effective_date: string // YYYY-MM-DD
  amount: number
  description?: string | null
}

/** Linha do extrato (serviço = entrada positiva; vale = saída negativa) */
export type CommissionStatementRow = {
  kind: 'earning' | 'advance'
  date: string
  description: string
  value: number               // >0 para comissão, <0 para vale (conveniência)
  appointment_id?: string
  client_name?: string | null
  service_name?: string
  total_value?: number        // 💡 valor do serviço (para a linha "earning")
  commission_amount?: number  // 💡 comissão calculada (para "earning")
  advance_amount?: number     // 💡 valor do vale (para "advance")
  advance_id?: string         // 💡 ID do vale (para deletar)
}

// ✅ Helpers de data sem usar toISOString (evita pular 1 dia por fuso)
const toYMD = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export const monthStartEnd = (d = new Date()) => {
  const start = new Date(d.getFullYear(), d.getMonth(), 1)
  const end = new Date(d.getFullYear(), d.getMonth() + 1, 0)
  return { startISO: toYMD(start), endISO: toYMD(end) }
}

export const monthToRange = (yyyyMm: string) => {
  // yyyyMm no formato "2025-09"
  const [y, m] = yyyyMm.split('-').map(Number)
  const start = new Date(y, (m - 1), 1)
  const end = new Date(y, m, 0)
  return { startISO: toYMD(start), endISO: toYMD(end) }
}

/**
 * Resumo por profissional.
 * Usa a RPC estável `commissions_summary(p_user_id, p_start, p_end, p_staff_id?)`
 * e agrega os vales pela tabela commission_advances (sem usar `.if(...)`).
 */
// src/utils/commissions.ts
export async function getCommissionSummary(params: {
  userId: string
  startISO: string
  endISO: string
  staffId?: string
}): Promise<CommissionSummaryRow[]> {
  const { userId, startISO, endISO, staffId } = params

  // 1) Tenta a RPC completa (com advances e balance, se existir)
  try {
    // essa RPC no teu banco aceita só 3 parâmetros
    const { data, error } = await supabase.rpc('commission_staff_summary', {
      p_user_id: userId,
      p_start: startISO,
      p_end: endISO,
    })
    if (error) throw error
    if (Array.isArray(data)) {
      const rows = data as CommissionSummaryRow[]
      // se o usuário escolheu um profissional, filtramos aqui
      return staffId ? rows.filter(r => r.staff_id === staffId) : rows
    }
  } catch {
    // segue para o fallback
  }

  // 2) Fallback: commissions_summary + somatório dos vales no período
  const rpcParams2: any = { p_user_id: userId, p_start: startISO, p_end: endISO }
  if (staffId) rpcParams2.p_staff_id = staffId

  const { data: earn, error: e1 } = await supabase.rpc('commissions_summary', rpcParams2)
  if (e1) throw e1

  // Vales no período (sem usar .if)
  let advQuery = supabase
    .from('commission_advances')
    .select('staff_id, amount, effective_date')
    .eq('user_id', userId)
    .gte('effective_date', startISO)
    .lte('effective_date', endISO)
  if (staffId) advQuery = advQuery.eq('staff_id', staffId)

  const [{ data: adv, error: e2 }, { data: staffRows, error: e3 }] = await Promise.all([
    advQuery,
    supabase.from('staff').select('id, nome, funcao').eq('user_id', userId),
  ])
  if (e2) throw e2
  if (e3) throw e3

  // soma vales por staff
  const byStaffAdvance = new Map<string, number>()
  ;(adv || []).forEach((a: any) => {
    const sId = String(a.staff_id)
    byStaffAdvance.set(sId, (byStaffAdvance.get(sId) || 0) + Number(a.amount || 0))
  })

  // filtra proprietária(o)
  const normalize = (s: string) =>
    String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[()]/g, '').toLowerCase()

  const byId = new Map((staffRows || []).map((s: any) => [s.id, s]))
  const out: CommissionSummaryRow[] = (earn || []).map((r: any) => {
    const s = byId.get(r.staff_id)
    if (!s || normalize(s.funcao).includes('proprietaria')) return null
    const advances_total = byStaffAdvance.get(r.staff_id) || 0
    const balance = Number(r.commissions_total || 0) - advances_total
    return {
      staff_id: r.staff_id,
      staff_name: s?.nome || r.staff_name,
      services_count: Number(r.services_count || 0),
      services_total: Number(r.services_total || 0),
      commissions_total: Number(r.commissions_total || 0),
      advances_total,
      balance,
    }
  }).filter(Boolean) as CommissionSummaryRow[]

  out.sort((a, b) => a.staff_name.localeCompare(b.staff_name, 'pt-BR'))
  return out
}

/**
 * Extrato detalhado de um profissional: serviços (comissão) + vales (saídas)
 * Usa:
 *  - commissions_earnings(p_user_id, p_start, p_end, p_staff_id)
 *  - commission_advances (tabela)
 */
export async function getCommissionStatement(params: {
  userId: string
  staffId: string
  startISO: string
  endISO: string
}): Promise<CommissionStatementRow[]> {
  const { userId, staffId, startISO, endISO } = params

  // Serviços com comissão
  const { data: earnings, error: eErr } = await supabase.rpc('commissions_earnings', {
    p_user_id: userId,
    p_start: startISO,
    p_end: endISO,
    p_staff_id: staffId,
  })
  if (eErr) throw eErr

  // Vales
  const { data: advances, error: aErr } = await supabase
    .from('commission_advances')
    .select('id, effective_date, amount, description')
    .eq('user_id', userId)
    .eq('staff_id', staffId)
    .gte('effective_date', startISO)
    .lte('effective_date', endISO)

  console.log('[getCommissionStatement] Advances fetched:', {
    count: advances?.length || 0,
    advances: advances?.map(a => ({ id: a.id, date: a.effective_date, amount: a.amount }))
  })

  if (aErr) throw aErr

  const rows: CommissionStatementRow[] = []

  ;(earnings || []).forEach((r: CommissionEarningRow) => {
    rows.push({
      kind: 'earning',
      date: r.date,
      description: r.service_name,
      value: Number(r.commission_amount || 0),   // entrada positiva
      appointment_id: r.appointment_id,
      client_name: r.client_name ?? null,
      service_name: r.service_name,
      total_value: Number(r.total_value || 0),   // 👈 adiciona
      commission_amount: Number(r.commission_amount || 0), // 👈 adiciona
    })
  })

  ;(advances || []).forEach((v: any) => {
    rows.push({
      kind: 'advance',
      date: v.effective_date,
      description: v.description || 'Vale',
      value: -Number(v.amount || 0),   // saída negativa
      advance_amount: Number(v.amount || 0), // 👈 adiciona
      advance_id: v.id,                // 👈 ID para deletar
    })
  })

  rows.sort((a, b) => a.date.localeCompare(b.date))
  return rows
}

/** Lançar vale via RPC ou insert direto */
export async function recordAdvance(params: {
  userId: string
  staffId: string
  dateISO: string      // 'YYYY-MM-DD'
  amount: number
  note?: string
}) {
  const { userId, staffId, dateISO, amount, note } = params
  const effectiveDate =
    typeof dateISO === 'string' ? dateISO.slice(0, 10) : new Date().toISOString().slice(0, 10)

  // Try RPC first (if it exists)
  try {
    const { data, error } = await supabase.rpc('commission_record_advance', {
      p_user_id: userId,
      p_staff_id: staffId,
      p_amount: Number(amount),
      p_description: note ?? '',
      p_effective_date: effectiveDate,
    })
    if (!error) return data
  } catch (rpcError) {
    // RPC doesn't exist, fall through to direct insert
  }

  // Fallback to direct insert
  const { data, error } = await supabase
    .from('commission_advances')
    .insert({
      user_id: userId,
      staff_id: staffId,
      amount: Number(amount),
      description: note || 'Vale',
      effective_date: effectiveDate,
    })
    .select()
    .single()

  if (error) throw error
  return data
}

/** Deletar vale */
export async function deleteAdvance(params: { userId: string; advanceId: string }) {
  const { userId, advanceId } = params

  console.log('[deleteAdvance] Starting delete:', { userId, advanceId })

  const { data, error, count } = await supabase
    .from('commission_advances')
    .delete()
    .eq('id', advanceId)
    .eq('user_id', userId)
    .select()

  console.log('[deleteAdvance] Delete result:', { data, error, count })

  if (error) {
    console.error('[deleteAdvance] Delete failed:', error)
    if (error.code === 'PGRST301' || error.message.includes('permission')) {
      throw new Error('Apenas o proprietário pode deletar vales')
    }
    throw error
  }

  if (!data || data.length === 0) {
    console.warn('[deleteAdvance] No rows were deleted')
    throw new Error('Vale não encontrado ou sem permissão para deletar')
  }

  console.log('[deleteAdvance] Successfully deleted:', data)
  return data
}

/** Fechar período via RPC */
export async function closePeriod(params: { userId: string; startISO: string; endISO: string }) {
  const { userId, startISO, endISO } = params
  const { data, error } = await supabase.rpc('commission_close_period', {
    p_user_id: userId,
    p_start: startISO,
    p_end: endISO,
  })
  if (error) throw error
  return data
}
