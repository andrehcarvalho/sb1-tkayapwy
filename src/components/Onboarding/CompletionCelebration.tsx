import React from 'react'
import { PartyPopper, ArrowRight } from 'lucide-react'

interface CompletionCelebrationProps {
  onSubscribe: () => void
}

export const CompletionCelebration: React.FC<CompletionCelebrationProps> = ({ onSubscribe }) => {
  return (
    <div className="bg-gradient-to-r from-lime-50 to-green-50 rounded-xl p-8 text-center border-2 border-lime-300 shadow-lg">
      <div className="inline-flex items-center justify-center w-16 h-16 bg-lime-500 rounded-full mb-4">
        <PartyPopper className="w-8 h-8 text-white" />
      </div>

      <h3 className="text-2xl font-bold text-gray-900 mb-2">
        Parabéns! Você completou o guia!
      </h3>

      <p className="text-gray-700 mb-6 max-w-md mx-auto">
        Você explorou todas as funcionalidades principais da plataforma. Agora está pronto para aproveitar ao máximo o sistema!
      </p>

      <button
        onClick={onSubscribe}
        className="inline-flex items-center gap-2 px-6 py-3 text-base font-semibold text-white bg-lime-600 hover:bg-lime-700 rounded-lg transition-colors shadow-md"
      >
        Continuar com plano completo
        <ArrowRight className="w-5 h-5" />
      </button>
    </div>
  )
}
