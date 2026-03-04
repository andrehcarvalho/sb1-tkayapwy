import React from 'react';
import { useStaffPerformance } from '../../../hooks/useDashboardData';
import { ChartContainer } from '../ChartContainer';
import { formatCurrency } from '../../../utils/numberUtils';

interface StaffPerformanceTableProps {
  startDate: Date;
  endDate: Date;
  country?: string;
}

export function StaffPerformanceTable({ startDate, endDate, country = 'BR' }: StaffPerformanceTableProps) {
  const { data, loading, error, refetch } = useStaffPerformance(startDate, endDate);

  return (
    <ChartContainer
      title="Performance da Equipe"
      subtitle="Desempenho individual dos profissionais"
      loading={loading}
      error={error}
      onRetry={refetch}
      isEmpty={data.length === 0}
      emptyMessage="Nenhum dado de performance disponível"
    >
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                Profissional
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Receita
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Agendamentos
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Ticket Médio
              </th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                Taxa Ocupação
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {data.map((staff) => (
              <tr key={staff.staffId} className="hover:bg-gray-50 transition-colors">
                <td className="px-4 py-3 whitespace-nowrap">
                  <div className="text-sm font-medium text-gray-900">{staff.staffName}</div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-right">
                  <div className="text-sm font-semibold text-green-600">
                    {formatCurrency(staff.totalRevenue, country)}
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-right">
                  <div className="text-sm text-gray-900">{staff.appointmentCount}</div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-right">
                  <div className="text-sm text-gray-900">
                    {formatCurrency(staff.avgTicket, country)}
                  </div>
                </td>
                <td className="px-4 py-3 whitespace-nowrap text-right">
                  <div className="flex items-center justify-end space-x-2">
                    <div className="text-sm font-medium text-gray-900">
                      {staff.occupancyRate.toFixed(1)}%
                    </div>
                    <div className="w-16 bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all"
                        style={{ width: `${Math.min(staff.occupancyRate, 100)}%` }}
                      ></div>
                    </div>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartContainer>
  );
}
