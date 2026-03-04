import React from 'react'
import { Check, AlertCircle, Clock } from 'lucide-react'
import { Tooltip } from '../ui/Tooltip'
import { daysFromBirthday } from '../../utils/birthdayUtils'

interface BirthdayStatusBadgeProps {
  birthdayDay: number
  birthdayMonth: number
  messageSent: boolean
  sentAt?: string
  lookbackDays?: number
  size?: 'sm' | 'md' | 'lg'
}

export const BirthdayStatusBadge: React.FC<BirthdayStatusBadgeProps> = ({
  birthdayDay,
  birthdayMonth,
  messageSent,
  sentAt,
  lookbackDays = 7,
  size = 'md'
}) => {
  const daysFrom = daysFromBirthday(birthdayDay, birthdayMonth)

  const getStatusInfo = () => {
    if (messageSent) {
      const sentDate = sentAt ? new Date(sentAt) : null
      const formattedDate = sentDate
        ? sentDate.toLocaleDateString('pt-BR', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
          })
        : 'Data desconhecida'

      return {
        icon: <Check className={`${size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'}`} />,
        bgColor: 'bg-green-100',
        textColor: 'text-green-800',
        borderColor: 'border-green-300',
        label: 'Enviado',
        tooltip: `Mensagem enviada em ${formattedDate}`,
        animate: false
      }
    }

    if (daysFrom === 0) {
      return {
        icon: <AlertCircle className={`${size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'}`} />,
        bgColor: 'bg-red-100',
        textColor: 'text-red-800',
        borderColor: 'border-red-300',
        label: 'Hoje',
        tooltip: 'Aniversário é hoje! Mensagem não enviada.',
        animate: true
      }
    }

    if (daysFrom < 0 && Math.abs(daysFrom) <= lookbackDays) {
      const daysAgo = Math.abs(daysFrom)
      const isOverdue = daysAgo > 3

      return {
        icon: <AlertCircle className={`${size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'}`} />,
        bgColor: isOverdue ? 'bg-red-100' : 'bg-yellow-100',
        textColor: isOverdue ? 'text-red-800' : 'text-yellow-800',
        borderColor: isOverdue ? 'border-red-300' : 'border-yellow-300',
        label: `Há ${daysAgo} dia${daysAgo > 1 ? 's' : ''}`,
        tooltip: `Aniversário foi há ${daysAgo} dia${daysAgo > 1 ? 's' : ''} - Mensagem não enviada`,
        animate: isOverdue
      }
    }

    if (daysFrom > 0 && daysFrom <= 7) {
      return {
        icon: <Clock className={`${size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'}`} />,
        bgColor: 'bg-blue-100',
        textColor: 'text-blue-800',
        borderColor: 'border-blue-300',
        label: `Em ${daysFrom} dia${daysFrom > 1 ? 's' : ''}`,
        tooltip: `Aniversário em ${daysFrom} dia${daysFrom > 1 ? 's' : ''}`,
        animate: false
      }
    }

    return {
      icon: <Clock className={`${size === 'sm' ? 'h-3 w-3' : size === 'lg' ? 'h-5 w-5' : 'h-4 w-4'}`} />,
      bgColor: 'bg-gray-100',
      textColor: 'text-gray-800',
      borderColor: 'border-gray-300',
      label: `Em ${daysFrom} dias`,
      tooltip: `Aniversário em ${daysFrom} dias`,
      animate: false
    }
  }

  const statusInfo = getStatusInfo()

  const sizeClasses = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-2.5 py-1 text-sm',
    lg: 'px-3 py-1.5 text-base'
  }

  return (
    <Tooltip content={statusInfo.tooltip}>
      <div
        className={`
          inline-flex items-center space-x-1.5 rounded-full border font-medium
          ${statusInfo.bgColor} ${statusInfo.textColor} ${statusInfo.borderColor}
          ${sizeClasses[size]}
          ${statusInfo.animate ? 'animate-pulse' : ''}
          transition-all duration-200
        `}
      >
        {statusInfo.icon}
        <span>{statusInfo.label}</span>
      </div>
    </Tooltip>
  )
}
