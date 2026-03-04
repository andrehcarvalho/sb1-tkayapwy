import React, { useState } from 'react'
import { Info } from 'lucide-react'

interface TooltipProps {
  content: string
  children?: React.ReactNode
  className?: string
}

export const Tooltip: React.FC<TooltipProps> = ({ content, children, className = '' }) => {
  const [isVisible, setIsVisible] = useState(false)

  return (
    <div className={`relative inline-flex items-center ${className}`}>
      <div
        onMouseEnter={() => setIsVisible(true)}
        onMouseLeave={() => setIsVisible(false)}
        onClick={() => setIsVisible(!isVisible)}
        className="cursor-help"
      >
        {children || <Info className="h-4 w-4 text-gray-400 hover:text-gray-600 transition-colors" />}
      </div>

      {isVisible && (
        <div className="absolute z-[9999] top-full left-1/2 transform -translate-x-1/2 mt-2 w-64 px-3 py-2 bg-gray-900 text-white text-xs rounded-lg shadow-lg pointer-events-none">
          <div className="relative">
            {content}
            <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-1">
              <div className="border-4 border-transparent border-b-gray-900"></div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
