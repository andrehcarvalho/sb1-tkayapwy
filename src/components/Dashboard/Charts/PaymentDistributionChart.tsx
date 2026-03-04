import React from 'react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { formatCurrency } from '../../../utils/numberUtils';
import { usePaymentDistribution } from '../../../hooks/useDashboardData';
import { ChartContainer } from '../ChartContainer';

interface PaymentDistributionChartProps {
  startDate: Date;
  endDate: Date;
  country?: string;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export function PaymentDistributionChart({ startDate, endDate, country = 'BR' }: PaymentDistributionChartProps) {
  const { data, loading, error, refetch } = usePaymentDistribution(startDate, endDate);

  const chartData = data.map(item => ({
    name: item.paymentMethod,
    value: item.totalRevenue,
    count: item.appointmentCount,
    percentage: item.percentage,
  }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="text-sm font-semibold text-gray-900">{data.name}</p>
          <p className="text-sm text-blue-600 mt-1">
            {formatCurrency(data.value, country)}
          </p>
          <p className="text-sm text-gray-600">
            {data.count} agendamentos
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <ChartContainer
      title="Distribuição por Forma de Pagamento"
      subtitle="Receita dividida por método de pagamento"
      loading={loading}
      error={error}
      onRetry={refetch}
      isEmpty={chartData.length === 0}
      emptyMessage="Nenhum pagamento registrado no período"
    >
      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            labelLine={false}
            outerRadius={100}
            fill="#8884d8"
            dataKey="value"
            label
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip content={<CustomTooltip />} />
          <Legend 
            verticalAlign="bottom" 
            height={36}
          />
        </PieChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
