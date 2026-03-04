import React, { useState, useRef, useEffect } from 'react'
import { Crown, CreditCard, AlertCircle, CheckCircle, Clock } from 'lucide-react'
import { useStripeSubscription } from '../../hooks/useStripeSubscription'
import { useAuth } from '../../contexts/AuthContext'
import { STRIPE_PRODUCTS } from '../../stripe-config'
import { getTrialInfo } from '../../utils/trialUtils'

export const SubscriptionStatus: React.FC = () => {
  const { subscription, loading, error } = useStripeSubscription()
  const { user } = useAuth()
  const [showPopover, setShowPopover] = useState(false)
  const [showTooltip, setShowTooltip] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  // Close popover when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        buttonRef.current &&
        !popoverRef.current.contains(event.target as Node) &&
        !buttonRef.current.contains(event.target as Node)
      ) {
        setShowPopover(false)
      }
    }

    if (showPopover) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [showPopover])

  const getStatusInfo = () => {
    // If no subscription, check trial status
    if (!subscription || !subscription.subscription_id) {
      if (!user || !user.created_at) {
        return null
      }

      const { isExpired, daysLeft } = getTrialInfo(user.created_at)
      if (isExpired) {
        return null
      }

      const dayText = daysLeft === 1 ? 'dia restante' : 'dias restantes'
      return {
        icon: Clock,
        color: 'text-blue-600',
        bgColor: 'bg-blue-50',
        message: `Em teste — ${daysLeft} ${dayText}`
      }
    }

    // Find product name
    const product = STRIPE_PRODUCTS.find(p => p.priceId === subscription.price_id)
    const productName = product?.name || 'Plano Ativo'

    const status = subscription.subscription_status

    switch (status) {
      case 'active':
        return {
          icon: CheckCircle,
          color: 'text-green-600',
          bgColor: 'bg-green-50',
          message: `${productName} — Ativo`
        }
      case 'trialing':
        return {
          icon: Crown,
          color: 'text-blue-600',
          bgColor: 'bg-blue-50',
          message: `${productName} — Período de Teste`
        }
      case 'past_due':
        return {
          icon: AlertCircle,
          color: 'text-orange-600',
          bgColor: 'bg-orange-50',
          message: `${productName} — Pagamento Pendente`
        }
      case 'canceled':
        return {
          icon: AlertCircle,
          color: 'text-red-600',
          bgColor: 'bg-red-50',
          message: `${productName} — Cancelado`
        }
      case 'unpaid':
        return {
          icon: AlertCircle,
          color: 'text-red-600',
          bgColor: 'bg-red-50',
          message: `${productName} — Não Pago`
        }
      default:
        return {
          icon: CreditCard,
          color: 'text-gray-600',
          bgColor: 'bg-gray-50',
          message: productName
        }
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center">
        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-gray-400"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center justify-center text-red-600">
        <AlertCircle className="h-5 w-5" />
      </div>
    )
  }

  const statusInfo = getStatusInfo()
  if (!statusInfo) return null

  const Icon = statusInfo.icon

  const handleClick = () => {
    setShowPopover(!showPopover)
  }

  const handleMouseEnter = () => {
    if (window.innerWidth >= 768) {
      setShowTooltip(true)
    }
  }

  const handleMouseLeave = () => {
    setShowTooltip(false)
  }

  return (
    <div className="relative flex items-center">
      <button
        ref={buttonRef}
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={`${statusInfo.color} p-2 rounded-lg hover:${statusInfo.bgColor} transition-colors cursor-pointer flex-shrink-0`}
        aria-label="Status da assinatura"
      >
        <Icon className="h-5 w-5" />
      </button>

      {/* Tooltip for desktop (hover) */}
      {showTooltip && !showPopover && (
        <div className="hidden md:block absolute top-full mt-2 right-0 z-[60] animate-in fade-in duration-200">
          <div className={`${statusInfo.bgColor} ${statusInfo.color} px-3 py-2 rounded-lg shadow-lg text-sm whitespace-nowrap`}>
            {statusInfo.message}
            <div className={`absolute -top-1 right-4 w-2 h-2 ${statusInfo.bgColor} transform rotate-45`}></div>
          </div>
        </div>
      )}

      {/* Popover for mobile (click) */}
      {showPopover && (
        <div
          ref={popoverRef}
          className="absolute top-full mt-2 right-0 z-[60] animate-in fade-in slide-in-from-top-2 duration-200"
        >
          <div className={`${statusInfo.bgColor} ${statusInfo.color} px-4 py-3 rounded-lg shadow-lg text-sm whitespace-nowrap min-w-[200px]`}>
            {statusInfo.message}
            <div className={`absolute -top-1 right-4 w-2 h-2 ${statusInfo.bgColor} transform rotate-45`}></div>
          </div>
        </div>
      )}
    </div>
  )
}