import React from 'react'

interface ProgressBarProps {
  percentage: number
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ percentage }) => {
  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-700">Progresso</span>
        <span className="text-sm font-bold text-lime-600">{percentage}%</span>
      </div>
      <div className="w-full h-3 bg-gray-200 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-lime-400 to-lime-600 transition-all duration-500 ease-out rounded-full"
          style={{ width: `${percentage}%` }}
        >
          {percentage > 0 && (
            <div className="h-full w-full animate-pulse opacity-50 bg-white rounded-full"></div>
          )}
        </div>
      </div>
    </div>
  )
}
