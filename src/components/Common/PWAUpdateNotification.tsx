import React, { useState, useEffect } from 'react'
import { RefreshCw, X } from 'lucide-react'

interface PWAUpdateNotificationProps {
  onUpdate: () => void
}

export const PWAUpdateNotification: React.FC<PWAUpdateNotificationProps> = ({ onUpdate }) => {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const handleNewContent = () => {
      console.log('[PWAUpdate] New content available, showing notification')
      setShow(true)
    }

    window.addEventListener('pwa-update-available', handleNewContent)

    return () => {
      window.removeEventListener('pwa-update-available', handleNewContent)
    }
  }, [])

  const handleUpdate = () => {
    console.log('[PWAUpdate] User clicked update button')
    onUpdate()
    setShow(false)
  }

  const handleDismiss = () => {
    console.log('[PWAUpdate] User dismissed notification')
    setShow(false)
  }

  if (!show) return null

  return (
    <div className="fixed bottom-4 left-4 right-4 md:left-auto md:right-4 md:max-w-md z-50 animate-slide-up">
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow-2xl border-2 border-blue-500 overflow-hidden">
        <div className="p-4">
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0">
              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                <RefreshCw className="w-5 h-5 text-blue-600 dark:text-blue-400" />
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white mb-1">
                Nova versão disponível
              </h3>
              <p className="text-sm text-gray-600 dark:text-gray-300 mb-3">
                Uma atualização do Kllino está pronta. Atualize agora para ter acesso às últimas funcionalidades e melhorias.
              </p>

              <div className="flex gap-2">
                <button
                  onClick={handleUpdate}
                  className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-4 py-2 rounded-lg transition-colors duration-200 flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  Atualizar agora
                </button>
                <button
                  onClick={handleDismiss}
                  className="px-3 py-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors duration-200"
                  aria-label="Fechar"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500 animate-pulse"></div>
      </div>
    </div>
  )
}
