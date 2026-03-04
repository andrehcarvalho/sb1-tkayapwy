import React from 'react';
import { QuizStep } from './QuizStep';
import { BUSINESS_TYPES } from '../../constants/quizContent';
import * as Icons from 'lucide-react';

interface Step1Props {
  onSelect: (type: string) => void;
}

export function Step1BusinessType({ onSelect }: Step1Props) {
  const handleSelect = (type: string) => {
    onSelect(type);
  };

  return (
    <QuizStep>
      <div className="text-center mb-12">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-800 mb-4">
          Qual é o seu tipo de negócio?
        </h1>
        <p className="text-lg text-gray-600">
          Escolha a opção que melhor descreve sua atividade
        </p>
      </div>

      <div className="grid grid-cols-2 gap-4">
        {BUSINESS_TYPES.map((business) => {
          const IconComponent = Icons[business.icon as keyof typeof Icons] as any;

          return (
            <button
              key={business.id}
              onClick={() => handleSelect(business.id)}
              className="flex flex-col items-center justify-center p-6 bg-white rounded-2xl shadow-lg hover:shadow-xl active:scale-95 transition-all duration-200 min-h-[140px] group"
            >
              <div className="mb-3 text-pink-500 group-hover:text-rose-600 transition-colors">
                {IconComponent && <IconComponent size={48} strokeWidth={1.5} />}
              </div>
              <span className="text-sm md:text-base font-medium text-gray-700 text-center">
                {business.label}
              </span>
            </button>
          );
        })}
      </div>
    </QuizStep>
  );
}
