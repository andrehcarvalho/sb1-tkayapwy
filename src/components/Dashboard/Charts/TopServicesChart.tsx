import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { formatCurrency } from '../../../utils/numberUtils';
import { useTopServices } from '../../../hooks/useDashboardData';
import { ChartContainer } from '../ChartContainer';

interface TopServicesChartProps {
  startDate: Date;
  endDate: Date;
  country?: string;
  byRevenue?: boolean;
}

export function TopServicesChart({ startDate, endDate, country = 'BR', byRevenue = true }: TopServicesChartProps) {
  const { byRevenue: revenueData, byCount: countData, loading, error, refetch } = useTopServices(startDate, endDate);

  const data = byRevenue ? revenueData : countData;

  const chartData = data.map(item => ({
    name: item.serviceName.length > 20 ? item.serviceName.substring(0, 20) + '...' : item.serviceName,
    fullName: item.serviceName,
    value: byRevenue ? item.totalRevenue || 0 : item.appointmentCount,
    count: item.appointmentCount,
    revenue: item.totalRevenue || 0,
  }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="text-sm font-semibold text-gray-900">{data.fullName}</p>
          <p className="text-sm text-blue-600 mt-1">
            {byRevenue ? formatCurrency(data.value, country) : `${data.value} agendamentos`}
          </p>
          {byRevenue && (
            <p className="text-sm text-gray-600">
              {data.count} agendamentos
            </p>
          )}
        </div>
      );
    }
    return null;
  };

  return (
    <ChartContainer
      title={byRevenue ? 'Top 5 Serviços por Receita' : 'Top 5 Serviços por Quantidade'}
      subtitle={byRevenue ? 'Serviços que mais geraram receita' : 'Serviços mais realizados'}
      loading={loading}
      error={error}
      onRetry={refetch}
      isEmpty={chartData.length === 0}
      emptyMessage="Nenhum serviço realizado no período"
    >
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis 
            dataKey="name" 
            tick={{ fill: '#6b7280', fontSize: 11 }}
            stroke="#e5e7eb"
            angle={-45}
            textAnchor="end"
            height={80}
          />
          <YAxis 
            tick={{ fill: '#6b7280', fontSize: 12 }}
            stroke="#e5e7eb"
            tickFormatter={(value) => byRevenue ? `R$ ${value}` : value}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar 
            dataKey="value" 
            fill="#10b981"
            radius={[8, 8, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
