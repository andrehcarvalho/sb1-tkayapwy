import React from 'react';
import { QuizStep } from './QuizStep';
import { TEAM_SIZES } from '../../constants/quizContent';

interface Step2Props {
  onSelect: (size: string) => void;
}

export function Step2TeamSize({ onSelect }: Step2Props) {
  const handleSelect = (size: string) => {
    onSelect(size);
  };

  return (
    <QuizStep>
      <div className="text-center mb-12">
        <h1 className="text-3xl md:text-4xl font-bold text-gray-800 mb-4">
          Quantas pessoas trabalham com você?
        </h1>
        <p className="text-lg text-gray-600">
          Isso nos ajuda a entender melhor suas necessidades
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {TEAM_SIZES.map((size) => (
          <button
            key={size.id}
            onClick={() => handleSelect(size.id)}
            className="w-full p-5 bg-white rounded-xl shadow-md hover:shadow-lg active:scale-98 transition-all duration-200 text-center font-medium text-gray-700 text-lg"
          >
            {size.label}
          </button>
        ))}
      </div>
    </QuizStep>
  );
}
