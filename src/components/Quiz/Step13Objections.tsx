import React from 'react';
import { QuizStep } from './QuizStep';
import { OBJECTIONS } from '../../constants/quizContent';
import * as Icons from 'lucide-react';

interface Step13Props {
  onContinue: () => void;
}

export function Step13Objections({ onContinue }: Step13Props) {
  return (
    <QuizStep>
      <div className="text-center mb-12">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-8">
          {OBJECTIONS.title}
        </h1>
      </div>

      <div className="space-y-4 mb-12">
        {OBJECTIONS.items.map((item, index) => {
          const IconComponent = Icons[item.icon as keyof typeof Icons] as any;

          return (
            <div
              key={index}
              className="flex items-start gap-4 bg-white p-5 rounded-xl shadow-md"
            >
              <div className="flex-shrink-0 w-12 h-12 rounded-full bg-gradient-to-br from-pink-100 to-rose-100 flex items-center justify-center">
                {IconComponent && (
                  <IconComponent size={24} className="text-pink-600" strokeWidth={2} />
                )}
              </div>
              <p className="flex-1 text-gray-700 font-medium leading-relaxed pt-2">
                {item.text}
              </p>
            </div>
          );
        })}
      </div>

      <button
        onClick={onContinue}
        className="w-full py-6 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl shadow-lg hover:shadow-xl active:scale-95 transition-all duration-200 text-xl font-bold"
      >
        Quero Transformar Meu Negócio!
      </button>
    </QuizStep>
  );
}
