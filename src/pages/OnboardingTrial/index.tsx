import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  User,
  UserPlus,
  Scissors,
  FolderOpen,
  Clock,
  Users,
  CalendarCheck,
  Package,
  Calendar,
  ShoppingCart,
  TrendingDown,
  PieChart,
  Link as LinkIcon,
  Percent,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Rocket,
  Gift,
  Bell,
  CalendarX,
  ExternalLink,
  Target,
  TrendingUp,
  FileText,
  Users2,
  DollarSign,
} from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useOnboardingProgress } from '../../hooks/useOnboardingProgress'
import { getTrialInfo } from '../../utils/trialUtils'
import { ChecklistItem } from '../../components/Onboarding/ChecklistItem'
import { ProgressBar } from '../../components/Onboarding/ProgressBar'
import { DaysLeftBadge } from '../../components/Onboarding/DaysLeftBadge'
import { CompletionCelebration } from '../../components/Onboarding/CompletionCelebration'

interface OnboardingStepData {
  id: string
  title: string
  description: string
  icon: any
  actionLabel: string
  actionRoute: string
}

interface OnboardingSectionData {
  title: string
  description: string
  steps: OnboardingStepData[]
}

export default function OnboardingTrial() {
  const { t } = useTranslation('common')
  const navigate = useNavigate()
  const { user } = useAuth()
  const { loading, toggleStep, calculateProgress, isStepCompleted } = useOnboardingProgress()
  const { daysLeft } = getTrialInfo(user?.created_at ?? null)

  const [expandedSections, setExpandedSections] = useState<Record<number, boolean>>({
    0: true,
    1: false,
    2: false,
    3: false,
    4: false,
    5: false,
    6: false,
  })

  const sections: OnboardingSectionData[] = [
    // Day 1 - Foundation (5 steps)
    {
      title: t('onboarding.sections.day1.title'),
      description: t('onboarding.sections.day1.description'),
      steps: [
        {
          id: 'complete-profile',
          title: t('onboarding.steps.completeProfile.title'),
          description: t('onboarding.steps.completeProfile.description'),
          icon: User,
          actionLabel: t('onboarding.steps.completeProfile.action'),
          actionRoute: '/app/perfil',
        },
        {
          id: 'add-team-member',
          title: t('onboarding.steps.addTeamMember.title'),
          description: t('onboarding.steps.addTeamMember.description'),
          icon: UserPlus,
          actionLabel: t('onboarding.steps.addTeamMember.action'),
          actionRoute: '/app/equipe',
        },
        {
          id: 'review-categories',
          title: t('onboarding.steps.reviewCategories.title'),
          description: t('onboarding.steps.reviewCategories.description'),
          icon: FolderOpen,
          actionLabel: t('onboarding.steps.reviewCategories.action'),
          actionRoute: '/app/servicos/categorias',
        },
        {
          id: 'add-services',
          title: t('onboarding.steps.addServices.title'),
          description: t('onboarding.steps.addServices.description'),
          icon: Scissors,
          actionLabel: t('onboarding.steps.addServices.action'),
          actionRoute: '/app/servicos',
        },
        {
          id: 'set-hours',
          title: t('onboarding.steps.setHours.title'),
          description: t('onboarding.steps.setHours.description'),
          icon: Clock,
          actionLabel: t('onboarding.steps.setHours.action'),
          actionRoute: '/app/agenda/configurar',
        },
      ],
    },
    // Day 2 - Team & Data (5 steps)
    {
      title: t('onboarding.sections.day2.title'),
      description: t('onboarding.sections.day2.description'),
      steps: [
        {
          id: 'add-staff-shift',
          title: t('onboarding.steps.addStaffShift.title'),
          description: t('onboarding.steps.addStaffShift.description'),
          icon: Clock,
          actionLabel: t('onboarding.steps.addStaffShift.action'),
          actionRoute: '/app/agenda/configurar',
        },
        {
          id: 'add-clients',
          title: t('onboarding.steps.addClients.title'),
          description: t('onboarding.steps.addClients.description'),
          icon: Users,
          actionLabel: t('onboarding.steps.addClients.action'),
          actionRoute: '/app/clientes',
        },
        {
          id: 'add-client-birthdays',
          title: t('onboarding.steps.addClientBirthdays.title'),
          description: t('onboarding.steps.addClientBirthdays.description'),
          icon: Gift,
          actionLabel: t('onboarding.steps.addClientBirthdays.action'),
          actionRoute: '/app/clientes/aniversarios',
        },
        {
          id: 'add-products',
          title: t('onboarding.steps.addProducts.title'),
          description: t('onboarding.steps.addProducts.description'),
          icon: Package,
          actionLabel: t('onboarding.steps.addProducts.action'),
          actionRoute: '/app/produtos',
        },
        {
          id: 'register-purchase',
          title: t('onboarding.steps.registerPurchase.title'),
          description: t('onboarding.steps.registerPurchase.description'),
          icon: ShoppingCart,
          actionLabel: t('onboarding.steps.registerPurchase.action'),
          actionRoute: '/app/produtos',
        },
      ],
    },
    // Day 3 - Schedule & Operations (4 steps)
    {
      title: t('onboarding.sections.day3.title'),
      description: t('onboarding.sections.day3.description'),
      steps: [
        {
          id: 'create-appointments',
          title: t('onboarding.steps.createAppointments.title'),
          description: t('onboarding.steps.createAppointments.description'),
          icon: CalendarCheck,
          actionLabel: t('onboarding.steps.createAppointments.action'),
          actionRoute: '/app/agenda',
        },
        {
          id: 'view-agenda',
          title: t('onboarding.steps.viewAgenda.title'),
          description: t('onboarding.steps.viewAgenda.description'),
          icon: Calendar,
          actionLabel: t('onboarding.steps.viewAgenda.action'),
          actionRoute: '/app/agenda',
        },
        {
          id: 'block-staff-time',
          title: t('onboarding.steps.blockStaffTime.title'),
          description: t('onboarding.steps.blockStaffTime.description'),
          icon: CalendarX,
          actionLabel: t('onboarding.steps.blockStaffTime.action'),
          actionRoute: '/app/agenda/configurar',
        },
        {
          id: 'send-reminder',
          title: t('onboarding.steps.sendReminder.title'),
          description: t('onboarding.steps.sendReminder.description'),
          icon: Bell,
          actionLabel: t('onboarding.steps.sendReminder.action'),
          actionRoute: '/app/lembretes',
        },
      ],
    },
    // Day 4 - Financial Management (5 steps)
    {
      title: t('onboarding.sections.day4.title'),
      description: t('onboarding.sections.day4.description'),
      steps: [
        {
          id: 'create-sale',
          title: t('onboarding.steps.createSale.title'),
          description: t('onboarding.steps.createSale.description'),
          icon: ShoppingCart,
          actionLabel: t('onboarding.steps.createSale.action'),
          actionRoute: '/app/financeiro/receitas',
        },
        {
          id: 'finalize-sale-with-appointment',
          title: t('onboarding.steps.finalizeSaleWithAppointment.title'),
          description: t('onboarding.steps.finalizeSaleWithAppointment.description'),
          icon: FileText,
          actionLabel: t('onboarding.steps.finalizeSaleWithAppointment.action'),
          actionRoute: '/app/financeiro/receitas',
        },
        {
          id: 'add-expense',
          title: t('onboarding.steps.addExpense.title'),
          description: t('onboarding.steps.addExpense.description'),
          icon: TrendingDown,
          actionLabel: t('onboarding.steps.addExpense.action'),
          actionRoute: '/app/financeiro/despesas',
        },
        {
          id: 'create-fixed-costs',
          title: t('onboarding.steps.createFixedCosts.title'),
          description: t('onboarding.steps.createFixedCosts.description'),
          icon: DollarSign,
          actionLabel: t('onboarding.steps.createFixedCosts.action'),
          actionRoute: '/app/financeiro/custos-fixos',
        },
        {
          id: 'view-finance-report',
          title: t('onboarding.steps.viewFinanceReport.title'),
          description: t('onboarding.steps.viewFinanceReport.description'),
          icon: PieChart,
          actionLabel: t('onboarding.steps.viewFinanceReport.action'),
          actionRoute: '/app/relatorios',
        },
      ],
    },
    // Day 5 - Advanced Finance (4 steps)
    {
      title: t('onboarding.sections.day5.title'),
      description: t('onboarding.sections.day5.description'),
      steps: [
        {
          id: 'view-income-vs-expenses',
          title: t('onboarding.steps.viewIncomeVsExpenses.title'),
          description: t('onboarding.steps.viewIncomeVsExpenses.description'),
          icon: TrendingUp,
          actionLabel: t('onboarding.steps.viewIncomeVsExpenses.action'),
          actionRoute: '/app/relatorios',
        },
        {
          id: 'check-monthly-clients',
          title: t('onboarding.steps.checkMonthlyClients.title'),
          description: t('onboarding.steps.checkMonthlyClients.description'),
          icon: Users2,
          actionLabel: t('onboarding.steps.checkMonthlyClients.action'),
          actionRoute: '/app/financeiro/mensalistas',
        },
        {
          id: 'setup-commissions',
          title: t('onboarding.steps.setupCommissions.title'),
          description: t('onboarding.steps.setupCommissions.description'),
          icon: Percent,
          actionLabel: t('onboarding.steps.setupCommissions.action'),
          actionRoute: '/app/equipe',
        },
        {
          id: 'view-birthdays',
          title: t('onboarding.steps.viewBirthdays.title'),
          description: t('onboarding.steps.viewBirthdays.description'),
          icon: Gift,
          actionLabel: t('onboarding.steps.viewBirthdays.action'),
          actionRoute: '/app/clientes/aniversarios',
        },
      ],
    },
    // Day 6 - Premium Features (4 steps)
    {
      title: t('onboarding.sections.day6.title'),
      description: t('onboarding.sections.day6.description'),
      steps: [
        {
          id: 'generate-staff-portal',
          title: t('onboarding.steps.generateStaffPortal.title'),
          description: t('onboarding.steps.generateStaffPortal.description'),
          icon: ExternalLink,
          actionLabel: t('onboarding.steps.generateStaffPortal.action'),
          actionRoute: '/app/equipe',
        },
        {
          id: 'test-public-booking',
          title: t('onboarding.steps.testPublicBooking.title'),
          description: t('onboarding.steps.testPublicBooking.description'),
          icon: LinkIcon,
          actionLabel: t('onboarding.steps.testPublicBooking.action'),
          actionRoute: '/app/configuracoes',
        },
        {
          id: 'set-business-goal',
          title: t('onboarding.steps.setBusinessGoal.title'),
          description: t('onboarding.steps.setBusinessGoal.description'),
          icon: Target,
          actionLabel: t('onboarding.steps.setBusinessGoal.action'),
          actionRoute: '/app/configuracoes',
        },
        {
          id: 'explore-dashboard',
          title: t('onboarding.steps.exploreDashboard.title'),
          description: t('onboarding.steps.exploreDashboard.description'),
          icon: BarChart3,
          actionLabel: t('onboarding.steps.exploreDashboard.action'),
          actionRoute: '/app/dashboard',
        },
      ],
    },
    // Day 7 - Analysis & Optimization (4 steps)
    {
      title: t('onboarding.sections.day7.title'),
      description: t('onboarding.sections.day7.description'),
      steps: [
        {
          id: 'view-service-profit',
          title: t('onboarding.steps.viewServiceProfit.title'),
          description: t('onboarding.steps.viewServiceProfit.description'),
          icon: PieChart,
          actionLabel: t('onboarding.steps.viewServiceProfit.action'),
          actionRoute: '/app/relatorios',
        },
        {
          id: 'view-hourly-profitability',
          title: t('onboarding.steps.viewHourlyProfitability.title'),
          description: t('onboarding.steps.viewHourlyProfitability.description'),
          icon: TrendingUp,
          actionLabel: t('onboarding.steps.viewHourlyProfitability.action'),
          actionRoute: '/app/relatorios',
        },
        {
          id: 'analyze-staff-performance',
          title: t('onboarding.steps.analyzeStaffPerformance.title'),
          description: t('onboarding.steps.analyzeStaffPerformance.description'),
          icon: Users2,
          actionLabel: t('onboarding.steps.analyzeStaffPerformance.action'),
          actionRoute: '/app/relatorios',
        },
        {
          id: 'review-goal-progress',
          title: t('onboarding.steps.reviewGoalProgress.title'),
          description: t('onboarding.steps.reviewGoalProgress.description'),
          icon: Target,
          actionLabel: t('onboarding.steps.reviewGoalProgress.action'),
          actionRoute: '/app/dashboard',
        },
      ],
    },
  ]

  const totalSteps = sections.reduce((sum, section) => sum + section.steps.length, 0)
  const progressPercentage = calculateProgress(totalSteps)

  const toggleSection = (index: number) => {
    setExpandedSections((prev) => ({
      ...prev,
      [index]: !prev[index],
    }))
  }

  const handleAction = (route: string) => {
    navigate(route)
  }

  const handleSubscribe = () => {
    navigate('/app/perfil')
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-lime-600"></div>
      </div>
    )
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="bg-gradient-to-r from-lime-400 via-lime-500 to-green-500 rounded-xl shadow-lg p-4 sm:p-8 mb-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="bg-white rounded-full p-3">
              <Rocket className="w-8 h-8 text-lime-600" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white">
                {t('onboarding.title')}
              </h1>
              <p className="text-sm sm:text-base text-lime-50 mt-1">
                {t('onboarding.subtitle')}
              </p>
            </div>
          </div>
          <div className="flex-shrink-0">
            <DaysLeftBadge daysLeft={daysLeft} size="large" />
          </div>
        </div>

        <ProgressBar percentage={progressPercentage} />
      </div>

      {progressPercentage === 100 && (
        <div className="mb-8">
          <CompletionCelebration onSubscribe={handleSubscribe} />
        </div>
      )}

      <div className="space-y-6">
        {sections.map((section, sectionIndex) => (
          <div
            key={sectionIndex}
            className="bg-white rounded-xl shadow-md overflow-hidden border border-gray-200"
          >
            <button
              onClick={() => toggleSection(sectionIndex)}
              className="w-full px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition-colors"
            >
              <div className="text-left">
                <h2 className="text-lg font-bold text-gray-900">{section.title}</h2>
                <p className="text-sm text-gray-600 mt-1">{section.description}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold text-lime-600">
                  {section.steps.filter((step) => isStepCompleted(step.id)).length}/
                  {section.steps.length}
                </span>
                {expandedSections[sectionIndex] ? (
                  <ChevronUp className="w-5 h-5 text-gray-400" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400" />
                )}
              </div>
            </button>

            {expandedSections[sectionIndex] && (
              <div className="px-6 pb-6 space-y-3">
                {section.steps.map((step) => (
                  <ChecklistItem
                    key={step.id}
                    id={step.id}
                    title={step.title}
                    description={step.description}
                    icon={step.icon}
                    completed={isStepCompleted(step.id)}
                    onToggle={toggleStep}
                    onAction={() => handleAction(step.actionRoute)}
                    actionLabel={step.actionLabel}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="mt-8 p-6 bg-lime-50 rounded-lg border border-lime-200">
        <p className="text-sm text-gray-700 text-center">
          {t('onboarding.footer')}
        </p>
      </div>
    </div>
  )
}
