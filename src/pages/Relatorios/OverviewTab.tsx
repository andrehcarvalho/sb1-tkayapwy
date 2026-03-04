import React from 'react';
import { DollarSign, Calendar, Users, TrendingUp } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { KPICard } from '../../components/Dashboard/KPICard';
import { ChartContainer } from '../../components/Dashboard/ChartContainer';
import { InsightCard } from '../../components/Dashboard/InsightCard';
import {
  useDashboardData,
  useDailyRevenue,
  useTopServices,
  usePaymentDistribution,
  useStaffPerformance,
  BusinessGoal,
} from '../../hooks/useDashboardData';
import { formatCurrency } from '../../utils/numberUtils';

interface OverviewTabProps {
  startDate: Date;
  endDate: Date;
  goal: BusinessGoal | null;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4'];

export function OverviewTab({ startDate, endDate, goal }: OverviewTabProps) {
  const navigate = useNavigate();
  const { kpis, loading: kpisLoading } = useDashboardData(startDate, endDate);
  const { data: dailyRevenue, loading: revenueLoading } = useDailyRevenue(startDate, endDate);
  const { byRevenue, byCount, loading: servicesLoading } = useTopServices(startDate, endDate);
  const { data: paymentData, loading: paymentLoading } = usePaymentDistribution(startDate, endDate);
  const { data: staffData, loading: staffLoading } = useStaffPerformance(startDate, endDate);

  const handleOccupancyClick = () => {
    navigate('/app/relatorios/ocupacao-detalhada', {
      state: { startDate, endDate }
    });
  };

  const revenueChartData = dailyRevenue.map((item) => ({
    date: format(parseISO(item.date), 'dd/MM', { locale: ptBR }),
    receita: item.revenue,
    agendamentos: item.appointmentCount,
  }));

  const topRevenueData = byRevenue.map((item) => ({
    name: item.serviceName.length > 20 ? item.serviceName.substring(0, 20) + '...' : item.serviceName,
    value: item.totalRevenue,
  }));

  const topCountData = byCount.map((item) => ({
    name: item.serviceName.length > 20 ? item.serviceName.substring(0, 20) + '...' : item.serviceName,
    value: item.appointmentCount,
  }));

  const paymentPieData = paymentData.map((item) => ({
    name: item.paymentMethod,
    value: item.totalRevenue,
  }));

  const staffPieData = staffData.map((item) => ({
    name: item.staffName,
    value: item.totalRevenue,
  }));

  const insights = [];

  if (kpis && kpis.occupancyRate < 60) {
    insights.push({
      type: 'opportunity' as const,
      title: 'Oportunidade de Crescimento',
      description: `Sua taxa de ocupação está em ${kpis.occupancyRate.toFixed(1)}%. Há espaço para mais agendamentos.`,
    });
  }

  if (byRevenue.length > 0 && byCount.length > 0) {
    const mostPopular = byCount[0];
    const mostProfitable = byRevenue[0];
    if (mostPopular.serviceId !== mostProfitable.serviceId) {
      insights.push({
        type: 'warning' as const,
        title: 'Serviços Populares vs Rentáveis',
        description: `"${mostPopular.serviceName}" é o mais popular, mas "${mostProfitable.serviceName}" é o mais rentável.`,
      });
    }
  }

  if (goal && kpis) {
    const revenueProgress = goal.revenueGoal > 0 ? (kpis.totalRevenue / goal.revenueGoal) * 100 : 0;
    if (revenueProgress >= 100) {
      insights.push({
        type: 'success' as const,
        title: 'Meta Atingida!',
        description: `Parabéns! Você atingiu ${revenueProgress.toFixed(0)}% da sua meta de receita.`,
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Receita do Período"
          value={formatCurrency(kpis?.totalRevenue || 0)}
          icon={DollarSign}
          iconColor="text-green-600"
          loading={kpisLoading}
          goal={
            goal && goal.revenueGoal > 0
              ? { current: kpis?.totalRevenue || 0, target: goal.revenueGoal }
              : undefined
          }
        />
        <KPICard
          title="Taxa de Ocupação"
          value={`${(kpis?.occupancyRate || 0).toFixed(1)}%`}
          icon={Calendar}
          iconColor="text-blue-600"
          loading={kpisLoading}
          goal={
            goal && goal.occupancyGoal > 0
              ? { current: kpis?.occupancyRate || 0, target: goal.occupancyGoal }
              : undefined
          }
          onClick={handleOccupancyClick}
          clickable
        />
        <KPICard
          title="Ticket Médio"
          value={formatCurrency(kpis?.avgTicket || 0)}
          icon={TrendingUp}
          iconColor="text-orange-600"
          loading={kpisLoading}
        />
        <KPICard
          title="Novos Clientes"
          value={kpis?.newClients || 0}
          icon={Users}
          iconColor="text-blue-600"
          loading={kpisLoading}
          goal={
            goal && goal.newClientGoal > 0
              ? { current: kpis?.newClients || 0, target: goal.newClientGoal }
              : undefined
          }
        />
      </div>

      {insights.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {insights.map((insight, index) => (
            <InsightCard key={index} {...insight} />
          ))}
        </div>
      )}

      <ChartContainer
        title="Tendência de Receita"
        subtitle="Receita diária no período selecionado"
        loading={revenueLoading}
        isEmpty={revenueChartData.length === 0}
      >
        <ResponsiveContainer width="100%" height={300}>
          <AreaChart data={revenueChartData}>
            <defs>
              <linearGradient id="colorReceita" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="date" stroke="#6b7280" fontSize={12} />
            <YAxis stroke="#6b7280" fontSize={12} />
            <Tooltip
              contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
              formatter={(value: number) => formatCurrency(value)}
            />
            <Area
              type="monotone"
              dataKey="receita"
              stroke="#10b981"
              strokeWidth={2}
              fill="url(#colorReceita)"
            />
          </AreaChart>
        </ResponsiveContainer>
      </ChartContainer>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Top 5 Serviços Mais Realizados"
          subtitle="Serviços com mais agendamentos"
          loading={servicesLoading}
          isEmpty={topCountData.length === 0}
        >
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topCountData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis type="number" stroke="#6b7280" fontSize={12} />
              <YAxis type="category" dataKey="name" stroke="#6b7280" fontSize={12} width={120} />
              <Tooltip
                contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
              />
              <Bar dataKey="value" fill="#3b82f6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Top 5 Serviços Mais Lucrativos"
          subtitle="Serviços que geram mais receita"
          loading={servicesLoading}
          isEmpty={topRevenueData.length === 0}
        >
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topRevenueData} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
              <XAxis type="number" stroke="#6b7280" fontSize={12} />
              <YAxis type="category" dataKey="name" stroke="#6b7280" fontSize={12} width={120} />
              <Tooltip
                contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
                formatter={(value: number) => formatCurrency(value)}
              />
              <Bar dataKey="value" fill="#10b981" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Distribuição por Método de Pagamento"
          subtitle="Receita por forma de pagamento"
          loading={paymentLoading}
          isEmpty={paymentPieData.length === 0}
        >
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={paymentPieData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {paymentPieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value: number) => formatCurrency(value)} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>

        <ChartContainer
          title="Receita por Profissional"
          subtitle="Contribuição de cada membro da equipe"
          loading={staffLoading}
          isEmpty={staffPieData.length === 0}
        >
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={staffPieData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {staffPieData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip formatter={(value: number) => formatCurrency(value)} />
            </PieChart>
          </ResponsiveContainer>
        </ChartContainer>
      </div>
    </div>
  );
}
