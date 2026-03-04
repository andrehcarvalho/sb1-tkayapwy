import React, { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Clock, Globe, Settings, AlertCircle, Maximize2, Minimize2, CheckCircle } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { useFullscreen } from '../../contexts/FullscreenContext'
import { supabase } from '../../lib/supabase'
import { ViewToggle } from '../../components/Agenda/ViewToggle'
import { MoreOptionsDropdown } from '../../components/Agenda/MoreOptionsDropdown'
import { useAgendaNotifications } from '../../hooks/useAgendaNotifications'

export const Agenda: React.FC = () => {
  const { t } = useTranslation('common')
  const { user } = useAuth()
  const { isFullscreen, toggleFullscreen, exitFullscreen } = useFullscreen()
  const location = useLocation()
  const navigate = useNavigate()
  const [activeStaffCount, setActiveStaffCount] = useState<number>(0)
  const [defaultTab, setDefaultTab] = useState<string>('overview')
  const [loadingStaffCount, setLoadingStaffCount] = useState(true)
  const { counts: agendaCounts } = useAgendaNotifications()

  // Fetch active staff count to determine default view
  React.useEffect(() => {
    const fetchActiveStaffCount = async () => {
      if (!user) return

      try {
        const { data, error } = await supabase
          .from('staff')
          .select('id')
          .eq('user_id', user.id)
          .eq('ativo', true)

        if (error) throw error

        const count = data?.length || 0
        setActiveStaffCount(count)
        
        // Determine default tab based on staff count
        const defaultView = count > 1 ? 'dia' : 'semana'
        setDefaultTab(defaultView)
        
        // Auto-navigate to default tab if we're on the base agenda route
        if (location.pathname === '/app/agenda') {
          navigate(`/app/agenda/${defaultView}`, { replace: true })
        }
      } catch (error: any) {
        console.error('Erro ao buscar profissionais ativos:', error)
        setDefaultTab('semana') // Fallback to weekly view
      } finally {
        setLoadingStaffCount(false)
      }
    }

    fetchActiveStaffCount()
  }, [user, location.pathname, navigate])

  const getActiveTab = () => {
    const path = location.pathname
    if (path.includes('/agenda/dia')) return 'dia'
    if (path.includes('/agenda/semana')) return 'semana'
    if (path.includes('/agenda/pendentes-passado')) return 'pendentes-passado'
    if (path.includes('/agenda/pendentes-hoje')) return 'pendentes-hoje'
    if (path.includes('/agenda/pendentes')) return 'aguardando-aprovacao'
    if (path.includes('/agenda/online')) return 'online'
    if (path.includes('/agenda/configurar')) return 'configurar'
    return defaultTab
  }

  React.useEffect(() => {
    const currentTab = getActiveTab()
    if (currentTab !== 'dia' && currentTab !== 'semana' && isFullscreen) {
      exitFullscreen()
    }
  }, [location.pathname, isFullscreen, exitFullscreen])

  const activeTab = getActiveTab()

  const moreOptions = [
    {
      id: 'aguardando-aprovacao',
      name: t('agenda.tabs.awaitingApproval'),
      icon: CheckCircle,
      path: '/app/agenda/pendentes'
    },
    {
      id: 'pendentes-hoje',
      name: t('agenda.tabs.todayPending'),
      icon: Clock,
      path: '/app/agenda/pendentes-hoje'
    },
    {
      id: 'pendentes-passado',
      name: t('agenda.tabs.pendingPast'),
      icon: AlertCircle,
      path: '/app/agenda/pendentes-passado'
    },
    {
      id: 'online',
      name: t('agenda.tabs.online'),
      icon: Globe,
      path: '/app/agenda/online'
    },
    {
      id: 'configurar',
      name: t('agenda.tabs.configure'),
      icon: Settings,
      path: '/app/agenda/configurar'
    }
  ]

  const handleTabChange = (tabPath: string) => {
    const isDayOrWeek = tabPath.includes('/dia') || tabPath.includes('/semana')
    if (!isDayOrWeek && isFullscreen) {
      exitFullscreen()
    }
    navigate(tabPath)
  }

  const handleViewChange = (view: 'dia' | 'semana') => {
    navigate(`/app/agenda/${view}`)
  }

  if (loadingStaffCount) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{t('agenda.title')}</h1>
          <p className="mt-2 text-gray-600">{t('agenda.subtitle')}</p>
        </div>
        <div className="flex items-center justify-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
          <span className="ml-3 text-gray-600">{t('actions.loading')}...</span>
        </div>
      </div>
    )
  }

  const isDayOrWeekActive = activeTab === 'dia' || activeTab === 'semana'

  return (
    <div className="space-y-6">
      {!isFullscreen && (
        <div>
          <h1 className="text-3xl font-bold text-gray-900">{t('agenda.title')}</h1>
          <p className="mt-2 text-gray-600">{t('agenda.subtitle')}</p>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-2 sm:p-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <ViewToggle
              activeView={activeTab === 'dia' || activeTab === 'semana' ? activeTab : 'dia'}
              onViewChange={handleViewChange}
              dayLabel={t('agenda.tabs.day')}
              weekLabel={t('agenda.tabs.week')}
            />

            {!isFullscreen && (
              <MoreOptionsDropdown
                activeTab={activeTab}
                onOptionSelect={handleTabChange}
                options={moreOptions}
                moreLabel={t('agenda.tabs.more')}
                notificationCounts={{
                  'aguardando-aprovacao': agendaCounts.awaitingApproval,
                  'pendentes-hoje': agendaCounts.todayPending,
                  'pendentes-passado': agendaCounts.pastPending
                }}
              />
            )}
          </div>

          {isDayOrWeekActive && (
            <button
              onClick={toggleFullscreen}
              className={`flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 text-sm font-medium rounded-lg transition-colors ${
                isFullscreen
                  ? 'bg-green-100 text-green-700 shadow-sm hover:bg-green-200'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 border border-gray-300'
              }`}
              title={isFullscreen ? 'Sair do Modo Tela Cheia (ESC)' : 'Ativar Modo Tela Cheia'}
              aria-label={isFullscreen ? 'Sair do Modo Tela Cheia' : 'Ativar Modo Tela Cheia'}
            >
              {isFullscreen ? (
                <>
                  <Minimize2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Sair Tela Cheia</span>
                </>
              ) : (
                <>
                  <Maximize2 className="h-4 w-4" />
                  <span className="hidden sm:inline">Modo Tela Cheia</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      <Outlet />
    </div>
  )
}