import React from 'react'

interface NotificationBadgeProps {
  count: number
  size?: 'small' | 'medium'
  className?: string
}

export const NotificationBadge: React.FC<NotificationBadgeProps> = ({
  count,
  size = 'small',
  className = ''
}) => {
  if (count === 0) return null

  const displayCount = count > 99 ? '99+' : count.toString()

  const sizeClasses = size === 'small'
    ? 'min-w-[18px] h-[18px] text-[10px] px-1'
    : 'min-w-[20px] h-[20px] text-[11px] px-1.5'

  return (
    <span
      className={`inline-flex items-center justify-center ${sizeClasses} font-bold text-white bg-red-500 rounded-full animate-in fade-in zoom-in duration-200 ${className}`}
      style={{ lineHeight: '1' }}
    >
      {displayCount}
    </span>
  )
}
