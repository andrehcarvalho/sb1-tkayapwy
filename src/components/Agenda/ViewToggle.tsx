import React from 'react'

interface ViewToggleProps {
  activeView: 'dia' | 'semana'
  onViewChange: (view: 'dia' | 'semana') => void
  dayLabel: string
  weekLabel: string
}

export const ViewToggle: React.FC<ViewToggleProps> = ({
  activeView,
  onViewChange,
  dayLabel,
  weekLabel
}) => {
  return (
    <div className="inline-flex bg-gray-100 rounded-lg p-1 gap-1">
      <button
        onClick={() => onViewChange('dia')}
        className={`flex items-center justify-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 text-sm font-medium rounded-md transition-all duration-200 ${
          activeView === 'dia'
            ? 'bg-white text-blue-700 shadow-sm'
            : 'text-gray-600 hover:text-gray-900'
        }`}
        aria-label={dayLabel}
        aria-pressed={activeView === 'dia'}
      >
        <span className="text-lg font-bold">D</span>
        <span className="hidden sm:inline">{dayLabel}</span>
      </button>

      <button
        onClick={() => onViewChange('semana')}
        className={`flex items-center justify-center gap-2 px-4 sm:px-5 py-2 sm:py-2.5 text-sm font-medium rounded-md transition-all duration-200 ${
          activeView === 'semana'
            ? 'bg-white text-blue-700 shadow-sm'
            : 'text-gray-600 hover:text-gray-900'
        }`}
        aria-label={weekLabel}
        aria-pressed={activeView === 'semana'}
      >
        <span className="text-lg font-bold">S</span>
        <span className="hidden sm:inline">{weekLabel}</span>
      </button>
    </div>
  )
}
