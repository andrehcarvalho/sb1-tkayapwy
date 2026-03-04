import React from 'react';
import { QuizStep } from './QuizStep';

interface StepYesNoProps {
  question: string;
  subtitle?: string;
  onAnswer: (answer: boolean) => void;
}

export function StepYesNo({ question, subtitle, onAnswer }: StepYesNoProps) {
  const handleAnswer = (answer: boolean) => {
    onAnswer(answer);
  };

  return (
    <QuizStep>
      <div className="text-center mb-12">
        <h1 className="text-2xl md:text-3xl font-bold text-gray-800 mb-4 leading-tight">
          {question}
        </h1>
        {subtitle && (
          <p className="text-base md:text-lg text-gray-600 italic">
            {subtitle}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-4 mt-16">
        <button
          onClick={() => handleAnswer(true)}
          className="w-full py-6 bg-gradient-to-r from-pink-500 to-rose-500 text-white rounded-2xl shadow-lg hover:shadow-xl active:scale-95 transition-all duration-200 text-xl font-bold"
        >
          SIM
        </button>

        <button
          onClick={() => handleAnswer(false)}
          className="w-full py-6 bg-white text-gray-700 rounded-2xl shadow-md hover:shadow-lg active:scale-95 transition-all duration-200 text-xl font-medium border-2 border-gray-200"
        >
          NÃO
        </button>
      </div>
    </QuizStep>
  );
}
