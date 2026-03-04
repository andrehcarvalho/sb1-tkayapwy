import React, { ReactNode } from 'react';
import { LucideIcon, ChevronRight } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: {
    value: number;
    label: string;
  };
  goal?: {
    current: number;
    target: number;
  };
  loading?: boolean;
  iconColor?: string;
  onClick?: () => void;
  clickable?: boolean;
}

export function KPICard({ title, value, icon: Icon, trend, goal, loading, iconColor = 'text-blue-600', onClick, clickable = false }: KPICardProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-6 animate-pulse">
        <div className="flex items-start justify-between mb-4">
          <div className="h-4 bg-gray-200 rounded w-24"></div>
          <div className="h-10 w-10 bg-gray-200 rounded-lg"></div>
        </div>
        <div className="h-8 bg-gray-200 rounded w-32 mb-2"></div>
        <div className="h-4 bg-gray-200 rounded w-20"></div>
      </div>
    );
  }

  const progressPercentage = goal ? Math.min((goal.current / goal.target) * 100, 100) : null;
  const isClickable = clickable || !!onClick;

  return (
    <div
      className={`bg-white rounded-lg shadow-sm p-6 hover:shadow-md transition-all ${isClickable ? 'cursor-pointer hover:scale-[1.02]' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-start justify-between mb-4">
        <h3 className="text-sm font-medium text-gray-600">{title}</h3>
        <div className="flex items-center gap-2">
          <div className={`p-2 rounded-lg bg-opacity-10 ${iconColor} bg-current`}>
            <Icon className={`h-5 w-5 ${iconColor}`} />
          </div>
          {isClickable && (
            <ChevronRight className="h-5 w-5 text-gray-400" />
          )}
        </div>
      </div>

      <div className="mb-2">
        <p className="text-3xl font-bold text-gray-900">{value}</p>
      </div>

      {trend && (
        <div className="flex items-center gap-2">
          <span
            className={`text-sm font-medium ${
              trend.value >= 0 ? 'text-green-600' : 'text-red-600'
            }`}
          >
            {trend.value >= 0 ? '+' : ''}{trend.value}%
          </span>
          <span className="text-sm text-gray-500">{trend.label}</span>
        </div>
      )}

      {goal && progressPercentage !== null && (
        <div className="mt-3">
          <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
            <span>Meta: {goal.target}</span>
            <span className="font-medium">{Math.round(progressPercentage)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2">
            <div
              className={`h-2 rounded-full transition-all ${
                progressPercentage >= 100
                  ? 'bg-green-500'
                  : progressPercentage >= 75
                  ? 'bg-blue-500'
                  : progressPercentage >= 50
                  ? 'bg-yellow-500'
                  : 'bg-orange-500'
              }`}
              style={{ width: `${progressPercentage}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
