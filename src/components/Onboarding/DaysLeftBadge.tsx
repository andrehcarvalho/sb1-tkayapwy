import React from 'react'
import { Clock } from 'lucide-react'

interface DaysLeftBadgeProps {
  daysLeft: number
  size?: 'small' | 'large'
}

export const DaysLeftBadge: React.FC<DaysLeftBadgeProps> = ({ daysLeft, size = 'small' }) => {
  if (size === 'small') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 text-xs font-semibold text-lime-700 bg-lime-100 rounded-full animate-pulse">
        {daysLeft}d
      </span>
    )
  }

  return (
    <div className="inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-lime-700 bg-lime-100 rounded-lg animate-pulse whitespace-nowrap">
      <Clock className="w-4 h-4 flex-shrink-0" />
      <span>
        {daysLeft} {daysLeft === 1 ? 'dia restante' : 'dias restantes'}
      </span>
    </div>
  )
}
