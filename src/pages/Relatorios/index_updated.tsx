import React from 'react'
import { BarChart3, Download, TrendingUp, ArrowRight, Target } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Button } from '../../components/ui/Button'

export const Relatorios: React.FC = () => {
  const navigate = useNavigate()

  const reports = [
    {
      title: 'Entrada vs Saída por Mês',
      description: 'Análise completa de receitas e despesas mensais',
      icon: TrendingUp,
      color: 'bg-blue-600',
      bgColor: 'bg-blue-50',
      textColor: 'text-blue-600',
      path: '/app/relatorios/entrada-saida'
    },
    {
      title: 'Insights por Serviço (Mensal)',
      description: 'Lucro por serviço com alocação de custo fixo',
      icon: Target,
      color: 'bg-green-600',
      bgColor: 'bg-green-50',
      textColor: 'text-green-600',
      path: '/app/relatorios/servicos-lucro'
    }
  ]

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Relatórios</h1>
          <p className="mt-2 text-gray-600">Análises e relatórios do seu negócio</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {reports.map((report) => (
          <div
            key={report.title}
            className="bg-white rounded-xl shadow-sm border border-gray-200 p-6 hover:shadow-md transition-shadow cursor-pointer"
            onClick={() => navigate(report.path)}
          >
            <div className="flex items-center justify-between mb-4">
              <div className={report.bgColor + ' p-3 rounded-lg'}>
                <report.icon className={'h-6 w-6 ' + report.textColor} />
              </div>
              <ArrowRight className="h-5 w-5 text-gray-400" />
            </div>
            
            <h3 className="text-lg font-semibold text-gray-900 mb-2">
              {report.title}
            </h3>
            
            <p className="text-gray-600 text-sm mb-4">
              {report.description}
            </p>
            
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={(e) => {
                e.stopPropagation()
                navigate(report.path)
              }}
            >
              Ver Relatório
            </Button>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="text-center py-8">
          <BarChart3 className="h-12 w-12 mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-medium text-gray-900 mb-2">Mais relatórios em breve</h3>
          <p className="text-gray-500">
            Estamos trabalhando em novos relatórios para ajudar você a analisar seu negócio.
          </p>
        </div>
      </div>
    </div>
  )
}
