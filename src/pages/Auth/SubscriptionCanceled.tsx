import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { useStripeSubscription } from '../../hooks/useStripeSubscription'
import { Button } from '../../components/ui/Button'
import { XCircle, Calendar, MessageCircle, LogOut, RefreshCw } from 'lucide-react'
import { APP_NAME, WHATSAPP_NUMBER } from '../../config/app'
import { STRIPE_PRODUCTS } from '../../stripe-config'
import { CheckoutButton } from '../../components/Stripe/CheckoutButton'

export const SubscriptionCanceled: React.FC = () => {
  const navigate = useNavigate()
  const { user, profile, signOut } = useAuth()
  const { subscription } = useStripeSubscription()

  const kllinoProduct = STRIPE_PRODUCTS.find(p => p.name === 'Kllino')!

  const formatDate = (timestamp: number | null) => {
    if (!timestamp) return '—'
    const date = new Date(timestamp * 1000)
    return date.toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    })
  }

  const handleLogout = async () => {
    try {
      await signOut()
      navigate('/login')
    } catch (err) {
      console.error('Erro ao fazer logout:', err)
    }
  }

  const handleWhatsAppContact = () => {
    const message = encodeURIComponent(
      `Olá! Gostaria de informações sobre como reativar minha assinatura do ${APP_NAME}.`
    )
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${message}`, '_blank', 'noopener,noreferrer')
  }

  const canceledDate = subscription?.current_period_end || null

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-gray-50 flex items-center justify-center px-4">
      <div className="max-w-2xl w-full">
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <p className="text-sm text-gray-500">Logado como</p>
              <p className="font-semibold text-gray-900">
                {profile?.business_name || user?.email || 'Usuário'}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center space-x-1 text-red-500 hover:text-red-700 transition-colors"
            >
              <LogOut className="h-5 w-5" />
              <span className="text-sm">Sair</span>
            </button>
          </div>

          <div className="text-center mb-6">
            <div className="flex justify-center mb-4">
              <div className="bg-orange-100 p-4 rounded-full">
                <XCircle className="h-10 w-10 text-orange-600" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Sua assinatura foi cancelada</h1>
            <p className="text-gray-600 mt-2">
              Sua assinatura do {APP_NAME} expirou. Para continuar aproveitando todos os recursos, reative sua assinatura.
            </p>
          </div>

          {canceledDate && (
            <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-6">
              <div className="flex items-center justify-center space-x-2 text-sm">
                <Calendar className="h-4 w-4 text-gray-600" />
                <div>
                  <span className="text-gray-500">Data de cancelamento: </span>
                  <span className="font-medium text-gray-900">{formatDate(canceledDate)}</span>
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3 mb-6">
            <CheckoutButton
              product={kllinoProduct}
              className="w-full bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg transform transition hover:scale-105"
            >
              <div className="flex items-center justify-center space-x-2">
                <RefreshCw className="h-4 w-4" />
                <span>Reativar Assinatura</span>
              </div>
            </CheckoutButton>

            <Button
              onClick={handleWhatsAppContact}
              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-4 rounded-lg"
            >
              <div className="flex items-center justify-center space-x-2">
                <MessageCircle className="h-4 w-4" />
                <span>Falar com o Suporte no WhatsApp</span>
              </div>
            </Button>
          </div>

          <div className="mt-6 text-center text-sm text-gray-500">
            <p>Precisa de ajuda? Nossa equipe está à disposição para atendê-lo.</p>
          </div>
        </div>
      </div>
    </div>
  )
}
