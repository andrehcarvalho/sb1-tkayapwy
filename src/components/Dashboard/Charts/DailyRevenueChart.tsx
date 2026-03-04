import React from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { formatCurrency } from '../../../utils/numberUtils';
import { useDailyRevenue } from '../../../hooks/useDashboardData';
import { ChartContainer } from '../ChartContainer';
import { toDate } from '../../../utils/timeUtils';

interface DailyRevenueChartProps {
  startDate: Date;
  endDate: Date;
  country?: string;
}

export function DailyRevenueChart({ startDate, endDate, country = 'BR' }: DailyRevenueChartProps) {
  const { data, loading, error, refetch } = useDailyRevenue(startDate, endDate);

  const chartData = data.map(item => ({
    date: toDate(item.date).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }),
    receita: item.revenue,
    agendamentos: item.appointmentCount,
  }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="text-sm font-semibold text-gray-900">{payload[0].payload.date}</p>
          <p className="text-sm text-blue-600 mt-1">
            Receita: {formatCurrency(payload[0].value, country)}
          </p>
          <p className="text-sm text-gray-600">
            Agendamentos: {payload[0].payload.agendamentos}
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <ChartContainer
      title="Receita Diária"
      subtitle="Evolução da receita ao longo do período"
      loading={loading}
      error={error}
      onRetry={refetch}
      isEmpty={chartData.length === 0}
      emptyMessage="Nenhuma receita registrada no período"
    >
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis 
            dataKey="date" 
            tick={{ fill: '#6b7280', fontSize: 12 }}
            stroke="#e5e7eb"
          />
          <YAxis 
            tick={{ fill: '#6b7280', fontSize: 12 }}
            stroke="#e5e7eb"
            tickFormatter={(value) => `R$ ${value}`}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line 
            type="monotone" 
            dataKey="receita" 
            stroke="#3b82f6" 
            strokeWidth={3}
            dot={{ fill: '#3b82f6', r: 4 }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
