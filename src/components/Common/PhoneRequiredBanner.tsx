import React, { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { Phone, X } from 'lucide-react'
import { useAuth } from '../../contexts/AuthContext'

const DISMISS_KEY = 'phone_banner_dismissed'
const DISMISS_DURATION = 24 * 60 * 60 * 1000

export const PhoneRequiredBanner: React.FC = () => {
  const { t } = useTranslation('common')
  const { profile } = useAuth()
  const navigate = useNavigate()
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    if (!profile || profile.phone) {
      setIsVisible(false)
      return
    }

    const dismissedAt = localStorage.getItem(DISMISS_KEY)
    if (dismissedAt) {
      const dismissedTime = parseInt(dismissedAt, 10)
      const now = Date.now()
      if (now - dismissedTime < DISMISS_DURATION) {
        setIsVisible(false)
        return
      }
    }

    setIsVisible(true)
  }, [profile])

  const handleDismiss = () => {
    localStorage.setItem(DISMISS_KEY, Date.now().toString())
    setIsVisible(false)
  }

  const handleAddPhone = () => {
    navigate('/app/perfil')
    // Scroll to top after navigation
    setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }, 100)
  }

  if (!isVisible) return null

  return (
    <div className="bg-gradient-to-r from-yellow-400 to-orange-400 border-b border-yellow-500 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3 flex-1">
            <div className="flex-shrink-0">
              <Phone className="h-6 w-6 text-white" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-white">
                {t('profile.phoneRequiredMessage')}
              </p>
            </div>
          </div>
          <div className="flex items-center space-x-3 ml-4">
            <button
              onClick={handleAddPhone}
              className="px-4 py-2 bg-white text-orange-600 font-medium text-sm rounded-lg hover:bg-gray-50 transition-colors shadow-sm"
            >
              Adicionar Telefone
            </button>
            <button
              onClick={handleDismiss}
              className="p-1 hover:bg-yellow-500 rounded-md transition-colors"
              aria-label="Fechar"
            >
              <X className="h-5 w-5 text-white" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
