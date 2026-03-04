import React from 'react'
import { LucideIcon, ArrowRight } from 'lucide-react'

interface ChecklistItemProps {
  id: string
  title: string
  description: string
  icon: LucideIcon
  completed: boolean
  onToggle: (id: string, completed: boolean) => void
  onAction: () => void
  actionLabel: string
}

export const ChecklistItem: React.FC<ChecklistItemProps> = ({
  id,
  title,
  description,
  icon: Icon,
  completed,
  onToggle,
  onAction,
  actionLabel,
}) => {
  return (
    <div className={`
      flex items-start gap-4 p-4 rounded-lg border-2 transition-all duration-300
      ${completed
        ? 'bg-lime-50 border-lime-300'
        : 'bg-white border-gray-200 hover:border-gray-300'
      }
    `}>
      <div className="flex-shrink-0 pt-1">
        <button
          onClick={() => onToggle(id, !completed)}
          className={`
            w-6 h-6 rounded-md border-2 flex items-center justify-center transition-all duration-200
            ${completed
              ? 'bg-lime-500 border-lime-500'
              : 'bg-white border-gray-300 hover:border-lime-400'
            }
          `}
        >
          {completed && (
            <svg
              className="w-4 h-4 text-white"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="3"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path d="M5 13l4 4L19 7" />
            </svg>
          )}
        </button>
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3 md:gap-4">
          <div className="flex items-start gap-3 flex-1">
            <Icon className={`
              w-5 h-5 mt-0.5 flex-shrink-0
              ${completed ? 'text-lime-600' : 'text-gray-400'}
            `} />
            <div className="flex-1">
              <h4 className={`
                text-sm font-semibold mb-1
                ${completed ? 'text-lime-900 line-through' : 'text-gray-900'}
              `}>
                {title}
              </h4>
              <p className={`
                text-sm
                ${completed ? 'text-lime-700' : 'text-gray-600'}
              `}>
                {description}
              </p>
            </div>
          </div>

          {!completed && (
            <button
              onClick={onAction}
              className="flex items-center justify-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-lime-500 hover:bg-lime-600 rounded-md transition-colors whitespace-nowrap w-full md:w-auto md:flex-shrink-0"
            >
              {actionLabel}
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
