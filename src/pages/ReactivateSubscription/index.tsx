import { RefreshCw, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { CheckoutButton } from '../../components/Stripe/CheckoutButton';
import { STRIPE_PRODUCTS } from '../../stripe-config';
import { formatStripePriceWithFrequency } from '../../utils/stripeUtils';

export default function ReactivateSubscription() {
  const navigate = useNavigate();
  const kllinoProduct = STRIPE_PRODUCTS.find(p => p.name === 'Kllino')!;

  const benefits = [
    'Agendamentos ilimitados',
    'Gestão completa de clientes',
    'Controle financeiro e relatórios',
    'Gestão de estoque e produtos',
    'Portal do profissional',
    'Suporte prioritário',
  ];

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        <div className="bg-white rounded-2xl shadow-xl p-8">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-r from-purple-600 to-blue-600 rounded-full mb-4">
              <RefreshCw className="w-8 h-8 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">
              Reative sua Assinatura
            </h1>
            <p className="text-gray-600">
              Continue aproveitando todos os benefícios do {kllinoProduct.name}
            </p>
          </div>

          <div className="bg-gradient-to-r from-purple-50 to-blue-50 border border-purple-200 rounded-lg p-6 mb-6">
            <div className="text-center mb-4">
              <p className="text-sm text-gray-600 mb-2">Plano Mensal</p>
              <p className="text-4xl font-bold text-gray-900">
                {kllinoProduct.prices[0] &&
                  formatStripePriceWithFrequency(
                    kllinoProduct.prices[0].unit_amount,
                    kllinoProduct.prices[0].currency,
                    'month'
                  )
                }
              </p>
            </div>

            <div className="space-y-3">
              {benefits.map((benefit, index) => (
                <div key={index} className="flex items-center gap-3">
                  <div className="flex-shrink-0 w-5 h-5 bg-green-100 rounded-full flex items-center justify-center">
                    <Check className="w-3 h-3 text-green-600" />
                  </div>
                  <span className="text-sm text-gray-700">{benefit}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <CheckoutButton
              product={kllinoProduct}
              className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3 rounded-lg transition-all shadow-md hover:shadow-lg"
            >
              Reativar Assinatura
            </CheckoutButton>

            <button
              onClick={() => navigate('/perfil')}
              className="w-full px-4 py-2 text-gray-600 hover:text-gray-900 transition-colors text-sm font-medium"
            >
              Voltar ao Perfil
            </button>
          </div>

          <p className="text-xs text-gray-500 text-center mt-6">
            Ao reativar, você concorda com nossos{' '}
            <a href="/terms" className="text-purple-600 hover:underline">
              termos de serviço
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
