import React from 'react';
import { AlertCircle, CheckCircle, XCircle } from 'lucide-react';
import { formatCurrency } from '../../utils/numberUtils';

export interface MonthlyHealthMetrics {
  month: string;
  revenue: number;
  commissions: number;
  commissionsPercent: number;
  products: number;
  productsPercent: number;
  fixedCosts: number;
  fixedCostsPercent: number;
  profit: number;
  profitPercent: number;
}

interface FinancialHealthTableProps {
  data: MonthlyHealthMetrics[];
  loading?: boolean;
}

interface HealthStatus {
  status: 'healthy' | 'warning' | 'critical' | 'neutral';
  color: string;
  bgColor: string;
  icon: React.ReactNode | null;
}

function getHealthStatus(value: number, type: 'commissions' | 'products' | 'fixedCosts' | 'profit'): HealthStatus {
  // Se o valor é 0, retorna neutro (sem cor, sem ícone)
  if (value === 0) {
    return { status: 'neutral', color: 'text-gray-600', bgColor: '', icon: null };
  }

  const icons = {
    healthy: <CheckCircle className="w-4 h-4" />,
    warning: <AlertCircle className="w-4 h-4" />,
    critical: <XCircle className="w-4 h-4" />,
  };

  switch (type) {
    case 'commissions':
      // Para comissões, quanto menor melhor. Só é ruim se ficar muito alto
      if (value <= 40) return { status: 'healthy', color: 'text-green-600', bgColor: 'bg-green-50', icon: icons.healthy };
      if (value <= 45) return { status: 'warning', color: 'text-yellow-600', bgColor: 'bg-yellow-50', icon: icons.warning };
      return { status: 'critical', color: 'text-red-600', bgColor: 'bg-red-50', icon: icons.critical };

    case 'products':
      // Para produtos, quanto menor melhor. 0-11% é verde, 12-15% é amarelo, 16+ é vermelho
      if (value <= 11) return { status: 'healthy', color: 'text-green-600', bgColor: 'bg-green-50', icon: icons.healthy };
      if (value <= 15) return { status: 'warning', color: 'text-yellow-600', bgColor: 'bg-yellow-50', icon: icons.warning };
      return { status: 'critical', color: 'text-red-600', bgColor: 'bg-red-50', icon: icons.critical };

    case 'fixedCosts':
      // Para custos fixos, quanto menor melhor. 0-25% é verde, 26-30% é amarelo, 31+ é vermelho
      if (value <= 25) return { status: 'healthy', color: 'text-green-600', bgColor: 'bg-green-50', icon: icons.healthy };
      if (value <= 30) return { status: 'warning', color: 'text-yellow-600', bgColor: 'bg-yellow-50', icon: icons.warning };
      return { status: 'critical', color: 'text-red-600', bgColor: 'bg-red-50', icon: icons.critical };

    case 'profit':
      if (value >= 15) return { status: 'healthy', color: 'text-green-600', bgColor: 'bg-green-50', icon: icons.healthy };
      if (value >= 10) return { status: 'warning', color: 'text-yellow-600', bgColor: 'bg-yellow-50', icon: icons.warning };
      return { status: 'critical', color: 'text-red-600', bgColor: 'bg-red-50', icon: icons.critical };

    default:
      return { status: 'healthy', color: 'text-gray-600', bgColor: 'bg-gray-50', icon: icons.healthy };
  }
}

export function FinancialHealthTable({ data, loading }: FinancialHealthTableProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-6 bg-gray-200 rounded w-1/3"></div>
          <div className="h-4 bg-gray-200 rounded w-1/2"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
        </div>
      </div>
    );
  }

  if (data.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Análise de Saúde Financeira</h3>
        <p className="text-sm text-gray-500">Nenhum dado disponível para análise</p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow overflow-hidden">
      <div className="p-6 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-1">Análise de Saúde Financeira</h3>
        <p className="text-sm text-gray-500">Breakdown de despesas e indicadores dos últimos 6 meses</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-semibold text-gray-700 uppercase tracking-wider sticky left-0 bg-gray-50 z-10">
                Categoria
              </th>
              <th className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider min-w-[120px]">
                Ideal
              </th>
              {data.map((month) => (
                <th key={month.month} className="px-4 py-3 text-center text-xs font-semibold text-gray-700 uppercase tracking-wider min-w-[140px]">
                  {month.month}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            <tr className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm font-medium text-gray-900 whitespace-nowrap sticky left-0 bg-white">
                Receita
              </td>
              <td className="px-4 py-3 text-center text-sm text-gray-500">-</td>
              {data.map((month) => (
                <td key={month.month} className="px-4 py-3 text-center">
                  <div className="text-sm font-semibold text-gray-900">{formatCurrency(month.revenue)}</div>
                  <div className="text-xs text-gray-500">100%</div>
                </td>
              ))}
            </tr>

            <tr className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm font-medium text-gray-900 whitespace-nowrap sticky left-0 bg-white">
                Comissões
              </td>
              <td className="px-4 py-3 text-center">
                <div className="text-xs text-gray-600 font-medium">≤ 40%</div>
              </td>
              {data.map((month) => {
                const health = getHealthStatus(month.commissionsPercent, 'commissions');
                return (
                  <td key={month.month} className={`px-4 py-3 text-center ${health.bgColor}`}>
                    <div className="flex items-center justify-center gap-1">
                      {health.icon && <span className={health.color}>{health.icon}</span>}
                      <span className="text-sm font-semibold text-gray-900">{formatCurrency(month.commissions)}</span>
                    </div>
                    <div className={`text-xs font-medium ${health.color}`}>{month.commissionsPercent.toFixed(1)}%</div>
                  </td>
                );
              })}
            </tr>

            <tr className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm font-medium text-gray-900 whitespace-nowrap sticky left-0 bg-white">
                Produtos
              </td>
              <td className="px-4 py-3 text-center">
                <div className="text-xs text-gray-600 font-medium">≤ 11%</div>
              </td>
              {data.map((month) => {
                const health = getHealthStatus(month.productsPercent, 'products');
                return (
                  <td key={month.month} className={`px-4 py-3 text-center ${health.bgColor}`}>
                    <div className="flex items-center justify-center gap-1">
                      {health.icon && <span className={health.color}>{health.icon}</span>}
                      <span className="text-sm font-semibold text-gray-900">{formatCurrency(month.products)}</span>
                    </div>
                    <div className={`text-xs font-medium ${health.color}`}>{month.productsPercent.toFixed(1)}%</div>
                  </td>
                );
              })}
            </tr>

            <tr className="hover:bg-gray-50">
              <td className="px-4 py-3 text-sm font-medium text-gray-900 whitespace-nowrap sticky left-0 bg-white">
                Custos Fixos
              </td>
              <td className="px-4 py-3 text-center">
                <div className="text-xs text-gray-600 font-medium">≤ 25%</div>
              </td>
              {data.map((month) => {
                const health = getHealthStatus(month.fixedCostsPercent, 'fixedCosts');
                return (
                  <td key={month.month} className={`px-4 py-3 text-center ${health.bgColor}`}>
                    <div className="flex items-center justify-center gap-1">
                      {health.icon && <span className={health.color}>{health.icon}</span>}
                      <span className="text-sm font-semibold text-gray-900">{formatCurrency(month.fixedCosts)}</span>
                    </div>
                    <div className={`text-xs font-medium ${health.color}`}>{month.fixedCostsPercent.toFixed(1)}%</div>
                  </td>
                );
              })}
            </tr>

            <tr className="hover:bg-gray-50 bg-green-50 border-t-2 border-green-200">
              <td className="px-4 py-3 text-sm font-bold text-green-900 whitespace-nowrap sticky left-0 bg-green-50">
                Lucro Líquido
              </td>
              <td className="px-4 py-3 text-center">
                <div className="text-xs text-green-700 font-bold">≥ 15%</div>
              </td>
              {data.map((month) => {
                const health = getHealthStatus(month.profitPercent, 'profit');
                return (
                  <td key={month.month} className={`px-4 py-3 text-center ${health.bgColor}`}>
                    <div className="flex items-center justify-center gap-1">
                      {health.icon && <span className={health.color}>{health.icon}</span>}
                      <span className="text-sm font-bold text-gray-900">{formatCurrency(month.profit)}</span>
                    </div>
                    <div className={`text-xs font-bold ${health.color}`}>{month.profitPercent.toFixed(1)}%</div>
                  </td>
                );
              })}
            </tr>
          </tbody>
        </table>
      </div>

      <div className="p-4 bg-gray-50 border-t border-gray-200">
        <div className="flex flex-wrap gap-4 text-xs">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-green-600" />
            <span className="text-gray-700">Saudável - dentro do ideal</span>
          </div>
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-yellow-600" />
            <span className="text-gray-700">Atenção - próximo ao limite</span>
          </div>
          <div className="flex items-center gap-2">
            <XCircle className="w-4 h-4 text-red-600" />
            <span className="text-gray-700">Crítico - requer ação imediata</span>
          </div>
        </div>
      </div>
    </div>
  );
}
