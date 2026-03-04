import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, TrendingUp } from 'lucide-react';

interface ReportCard {
  title: string;
  description: string;
  icon: React.ElementType;
  path: string;
  iconColor: string;
  bgColor: string;
}

const reports: ReportCard[] = [
  {
    title: 'Insights por Serviço (Mensal)',
    description: 'Rentabilidade e performance de cada serviço com margem de lucro',
    icon: TrendingUp,
    path: '/app/relatorios/servicos-lucro',
    iconColor: 'text-blue-600',
    bgColor: 'bg-blue-50',
  },
];

export function ReportsTab() {
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Relatórios Detalhados</h2>
        <p className="text-gray-600">
          Acesse análises aprofundadas sobre diferentes aspectos do seu negócio
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reports.map((report) => {
          const Icon = report.icon;
          return (
            <button
              key={report.path}
              onClick={() => navigate(report.path)}
              className="bg-white rounded-lg shadow-sm p-6 hover:shadow-md transition-all text-left group"
            >
              <div className={`${report.bgColor} w-12 h-12 rounded-lg flex items-center justify-center mb-4`}>
                <Icon className={`h-6 w-6 ${report.iconColor}`} />
              </div>

              <h3 className="text-lg font-semibold text-gray-900 mb-2 group-hover:text-blue-600 transition-colors">
                {report.title}
              </h3>

              <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                {report.description}
              </p>

              <div className="flex items-center text-blue-600 text-sm font-medium group-hover:gap-2 transition-all">
                <span>Ver relatório</span>
                <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          );
        })}
      </div>

      <div className="bg-blue-50 border border-blue-200 rounded-lg p-6 mt-8">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Dica para Usar o Relatório</h3>
        <ul className="space-y-2 text-sm text-gray-700">
          <li className="flex items-start gap-2">
            <span className="text-blue-600 mt-0.5">•</span>
            <span>
              <strong>Insights por Serviço:</strong> Identifique quais serviços são mais lucrativos e quais precisam de ajuste de preço. Este relatório ajuda você a tomar decisões estratégicas sobre sua tabela de preços e alocação de recursos.
            </span>
          </li>
        </ul>
      </div>
    </div>
  );
}
