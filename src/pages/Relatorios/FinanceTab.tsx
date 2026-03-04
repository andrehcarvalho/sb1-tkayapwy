import React, { useState, useEffect } from 'react';
import { DollarSign, TrendingUp, TrendingDown, Target } from 'lucide-react';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ComposedChart,
  ReferenceLine,
} from 'recharts';
import { format, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { KPICard } from '../../components/Dashboard/KPICard';
import { ChartContainer } from '../../components/Dashboard/ChartContainer';
import { InsightCard } from '../../components/Dashboard/InsightCard';
import { FinancialHealthTable, MonthlyHealthMetrics } from '../../components/Dashboard/FinancialHealthTable';
import { useDashboardData, BusinessGoal } from '../../hooks/useDashboardData';
import { formatCurrency, safeNumber, calculateNetValue } from '../../utils/numberUtils';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';

interface FinanceTabProps {
  startDate: Date;
  endDate: Date;
  goal: BusinessGoal | null;
}

interface MonthlyFinance {
  month: string;
  revenue: number;
  expenses: number;
  profit: number;
}

export function FinanceTab({ startDate, endDate, goal }: FinanceTabProps) {
  const { user } = useAuth();
  const { kpis, loading: kpisLoading } = useDashboardData(startDate, endDate);
  const [monthlyData, setMonthlyData] = useState<MonthlyFinance[]>([]);
  const [healthMetricsData, setHealthMetricsData] = useState<MonthlyHealthMetrics[]>([]);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [expensesBreakdown, setExpensesBreakdown] = useState({
    commissions: 0,
    fixedCosts: 0,
    products: 0,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;

    const fetchFinancialData = async () => {
      setLoading(true);
      try {
        console.log('[FinanceTab] Starting to fetch financial data');
        const months: MonthlyFinance[] = [];
        const healthMetrics: MonthlyHealthMetrics[] = [];

        for (let i = 5; i >= 0; i--) {
          const monthDate = subMonths(new Date(), i);
          const start = startOfMonth(monthDate);
          const end = endOfMonth(monthDate);

          console.log(`[FinanceTab] Fetching month ${i}:`, {
            month: format(monthDate, 'MMM/yy', { locale: ptBR }),
            start: start.toISOString().split('T')[0],
            end: end.toISOString().split('T')[0],
          });

          const revenueResult = await supabase
            .from('appointments')
            .select('id, service_revenue_price, discount_value, professional_id')
            .eq('user_id', user.id)
            .eq('status', 'finalizado')
            .gte('date', start.toISOString().split('T')[0])
            .lte('date', end.toISOString().split('T')[0]);

          const [fixedCostsResult, productPurchasesResult, productSalesResult] = await Promise.all([
            supabase
              .from('monthly_fixed_costs')
              .select('value, fixed_cost_types(category)')
              .eq('user_id', user.id)
              .eq('is_paid', true)
              .eq('month', monthDate.getMonth() + 1)
              .eq('year', monthDate.getFullYear()),

            supabase
              .from('product_purchases')
              .select('total_value')
              .eq('user_id', user.id)
              .eq('payment_status', 'Pago')
              .gte('payment_date', start.toISOString().split('T')[0])
              .lte('payment_date', end.toISOString().split('T')[0]),

            supabase
              .from('sales')
              .select('total')
              .eq('user_id', user.id)
              .eq('status', 'finalized')
              .eq('payment_status', 'Pago')
              .gte('closed_at', start.toISOString())
              .lte('closed_at', end.toISOString()),
          ]);

          // Buscar dados dos profissionais para calcular comissões
          const professionalIds = [...new Set((revenueResult.data || [])
            .map(apt => apt.professional_id)
            .filter(Boolean))];

          let staffData: any[] = [];
          if (professionalIds.length > 0) {
            const { data: staff } = await supabase
              .from('staff')
              .select('id, comissao_percentual')
              .in('id', professionalIds);
            staffData = staff || [];
          }

          console.log(`[FinanceTab] Month ${i} results:`, {
            revenueCount: revenueResult.data?.length || 0,
            professionalIds: professionalIds.length,
            fixedCostsCount: fixedCostsResult.data?.length || 0,
            productPurchasesCount: productPurchasesResult.data?.length || 0,
            productSalesCount: productSalesResult.data?.length || 0,
            revenueError: revenueResult.error,
          });

          let revenue = 0;
          let commissions = 0;

          // Calcular receita e comissões
          (revenueResult.data || []).forEach((apt) => {
            const gross = safeNumber(apt.service_revenue_price);
            const discount = safeNumber(apt.discount_value);
            const netRevenue = calculateNetValue(gross, discount);

            revenue += netRevenue;

            // Calcular comissão se houver profissional
            if (apt.professional_id) {
              const professional = staffData.find(s => s.id === apt.professional_id);
              if (professional?.comissao_percentual && netRevenue > 0) {
                const commissionValue = (netRevenue * safeNumber(professional.comissao_percentual)) / 100;
                commissions += commissionValue;
              }
            }
          });

          // Calcular custos fixos (todos juntos)
          const fixedCosts = (fixedCostsResult.data || []).reduce(
            (sum, cost: any) => sum + safeNumber(cost.value),
            0
          );

          const productCosts = (productPurchasesResult.data || []).reduce(
            (sum, item) => sum + safeNumber(item.total_value),
            0
          );

          // Calcular valor de vendas de produtos (receita de produtos)
          const productSales = (productSalesResult.data || []).reduce(
            (sum, sale) => sum + safeNumber(sale.total),
            0
          );

          const expenses = commissions + fixedCosts + productCosts;
          const profit = revenue - expenses;

          console.log(`[FinanceTab] Month ${i} totals:`, { revenue, expenses, productSales });

          months.push({
            month: format(monthDate, 'MMM/yy', { locale: ptBR }),
            revenue,
            expenses,
            profit,
          });

          // Calcular métricas de saúde financeira
          const commissionsPercent = revenue > 0 ? (commissions / revenue) * 100 : 0;
          const productsPercent = revenue > 0 ? (productCosts / revenue) * 100 : 0;
          const fixedCostsPercent = revenue > 0 ? (fixedCosts / revenue) * 100 : 0;
          const profitPercent = revenue > 0 ? (profit / revenue) * 100 : 0;

          healthMetrics.push({
            month: format(monthDate, 'MMM/yy', { locale: ptBR }),
            revenue,
            commissions,
            commissionsPercent,
            products: productCosts,
            productsPercent,
            fixedCosts,
            fixedCostsPercent,
            profit,
            profitPercent,
          });
        }

        console.log('[FinanceTab] All months data:', months);
        console.log('[FinanceTab] Health metrics data:', healthMetrics);
        setMonthlyData(months);
        setHealthMetricsData(healthMetrics);

        console.log('[FinanceTab] Fetching period expenses breakdown:', {
          startDate: startDate.toISOString().split('T')[0],
          endDate: endDate.toISOString().split('T')[0],
        });

        const periodStartMonth = startDate.getMonth() + 1;
        const periodStartYear = startDate.getFullYear();
        const periodEndMonth = endDate.getMonth() + 1;
        const periodEndYear = endDate.getFullYear();

        // Buscar agendamentos finalizados no período para calcular comissões
        const { data: periodAppointments } = await supabase
          .from('appointments')
          .select('id, service_revenue_price, discount_value, professional_id')
          .eq('user_id', user.id)
          .eq('status', 'finalizado')
          .gte('date', startDate.toISOString().split('T')[0])
          .lte('date', endDate.toISOString().split('T')[0]);

        // Buscar profissionais para calcular comissões
        const periodProfessionalIds = [...new Set((periodAppointments || [])
          .map(apt => apt.professional_id)
          .filter(Boolean))];

        let periodStaffData: any[] = [];
        if (periodProfessionalIds.length > 0) {
          const { data: staff } = await supabase
            .from('staff')
            .select('id, comissao_percentual')
            .in('id', periodProfessionalIds);
          periodStaffData = staff || [];
        }

        const [fixedCostsData, productPurchasesData] = await Promise.all([
          supabase
            .from('monthly_fixed_costs')
            .select('value, fixed_cost_types(category)')
            .eq('user_id', user.id)
            .eq('is_paid', true)
            .gte('year', periodStartYear)
            .lte('year', periodEndYear),

          supabase
            .from('product_purchases')
            .select('total_value')
            .eq('user_id', user.id)
            .eq('payment_status', 'Pago')
            .gte('payment_date', startDate.toISOString().split('T')[0])
            .lte('payment_date', endDate.toISOString().split('T')[0]),
        ]);

        // Calcular comissões do período
        let commissions = 0;
        (periodAppointments || []).forEach((apt) => {
          if (apt.professional_id) {
            const gross = safeNumber(apt.service_revenue_price);
            const discount = safeNumber(apt.discount_value);
            const netRevenue = calculateNetValue(gross, discount);

            const professional = periodStaffData.find(s => s.id === apt.professional_id);
            if (professional?.comissao_percentual && netRevenue > 0) {
              const commissionValue = (netRevenue * safeNumber(professional.comissao_percentual)) / 100;
              commissions += commissionValue;
            }
          }
        });

        console.log('[FinanceTab] Expenses breakdown results:', {
          appointmentsCount: periodAppointments?.length || 0,
          commissions,
          fixedCostsCount: fixedCostsData.data?.length || 0,
          productPurchasesCount: productPurchasesData.data?.length || 0,
        });

        // Calcular custos fixos (todos juntos)
        const fixedCosts = (fixedCostsData.data || []).reduce(
          (sum, cost) => sum + safeNumber(cost.value),
          0
        );

        const products = (productPurchasesData.data || []).reduce(
          (sum, item) => sum + safeNumber(item.total_value),
          0
        );

        const total = commissions + fixedCosts + products;

        console.log('[FinanceTab] Expenses breakdown:', {
          commissions,
          fixedCosts,
          products,
          total,
        });

        setExpensesBreakdown({
          commissions,
          fixedCosts,
          products,
        });

        setTotalExpenses(total);
      } catch (error) {
        console.error('[FinanceTab] Error fetching financial data:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchFinancialData();
  }, [user, startDate, endDate]);

  const netProfit = (kpis?.totalRevenue || 0) - totalExpenses;
  const profitMargin = kpis?.totalRevenue ? (netProfit / kpis.totalRevenue) * 100 : 0;
  const fixedCostsPercentage = kpis?.totalRevenue ? (expensesBreakdown.fixedCosts / kpis.totalRevenue) * 100 : 0;

  const insights = [];

  // Análise baseada nos últimos 6 meses de dados de saúde
  if (healthMetricsData.length >= 3) {
    const recentMonths = healthMetricsData.slice(-3);
    const highCommissionsMonths = recentMonths.filter(m => m.commissionsPercent > 40).length;
    const lowProfitMonths = recentMonths.filter(m => m.profitPercent < 15).length;
    const highFixedCostsMonths = recentMonths.filter(m => m.fixedCostsPercent > 30).length;
    const lowProductsMonths = recentMonths.filter(m => m.productsPercent < 8).length;

    if (highCommissionsMonths >= 2) {
      insights.push({
        type: 'warning' as const,
        title: 'Comissões Consistentemente Elevadas',
        description: `Comissões acima de 40% em ${highCommissionsMonths} dos últimos 3 meses. Isso pode limitar o crescimento do salão.`,
      });
    }

    if (lowProfitMonths >= 2) {
      insights.push({
        type: 'warning' as const,
        title: 'Lucro Abaixo do Ideal',
        description: `Lucro abaixo de 15% em ${lowProfitMonths} dos últimos 3 meses. Revise sua estrutura de custos urgentemente.`,
      });
    }

    if (highFixedCostsMonths >= 2) {
      insights.push({
        type: 'warning' as const,
        title: 'Custos Fixos Elevados',
        description: `Custos fixos acima de 30% em ${highFixedCostsMonths} dos últimos 3 meses. Avalie oportunidades de otimização.`,
      });
    }

    if (lowProductsMonths >= 2) {
      insights.push({
        type: 'opportunity' as const,
        title: 'Oportunidade de Venda de Produtos',
        description: `Vendas de produtos abaixo de 8% em ${lowProductsMonths} dos últimos 3 meses. Há potencial de receita adicional.`,
      });
    }
  }

  if (profitMargin < 20) {
    insights.push({
      type: 'warning' as const,
      title: 'Margem de Lucro Baixa',
      description: `Sua margem de lucro é de ${profitMargin.toFixed(1)}%. Considere revisar seus custos ou aumentar preços.`,
    });
  } else if (profitMargin >= 30) {
    insights.push({
      type: 'success' as const,
      title: 'Margem de Lucro Saudável',
      description: `Sua margem de lucro é de ${profitMargin.toFixed(1)}%. Excelente gestão financeira!`,
    });
  }

  if (fixedCostsPercentage > 30) {
    insights.push({
      type: 'warning' as const,
      title: 'Custos Fixos Elevados',
      description: `Seus custos fixos representam ${fixedCostsPercentage.toFixed(1)}% da receita. O ideal é manter abaixo de 30%.`,
    });
  }

  if (goal && goal.revenueGoal > 0 && kpis) {
    const remaining = goal.revenueGoal - kpis.totalRevenue;
    const daysInMonth = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
    const currentDay = new Date().getDate();
    const remainingDays = Math.max(daysInMonth - currentDay, 1);
    const dailyTarget = remaining / remainingDays;

    if (remaining > 0) {
      insights.push({
        type: 'opportunity' as const,
        title: 'Meta de Faturamento',
        description: `Faltam ${formatCurrency(remaining)} para sua meta. Você precisa faturar ${formatCurrency(dailyTarget)} por dia.`,
      });
    }
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <KPICard
          title="Receita Total"
          value={formatCurrency(kpis?.totalRevenue || 0)}
          icon={DollarSign}
          iconColor="text-green-600"
          loading={kpisLoading}
        />
        <KPICard
          title="Despesas Totais"
          value={formatCurrency(totalExpenses)}
          icon={TrendingDown}
          iconColor="text-red-600"
          loading={loading}
        />
        <KPICard
          title="Lucro Líquido"
          value={formatCurrency(netProfit)}
          icon={TrendingUp}
          iconColor={netProfit >= 0 ? 'text-green-600' : 'text-red-600'}
          loading={kpisLoading || loading}
        />
        <KPICard
          title="Margem de Lucro"
          value={`${profitMargin.toFixed(1)}%`}
          icon={Target}
          iconColor="text-blue-600"
          loading={kpisLoading || loading}
        />
      </div>

      {insights.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {insights.map((insight, index) => (
            <InsightCard key={index} {...insight} />
          ))}
        </div>
      )}

      <FinancialHealthTable data={healthMetricsData} loading={loading} />

      <ChartContainer
        title="Evolução Receita vs Despesas"
        subtitle="Últimos 6 meses"
        loading={loading}
        isEmpty={monthlyData.length === 0}
      >
        <ResponsiveContainer width="100%" height={350}>
          <ComposedChart data={monthlyData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" />
            <XAxis dataKey="month" stroke="#6b7280" fontSize={12} />
            <YAxis stroke="#6b7280" fontSize={12} />
            <Tooltip
              contentStyle={{ backgroundColor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px' }}
              formatter={(value: number) => formatCurrency(value)}
            />
            <Legend />
            {goal && goal.revenueGoal > 0 && (
              <ReferenceLine
                y={goal.revenueGoal}
                stroke="#f59e0b"
                strokeDasharray="5 5"
                label={{ value: 'Meta', position: 'right', fill: '#f59e0b' }}
              />
            )}
            <Bar dataKey="revenue" fill="#10b981" name="Receita" radius={[4, 4, 0, 0]} />
            <Bar dataKey="expenses" fill="#ef4444" name="Despesas" radius={[4, 4, 0, 0]} />
            <Line type="monotone" dataKey="profit" stroke="#3b82f6" strokeWidth={2} name="Lucro" />
          </ComposedChart>
        </ResponsiveContainer>
      </ChartContainer>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <ChartContainer
          title="Breakdown de Despesas"
          subtitle="Composição das despesas no período"
          loading={loading}
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="text-sm font-medium text-gray-700">Comissões</span>
              <span className="text-sm font-semibold text-gray-900">
                {formatCurrency(expensesBreakdown.commissions)}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="text-sm font-medium text-gray-700">Custos Fixos</span>
              <span className="text-sm font-semibold text-gray-900">
                {formatCurrency(expensesBreakdown.fixedCosts)}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="text-sm font-medium text-gray-700">Produtos</span>
              <span className="text-sm font-semibold text-gray-900">
                {formatCurrency(expensesBreakdown.products)}
              </span>
            </div>
            <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg border-2 border-blue-200">
              <span className="text-sm font-bold text-gray-900">Total</span>
              <span className="text-sm font-bold text-blue-600">
                {formatCurrency(totalExpenses)}
              </span>
            </div>
          </div>
        </ChartContainer>

        <ChartContainer
          title="Indicadores Financeiros"
          subtitle="Métricas de saúde financeira"
          loading={kpisLoading || loading}
        >
          <div className="space-y-4">
            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700">Margem de Lucro</span>
                <span className={`text-sm font-bold ${profitMargin >= 20 ? 'text-green-600' : 'text-red-600'}`}>
                  {profitMargin.toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${profitMargin >= 20 ? 'bg-green-500' : 'bg-red-500'}`}
                  style={{ width: `${Math.min(profitMargin, 100)}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Ideal: acima de 20%</p>
            </div>

            <div>
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700">Custos Fixos / Receita</span>
                <span className={`text-sm font-bold ${fixedCostsPercentage <= 30 ? 'text-green-600' : 'text-orange-600'}`}>
                  {fixedCostsPercentage.toFixed(1)}%
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${fixedCostsPercentage <= 30 ? 'bg-green-500' : 'bg-orange-500'}`}
                  style={{ width: `${Math.min(fixedCostsPercentage, 100)}%` }}
                />
              </div>
              <p className="text-xs text-gray-500 mt-1">Ideal: abaixo de 30%</p>
            </div>

            <div className="p-4 bg-blue-50 rounded-lg border border-blue-200 mt-4">
              <h4 className="text-sm font-semibold text-gray-900 mb-2">Resumo Financeiro</h4>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">Receita:</span>
                  <span className="font-medium text-green-600">+{formatCurrency(kpis?.totalRevenue || 0)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Despesas:</span>
                  <span className="font-medium text-red-600">-{formatCurrency(totalExpenses)}</span>
                </div>
                <div className="flex justify-between pt-2 border-t border-blue-200">
                  <span className="font-semibold text-gray-900">Lucro Líquido:</span>
                  <span className={`font-bold ${netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                    {formatCurrency(netProfit)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </ChartContainer>
      </div>
    </div>
  );
}
