// src/pages/Auth/TrialExpired.tsx

import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { getTrialInfo, TRIAL_DAYS } from '../../utils/trialUtils'
import { Button } from '../../components/ui/Button'
import { Clock, Calendar, Shield, MessageCircle, CheckCircle, LogOut } from 'lucide-react'
import { STRIPE_PRODUCTS } from '../../stripe-config'
import { CheckoutButton } from '../../components/Stripe/CheckoutButton'
import { APP_NAME } from '../../config/app'

export const TrialExpired: React.FC = () => {
  const navigate = useNavigate()
  const { user, profile, signOut } = useAuth()

  const kllinoProduct = STRIPE_PRODUCTS.find(p => p.name === 'Kllino')!

  // Use profile.created_at as primary, fall back to user.created_at
  const createdAt = profile?.created_at ?? user?.created_at ?? null
  const { start, end } = getTrialInfo(createdAt)

  const formatDate = (d: Date | null) =>
    d
      ? d.toLocaleDateString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        })
      : '—'

  // Função para logout
  const handleLogout = async () => {
    try {
      await signOut()
      navigate('/login')
    } catch (err) {
      console.error('Erro ao fazer logout:', err)
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-blue-50 to-blue-50 flex items-center justify-center px-4">
      <div className="max-w-2xl w-full">
        <div className="bg-white rounded-2xl shadow-xl border border-gray-200 p-8">
          {/* Cabeçalho com botão sair e usuário logado */}
          <div className="flex justify-between items-center mb-6">
            <div>
              <p className="text-sm text-gray-500">Logado como</p>
              <p className="font-semibold text-gray-900">
                {profile?.business_name || user?.email || 'Usuário'}
              </p>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center space-x-1 text-red-500 hover:text-red-700"
            >
              <LogOut className="h-5 w-5" />
              <span className="text-sm">Sair</span>
            </button>
          </div>

          <div className="text-center mb-6">
            <div className="flex justify-center mb-4">
              <div className="bg-purple-100 p-4 rounded-full">
                <Clock className="h-10 w-10 text-purple-600" />
              </div>
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Seu teste gratuito expirou</h1>
            <p className="text-gray-600 mt-2">
              Foram {TRIAL_DAYS} dias para conhecer o {APP_NAME}. Se tiver qualquer dúvida, estamos aqui pra ajudar 💜
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mb-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div className="flex items-center space-x-2">
                <Calendar className="h-4 w-4 text-gray-600" />
                <div>
                  <div className="text-gray-500">Conta criada em</div>
                  <div className="font-medium text-gray-900">{formatDate(start)}</div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Clock className="h-4 w-4 text-gray-600" />
                <div>
                  <div className="text-gray-500">Teste expirou em</div>
                  <div className="font-medium text-gray-900">{formatDate(end)}</div>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <Shield className="h-4 w-4 text-gray-600" />
                <div>
                  <div className="text-gray-500">Status</div>
                  <div className="font-medium text-gray-900">Acesso bloqueado</div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 mb-6">
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <span className="text-gray-700 text-sm">Agenda inteligente e gestão de clientes</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <span className="text-gray-700 text-sm">Relatórios financeiros e controle de estoque</span>
            </div>
            <div className="flex items-center space-x-2">
              <CheckCircle classTime="h-5 w-5 text-green-600" />
              <span className="text-gray-700 text-sm">Agendamento online 24/7 e equipe/comissões</span>
            </div>
          </div>

          <div className="space-y-3">
            <CheckoutButton
              product={kllinoProduct}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 px-4 rounded-lg shadow-lg transform transition hover:scale-105"
            >
              Assinar {kllinoProduct.name}
            </CheckoutButton>

            <Button
              variant="outline"
              className="w-full"
              onClick={() => window.location.href = 'https://kllino.com'}
            >
              Ver todos os benefícios
            </Button>

            <a
              href="https://wa.me/5515976078524"
              target="_blank"
              rel="noopener noreferrer"
              className="block"
            >
              <Button
                className="w-full bg-green-600 hover:bg-green-700 text-white"
              >
                <div className="flex items-center justify-center space-x-2">
                  <MessageCircle className="h-4 w-4" />
                  <span>Falar com o Suporte no WhatsApp</span>
                </div>
              </Button>
            </a>
          </div>

          <div className="mt-6 text-center text-sm text-gray-500">
            <div className="flex items-center justify-center space-x-2">
              <span>Estamos do seu lado — se precisar, chame a gente.</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
