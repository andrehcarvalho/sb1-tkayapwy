import React from 'react'
import { CheckCircle, Sparkles } from 'lucide-react'
import { Button } from '../ui/Button'

interface PricingCardProps {
  originalPrice: string
  promotionalPrice: string
  period: string
  features: string[]
  badgeText?: string
  ctaText: string
  onCtaClick: () => void
  className?: string
}

export const PricingCard: React.FC<PricingCardProps> = ({
  originalPrice,
  promotionalPrice,
  period,
  features,
  badgeText = 'Oferta de Lançamento',
  ctaText,
  onCtaClick,
  className = ''
}) => {
  return (
    <div className={`relative bg-white rounded-2xl shadow-2xl border-2 border-blue-500 p-8 ${className}`}>
      {/* Badge de Oferta */}
      <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
        <div className="bg-gradient-to-r from-orange-500 to-red-500 text-white px-6 py-2 rounded-full shadow-lg flex items-center space-x-2">
          <Sparkles className="h-4 w-4" />
          <span className="font-bold text-sm uppercase tracking-wide">{badgeText}</span>
        </div>
      </div>

      {/* Header */}
      <div className="text-center mb-8 mt-4">
        <h3 className="text-2xl font-bold text-gray-900 mb-4">Plano Premium</h3>

        {/* Preço Original Riscado */}
        <div className="mb-2">
          <span className="text-gray-400 text-2xl line-through">
            R$ {originalPrice}
          </span>
        </div>

        {/* Preço Promocional */}
        <div className="flex items-baseline justify-center mb-2">
          <span className="text-5xl font-bold text-gray-900">
            R$ {promotionalPrice}
          </span>
          <span className="text-xl text-gray-600 ml-2">/{period}</span>
        </div>

        {/* Economia */}
        <div className="inline-block bg-green-100 text-green-700 px-4 py-1 rounded-full text-sm font-semibold">
          Economize R$ {(parseFloat(originalPrice.replace(',', '.')) - parseFloat(promotionalPrice.replace(',', '.'))).toFixed(2).replace('.', ',')}
        </div>
      </div>

      {/* Subtítulo */}
      <div className="text-center mb-6">
        <p className="text-lg font-semibold text-gray-700">
          Absolutamente Tudo Incluso
        </p>
      </div>

      {/* Features */}
      <div className="space-y-3 mb-8">
        {features.map((feature, index) => (
          <div key={index} className="flex items-start space-x-3">
            <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0 mt-0.5" />
            <span className="text-gray-700 leading-relaxed">{feature}</span>
          </div>
        ))}
      </div>

      {/* Garantias */}
      <div className="bg-blue-50 rounded-lg p-4 mb-6 space-y-2">
        <div className="flex items-center space-x-2 text-sm text-blue-800">
          <CheckCircle className="h-4 w-4 text-blue-600 flex-shrink-0" />
          <span className="font-medium">7 dias de teste grátis sem cartão de crédito</span>
        </div>
        <div className="flex items-center space-x-2 text-sm text-blue-800">
          <CheckCircle className="h-4 w-4 text-blue-600 flex-shrink-0" />
          <span className="font-medium">Sem fidelidade - cancele quando quiser</span>
        </div>
        <div className="flex items-center space-x-2 text-sm text-blue-800">
          <CheckCircle className="h-4 w-4 text-blue-600 flex-shrink-0" />
          <span className="font-medium">Promoção por tempo limitado</span>
        </div>
      </div>

      {/* CTA Button */}
      <Button
        onClick={onCtaClick}
        className="w-full bg-gradient-to-r from-green-500 to-blue-600 hover:from-green-600 hover:to-blue-700 text-white font-bold py-4 px-6 rounded-xl shadow-lg transform transition hover:scale-105 text-lg"
        size="lg"
      >
        {ctaText}
      </Button>

      {/* Disclaimer */}
      <p className="text-center text-xs text-gray-500 mt-4">
        Oferta válida por tempo limitado. Plano anual sem fidelidade.
      </p>
    </div>
  )
}
