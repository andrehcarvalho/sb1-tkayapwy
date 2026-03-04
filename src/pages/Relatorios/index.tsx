import React, { useState, useEffect } from 'react';
import { Target, Calendar } from 'lucide-react';
import { startOfMonth, endOfMonth, subDays } from 'date-fns';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import { PeriodSelector, DateRange } from '../../components/Dashboard/PeriodSelector';
import { Button } from '../../components/ui/Button';
import { GoalModal } from '../../components/Dashboard/GoalModal';
import { OverviewTab } from './OverviewTab';
import { FinanceTab } from './FinanceTab';
import { ReportsTab } from './ReportsTab';
import { useBusinessGoal } from '../../hooks/useDashboardData';

export const Relatorios: React.FC = () => {
  const [activeTab, setActiveTab] = useState('overview');
  const [dateRange, setDateRange] = useState<DateRange>({
    label: 'Este mês',
    startDate: startOfMonth(new Date()),
    endDate: endOfMonth(new Date()),
  });
  const [showGoalModal, setShowGoalModal] = useState(false);

  const currentMonth = startOfMonth(new Date());
  const { goal, refetch: refetchGoal } = useBusinessGoal(currentMonth);

  const handleGoalSaved = () => {
    refetchGoal();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Relatórios e Análises</h1>
          <p className="mt-2 text-gray-600">Análise completa de performance e métricas do negócio</p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <Button
            onClick={() => setShowGoalModal(true)}
            variant="outline"
            className="flex items-center gap-2"
          >
            <Target className="h-4 w-4" />
            {goal ? 'Editar Metas' : 'Definir Metas'}
          </Button>

          <PeriodSelector
            value={dateRange}
            onChange={setDateRange}
          />
        </div>
      </div>

      {goal && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <Target className="h-5 w-5 text-blue-600 mt-0.5 flex-shrink-0" />
            <div className="flex-1">
              <h3 className="text-sm font-semibold text-gray-900 mb-1">Metas Ativas para Este Mês</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                {goal.revenueGoal > 0 && (
                  <div>
                    <span className="text-gray-600">Receita: </span>
                    <span className="font-semibold text-blue-600">
                      R$ {goal.revenueGoal.toLocaleString('pt-BR')}
                    </span>
                  </div>
                )}
                {goal.appointmentGoal > 0 && (
                  <div>
                    <span className="text-gray-600">Agendamentos: </span>
                    <span className="font-semibold text-blue-600">{goal.appointmentGoal}</span>
                  </div>
                )}
                {goal.newClientGoal > 0 && (
                  <div>
                    <span className="text-gray-600">Novos Clientes: </span>
                    <span className="font-semibold text-blue-600">{goal.newClientGoal}</span>
                  </div>
                )}
                {goal.occupancyGoal > 0 && (
                  <div>
                    <span className="text-gray-600">Ocupação: </span>
                    <span className="font-semibold text-blue-600">{goal.occupancyGoal}%</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="overflow-x-auto whitespace-nowrap">
          <TabsTrigger value="overview">Visão Geral</TabsTrigger>
          <TabsTrigger value="finance">Financeiro</TabsTrigger>
          <TabsTrigger value="reports">Relatórios Detalhados</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-6">
          <OverviewTab
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
            goal={goal}
          />
        </TabsContent>

        <TabsContent value="finance" className="mt-6">
          <FinanceTab
            startDate={dateRange.startDate}
            endDate={dateRange.endDate}
            goal={goal}
          />
        </TabsContent>

        <TabsContent value="reports" className="mt-6">
          <ReportsTab />
        </TabsContent>
      </Tabs>

      <GoalModal
        isOpen={showGoalModal}
        onClose={() => setShowGoalModal(false)}
        month={currentMonth}
        existingGoal={goal}
        onSaved={handleGoalSaved}
      />
    </div>
  );
};
