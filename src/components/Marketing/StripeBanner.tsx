import React from 'react'
import { CheckCircle, Sparkles } from 'lucide-react'

interface StripeBannerProps {
  variant?: 'horizontal' | 'square'
}

export const StripeBanner: React.FC<StripeBannerProps> = ({ variant = 'horizontal' }) => {
  if (variant === 'square') {
    return (
      <div className="w-[800px] h-[800px] bg-gradient-to-br from-purple-600 via-blue-600 to-blue-700 flex items-center justify-center p-12 rounded-3xl">
        <div className="text-center text-white">
          {/* Logo Area */}
          <div className="mb-8">
            <div className="bg-white rounded-2xl p-6 inline-block mb-4 shadow-lg">
              <img
                src="/icons/Kllino_logo_oficial.png"
                alt="Kllino Logo"
                className="h-20 w-20 mx-auto"
              />
            </div>
            <h1 className="text-5xl font-bold mb-2">Kllino</h1>
            <p className="text-xl text-purple-100">Software de Gestão para Salões</p>
          </div>

          {/* Badge */}
          <div className="inline-flex items-center gap-2 bg-yellow-400 text-yellow-900 px-6 py-2 rounded-full font-bold text-lg mb-8">
            <Sparkles className="h-5 w-5" />
            OFERTA DE LANÇAMENTO
          </div>

          {/* Pricing */}
          <div className="mb-8">
            <div className="flex items-center justify-center gap-3 mb-4">
              <span className="text-3xl text-blue-200 line-through">R$ 97</span>
              <span className="text-7xl font-bold">R$ 49,90</span>
            </div>
            <p className="text-2xl text-purple-100 mb-2">por mês</p>
            <p className="text-lg text-purple-200">Válido por 1 ano para os 100 primeiros</p>
          </div>

          {/* Features */}
          <div className="space-y-3 text-left max-w-md mx-auto">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-6 w-6 text-green-400 flex-shrink-0" />
              <span className="text-lg">Sem fidelidade - cancele quando quiser</span>
            </div>
            <div className="flex items-center gap-3">
              <CheckCircle className="h-6 w-6 text-green-400 flex-shrink-0" />
              <span className="text-lg">Todos os recursos incluídos</span>
            </div>
            <div className="flex items-center gap-3">
              <CheckCircle className="h-6 w-6 text-green-400 flex-shrink-0" />
              <span className="text-lg">Suporte com IA e humanizado 24/7</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="w-[1200px] h-[400px] bg-gradient-to-r from-purple-600 via-blue-600 to-blue-700 flex items-center justify-between p-12 rounded-3xl">
      {/* Left Side */}
      <div className="text-white max-w-xl">
        <div className="flex items-center gap-4 mb-6">
          <div className="bg-white rounded-xl p-3 shadow-lg">
            <img
              src="/icons/Kllino_logo_oficial.png"
              alt="Kllino Logo"
              className="h-16 w-16"
            />
          </div>
          <div>
            <h1 className="text-5xl font-bold mb-1">Kllino</h1>
            <p className="text-lg text-purple-100">Software de Gestão para Salões</p>
          </div>
        </div>

        <div className="inline-flex items-center gap-2 bg-yellow-400 text-yellow-900 px-4 py-1.5 rounded-full font-bold text-sm mb-4">
          <Sparkles className="h-4 w-4" />
          OFERTA DE LANÇAMENTO
        </div>

        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-400 flex-shrink-0" />
            <span className="text-base">Sem fidelidade - cancele quando quiser</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-400 flex-shrink-0" />
            <span className="text-base">Todos os recursos incluídos</span>
          </div>
          <div className="flex items-center gap-2">
            <CheckCircle className="h-5 w-5 text-green-400 flex-shrink-0" />
            <span className="text-base">Suporte com IA e humanizado 24/7</span>
          </div>
        </div>
      </div>

      {/* Right Side - Pricing */}
      <div className="text-right text-white">
        <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-8 inline-block">
          <p className="text-lg text-purple-200 mb-2">De R$ 97 por:</p>
          <div className="flex items-baseline justify-end gap-2 mb-2">
            <span className="text-2xl text-purple-200 line-through">R$ 97</span>
          </div>
          <div className="flex items-baseline justify-end gap-1 mb-3">
            <span className="text-6xl font-bold">R$ 49,90</span>
          </div>
          <p className="text-xl text-purple-100 font-semibold mb-1">por mês</p>
          <p className="text-sm text-purple-200">Válido por 1 ano para os 100 primeiros</p>
        </div>
      </div>
    </div>
  )
}
