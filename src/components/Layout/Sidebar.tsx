import React from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import {
  LayoutDashboard,
  Calendar,
  Users,
  UserCheck,
  Package,
  Scissors as ServicesIcon,
  ShoppingCart,
  Wallet,
  ArrowDownCircle,
  ArrowUpCircle,
  Receipt,
  BarChart3,
  Settings,
  User,
  ChevronDown,
  ChevronUp,
  Percent,
  CreditCard,
  Rocket,
  MessageCircle,
  Cake,
  Shield,
  Image,
  Zap
} from 'lucide-react'
import { APP_NAME } from '../../config/app'
import { useShowOnboarding } from '../../hooks/useShowOnboarding'
import { useAuth } from '../../contexts/AuthContext'
import { getTrialInfo } from '../../utils/trialUtils'
import { DaysLeftBadge } from '../Onboarding/DaysLeftBadge'
import { NotificationBadge } from '../ui/NotificationBadge'
import { useAgendaNotifications } from '../../hooks/useAgendaNotifications'
import { useReminderNotifications } from '../../hooks/useReminderNotifications'
import { useFinanceNotifications } from '../../hooks/useFinanceNotifications'
import { useBirthdayNotifications } from '../../hooks/useBirthdayNotifications'

interface SidebarProps {
  isOpen: boolean
  onClose: () => void
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose }) => {
  const { t } = useTranslation('common')
  const location = useLocation()
  const { user, profile } = useAuth()
  const { showOnboarding } = useShowOnboarding()
  const { daysLeft } = getTrialInfo(user?.created_at ?? null)
  const { counts: agendaCounts } = useAgendaNotifications()
  const { counts: reminderCounts } = useReminderNotifications()
  const { counts: financeCounts } = useFinanceNotifications()
  const { counts: birthdayCounts } = useBirthdayNotifications()
  const [expandedClients, setExpandedClients] = React.useState(false)
  const [expandedProducts, setExpandedProducts] = React.useState(false)
  const [expandedFinance, setExpandedFinance] = React.useState(false)
  const [expandedAdmin, setExpandedAdmin] = React.useState(false)

  // Auto-expand Products submenu when on products page
  React.useEffect(() => {
    if (location.pathname === '/app/produtos') {
      setExpandedProducts(true)
    }
  }, [location.pathname])

  // Auto-expand Finance submenu when on finance pages
  React.useEffect(() => {
    if (location.pathname.startsWith('/app/financeiro/') || location.pathname === '/app/custos-fixos') {
      setExpandedFinance(true)
    }
  }, [location.pathname])

  // Auto-expand Clients submenu when on clients or birthdays page
  React.useEffect(() => {
    if (location.pathname === '/app/clientes' || location.pathname === '/app/clientes/aniversarios') {
      setExpandedClients(true)
    }
  }, [location.pathname])

  // Auto-expand Admin submenu when on admin pages
  React.useEffect(() => {
    if (location.pathname.startsWith('/app/admin/')) {
      setExpandedAdmin(true)
    }
  }, [location.pathname])

  const navigation = [
    { name: t('nav.dashboard'), href: '/app/dashboard', icon: LayoutDashboard },
    { name: t('nav.agenda'), href: '/app/agenda', icon: Calendar },
    { name: 'Lembretes WhatsApp', href: '/app/lembretes', icon: MessageCircle },
    { name: 'Ações Inteligentes', href: '/app/acoes-inteligentes', icon: Zap },
    {
      name: t('nav.clients'),
      icon: Users,
      children: [
        { name: 'Todos os Clientes', href: '/app/clientes', icon: Users },
        { name: 'Aniversários', href: '/app/clientes/aniversarios', icon: Cake }
      ]
    },
    { name: t('nav.team'), href: '/app/equipe', icon: UserCheck },
    {
      name: t('nav.products'),
      icon: Package,
      children: [
        { name: t('products.internalProducts'), href: '/app/produtos?type=internal', icon: Package },
        { name: t('products.resaleProducts'), href: '/app/produtos?type=resale', icon: Package }
      ]
    },
    { name: t('nav.services'), href: '/app/servicos', icon: ServicesIcon },
    { name: t('nav.sales'), href: '/app/vendas', icon: ShoppingCart },
    {
      name: t('finance.title'),
      icon: Wallet,
      children: [
        { name: t('finance.receivables'), href: '/app/financeiro/receitas', icon: ArrowDownCircle },
        { name: t('finance.payables'), href: '/app/financeiro/despesas', icon: ArrowUpCircle },
        { name: t('finance.fixedCosts'), href: '/app/financeiro/custos-fixos', icon: Receipt },
        { name: t('finance.commissions', 'Comissões'), href: '/app/financeiro/comissoes', icon: Percent },
        { name: 'Mensalistas', href: '/app/financeiro/mensalistas', icon: CreditCard }
      ]
    },
    { name: t('nav.reports'), href: '/app/relatorios', icon: BarChart3 },
    { name: t('nav.profile'), href: '/app/perfil', icon: User },
    { name: 'Suporte', href: 'https://wa.me/5515976078524', icon: MessageCircle, isExternal: true },
  ]

  const adminNavigation = profile?.is_admin ? [
    {
      name: 'Admin',
      icon: Shield,
      isAdmin: true,
      children: [
        { name: 'Usuários', href: '/app/admin/usuarios', icon: Users },
        { name: 'Marketing Assets', href: '/app/admin/marketing-assets', icon: Image }
      ]
    }
  ] : []

  const onboardingItem = showOnboarding ? {
    name: t('nav.onboarding'),
    href: '/app/primeiros-passos',
    icon: Rocket,
    isOnboarding: true
  } : null

  // Helper function to check if a products submenu item is active
  const isProductsSubmenuActive = (href: string) => {
    if (location.pathname !== '/app/produtos') return false

    const searchParams = new URLSearchParams(location.search)
    const currentType = searchParams.get('type') || 'internal'

    if (href.includes('type=internal')) {
      return currentType === 'internal'
    }
    if (href.includes('type=resale')) {
      return currentType === 'resale'
    }

    return false
  }

  // Helper function to check if a finance submenu item is active
  const isFinanceSubmenuActive = (href: string) => {
    return location.pathname === href ||
           (href === '/app/financeiro/custos-fixos' && location.pathname === '/app/custos-fixos')
  }

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-[35] lg:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <div className={`
        fixed inset-y-0 left-0 z-40 w-64 bg-white shadow-lg transform transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-0 flex flex-col
        ${isOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Fixed Header */}
        <div className="flex items-center justify-center h-14 sm:h-16 px-3 sm:px-4 bg-gray-100 flex-shrink-0 border-b border-gray-200">
          <div className="flex items-center gap-2">
            <img
              src="/icons/Kllino_logo_oficial.png"
              alt={APP_NAME}
              className="h-7 w-7 sm:h-8 sm:w-8 flex-shrink-0"
            />
            <span className="text-lg sm:text-xl font-bold text-gray-900 truncate">{APP_NAME}</span>
          </div>
        </div>

        {/* Scrollable Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 sm:py-6 scrollbar-thin">
          <ul className="space-y-1.5 sm:space-y-2 pb-4">
            {[...navigation, ...adminNavigation, onboardingItem].filter(Boolean).map((item) => {
              if (!item) return null

              // Determine stable key
              const itemKey = item.children
                ? (item.name === t('nav.products') ? 'products' :
                   item.name === t('finance.title') ? 'finance' :
                   item.name === t('nav.clients') ? 'clients' :
                   item.name === 'Admin' ? 'admin' : item.name)
                : item.href

              return (
              <li key={itemKey}>
                {item.children ? (
                  // Parent item with submenu
                  <div>
                    <button
                      onClick={() => {
                        if (item.name === t('nav.products')) {
                          setExpandedProducts(!expandedProducts)
                        } else if (item.name === t('finance.title')) {
                          setExpandedFinance(!expandedFinance)
                        } else if (item.name === t('nav.clients')) {
                          setExpandedClients(!expandedClients)
                        } else if (item.name === 'Admin') {
                          setExpandedAdmin(!expandedAdmin)
                        }
                      }}
                      className={`group flex items-center justify-between w-full px-3 py-2 text-sm font-medium rounded-lg transition-colors min-w-0 ${
                        (item as any).isAdmin
                          ? 'text-yellow-700 hover:bg-yellow-50 border border-yellow-200'
                          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <item.icon className="h-5 w-5 flex-shrink-0" />
                        <span className="truncate">{item.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {item.name === t('finance.title') && financeCounts.totalFinance > 0 && (
                          <NotificationBadge count={financeCounts.totalFinance} size="small" />
                        )}
                        {item.name === t('nav.clients') && birthdayCounts.total > 0 && (
                          <NotificationBadge count={birthdayCounts.total} size="small" />
                        )}
                        {(item.name === t('nav.products') ? expandedProducts :
                          item.name === t('finance.title') ? expandedFinance :
                          item.name === t('nav.clients') ? expandedClients :
                          item.name === 'Admin' ? expandedAdmin :
                          false) ? (
                          <ChevronUp className="h-4 w-4 flex-shrink-0" />
                        ) : (
                          <ChevronDown className="h-4 w-4 flex-shrink-0" />
                        )}
                      </div>
                    </button>

                    {/* Submenu */}
                    {(item.name === t('nav.products') ? expandedProducts :
                      item.name === t('finance.title') ? expandedFinance :
                      item.name === t('nav.clients') ? expandedClients :
                      item.name === 'Admin' ? expandedAdmin :
                      false) && (
                      <ul className="mt-2 ml-4 space-y-1">
                        {item.children.map((child) => (
                          <li key={child.href}>
                            <NavLink
                              to={child.href!}
                              onClick={() => onClose()}
                              className={() => {
                                const isActive = item.name === t('nav.products')
                                  ? isProductsSubmenuActive(child.href!)
                                  : item.name === t('finance.title')
                                    ? isFinanceSubmenuActive(child.href!)
                                    : item.name === t('nav.clients')
                                      ? location.pathname === child.href
                                      : item.name === 'Admin'
                                        ? location.pathname === child.href
                                        : location.pathname === child.href

                                const isAdminSubmenu = (item as any).isAdmin

                                return `group flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                                  isActive
                                    ? isAdminSubmenu
                                      ? 'bg-yellow-100 text-yellow-800 border border-yellow-300'
                                      : 'bg-purple-100 text-purple-700'
                                    : isAdminSubmenu
                                      ? 'text-yellow-700 hover:bg-yellow-50 border border-yellow-200'
                                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                                }`
                              }}
                            >
                              <div className="flex items-center">
                                <child.icon className="mr-3 h-4 w-4" />
                                {child.name}
                              </div>
                              <div>
                                {item.name === t('finance.title') && (
                                  <>
                                    {child.href === '/app/financeiro/despesas' && financeCounts.totalExpenses > 0 && (
                                      <NotificationBadge count={financeCounts.totalExpenses} size="small" />
                                    )}
                                    {child.href === '/app/financeiro/custos-fixos' && financeCounts.totalFixedCosts > 0 && (
                                      <NotificationBadge count={financeCounts.totalFixedCosts} size="small" />
                                    )}
                                  </>
                                )}
                                {item.name === t('nav.clients') && child.href === '/app/clientes/aniversarios' && birthdayCounts.total > 0 && (
                                  <NotificationBadge count={birthdayCounts.total} size="small" />
                                )}
                              </div>
                            </NavLink>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ) : (item as any).isExternal ? (
                  // External link (WhatsApp Support)
                  <a
                    href={item.href!}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onClose()}
                    className="group flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors text-green-600 hover:bg-green-50 hover:text-green-700"
                  >
                    <item.icon className="mr-3 h-5 w-5" />
                    {item.name}
                  </a>
                ) : (item as any).isAdmin ? (
                  // Admin navigation item
                  <NavLink
                    to={item.href!}
                    onClick={() => onClose()}
                    className={({ isActive }) =>
                      `group flex items-center px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                        isActive
                          ? 'bg-yellow-100 text-yellow-800 border border-yellow-300'
                          : 'text-yellow-700 hover:bg-yellow-50 border border-yellow-200'
                      }`
                    }
                  >
                    <item.icon className="mr-3 h-5 w-5" />
                    {item.name}
                  </NavLink>
                ) : (
                  // Regular navigation item
                  <NavLink
                    to={item.href!}
                    onClick={() => onClose()}
                    className={({ isActive }) => {
                      const isOnboardingItem = (item as any).isOnboarding
                      if (isOnboardingItem) {
                        return `group flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                          isActive
                            ? 'bg-lime-100 text-lime-700'
                            : 'text-lime-600 hover:bg-lime-50 hover:text-lime-700'
                        }`
                      }
                      return `group flex items-center justify-between px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                        isActive
                          ? 'bg-purple-100 text-purple-700'
                          : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                      }`
                    }}
                  >
                    <div className="flex items-center">
                      <item.icon className="mr-3 h-5 w-5" />
                      {item.name}
                    </div>
                    <div className="flex items-center gap-2">
                      {item.name === t('nav.agenda') && agendaCounts.total > 0 && (
                        <NotificationBadge count={agendaCounts.total} size="small" />
                      )}
                      {item.name === 'Lembretes WhatsApp' && reminderCounts.count > 0 && (
                        <NotificationBadge count={reminderCounts.count} size="small" />
                      )}
                      {(item as any).isOnboarding && <DaysLeftBadge daysLeft={daysLeft} size="small" />}
                    </div>
                  </NavLink>
                )}
              </li>
            )
            })}
          </ul>
        </nav>
      </div>
    </>
  )
}