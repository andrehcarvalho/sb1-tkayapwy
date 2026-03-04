import React, { useState } from 'react'
import { CreditCard, Loader2 } from 'lucide-react'
import { Button } from '../ui/Button'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../contexts/AuthContext'
import type { StripeProduct } from '../../stripe-config'

interface CheckoutButtonProps {
  product: StripeProduct
  className?: string
  children?: React.ReactNode
}

export const CheckoutButton: React.FC<CheckoutButtonProps> = ({
  product,
  className = '',
  children
}) => {
  const { user } = useAuth()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleCheckout = async () => {
    if (!user) {
      setError('Você precisa estar logado para fazer uma compra')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const { data, error } = await supabase.functions.invoke('stripe-checkout', {
        body: {
          price_id: product.priceId,
          mode: product.mode,
          success_url: `${window.location.origin}/checkout/success`,
          cancel_url: `${window.location.origin}/checkout/cancel`
        }
      })

      if (error) throw error

      if (data?.url) {
        window.location.href = data.url
      } else {
        throw new Error('URL de checkout não recebida')
      }
    } catch (err: any) {
      console.error('Erro no checkout:', err)
      setError(err.message || 'Erro ao iniciar checkout')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div>
      <Button
        onClick={handleCheckout}
        disabled={loading}
        className={`flex items-center space-x-2 ${className}`}
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <CreditCard className="h-4 w-4" />
        )}
        <span>
          {loading ? 'Processando...' : children || 'Assinar Agora'}
        </span>
      </Button>
      
      {error && (
        <div className="mt-2 text-sm text-red-600">
          {error}
        </div>
      )}
    </div>
  )
}