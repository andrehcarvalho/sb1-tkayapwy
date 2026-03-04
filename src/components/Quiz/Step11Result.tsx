import React, { useEffect } from 'react';
import { QuizStep } from './QuizStep';
import { RESULT_CONFIGS } from '../../constants/quizContent';

interface Step11Props {
  yesCount: number;
  resultType: 'critical' | 'warning' | 'good';
  onContinue: () => void;
}

export function Step11Result({ yesCount, resultType, onContinue }: Step11Props) {
  const config = RESULT_CONFIGS[resultType];

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <QuizStep>
      <div className="text-center">
        <div className="text-7xl mb-6">{config.emoji}</div>

        <h1 className={`text-3xl md:text-4xl font-bold mb-6 bg-gradient-to-r ${config.color} bg-clip-text text-transparent`}>
          {config.title}
        </h1>

        <div className="bg-white rounded-2xl shadow-xl p-6 md:p-8 mb-8">
          <div className="mb-6">
            <div className="inline-flex items-center justify-center w-24 h-24 rounded-full bg-gradient-to-br from-pink-100 to-rose-100 mb-4">
              <span className="text-4xl font-bold text-pink-600">
                {yesCount}/8
              </span>
            </div>
            <p className="text-sm text-gray-600">
              Problemas identificados
            </p>
          </div>

          <p className="text-lg text-gray-700 mb-4 leading-relaxed">
            {config.description}
          </p>

          <p className="text-base text-gray-600 leading-relaxed">
            {config.message}
          </p>
        </div>

        <button
          onClick={onContinue}
          className="w-full py-6 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl shadow-lg hover:shadow-xl active:scale-95 transition-all duration-200 text-xl font-bold"
        >
          Descobrir a Solução
        </button>
      </div>
    </QuizStep>
  );
}
