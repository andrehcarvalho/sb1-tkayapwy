import React from 'react'
import { useNavigate } from 'react-router-dom'
import { CheckCircle, ArrowRight, Home } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { APP_NAME } from '../../config/app'

export const CheckoutSuccess: React.FC = () => {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50 to-blue-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className="flex justify-center mb-6">
            <div className="bg-green-100 p-4 rounded-full">
              <CheckCircle className="h-12 w-12 text-green-600" />
            </div>
          </div>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Pagamento Confirmado!
          </h1>
          
          <p className="text-gray-600 mb-6 leading-relaxed">
            Seu pagamento foi processado com sucesso. Você já pode aproveitar todos os recursos do {APP_NAME}.
          </p>

          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6">
            <div className="flex items-center justify-center space-x-2 mb-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <span className="text-sm font-medium text-green-800">
                Próximos Passos
              </span>
            </div>
            <div className="text-sm text-green-700 space-y-1">
              <p>• Acesse seu dashboard para começar</p>
              <p>• Configure seus serviços e equipe</p>
              <p>• Comece a gerenciar seus agendamentos</p>
            </div>
          </div>

          <div className="space-y-3">
            <Button
              onClick={() => navigate('/app/dashboard')}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg transform transition hover:scale-105"
            >
              <div className="flex items-center justify-center space-x-2">
                <ArrowRight className="h-5 w-5" />
                <span>Ir para o Dashboard</span>
              </div>
            </Button>

            <Button
              onClick={() => navigate('/app/perfil')}
              variant="outline"
              className="w-full"
            >
              <div className="flex items-center justify-center space-x-2">
                <Home className="h-4 w-4" />
                <span>Ver Perfil</span>
              </div>
            </Button>
          </div>

          <div className="mt-6 pt-6 border-t border-gray-200">
            <p className="text-xs text-gray-500">
              Obrigado por escolher {APP_NAME}! 💜
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}