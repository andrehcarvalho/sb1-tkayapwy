import React from 'react'
import { CheckoutButton } from '../components/Stripe/CheckoutButton'
import { SubscriptionStatus } from '../components/Stripe/SubscriptionStatus'
import { STRIPE_PRODUCTS } from '../stripe-config'
import { Button } from '../components/ui/Button'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'

export const TestStripe: React.FC = () => {
  const navigate = useNavigate()
  const kllinoProduct = STRIPE_PRODUCTS.find(p => p.name === 'Kllino')!

  return (
    <div className="min-h-screen bg-gray-50 py-12 px-4">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center mb-6">
          <Button
            variant="outline"
            onClick={() => navigate('/dashboard')}
            className="flex items-center space-x-2"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Voltar</span>
          </Button>
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-6 text-center">
            Teste da Integração Stripe
          </h1>

          <div className="space-y-8">
            {/* Current Subscription Status */}
            <div className="bg-gray-50 rounded-lg p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Status Atual da Assinatura</h2>
              <SubscriptionStatus />
            </div>

            {/* Test Checkout */}
            <div className="bg-blue-50 rounded-lg p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Testar Checkout</h2>
              <p className="text-gray-600 mb-4">
                Clique no botão abaixo para testar o processo de checkout do Stripe:
              </p>
              
              <CheckoutButton
                product={kllinoProduct}
                className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg"
              >
                Testar Checkout - {kllinoProduct.name}
              </CheckoutButton>
              
              <div className="mt-4 p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <p className="text-sm text-yellow-700">
                  <strong>Atenção:</strong> Você está usando uma chave LIVE do Stripe.
                  <br />
                  Para testar, use um cartão real ou configure uma chave de teste.
                  <br />
                  <strong>Cartão de teste só funciona com chave sk_test_</strong>
                </p>
              </div>
            </div>

            {/* Debug Info */}
            <div className="bg-gray-50 rounded-lg p-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-4">Informações de Debug</h2>
              <div className="space-y-2 text-sm">
                <p><strong>Produto configurado:</strong> {kllinoProduct.name}</p>
                <p><strong>Price ID:</strong> <code className="bg-white px-2 py-1 rounded">{kllinoProduct.priceId}</code></p>
                <p><strong>Modo:</strong> {kllinoProduct.mode}</p>
                <p><strong>Supabase URL:</strong> {import.meta.env.VITE_SUPABASE_URL ? '✅ Configurado' : '❌ Não configurado'}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}