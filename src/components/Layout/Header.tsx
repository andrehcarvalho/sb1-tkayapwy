import React from 'react'
import { useTranslation } from 'react-i18next'
import { Menu, LogOut, User } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'
import { Button } from '../ui/Button'
import { SubscriptionStatus } from '../Stripe/SubscriptionStatus'

interface HeaderProps {
  onMenuClick: () => void
}

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { t } = useTranslation('common')
  const { user, profile, signOut } = useAuth()

  const handleSignOut = async () => {
    try {
      await signOut()
    } catch (error) {
      console.error('Error signing out:', error)
    }
  }

  return (
    <header
      className="sticky top-0 z-50 bg-white shadow-sm border-b border-gray-200 px-3 sm:px-4 py-3"
      style={{
        paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
        transform: 'translate3d(0,0,0)',
        WebkitTransform: 'translate3d(0,0,0)',
        willChange: 'transform',
        backfaceVisibility: 'hidden',
        WebkitBackfaceVisibility: 'hidden',
        minHeight: '60px',
        isolation: 'isolate'
      }}
    >
      <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
        <div className="flex items-center min-w-0">
          <button
            onClick={onMenuClick}
            className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 lg:hidden flex-shrink-0"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 xl:gap-4 flex-wrap sm:flex-nowrap min-w-0">
          <div className="flex items-center gap-2 text-sm text-gray-700 min-w-0 max-w-[250px] sm:max-w-md">
            <User className="h-4 w-4 flex-shrink-0" />
            <span className="truncate" title={profile?.business_name || user?.email}>
              {profile?.business_name || user?.email}
            </span>
          </div>

          <SubscriptionStatus />

          <Button
            variant="outline"
            size="sm"
            onClick={handleSignOut}
            className="flex items-center gap-2 flex-shrink-0"
          >
            <LogOut className="h-4 w-4" />
            <span className="hidden sm:inline">{t('actions.logout', 'Sair')}</span>
          </Button>
        </div>
      </div>
    </header>
  )
}