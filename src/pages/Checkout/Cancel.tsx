import React from 'react'
import { useNavigate } from 'react-router-dom'
import { XCircle, ArrowLeft, RefreshCw } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { APP_NAME } from '../../config/app'

export const CheckoutCancel: React.FC = () => {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="flex justify-center mb-6">
            <div className="bg-red-100 p-4 rounded-full">
              <XCircle className="h-12 w-12 text-red-600" />
            </div>
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Pagamento Cancelado
          </h1>
          
          <p className="text-gray-600 mb-6 leading-relaxed">
            Seu pagamento foi cancelado. Nenhuma cobrança foi realizada.
          </p>

          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
            <div className="flex items-center justify-center space-x-2 mb-2">
              <RefreshCw className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-medium text-blue-800">
                Quer tentar novamente?
              </span>
            </div>
            <div className="text-sm text-blue-700 space-y-1">
              <p>• Você pode tentar o pagamento novamente a qualquer momento</p>
              <p>• Seus dados estão seguros e não foram perdidos</p>
              <p>• Entre em contato se precisar de ajuda</p>
            </div>
          </div>

          <div className="space-y-3">
            <Button
              onClick={() => navigate('/')}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg transform transition hover:scale-105"
            >
              <div className="flex items-center justify-center space-x-2">
                <RefreshCw className="h-5 w-5" />
                <span>Tentar Novamente</span>
              </div>
            </Button>

            <Button
              onClick={() => navigate('/app/dashboard')}
              variant="outline"
              className="w-full"
            >
              <div className="flex items-center justify-center space-x-2">
                <ArrowLeft className="h-4 w-4" />
                <span>Voltar ao Dashboard</span>
              </div>
            </Button>
          </div>

          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-500">
              Precisa de ajuda? Entre em contato com nosso suporte.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}