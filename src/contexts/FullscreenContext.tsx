import React, { createContext, useContext, useState, useEffect } from 'react'

interface FullscreenContextType {
  isFullscreen: boolean
  toggleFullscreen: () => void
  exitFullscreen: () => void
}

const FullscreenContext = createContext<FullscreenContextType | undefined>(undefined)

const FULLSCREEN_STORAGE_KEY = 'agenda_fullscreen_mode'

export const FullscreenProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() => {
    const saved = localStorage.getItem(FULLSCREEN_STORAGE_KEY)
    return saved === 'true'
  })

  useEffect(() => {
    localStorage.setItem(FULLSCREEN_STORAGE_KEY, String(isFullscreen))
  }, [isFullscreen])

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false)
      }
    }

    window.addEventListener('keydown', handleEscape)
    return () => window.removeEventListener('keydown', handleEscape)
  }, [isFullscreen])

  const toggleFullscreen = () => {
    setIsFullscreen(prev => !prev)
  }

  const exitFullscreen = () => {
    setIsFullscreen(false)
  }

  return (
    <FullscreenContext.Provider value={{ isFullscreen, toggleFullscreen, exitFullscreen }}>
      {children}
    </FullscreenContext.Provider>
  )
}

export const useFullscreen = () => {
  const context = useContext(FullscreenContext)
  if (context === undefined) {
    throw new Error('useFullscreen must be used within a FullscreenProvider')
  }
  return context
}
