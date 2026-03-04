import React, { useState, useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Sidebar } from './Sidebar'
import { Header } from './Header'
import { PhoneRequiredBanner } from '../Common/PhoneRequiredBanner'
import { useFullscreen } from '../../contexts/FullscreenContext'
import { useAuth } from '../../contexts/AuthContext'
import { useHeaderFix } from '../../hooks/useHeaderFix'

export const Layout: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { isFullscreen } = useFullscreen()
  const { user } = useAuth()
  const location = useLocation()

  // Monitor and fix header disappearing on iOS PWA
  useHeaderFix()

  const isAgendaRoute = location.pathname.startsWith('/app/agenda')
  const shouldHideNavigation = isFullscreen && isAgendaRoute

  // Add app-layout class to body for PWA-specific styles
  useEffect(() => {
    document.body.classList.add('app-layout')
    return () => {
      document.body.classList.remove('app-layout')
    }
  }, [])

  // Force scroll to top when user changes (login/logout) to reset header position
  useEffect(() => {
    if (user) {
      // Small delay to ensure DOM is ready
      setTimeout(() => {
        window.scrollTo(0, 0)
      }, 100)
    }
  }, [user?.id])

  return (
    <div className="flex h-screen bg-gray-50">
      {!shouldHideNavigation && (
        <Sidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />
      )}

      <div className="flex-1 flex flex-col overflow-hidden lg:ml-0">
        {!shouldHideNavigation && (
          <Header key={user?.id || 'no-user'} onMenuClick={() => setSidebarOpen(true)} />
        )}

        {!shouldHideNavigation && <PhoneRequiredBanner />}

        <main
          className={`flex-1 overflow-auto ${
            shouldHideNavigation ? 'p-2' : 'p-6'
          }`}
          style={{
            touchAction: 'pan-y',
            overscrollBehavior: 'contain',
            paddingBottom: shouldHideNavigation ? 'max(0.5rem, env(safe-area-inset-bottom))' : 'max(1.5rem, calc(1.5rem + env(safe-area-inset-bottom)))'
          }}
        >
          <div className={shouldHideNavigation ? '' : ''}>
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}