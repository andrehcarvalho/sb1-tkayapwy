// src/components/Financeiro/CommissionStatementModal.tsx
import React from 'react'
import { formatCurrency } from '../../utils/numberUtils'

type Earning = {
  appointment_id: string
  service_id: string
  service_name: string
  date: string
  total_value: number
  commission_percent: number
  commission_amount: number
}

type Advance = {
  id: string
  effective_date: string
  amount: number
  note: string | null
}

type Props = {
  open: boolean
  onClose: () => void
  staffName: string
  startISO: string
  endISO: string
  earnings: Earning[]
  advances: Advance[]
}

export default function CommissionStatementModal({
  open, onClose, staffName, startISO, endISO, earnings, advances
}: Props) {
  if (!open) return null

  const totalServices = earnings.reduce((s, r) => s + (Number(r.total_value) || 0), 0)
  const totalCommissions = earnings.reduce((s, r) => s + (Number(r.commission_amount) || 0), 0)
  const totalAdvances = advances.reduce((s, r) => s + (Number(r.amount) || 0), 0)
  const balance = totalCommissions - totalAdvances

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/40 p-4">
      <div className="w-full max-w-[95%] sm:max-w-xl md:max-w-2xl lg:max-w-3xl bg-white rounded-xl shadow-lg border overflow-hidden">
        <div className="px-4 py-3 border-b">
          <div className="font-semibold">Extrato de {staffName}</div>
          <div className="text-xs text-gray-500">Período: {startISO} a {endISO}</div>
        </div>

        <div className="p-4 space-y-6 max-h-[70vh] overflow-auto">
          <section>
            <h4 className="font-semibold mb-2">Serviços (finalizados)</h4>
            {earnings.length === 0 ? (
              <div className="text-sm text-gray-500">Sem serviços no período.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left">Data</th>
                      <th className="px-3 py-2 text-left">Serviço</th>
                      <th className="px-3 py-2 text-right">Valor</th>
                      <th className="px-3 py-2 text-right">% Com.</th>
                      <th className="px-3 py-2 text-right">Comissão</th>
                    </tr>
                  </thead>
                  <tbody>
                    {earnings.map((r) => (
                      <tr key={`${r.appointment_id}-${r.service_id}`} className="border-t">
                        <td className="px-3 py-2">{r.date}</td>
                        <td className="px-3 py-2">{r.service_name}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(r.total_value || 0)}</td>
                        <td className="px-3 py-2 text-right">{Number(r.commission_percent || 0)}%</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(r.commission_amount || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t font-medium">
                      <td className="px-3 py-2" colSpan={2}>Totais</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(totalServices)}</td>
                      <td className="px-3 py-2"></td>
                      <td className="px-3 py-2 text-right">{formatCurrency(totalCommissions)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          <section>
            <h4 className="font-semibold mb-2">Vales</h4>
            {advances.length === 0 ? (
              <div className="text-sm text-gray-500">Sem vales no período.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-3 py-2 text-left">Data</th>
                      <th className="px-3 py-2 text-left">Observação</th>
                      <th className="px-3 py-2 text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {advances.map((a) => (
                      <tr key={a.id} className="border-t">
                        <td className="px-3 py-2">{a.effective_date}</td>
                        <td className="px-3 py-2">{a.note || '-'}</td>
                        <td className="px-3 py-2 text-right">{formatCurrency(a.amount || 0)}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t font-medium">
                      <td className="px-3 py-2" colSpan={2}>Total de vales</td>
                      <td className="px-3 py-2 text-right">{formatCurrency(totalAdvances)}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="px-4 py-3 border-t flex items-center justify-between">
          <div className={`text-sm font-semibold ${balance < 0 ? 'text-red-600' : 'text-green-700'}`}>
            Saldo no período: {formatCurrency(balance)}
          </div>
          <button className="px-3 py-2 rounded-lg border hover:bg-gray-50" onClick={onClose}>Fechar</button>
        </div>
      </div>
    </div>
  )
}
