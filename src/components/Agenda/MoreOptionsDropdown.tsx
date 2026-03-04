import React, { useState, useRef, useEffect } from 'react'
import { Clock, AlertCircle, Globe, Settings, ChevronDown } from 'lucide-react'
import { NotificationBadge } from '../ui/NotificationBadge'

interface MoreOption {
  id: string
  name: string
  icon: React.ComponentType<{ className?: string }>
  path: string
}

interface MoreOptionsDropdownProps {
  activeTab: string
  onOptionSelect: (path: string) => void
  options: MoreOption[]
  moreLabel: string
  notificationCounts?: {
    [key: string]: number
  }
}

export const MoreOptionsDropdown: React.FC<MoreOptionsDropdownProps> = ({
  activeTab,
  onOptionSelect,
  options,
  moreLabel,
  notificationCounts = {}
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  const isAnyOptionActive = options.some(option => activeTab === option.id)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  const handleOptionClick = (path: string) => {
    onOptionSelect(path)
    setIsOpen(false)
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-2.5 text-sm font-medium rounded-lg transition-colors border ${
          isAnyOptionActive
            ? 'bg-blue-50 text-blue-700 border-blue-200'
            : 'text-gray-600 hover:text-gray-900 hover:bg-gray-50 border-gray-300'
        }`}
        aria-label={moreLabel}
        aria-expanded={isOpen}
      >
        <span>{moreLabel}</span>
        <ChevronDown
          className={`h-4 w-4 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          {options.map((option) => {
            const badgeCount = notificationCounts[option.id] || 0

            return (
              <button
                key={option.id}
                onClick={() => handleOptionClick(option.path)}
                className={`w-full flex items-center justify-between gap-3 px-4 py-2.5 text-sm transition-colors ${
                  activeTab === option.id
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-gray-700 hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <option.icon className="h-4 w-4 flex-shrink-0" />
                  <span className="text-left">{option.name}</span>
                </div>
                {badgeCount > 0 && (
                  <NotificationBadge count={badgeCount} size="medium" />
                )}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}
