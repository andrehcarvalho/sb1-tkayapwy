import React from 'react'
import { ChevronDown, ChevronUp, Check, Minus } from 'lucide-react'
import { formatCurrency } from '../../utils/numberUtils'

interface Service {
  id: string
  name: string
  duration_minutes: number
  price: number
}

interface CategoryAccordionProps {
  categoryName: string
  services: Service[]
  selectedServiceIds: Set<string>
  isExpanded: boolean
  categoryState: 'none' | 'partial' | 'all'
  onToggleExpand: () => void
  onToggleCategory: () => void
  onToggleService: (serviceId: string) => void
}

export const CategoryAccordion: React.FC<CategoryAccordionProps> = ({
  categoryName,
  services,
  selectedServiceIds,
  isExpanded,
  categoryState,
  onToggleExpand,
  onToggleCategory,
  onToggleService
}) => {
  const selectedCount = services.filter(s => selectedServiceIds.has(s.id)).length
  const totalCount = services.length

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      {/* Category Header */}
      <div className="bg-gray-50 border-b border-gray-200">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center space-x-3 flex-1">
            {/* Category Checkbox */}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                onToggleCategory()
              }}
              className="flex-shrink-0"
            >
              <div className={`w-5 h-5 border-2 rounded flex items-center justify-center transition-colors ${
                categoryState === 'all'
                  ? 'bg-blue-600 border-blue-600'
                  : categoryState === 'partial'
                  ? 'bg-blue-600 border-blue-600'
                  : 'border-gray-300 hover:border-gray-400'
              }`}>
                {categoryState === 'all' && (
                  <Check className="h-3 w-3 text-white" />
                )}
                {categoryState === 'partial' && (
                  <Minus className="h-3 w-3 text-white" />
                )}
              </div>
            </button>

            {/* Category Name and Counter */}
            <button
              type="button"
              onClick={onToggleExpand}
              className="flex items-center justify-between flex-1 text-left"
            >
              <div className="flex items-center space-x-3">
                <h3 className="text-sm font-semibold text-gray-900">
                  {categoryName}
                </h3>
                <span className="text-xs text-gray-500">
                  {selectedCount} de {totalCount} selecionados
                </span>
              </div>

              {/* Expand/Collapse Icon */}
              <div className="flex-shrink-0 ml-2">
                {isExpanded ? (
                  <ChevronUp className="h-5 w-5 text-gray-500" />
                ) : (
                  <ChevronDown className="h-5 w-5 text-gray-500" />
                )}
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Services List */}
      {isExpanded && (
        <div className="p-4 bg-white">
          <div className="space-y-2">
            {services.map(service => {
              const isSelected = selectedServiceIds.has(service.id)

              return (
                <label
                  key={service.id}
                  className="flex items-center space-x-3 p-3 rounded-lg hover:bg-gray-50 cursor-pointer transition-colors"
                >
                  {/* Service Checkbox */}
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleService(service.id)}
                    className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-500"
                  />

                  {/* Service Details */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-gray-900 truncate">
                        {service.name}
                      </span>
                      <span className="text-sm text-gray-600 ml-4 flex-shrink-0">
                        {formatCurrency(service.price)}
                      </span>
                    </div>
                    <span className="text-xs text-gray-500">
                      {service.duration_minutes} min
                    </span>
                  </div>
                </label>
              )
            })}
          </div>
        </div>
      )}
    </div>
  )
}
