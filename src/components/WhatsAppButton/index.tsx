import React, { useState, useEffect } from 'react'
import { MessageCircle, X } from 'lucide-react'
import { openWhatsApp } from '../../utils/linkUtils'

interface WhatsAppButtonProps {
  phoneNumber: string
  message?: string
  showNotification?: boolean
  notificationDelay?: number
}

export const WhatsAppButton: React.FC<WhatsAppButtonProps> = ({
  phoneNumber,
  message = 'Olá! Gostaria de saber mais sobre o Kllino.',
  showNotification = true,
  notificationDelay = 3000
}) => {
  const [showPopup, setShowPopup] = useState(false)
  const [isHovered, setIsHovered] = useState(false)
  const [hasClosedPopup, setHasClosedPopup] = useState(false)

  useEffect(() => {
    if (showNotification && !hasClosedPopup) {
      const timer = setTimeout(() => {
        setShowPopup(true)
      }, notificationDelay)

      return () => clearTimeout(timer)
    }
  }, [showNotification, notificationDelay, hasClosedPopup])

  const handleWhatsAppClick = () => {
    openWhatsApp(phoneNumber, message)
  }

  const handleClosePopup = (e: React.MouseEvent) => {
    e.stopPropagation()
    setShowPopup(false)
    setHasClosedPopup(true)
  }

  const buttonClasses = [
    'bg-green-500 hover:bg-green-600',
    'text-white rounded-full p-4',
    'shadow-2xl',
    'transition-all duration-300',
    'group',
    isHovered ? 'scale-110 shadow-green-500/50' : 'scale-100',
    showPopup ? 'animate-bounce-slow' : ''
  ].join(' ')

  const iconClasses = [
    'h-7 w-7 transition-transform duration-300',
    isHovered ? 'rotate-12' : ''
  ].join(' ')

  return (
    <div className="fixed bottom-6 right-6 z-50 flex items-end gap-3">
      {showPopup && (
        <div 
          className="bg-white rounded-lg shadow-2xl p-4 max-w-xs animate-slide-in-right cursor-pointer hover:shadow-xl transition-shadow"
          onClick={handleWhatsAppClick}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <p className="font-semibold text-gray-900 mb-1">Olá! 👋</p>
              <p className="text-sm text-gray-600">Como podemos te ajudar?</p>
            </div>
            <button
              onClick={handleClosePopup}
              className="text-gray-400 hover:text-gray-600 transition-colors flex-shrink-0"
              aria-label="Fechar notificação"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          
          <div className="absolute -right-2 bottom-6 w-4 h-4 bg-white transform rotate-45 shadow-lg"></div>
        </div>
      )}

      <button
        onClick={handleWhatsAppClick}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        className={buttonClasses}
        aria-label="Abrir WhatsApp"
      >
        <MessageCircle 
          className={iconClasses}
          strokeWidth={2.5}
        />
        
        <span className="absolute inset-0 rounded-full bg-green-400 opacity-0 group-hover:opacity-20 group-hover:scale-150 transition-all duration-500"></span>
      </button>

      <style>{`
        @keyframes slide-in-right {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
        
        @keyframes bounce-slow {
          0%, 100% {
            transform: translateY(0);
          }
          50% {
            transform: translateY(-10px);
          }
        }
        
        .animate-slide-in-right {
          animation: slide-in-right 0.5s ease-out;
        }
        
        .animate-bounce-slow {
          animation: bounce-slow 2s ease-in-out infinite;
        }
      `}</style>
    </div>
  )
}
