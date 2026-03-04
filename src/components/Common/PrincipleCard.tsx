import React from 'react'
import { LucideIcon } from 'lucide-react'

interface PrincipleCardProps {
  icon: LucideIcon
  title: string
  description: string
  iconBgColor: string
  iconColor: string
  gradient?: string
}

export const PrincipleCard: React.FC<PrincipleCardProps> = ({
  icon: Icon,
  title,
  description,
  iconBgColor,
  iconColor,
  gradient
}) => {
  return (
    <div className={`relative min-h-[400px] flex items-center justify-center p-8 ${gradient || 'bg-white'}`}>
      <div className="max-w-3xl mx-auto text-center">
        <div className="flex justify-center mb-8">
          <div className={`${iconBgColor} p-6 rounded-2xl shadow-lg transform transition-transform hover:scale-110 duration-300`}>
            <Icon className={`h-16 w-16 ${iconColor}`} />
          </div>
        </div>

        <h3 className="text-4xl md:text-5xl font-bold text-gray-900 mb-6">
          {title}
        </h3>

        <p className="text-xl md:text-2xl text-gray-700 leading-relaxed max-w-2xl mx-auto">
          {description}
        </p>
      </div>
    </div>
  )
}
