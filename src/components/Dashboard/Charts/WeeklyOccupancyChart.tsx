import React from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { useWeeklyOccupancy } from '../../../hooks/useDashboardData';
import { ChartContainer } from '../ChartContainer';

interface WeeklyOccupancyChartProps {
  startDate: Date;
  endDate: Date;
}

export function WeeklyOccupancyChart({ startDate, endDate }: WeeklyOccupancyChartProps) {
  const { data, loading, error, refetch } = useWeeklyOccupancy(startDate, endDate);

  const chartData = data.map(item => ({
    name: item.dayName,
    taxa: item.occupancyRate,
    agendamentos: item.appointmentCount,
    horasDisponiveis: item.availableHours,
    horasOcupadas: item.bookedHours,
  }));

  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <div className="bg-white p-3 border border-gray-200 rounded-lg shadow-lg">
          <p className="text-sm font-semibold text-gray-900">{data.name}</p>
          <p className="text-sm text-blue-600 mt-1">
            Taxa de ocupação: {data.taxa.toFixed(1)}%
          </p>
          <p className="text-sm text-gray-600">
            {data.agendamentos} agendamentos
          </p>
          <p className="text-xs text-gray-500 mt-1">
            {data.horasOcupadas.toFixed(1)}h / {data.horasDisponiveis.toFixed(1)}h
          </p>
        </div>
      );
    }
    return null;
  };

  return (
    <ChartContainer
      title="Ocupação por Dia da Semana"
      subtitle="Taxa de ocupação média por dia"
      loading={loading}
      error={error}
      onRetry={refetch}
      isEmpty={chartData.length === 0}
      emptyMessage="Nenhum dado de ocupação disponível"
    >
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={chartData} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
          <XAxis 
            dataKey="name" 
            tick={{ fill: '#6b7280', fontSize: 12 }}
            stroke="#e5e7eb"
          />
          <YAxis 
            tick={{ fill: '#6b7280', fontSize: 12 }}
            stroke="#e5e7eb"
            tickFormatter={(value) => `${value}%`}
            domain={[0, 100]}
          />
          <Tooltip content={<CustomTooltip />} />
          <Bar 
            dataKey="taxa" 
            fill="#f59e0b"
            radius={[8, 8, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
